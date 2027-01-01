// Decides what is on the demo and puts it together: main, plus every experiment that is switched on.
//
// An experiment is an ordinary branch. The newest "Demo: on" or "Demo: off" line at the end of one of its commit
// messages says whether it is on the demo. The `demo` branch is made by this file and by nothing else. Each commit
// on it holds main and the experiments as they were merged, so no one works on it and nothing is ever taken from it.
//
//   node scripts/demo/assemble.mjs plan BRANCH SHA    what a push of BRANCH should put on the demo, as JSON
//   node scripts/demo/assemble.mjs make PLAN          makes that commit and prints its id
//   node scripts/demo/assemble.mjs verify PLAN ID     run from main before anything is published
//   node scripts/demo/assemble.mjs about BRANCH SHA   whether it is for the demo, and who changed what, for a person to read
//
// docs/demo-deployments.md has the whole picture.
import { execFileSync, spawnSync } from 'node:child_process';
import { argv, cwd, env as around, exit } from 'node:process';
import { pathToFileURL } from 'node:url';

export const NAMED = /^(feature|fix|design|docs|chore)\/[a-z0-9]+(-[a-z0-9]+){0,4}$/;

/**
 * Where a change may go to the demo and into main by itself. Everything else waits for Nathan, so a file that nobody thought of
 * waits too: a second lock file, a folder for native code, a new setting at the top.
 */
export const OPEN = [
  'src/', 'assets/', 'public/', 'docs/', 'e2e/', '__tests__/', '__mocks__/',
  'CHANGELOG.md', 'DESIGN.md', 'PRODUCT.md', 'README.md', '.impeccable/design.json', '.impeccable/surfaces/',
];
/** The kinds of file those places hold. Another kind waits, because nobody has said yet what it would do there. */
const KINDS = /\.(tsx?|json|md|txt|html|css|webmanifest|svg|png|jpe?g|gif|webp|avif|ico|ttf|otf|woff2?)$/;
/** What waits in any folder: names that a tool or Claude obeys wherever it finds them. */
export const ANYWHERE = [
  'package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'tsconfig.json', 'jsconfig.json',
  'CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md', 'node_modules', '*.config.*', '.*',
];
/**
 * What waits inside those places: how saved check-ins and settings are kept and copied, how a phone build is made, and the
 * tests that watch over both and over this list. "name.*" is the name with any ending: the app takes store.ios.ts before store.ts,
 * and storage.ts before the folder storage.
 */
export const NEEDS_NATHAN = [
  'src/storage/', 'src/storage.*', 'src/features/backup/', 'src/features/backup.*', 'src/domain/checkIn.*', 'src/settings/store.*',
  'docs/ios-releases.md', 'docs/store-releases.md', 'docs/privacy-policy.md', 'docs/privacy-answers.md', 'docs/native-builds.md', 'docs/demo-deployments.md',
  '__tests__/stores.test.ts', '__tests__/savedForever.test.ts', '__tests__/backup.test.ts',
  '__tests__/nativeBuilds.test.ts', '__tests__/attribution.test.ts', '__tests__/ranBefore.test.ts', '__tests__/testedCode.test.ts',
  '__tests__/waits.test.ts', '__tests__/store.test.ts', '__tests__/intoMain.test.ts', '__tests__/demoAssemble.test.ts', '__tests__/demoHelper.test.ts', '__tests__/demoSlack.test.ts',
  '__tests__/helpers/demoRepository.ts', '__tests__/helpers/sqlite.ts', '__tests__/helpers/earlier.ts', '__tests__/helpers/pageStorage.ts',
];
const under = (file) => (at) => (at.endsWith('/') ? file.startsWith(at) : at.endsWith('.*') ? file.startsWith(at.slice(0, -1)) : file === at);
/** A Mac, where phone builds are made, takes Store.ts and store.ts for one file. So what waits, waits in any spelling. */
const plain = (name) => name.normalize('NFKC').toLowerCase();
const obeyed = new RegExp(`^(${ANYWHERE.map((name) => plain(name).replaceAll('.', '\\.').replaceAll('*', '.*')).join('|')})$`);
export function needsNathan(file) {
  const place = OPEN.find(under(file));
  if (!place) return true;
  const name = plain(file);
  return !KINDS.test(name) || plain(file.slice(place.length)).split('/').some((part) => obeyed.test(part)) || NEEDS_NATHAN.map(plain).some(under(name));
}

/** A first name is enough here. GitHub knows Darleny by another one. */
const called = (name) => (name === 'dardar' ? 'Darleny' : name.split(' ')[0]);

/** Something a person or Claude can act on. `code` tells a script which. */
export class Stop extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function demoIn(folder = cwd()) {
  const git = (args, more) => execFileSync('git', args, { cwd: folder, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...around, ...more } }).trim();
  const ask = (...args) => spawnSync('git', args, { cwd: folder, encoding: 'utf8', maxBuffer: 1 << 28 });
  const idOf = (ref) => {
    const found = ask('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
    return found.status === 0 ? found.stdout.trim() : null;
  };
  const remote = (branch) => idOf(`refs/remotes/origin/${branch}`);
  const within = (older, newer) => ask('merge-base', '--is-ancestor', older, newer).status === 0;

  /** "on", "off", or null when the branch never said. Only its own line of commits counts, not what was merged into it. */
  function switchOf(main, sha) {
    const said = git(['log', '--first-parent', '--format=%(trailers:key=Demo,valueonly,separator=%x2C)', `${main}..${sha}`]);
    const newest = said.split('\n').map((line) => line.split(',').at(-1).trim().toLowerCase()).find((word) => word === 'on' || word === 'off');
    return newest ?? null;
  }

  /** The experiments a commit on `demo` holds, or left out, with the version of each. One that someone put there by hand says nothing, so the one before it counts. */
  function recordOf(demo) {
    const lines = demo ? git(['log', '-1', '--first-parent', '--extended-regexp', '--grep=^Main: [0-9a-f]{40}$', '--format=%B', demo]).split('\n') : [];
    const read = (key) => lines.flatMap((line) => {
      const [, branch, sha, why] = new RegExp(`^${key}: (\\S+) ([0-9a-f]{40})\\b ?(.*)$`).exec(line) ?? [];
      return branch ? [{ branch, sha, why }] : [];
    });
    return { on: read('Experiment'), leftOut: read('Left-out') };
  }

  /** What differs between two trees. */
  const between = (a, b) => git(['diff', '-z', '--name-only', '--no-renames', a, b]).split('\0').filter(Boolean);
  const touched = (main, sha) => git(['diff', '-z', '--name-only', '--no-renames', `${main}...${sha}`]).split('\0').filter(Boolean);

  /**
   * A push changes one branch, so only that one moves to its newest version here. The others stay at the version that
   * last passed its checks. A push that breaks something therefore never takes anyone else's off the demo, or holds it
   * up. They are checked together, though: one that no longer works with a newer main has to be repaired or taken off.
   */
  function plan(branch, sha) {
    const main = remote('main');
    const previous = remote('demo');
    const { on, leftOut } = recordOf(previous);
    const before = [...on, ...leftOut];
    const experiments = before.flatMap((e) => {
      const now = e.branch !== branch && remote(e.branch);
      return now && within(e.sha, now) && !within(e.sha, main) && switchOf(main, now) === 'on' ? [{ branch: e.branch, sha: e.sha }] : [];
    });
    let publish = true;
    if (branch !== 'main') {
      if (switchOf(main, sha) === 'on') experiments.push({ branch, sha });
      else publish = before.some((e) => e.branch === branch);
    }
    return { publish, branch, sha, main, previous, experiments };
  }

  const merge = (a, b) => {
    const done = ask('merge-tree', '--write-tree', '--no-messages', '--name-only', a, b);
    if (done.status !== 0 && done.status !== 1) throw new Error(done.stderr || 'git merge-tree did not run. It needs Git 2.38 or later.');
    const [tree, ...files] = done.stdout.trim().split('\n');
    return done.status === 0 ? { tree } : { files };
  };

  /** Merges everything in the plan. The same plan always makes the same commit, so it can be made again and compared. */
  function make({ branch, sha, main, previous, experiments }) {
    const all = [main, previous, ...experiments.map((e) => e.sha)].filter(Boolean);
    // Kept within what Git takes, because a commit can carry any date its author gave it.
    const newest = Math.max(...all.map((id) => Number(git(['log', '-1', '--format=%ct', id])) || 0));
    const when = `@${Math.min(Math.max(newest, 1), 4_000_000_000)} +0000`;
    const [name, email] = git(['log', '-1', '--format=%an%n%ae', branch === 'main' ? main : sha]).split('\n');
    const who = { GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email, GIT_AUTHOR_DATE: when, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: email, GIT_COMMITTER_DATE: when };
    const commit = (tree, parents, message) => git(['commit-tree', tree, ...parents.flatMap((id) => ['-p', id]), '-m', message], who);

    let at = main;
    const on = [];
    const leftOut = [];
    for (const e of experiments) {
      let guarded = touched(main, e.sha).filter(needsNathan);
      let merged = guarded.length === 0 ? merge(at, e.sha) : {};
      // What the merge would really change counts too. When main was merged into a branch, the list above can leave something out.
      if (merged.tree) guarded = between(at, merged.tree).filter(needsNathan);
      if (guarded.length > 0) merged = {};
      if (merged.tree) {
        at = commit(merged.tree, [at, e.sha], `Merge ${e.branch}`);
        on.push(e);
      } else if (e.branch !== branch) {
        leftOut.push({ ...e, why: guarded.length > 0 ? 'needs review' : 'conflict' });
      } else if (guarded.length > 0) {
        throw new Stop('needs-nathan', `Nathan has to review this before it can be on the demo, because it changes: ${guarded.join(', ')}.`);
      } else {
        const alone = merge(main, e.sha);
        if (!alone.tree) throw new Stop('behind-main', `The app has changed in the same places since ${branch} began: ${alone.files.join(', ')}. Merge origin/main into ${branch}, keep what both meant, and push again.`);
        const other = on.find((o) => !merge(o.sha, e.sha).tree);
        throw new Stop('conflict', `${branch} and ${other ? other.branch : 'another experiment'} change the same places: ${merged.files.join(', ')}. Ask which one to show. Take the other off the demo, or merge it into this one and keep what both meant.`);
      }
    }
    const count = on.length === 0 ? 'no experiments' : on.length === 1 ? '1 experiment' : `${on.length} experiments`;
    const lines = [`Main: ${main}`, ...on.map((e) => `Experiment: ${e.branch} ${e.sha}`), ...leftOut.map((e) => `Left-out: ${e.branch} ${e.sha} ${e.why}`)];
    const parents = [...new Set([previous, main, ...on.map((e) => e.sha)].filter(Boolean))];
    return { commit: commit(git(['rev-parse', `${at}^{tree}`]), parents, `Demo of main and ${count}\n\n${lines.join('\n')}`), on, leftOut };
  }

  /** Only main's copy of this file runs this, on what a branch's own run made. Nothing in the plan is taken on trust. */
  function verify(given, commit) {
    if (given.branch !== 'main' && !NAMED.test(given.branch)) throw new Stop('refused', 'That is not a branch name this repository uses.');
    if (remote(given.branch) !== given.sha) throw new Stop('newer', `${given.branch} has a newer version. That one goes to the demo.`);
    const now = plan(given.branch, given.sha);
    if (!now.publish) throw new Stop('newer', `${given.branch} is not on the demo any more.`);
    if (JSON.stringify(now) !== JSON.stringify(given)) throw new Stop('again', 'Something else reached the demo in the meantime. This has to be built again on top of it.');
    const made = make(now);
    if (made.commit !== commit) throw new Stop('refused', 'What was built is not what these branches make.');
    return made;
  }

  /** Who changed what last, for a person to read. A merge on main stands for the work it brought: its title, and who did it. */
  function saidBy({ branch, sha, main }) {
    const last = (range, ...more) => git(['log', '-1', '--invert-grep', '--grep=^Put this on the demo', '--grep=^Take this off the demo', ...more, range]);
    const range = branch === 'main' ? sha : `${main}..${sha}`;
    let [by, what = ''] = last(range, '--first-parent', '--format=%an%n%s').split('\n');
    if (branch === 'main' && /^Merge pull request #\d+ from /.test(what)) {
      what = git(['log', '-1', '--format=%b', sha]).split('\n').find((line) => line.trim()) ?? what;
      by = last(`${sha}^1..${sha}^2`, '--no-merges', '--format=%an') || by;
    }
    if (branch !== 'main' && switchOf(main, sha) === 'off') what = `Off the demo: ${what || branch}`;
    return { by: called(by || git(['log', '-1', '--format=%an', sha])), what: what || branch };
  }

  /**
   * The newest versions of the demo, newest first, and what each brought, for one message about everything that arrived at
   * once: the server may go from one version to the third after it. A change that is not in `commit` any more is left out.
   * Every commit on `demo` has the version before it as its first parent.
   */
  function versionsUpTo(commit, most = 20) {
    const records = [];
    for (let at = commit; at && records.length <= most; at = idOf(`${at}^1`)) {
      const [, main] = /^Main: ([0-9a-f]{40})$/m.exec(git(['log', '-1', '--format=%B', at])) ?? [];
      // The beginning, or one that someone put there by hand.
      if (!main) break;
      records.push({ at, main, ...recordOf(at) });
    }
    const [last] = records;
    const told = new Set();
    return records.slice(0, most).map((now, i) => {
      const before = records[i + 1];
      if (!before) return { build: now.at.slice(0, 7), changes: [] };
      const merges = git(['log', '--first-parent', '--format=%H', `${before.main}..${now.main}`]).split('\n').filter(Boolean);
      const has = (list, e) => list.some((o) => o.branch === e.branch);
      const brought = [
        ...now.on
          .filter((e) => !before.on.some((b) => b.branch === e.branch && b.sha === e.sha) && last.on.some((o) => o.branch === e.branch && within(e.sha, o.sha)))
          .map((e) => ({ ...saidBy({ ...e, main: now.main }), from: e.sha })),
        ...merges.map((sha) => ({ ...saidBy({ branch: 'main', sha, main: sha }), from: sha })),
        ...before.on
          .filter((e) => !has(now.on, e) && !has(now.leftOut, e) && !has(last.on, e) && !within(e.sha, now.main))
          .map((e) => ({ by: called(git(['log', '-1', '--format=%an', now.at])), what: `Off the demo: ${saidBy({ ...e, main: before.main }).what}`, from: now.at })),
      ];
      // Pushed twice under the same words, it is said once, as the newer one.
      const news = brought.filter(({ by, what }) => !told.has(`${by}\n${what}`) && told.add(`${by}\n${what}`));
      return { build: now.at.slice(0, 7), changes: news.map(({ by, what, from }) => ({ by: by.slice(0, 80), what: what.slice(0, 200), commit: from.slice(0, 7) })) };
    });
  }

  /** For a message about a push, before anything is built. */
  const about = (branch, sha) => ({ publish: plan(branch, sha).publish, ...saidBy({ branch, sha, main: remote('main') }) });

  return { git, ask, idOf, remote, within, switchOf, recordOf, touched, plan, make, verify, saidBy, versionsUpTo, about };
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  const [, , verb, first, second] = argv;
  const demo = demoIn();
  try {
    if (verb === 'plan') console.log(JSON.stringify(demo.plan(first, second)));
    else if (verb === 'make') console.log(demo.make(JSON.parse(first)).commit);
    else if (verb === 'verify') {
      const plan = JSON.parse(first);
      const { on } = demo.verify(plan, second);
      console.log(JSON.stringify({ ...demo.saidBy(plan), on: on.map((e) => e.sha), versions: demo.versionsUpTo(second) }));
    } else if (verb === 'about') console.log(JSON.stringify(demo.about(first, second)));
    else throw new Error('Say plan, make, verify or about.');
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(e.message);
    // The workflow reads the reason from here.
    console.log(`stop=${e.code}`);
    exit(e.code === 'newer' || e.code === 'again' ? 3 : 2);
  }
}
