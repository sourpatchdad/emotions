// Opens the pull request of a finished branch. GitHub merges it by itself once every check has passed (.github/workflows/into-main.yml),
// the same for everyone and with no session open. The check "waits" holds it back when it changes something that needs Nathan.
// Nothing here merges.
import { spawnSync } from 'node:child_process';
import { newestOf } from '../ci/into-main.mjs';

/** Asks GitHub as the person who is signed in, so the pull request is theirs. */
const github = (path, method = 'GET', body) => {
  const got = spawnSync('gh', ['api', path, '-X', method, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body ? JSON.stringify(body) : '' });
  if (got.status !== 0) throw new Error((got.stderr || got.error?.message || 'GitHub did not answer.').trim());
  return got.stdout ? JSON.parse(got.stdout) : null;
};

const first = (e) => e.message.split('\n')[0];
const openOf = (repo, branch, ask) => ask(`repos/${repo}/pulls?state=open&base=main&head=${repo.split('/')[0]}:${branch}`)[0];

/** The line a tool puts under a description by itself. It fails the check "attribution", and then nothing goes into main. */
const FOOTER = /\s*(?:^-{3,}\s*)?^[^\p{L}\n]*Generated (?:by|with) \[?Claude Code\b[^\n]*\s*$(?![\s\S])/imu;

/** Takes that line off again, as AGENTS.md asks. Only that: any other words stay, and the check still reads them. */
function plain(repo, number, ask) {
  try {
    const { body } = ask(`repos/${repo}/pulls/${number}`);
    if (body && FOOTER.test(body)) ask(`repos/${repo}/pulls/${number}`, 'PATCH', { body: body.replace(FOOTER, '') });
  } catch {
    // The check says it, if it matters.
  }
}

/**
 * What became of it, in a sentence. The demo does not depend on this, so it never throws.
 * `settled` is one look at how it goes on: a sentence once that is clear, `null` before. Nobody has to call it.
 */
export function intoMain({ repo, branch, sha, title, body }, ask = github) {
  try {
    const open = openOf(repo, branch, ask) ?? ask(`repos/${repo}/pulls`, 'POST', { title, body, head: branch, base: 'main' });
    const { number } = open;
    plain(repo, number, ask);
    if (open.draft) return { said: `#${number} is a draft, so it stays open. Mark it as ready on GitHub, and it goes into main by itself.` };
    return { said: `#${number} goes into main by itself once every check has passed. GitHub does that, also when this session ends.`, settled: () => settled({ repo, number, sha }, ask) };
  } catch (e) {
    return { said: `It is not on its way into main yet: ${first(e)}` };
  }
}

function settled({ repo, number, sha }, ask) {
  try {
    const now = ask(`repos/${repo}/pulls/${number}`);
    if (now.merged) return `#${number} is in main.`;
    if (now.state !== 'open') return `#${number} was closed, so it does not go into main.`;
    if (now.head.sha !== sha) return `#${number} has a newer version. That one goes into main.`;
    if (now.mergeable_state === 'dirty') return `#${number} is open. It and main changed the same lines: merge origin/main into it, keep what both meant, and send it again.`;
    const { check_runs: checks } = ask(`repos/${repo}/commits/${sha}/check-runs?filter=latest&per_page=100`);
    const failed = newestOf(checks).filter((c) => ['failure', 'timed_out', 'action_required'].includes(c.conclusion)).map((c) => c.name);
    if (failed.includes('waits')) return `#${number} is open and not in main. The check "waits" held it back, most often for something Nathan decides on, and then it waits for Nathan. The page of the check names it.`;
    return failed.length > 0 ? `#${number} is open and not in main, because this did not pass: ${failed.join(', ')}. Repair it and send it again.` : null;
  } catch {
    // GitHub was slow. The next look says it.
    return null;
  }
}

/** Takes back what intoMain asked for. True when there was something to take back. */
export function notIntoMain({ repo, branch }, ask = github) {
  const open = openOf(repo, branch, ask);
  if (open) ask(`repos/${repo}/pulls/${open.number}`, 'PATCH', { state: 'closed' });
  return open ? open.number : null;
}
