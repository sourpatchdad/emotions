// Sends a finished branch into main by itself: opens its pull request and asks GitHub to merge it once every check has
// passed. The check "waits" holds it back when it changes something that needs Nathan (scripts/ci/waits.mjs), whoever asked.
//
// GitHub takes that request only through GraphQL, which a Claude Code session on the web cannot reach. There the session has an
// address of its own that passes the request on. If that does not answer either, the session waits for the checks itself and then
// asks for the merge as the person it works for. GitHub holds that person to every rule of main and refuses when one is not met. It
// would let the owner past them all, so for the owner that last step is never done.
import { spawnSync } from 'node:child_process';

/** Asks GitHub as the person who is signed in, so a merge is theirs and starts what follows a merge. */
const github = (path, method = 'GET', body) => {
  const got = spawnSync('gh', ['api', path, '-X', method, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body ? JSON.stringify(body) : '' });
  if (got.status !== 0) throw new Error((got.stderr || got.error?.message || 'GitHub did not answer.').trim());
  return got.stdout ? JSON.parse(got.stdout) : null;
};

const first = (e) => e.message.split('\n')[0];
/** What main asks for, by the names of the jobs, as in its protection on GitHub. A check beyond these can fail and hold up nothing. */
const REQUIRED = ['ci', 'browser', 'container', 'attribution', 'branch-name', 'waits'];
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
 * `finish` is there when the merge is left to this session: call it now and then. It answers with a sentence once it is settled.
 */
export function intoMain({ repo, branch, sha, title, body }, ask = github) {
  let number;
  try {
    const open = openOf(repo, branch, ask) ?? ask(`repos/${repo}/pulls`, 'POST', { title, body, head: branch, base: 'main' });
    number = open.number;
    plain(repo, number, ask);
    const said = `#${number} goes into main by itself once every check has passed.`;
    if (open.auto_merge) return { said };
    try {
      const query = 'mutation($id:ID!,$sha:GitObjectID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:MERGE,expectedHeadOid:$sha}){clientMutationId}}';
      const { errors } = ask('graphql', 'POST', { query, variables: { id: open.node_id, sha } });
      if (errors?.length) throw new Error(errors.map((e) => e.message).join(' '));
      return { said };
    } catch (e) {
      try {
        if (ask(`repos/${repo}/pulls/${number}/ccr/auto_merge`, 'PUT', { merge_method: 'merge' })?.enabled) return { said };
      } catch {
        // Only a session on the web has it.
      }
      if (ask(`repos/${repo}`).permissions?.admin !== false) throw e;
      return { said: `#${number} goes into main once every check has passed. This session waits for that and merges it, so let it finish.`, finish: () => finish({ repo, number, sha }, ask) };
    }
  } catch (e) {
    return { said: number ? `#${number} is open, and will not go into main by itself: ${first(e)}` : `It is not on its way into main yet: ${first(e)}` };
  }
}

/** One look at the pull request. Merges it when GitHub says that every rule is met. `null` means not yet. */
function finish({ repo, number, sha }, ask) {
  try {
    const now = ask(`repos/${repo}/pulls/${number}`);
    if (now.merged) return `#${number} is in main.`;
    if (now.state !== 'open') return `#${number} was closed, so it does not go into main.`;
    if (now.head.sha !== sha) return `#${number} has a newer version, which this did not merge.`;
    if (now.mergeable_state === 'dirty') return `#${number} is open. It and main changed the same lines: merge origin/main into it, keep what both meant, and send it again.`;
    const { check_runs: all } = ask(`repos/${repo}/commits/${sha}/check-runs?filter=latest&per_page=100`);
    // A check that ran again is listed beside its earlier runs. The newest one counts, as it does for GitHub.
    const checks = REQUIRED.flatMap((name) => all.filter((c) => c.name === name).sort((a, b) => b.id - a.id).slice(0, 1));
    // Seen here for this very commit too, and not only believed. "unstable" is GitHub's word for: every rule is met, and a check
    // that is not required has not passed.
    const passed = checks.length === REQUIRED.length && checks.every((c) => c.conclusion === 'success');
    if (passed && ['clean', 'unstable', 'has_hooks'].includes(now.mergeable_state)) {
      ask(`repos/${repo}/pulls/${number}/merge`, 'PUT', { sha, merge_method: 'merge' });
      return `#${number} is in main.`;
    }
    const failed = checks.filter((c) => ['failure', 'timed_out', 'action_required'].includes(c.conclusion)).map((c) => c.name);
    if (failed.includes('waits')) return `#${number} is open and not in main. The check "waits" held it back, most often for something Nathan decides on, and then it waits for Nathan. The page of the check names it.`;
    return failed.length > 0 ? `#${number} is open and not in main, because this did not pass: ${failed.join(', ')}. Repair it and send it again.` : null;
  } catch {
    // GitHub was slow, or something changed since the look. The next one sees what.
    return null;
  }
}

/** Takes back what intoMain asked for. True when there was something to take back. */
export function notIntoMain({ repo, branch }, ask = github) {
  const open = openOf(repo, branch, ask);
  if (open) ask(`repos/${repo}/pulls/${open.number}`, 'PATCH', { state: 'closed' });
  return open ? open.number : null;
}
