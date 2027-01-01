// Says when the work of a branch is in main already, so nobody goes on pushing it, and what is left when only part of it is.
//
//   npm run landed [branch]          about this branch, or about one on GitHub
//   npm run landed -- all            about every branch on GitHub
//   node scripts/landed.mjs hello    as a session of Claude Code starts (.claude/settings.json)
//   node scripts/landed.mjs push     before Claude Code runs a command. Stops a push that would bring nothing new
//   node scripts/landed.mjs pulls    on GitHub, for the open pull requests (.github/workflows/landed.yml)
//
// Work reaches main in two ways. A merge keeps its commits. Sometimes its changes are copied or joined into another branch and
// come with that one, and then Git goes on calling the first branch unmerged. So this also looks at what main would hold after a merge.
//
// As a session starts it also names each branch that is on the demo and not on its way into main. Someone's session ended too soon
// there, or never asked, and nobody else would notice.
//
// It never closes, deletes or pushes anything.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { argv, cwd, env as around, exit } from 'node:process';
import { demoIn } from './demo/assemble.mjs';

const FOLDER = around.LANDED_REPO ?? around.CLAUDE_PROJECT_DIR ?? cwd();
const run = (...args) => spawnSync('git', args, { cwd: FOLDER, encoding: 'utf8', maxBuffer: 1 << 28 });
const git = (...args) => {
  const got = run(...args);
  if (got.status !== 0) throw new Error(got.stderr || `git ${args[0]} did not answer.`);
  return got.stdout.trim();
};
const lines = (text) => text.split('\n').filter(Boolean);
const MAIN = 'refs/remotes/origin/main';

function refresh(...more) {
  // A session on the web may start with only the newest commits.
  const short = git('rev-parse', '--is-shallow-repository') === 'true' ? ['--unshallow'] : [];
  git('fetch', '--quiet', '--prune', '--no-tags', ...short, 'origin', '+refs/heads/*:refs/remotes/origin/*', ...more);
}

/** Its own commits, by who wrote them and what they say. A copy keeps both and has another id. */
const written = (range) => lines(git('log', '--no-merges', '--format=%an%x1f%s', range)).filter((c) => !/\x1f(Put this on|Take this off) the demo$/.test(c));

/**
 * How much of it main has:
 *   new    nothing yet, or no work of its own yet
 *   all    everything
 *   part   some of its commits. `left` names the files that would still change
 */
export function about(sha) {
  const main = git('rev-parse', MAIN);
  if (run('merge-base', '--is-ancestor', sha, main).status === 0) {
    // A branch that was only just started points at a commit of main itself.
    if (lines(git('rev-list', '--first-parent', main)).includes(git('rev-parse', sha))) return { state: 'new' };
    const [merge] = lines(git('rev-list', '--reverse', '--first-parent', '--ancestry-path', `${sha}..${main}`));
    const number = /#(\d+)/.exec(merge ? git('log', '-1', '--format=%s', merge) : '')?.[1];
    return { state: 'all', number };
  }
  const trial = run('merge-tree', '--write-tree', '--no-messages', '--name-only', main, sha);
  if (trial.status !== 0 && trial.status !== 1) throw new Error(trial.stderr);
  const own = written(`${main}..${sha}`);
  const clean = trial.status === 0;
  const left = lines(clean ? git('diff', '--name-only', '--no-renames', main, trial.stdout.trim()) : git('diff', '--name-only', '--no-renames', `${main}...${sha}`));
  // Nothing would change. With no work of its own either, it only switched the demo on or was only just started.
  if (left.length === 0) return { state: own.length > 0 ? 'all' : 'new' };
  const have = new Set(written(main));
  const copied = own.filter((c) => have.has(c)).length;
  // All of it came in, and main has changed the same lines since. That is main going on, and nothing the branch still has to bring.
  if (!clean && own.length > 0 && copied === own.length) return { state: 'all' };
  return copied > 0 ? { state: 'part', copied, of: own.length, left, clean } : { state: 'new' };
}

const some = (files) => (files.length > 8 ? [...files.slice(0, 8), `and ${files.length - 8} more`] : files).map((f) => `  ${f}`).join('\n');
const NEXT = 'git fetch origin && git switch -c design/NEW-NAME --no-track origin/main';

/** The same, for a person or an agent on that branch. Empty when there is nothing to say. */
function told(branch, { state, number, copied, of, left, clean }) {
  if (state === 'all') return `Everything on ${branch} is in main already${number ? `, with #${number}` : ''}. Stop pushing to it, and close its pull request if one is open. The next change starts from main:\n  ${NEXT}`;
  if (state === 'part') {
    return `Part of ${branch} is in main already: ${copied} of its ${of} commits came in with another branch. Do not send those again. This is what main does not have yet:\n${some(left)}\n${clean ? 'Go on here only for that.' : 'It and main changed some of the same lines. Merge origin/main into it first, and keep what both meant.'} Anything new starts from main:\n  ${NEXT}`;
  }
  return '';
}

/** What a pull request is told. The first line is only for this script, so it says the same thing once. */
function comment({ state, copied, of, left, clean }) {
  const mark = `<!-- landed: ${state} ${state === 'part' ? copied : ''} -->`;
  if (state === 'all') return `${mark}\n**Everything here is in \`main\` already.** It came in with another branch, so merging this would change nothing.\n\nPlease stop pushing to this branch and close this pull request. The next change starts on a new branch from \`main\`.`;
  return `${mark}\n**Part of this is in \`main\` already:** ${copied} of its ${of} commits came in with another branch. GitHub still lists them here.\n\nWhat \`main\` did not have yet when this was written:\n\n${left.map((f) => `- \`${f.replaceAll('`', '')}\``).join('\n')}\n\n${clean ? 'Go on here only for that.' : 'It and `main` changed some of the same lines, so merge `main` into it first.'} Anything new starts on a new branch from \`main\`.`;
}

const github = (path, method = 'GET', body) => {
  const got = spawnSync('gh', ['api', path, '-X', method, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body ? JSON.stringify(body) : '', maxBuffer: 1 << 28 });
  if (got.status !== 0) throw new Error(got.stderr || 'GitHub did not answer.');
  return JSON.parse(got.stdout);
};

/** Tells each open pull request once, and again only when the answer is another one. Nothing of a pull request runs. */
export function pulls(repo, ask = github) {
  const failed = [];
  for (const { number, head } of ask(`repos/${repo}/pulls?state=open&base=main&per_page=100`)) {
    try {
      refresh(`+refs/pull/${number}/head:refs/landed/${number}`);
      const found = about(head.sha);
      if (found.state === 'new') {
        console.log(`#${number} is new work.`);
        continue;
      }
      const body = comment(found);
      const said = ask(`repos/${repo}/issues/${number}/comments?per_page=100`).filter((c) => c.user.login === 'github-actions[bot]' && c.body.startsWith('<!-- landed:')).at(-1);
      if (said?.body.split('\n')[0] === body.split('\n')[0]) console.log(`#${number} was told already.`);
      else {
        ask(`repos/${repo}/issues/${number}/comments`, 'POST', { body });
        console.log(`#${number} was told: ${found.state} of it is in main.`);
      }
    } catch (e) {
      failed.push(`#${number}: ${e.message.split('\n')[0]}`);
    }
  }
  return failed;
}

/** What is on the demo, not in main, and has no open pull request to bring it there. */
export function waiting(repo, ask = github) {
  const main = git('rev-parse', MAIN);
  const { switchOf } = demoIn(FOLDER);
  const branches = lines(git('for-each-ref', '--format=%(refname:lstrip=3)', 'refs/remotes/origin')).filter((b) => !['HEAD', 'main', 'demo'].includes(b));
  const on = branches.filter((b) => {
    const sha = git('rev-parse', `refs/remotes/origin/${b}`);
    return switchOf(main, sha) === 'on' && about(sha).state !== 'all';
  });
  if (on.length === 0) return [];
  const open = new Set(ask(`repos/${repo}/pulls?state=open&base=main&per_page=100`).map(({ head }) => head.ref));
  return on.filter((b) => !open.has(b));
}

/** A command that sends a branch to GitHub. One that deletes a branch does not. */
const SENDS = /(?:^|[;&|(\s])git\s+(?:-\S+\s+(?:[^\s-]\S*\s+)??)*push\b(?![^;&|]*(?:--delete|\s-d\b|\s:\S))|\bnpm\s+run\s+demo\s+--\s+(?:on|try)\b/;

/**
 * The branches a command sends, as `{ branch, sha }`. `git push origin NAME` sends NAME, whichever branch is checked out. Without a
 * name it is the one that is checked out. A name this cannot read, such as a variable, is left out, and then nothing is said.
 */
function sentBy(typed) {
  // What a command writes into a file or a message is not a command, even when it names one.
  const command = typed.replace(/<<-?\s*(["']?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\n|$)/g, ' ').replace(/'[^'\n]*\s[^'\n]*'|"[^"\n]*\s[^"\n]*"/g, "''");
  // When it goes to another branch or folder first, the one that is checked out now says nothing about what it sends.
  const MOVES = /\bgit\s+(?:-\S+\s+(?:[^\s-]\S*\s+)??)*(?:switch|checkout|worktree)\b|(?:^|[;&|(\s])cd\s/;
  let elsewhere = false;
  const names = [];
  for (const part of command.split(/[;&|()\n]+/)) {
    // Only what comes before the push counts. Going to another branch after it changes nothing about what was sent.
    elsewhere ||= MOVES.test(part);
    if (!SENDS.test(part)) continue;
    // What follows the remote. An option that takes a word of its own takes it along.
    const words = /\bpush\b(.*)/.exec(part)?.[1].replace(/\s(?:-o|--push-option|--receive-pack|--exec)\s+\S+/g, ' ').replace(/\s\d*>{1,2}\s*\S*/g, ' ').split(/\s+/).map((w) => w.replace(/^["']|["']$/g, '')).filter((w) => w && !w.startsWith('-')) ?? [];
    const refs = words.slice(1).map((w) => w.replace(/^\+/, '').split(':')[0].replace(/^refs\/heads\//, ''));
    names.push(...(refs.length > 0 ? refs : /\s--(?:all|mirror|tags)\b/.test(part) ? [] : ['HEAD']).map((name) => (name !== 'HEAD' && name !== '@' ? name : elsewhere ? '' : git('branch', '--show-current'))));
  }
  return [...new Set(names)]
    .filter((branch) => branch && branch !== 'main')
    .flatMap((branch) => {
      const { status, stdout } = run('rev-parse', '--verify', '--quiet', `refs/heads/${branch}`);
      return status === 0 ? [{ branch, sha: stdout.trim() }] : [];
    });
}

/** As a session starts. Says nothing when GitHub does not answer, because then nobody knows whether a pull request is open. */
function hello(ask = github) {
  try {
    refresh();
    const left = waiting('sourpatchdad/emotions', ask);
    if (left.length > 0) console.log(`On the demo, and not on its way into main: ${left.join(', ')}. What is on the demo belongs in main too (CLAUDE.md, "Everything goes into main"). For each one: git switch NAME && git merge --ff-only origin/NAME && npm run demo -- on. Leave one only while someone is still choosing between versions of it.`);
  } catch {
    // No network, or nobody is signed in to GitHub.
  }
}

/** In a session. Whatever goes wrong here, the session goes on: this only ever adds a word. */
function inSession(word) {
  try {
    const sent = sentBy(word === 'push' ? (JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '') : 'git push');
    if (sent.length === 0) return;
    refresh();
    const found = sent.map(({ branch, sha }) => ({ branch, ...about(sha) }));
    const text = found.map((f) => told(f.branch, f)).filter(Boolean).join('\n\n');
    if (!text) return;
    if (word === 'hello') console.log(text);
    // One that is in main already would come back to life, also beside another that is new.
    else if (found.some((f) => f.state === 'all')) {
      console.error(text);
      process.exitCode = 2;
    } else console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: text } }));
  } catch {
    // No network, or no origin.
  }
}

const [word] = argv.slice(2);
if (word === 'hello' || word === 'push') {
  inSession(word);
  if (word === 'hello') hello();
}
else if (word === 'pulls') {
  const failed = pulls(around.GITHUB_REPOSITORY);
  if (failed.length > 0) {
    console.log(`::error::Not looked at: ${failed.join('. ')}`);
    exit(1);
  }
} else {
  refresh();
  const branches = word === 'all' ? lines(git('for-each-ref', '--format=%(refname:lstrip=3)', 'refs/remotes/origin')).filter((b) => !['HEAD', 'main', 'demo'].includes(b)) : [word ?? git('branch', '--show-current')];
  for (const branch of branches) {
    const sha = word ? `refs/remotes/origin/${branch}` : 'HEAD';
    if (run('rev-parse', '--verify', '--quiet', sha).status !== 0) console.log(`There is no branch called ${branch} on GitHub. If its work is in main, GitHub deleted it, and nobody needs to push it again.`);
    else console.log(told(branch, about(sha)) || `${branch} has work that main does not have, or has none yet.`);
  }
}
