// Sends a finished branch into main by itself: opens its pull request and asks GitHub to merge it once every check has
// passed. The check "waits" holds it back when it changes something that needs Nathan (scripts/ci/waits.mjs), whoever asked.
import { spawnSync } from 'node:child_process';

/** Asks GitHub as the person who is signed in, so a merge is theirs and starts what follows a merge. */
const github = (path, method = 'GET', body) => {
  const got = spawnSync('gh', ['api', path, '-X', method, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body ? JSON.stringify(body) : '' });
  if (got.status !== 0) throw new Error((got.stderr || got.error?.message || 'GitHub did not answer.').trim());
  return got.stdout ? JSON.parse(got.stdout) : null;
};

const openOf = (repo, branch, ask) => ask(`repos/${repo}/pulls?state=open&base=main&head=${repo.split('/')[0]}:${branch}`)[0];

/** What became of it, in a sentence. The demo does not depend on this, so it never throws. */
export function intoMain({ repo, branch, sha, title, body }, ask = github) {
  let number;
  try {
    const open = openOf(repo, branch, ask) ?? ask(`repos/${repo}/pulls`, 'POST', { title, body, head: branch, base: 'main' });
    number = open.number;
    if (open.auto_merge) return `#${number} goes into main by itself once every check has passed.`;
    const query = 'mutation($id:ID!,$sha:GitObjectID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:MERGE,expectedHeadOid:$sha}){clientMutationId}}';
    const { errors } = ask('graphql', 'POST', { query, variables: { id: open.node_id, sha } });
    if (errors?.length) throw new Error(errors.map((e) => e.message).join(' '));
    return `#${number} goes into main by itself once every check has passed.`;
  } catch (e) {
    const why = e.message.split('\n')[0];
    return number ? `#${number} is open, and will not go into main by itself: ${why}` : `It is not on its way into main yet: ${why}`;
  }
}

/** Takes back what intoMain asked for. True when there was something to take back. */
export function notIntoMain({ repo, branch }, ask = github) {
  const open = openOf(repo, branch, ask);
  if (open) ask(`repos/${repo}/pulls/${open.number}`, 'PATCH', { state: 'closed' });
  return open ? open.number : null;
}
