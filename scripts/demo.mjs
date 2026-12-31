// Puts a branch on the demo, takes it off, and says what is there. Claude runs this for the person it works with.
//
//   npm run demo -- on             finished: put this branch on the demo, send it into main, and wait until the demo has it.
//                                  Again when it was cut off: it goes on from there
//   npm run demo -- try            only put it on the demo, for something that is not decided yet
//   npm run demo -- off [branch]   take one off, and out of the way into main. Its work stays on its branch
//   npm run demo -- wait           go on waiting for what was pushed last
//   npm run demo -- list           what is being tried, what is on the demo, and what is waiting for the app
//
// It pushes to an ordinary branch and opens its pull request. GitHub checks it, puts it on the demo, and merges it into main
// when every check has passed and nothing in it needs Nathan (docs/demo-deployments.md). Nothing here can reach the installed app.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, env as around, exit } from 'node:process';
import { fileURLToPath } from 'node:url';
import { NAMED, Stop, demoIn } from './demo/assemble.mjs';
import { intoMain, notIntoMain } from './demo/into-main.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const REPO = 'sourpatchdad/emotions';
const SITE = around.DEMO_SITE ?? 'https://feelings-demo.nbnstack.com';
// About five to check and publish, up to five until the server looks, and some to spare.
const MINUTES = Number(around.DEMO_MINUTES ?? 14);
const demo = demoIn(around.DEMO_REPO ?? ROOT);
const { git, ask, remote, switchOf, recordOf } = demo;

const say = (text) => console.log(text);
const stop = (text, code = 1) => {
  say(text);
  exit(code);
};
const pause = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const refresh = () => {
  // A session on the web may start with only the newest commits.
  const short = ask('rev-parse', '--is-shallow-repository').stdout.trim() === 'true' ? ['--unshallow'] : [];
  const got = ask('fetch', '--quiet', '--prune', ...short, 'origin', '+refs/heads/*:refs/remotes/origin/*');
  if (got.status !== 0) stop(`GitHub did not answer, so nothing was changed.\n${got.stderr.trim()}`);
};

/** The build the demo is serving right now. `null` when this computer cannot see the demo at all. */
function live() {
  // curl and not fetch: a session on the web reaches the internet through a proxy, which Node does not look for.
  const got = spawnSync('curl', ['-fsS', '-m', '8', `${SITE}/version.json?${Date.now()}`], { encoding: 'utf8' });
  if (got.status !== 0) return null;
  // A demo from before builds had names answers with its page.
  return got.stdout.startsWith('{') ? JSON.parse(got.stdout).build : 'an earlier one';
}

/** How a workflow run for this commit ended, from GitHub. `null` when GitHub cannot be asked from here. */
function runs(sha) {
  const got = spawnSync('gh', ['api', `repos/${REPO}/actions/runs?head_sha=${sha}&per_page=30`], { encoding: 'utf8' });
  if (got.status !== 0) return null;
  return JSON.parse(got.stdout).workflow_runs.filter((r) => r.path === '.github/workflows/demo.yml');
}

/**
 * Waits until the demo holds this version of the branch, or no longer holds it, and says only what it saw. With `settled` it
 * also says what became of it in main, which can take longer than the demo does. Nothing depends on this session staying open.
 */
async function wait(branch, sha, settled) {
  // Once it is in main it is no idea of its own any more, and is on the demo with the rest of main.
  const merged = () => demo.within(sha, remote('main'));
  const wanted = merged() || switchOf(remote('main'), sha) === 'on';
  const as = (commit) => {
    if (merged()) return demo.within(remote('main'), commit);
    const { on } = recordOf(commit);
    return wanted ? on.some((e) => e.branch === branch && e.sha === sha) : !on.some((e) => e.branch === branch);
  };
  const minutes = MINUTES * (settled ? 2 : 1);
  const until = Date.now() + minutes * 60_000;
  const done = (text, code) => {
    if (!settled) stop(text, code);
    tell(text);
  };
  let told = '';
  const tell = (text) => {
    if (text !== told) say(text);
    told = text;
  };
  let seen;
  for (;;) {
    const how = settled?.();
    if (how) {
      say(how);
      settled = null;
      if (told.startsWith('LIVE')) exit(0);
    }
    refresh();
    seen = live();
    if (seen && demo.idOf(seen) && as(seen)) {
      done(wanted ? `LIVE: ${branch} is on the demo, as build ${seen.slice(0, 7)}. Checked at ${SITE}. The installed app has not changed.` : `LIVE: the demo no longer shows ${branch}, as of build ${seen.slice(0, 7)}. Its work is still on its branch.`, 0);
      if (Date.now() > until) stop('It is on the demo and not in main yet. GitHub goes on by itself. To look again: npm run demo -- on', 3);
      await pause(10);
      continue;
    }
    const published = remote('demo') && as(remote('demo'));
    const [run] = published ? [] : (runs(sha) ?? []);
    if (run?.status === 'completed' && !['success', 'cancelled'].includes(run.conclusion)) {
      const beside = recordOf(remote('demo')).on.map((e) => e.branch).filter((b) => b !== branch);
      const maybe = beside.length > 0 ? `This was checked together with ${beside.join(', ')}. If what failed is in one of those, it has to be repaired or taken off: npm run demo -- off BRANCH\n` : '';
      stop(`FAILED: the checks did not pass, so the demo is unchanged and still works.${settled ? ' Its pull request is open and not in main.' : ''}\n${maybe}What went wrong: gh api repos/${REPO}/actions/runs/${run.id}/jobs --jq '.jobs[] | select(.conclusion == "failure") | [.id, .name] | @tsv', then gh api repos/${REPO}/actions/jobs/ID/logs`, 2);
    }
    if (published && seen === null) {
      done(`PENDING: build ${remote('demo').slice(0, 7)} is published, and the server takes a new one within about five minutes. This session cannot open ${SITE}, so it cannot say that it is live. To let it, add feelings-demo.nbnstack.com to the allowed domains of this Claude Code environment, for the next session.`, 3);
    } else tell(published ? 'Published. The server takes it within about five minutes.' : 'Being checked and built.');
    if (Date.now() > until) break;
    await pause(10);
  }
  stop(`PENDING: not on the demo after ${minutes} minutes. ${seen === null ? 'This session cannot open the demo.' : 'The demo still works and shows what it showed before.'} It may still arrive: npm run demo -- wait`, 3);
}

/** Says on or off in a commit of its own, which changes no file. `finished` also sends it into main. */
async function turn(word, named, finished = false) {
  const current = git(['branch', '--show-current']);
  const branch = named ?? current;
  if (!NAMED.test(branch)) stop(`"${branch}" does not say what it changes, so it cannot be on the demo. Name it first, such as: git branch -m design/journal-colors`);
  const here = branch === current;
  if (here && git(['status', '--porcelain'])) stop('Some changes are not committed yet. Commit them first, or they would not be on the demo.');
  refresh();
  const theirs = remote(branch);
  const main = remote('main');
  if (word === 'off' && (theirs ? demo.within(theirs, main) : here && demo.within('HEAD', main))) stop(`${branch} is in main already, so there is nothing to switch off. To take it back, start a branch from main and git revert what it brought.`);
  const tip = here ? demo.idOf('HEAD') : (theirs ?? stop(`There is no branch called ${branch} on GitHub.`));
  if (here && theirs && !demo.within(theirs, tip)) stop(`${branch} has commits on GitHub that are not here. Merge origin/${branch} first, and keep what both meant.`);
  if (word === 'on' && demo.within(tip, main)) stop(`${branch} has nothing that main does not have yet.`);

  let sha = tip;
  // Asked for already, finished, and still not there: something was lost on the way. A new commit sends it again.
  const again = () => {
    // Where the demo itself cannot be seen, what was published has to do.
    const seen = live() ?? remote('demo');
    const there = seen && demo.idOf(seen) && recordOf(seen).on.some((e) => e.branch === branch && e.sha === tip);
    return tip === theirs && !there && (runs(tip) ?? []).every((r) => r.status === 'completed');
  };
  if (switchOf(main, tip) !== word || (word === 'on' && again())) {
    const message = [`-m`, word === 'on' ? 'Put this on the demo' : 'Take this off the demo', '-m', `Demo: ${word}`];
    if (here) {
      git(['commit', '--quiet', '--allow-empty', ...message]);
      sha = demo.idOf('HEAD');
    } else sha = git(['commit-tree', `${tip}^{tree}`, '-p', tip, ...message]);
  }
  try {
    demo.make(demo.plan(branch, sha));
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    stop(`NOT YET: ${e.message}\nNothing was pushed, and the demo is unchanged.`, 2);
  }
  if (sha !== theirs) {
    const pushed = ask('push', '--quiet', 'origin', `${sha}:refs/heads/${branch}`);
    if (pushed.status !== 0) stop(`GitHub did not take the push, so the demo is unchanged.\n${pushed.stderr.trim()}`);
  }
  say(`Pushed ${branch}, ${sha.slice(0, 7)}.`);
  if (finished) {
    const own = git(['log', '--reverse', '--no-merges', '--format=%s%x1f%b%x1e', `${main}..${tip}`]).split('\x1e').map((c) => c.trim().split('\x1f')).filter(([what, more]) => what && !/^Demo: (on|off)$/m.test(more ?? ''));
    const { what } = demo.saidBy({ branch, sha, main });
    const body = own.map(([title, more]) => (own.length > 1 ? `**${title}**\n\n${(more ?? '').trim()}` : (more ?? '').trim()).trim()).filter(Boolean).join('\n\n');
    const { said, settled } = intoMain({ repo: REPO, branch, sha, title: what, body });
    say(said);
    await wait(branch, sha, settled);
  } else if (word === 'off') {
    try {
      const number = notIntoMain({ repo: REPO, branch });
      if (number) say(`Closed #${number}, so it does not go into main either.`);
    } catch {
      say('GitHub could not be asked about its pull request. If it has one, it may still go into main: close it.');
    }
  }
  await wait(branch, sha);
}

function list() {
  refresh();
  const main = remote('main');
  const { on, leftOut } = recordOf(remote('demo'));
  const branches = git(['for-each-ref', '--format=%(refname:lstrip=3)', 'refs/remotes/origin']).split('\n').filter((b) => b && !['HEAD', 'main', 'demo'].includes(b));
  const open = branches.filter((b) => !demo.within(remote(b), main));
  say(open.length > 0 ? 'Not in main yet:' : 'Every branch is in main.');
  for (const branch of open) {
    const sha = remote(branch);
    const shown = on.find((e) => e.branch === branch);
    const left = leftOut.find((e) => e.branch === branch);
    const asked = switchOf(main, sha);
    const where = shown?.sha === sha ? 'on the demo'
      : asked === 'off' ? (shown ? 'being taken off the demo' : 'taken off the demo')
      : shown ? `on the demo as ${shown.sha.slice(0, 7)}, and a newer version did not get there`
      : left ? `left out of the demo: ${left.why}`
      : asked === 'on' ? 'asked for, and not on the demo' : 'never on the demo';
    const { by, what } = demo.saidBy({ branch, sha, main });
    const mine = git(['rev-list', '--count', '--no-merges', `${main}..${sha}`]);
    say(`\n${branch}: ${where}\n  ${by}, ${git(['log', '-1', '--format=%cs', sha])}, commits: ${mine}. Newest: ${what}\n  Everything it changes: git diff origin/main...origin/${branch}`);
  }
  const seen = live();
  say(`\nThe demo ${seen === null ? 'cannot be seen from here' : `is serving ${seen.length === 40 ? `build ${seen.slice(0, 7)}` : seen}`}. The newest published build is ${remote('demo')?.slice(0, 7) ?? 'not there yet'}.`);

  // The last line of the table in docs/ios-releases.md is the build people have.
  const [, number, from] = [...readFileSync(join(ROOT, 'docs/ios-releases.md'), 'utf8').matchAll(/^\| [\d.]+ \| (\d+) \| `([0-9a-f]{7,40})` \|/gm)].at(-1) ?? [];
  const base = from && demo.idOf(from);
  if (!base) return;
  const since = git(['log', '--first-parent', '--format=  %s', `${base}..${main}`]);
  say(`\nIn main, and not in the installed app until Nathan makes a build after build ${number}:\n${since || '  Nothing.'}`);
}

const [word, branch] = argv.slice(2);
if (word === 'on') await turn('on', undefined, true);
else if (word === 'try') await turn('on');
else if (word === 'off') await turn('off', branch);
else if (word === 'list') list();
else if (word === 'wait') {
  const current = branch ?? git(['branch', '--show-current']);
  refresh();
  // GitHub deletes a branch once it is in main.
  const gone = !branch && demo.within('HEAD', remote('main')) ? demo.idOf('HEAD') : null;
  await wait(current, remote(current) ?? gone ?? stop(`${current} is not on GitHub yet.`));
} else stop('Say on, try, off, wait or list. The top of scripts/demo.mjs says what each does.');
