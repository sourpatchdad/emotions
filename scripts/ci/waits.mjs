// Stops a pull request that changes something Nathan decides, so it cannot go into main by itself. The check "waits" is
// required, and only Nathan can merge past it, as the owner. That is how such a pull request goes in, Nathan's own too.
//
// .github/CODEOWNERS asks for the review. GitHub does not hold a pull request back for that when no approvals are required in
// general, at least not one by the owner, so this does.
//
// waits.yml runs this from main and never from the pull request, so a branch cannot change the rule it is held to.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env as around } from 'node:process';
import { needsNathan } from '../demo/assemble.mjs';

/** What has to wait, from GitHub's list of changed files. A file that moved counts at both places. */
export function held(files, count) {
  if (!Array.isArray(files) || files.length === 0 || files.length !== count) throw new Error(`GitHub named ${files?.length ?? 'no'} of ${count} changed files.`);
  return [...new Set(files.flatMap((f) => [f.filename, f.previous_filename]).filter((name) => name && needsNathan(name)))].sort();
}

const sleep = (seconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);

/**
 * Looks twice. At the files GitHub lists for the pull request, and at what main would hold after the merge: when main was merged into
 * the branch, the list can leave something out. GitHub answers about the pull request as it is at that moment, and this is about one
 * commit, so that one has to be the newest, before and after.
 */
export function look({ repo, number, sha, count }, ask, pause = sleep) {
  const newest = () => {
    const now = ask(`repos/${repo}/pulls/${number}`);
    if (!sha || now.head.sha !== sha) throw new Error(`This run is about ${sha}, and the pull request is at ${now.head.sha} now. That one has a run of its own.`);
    return now;
  };
  let now = newest();
  // GitHub makes the merge a moment after a push.
  for (let i = 0; now.mergeable === null && i < 20; i++) {
    pause(3);
    now = newest();
  }
  if (now.mergeable === false) throw new Error('It and main changed the same lines. Merge main into it, keep what both meant, and push. This looks again then.');
  if (now.mergeable !== true) throw new Error('GitHub did not say what a merge would look like. Run this again.');
  const files = held(ask(`repos/${repo}/pulls/${number}/files?per_page=100`, true).flat(), count);

  const merge = ask(`repos/${repo}/git/commits/${now.merge_commit_sha}`);
  if (merge.parents.length !== 2 || merge.parents[1].sha !== sha) throw new Error('What GitHub merged on trial is not this commit and main. Run this again.');
  const [before, after] = [ask(`repos/${repo}/git/commits/${merge.parents[0].sha}`).tree.sha, merge.tree.sha].map((id) => {
    const { tree, truncated } = ask(`repos/${repo}/git/trees/${id}?recursive=1`);
    if (truncated !== false) throw new Error('GitHub did not name every file.');
    return new Map(tree.filter((f) => f.type !== 'tree').map((f) => [f.path, `${f.mode} ${f.sha}`]));
  });
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter((path) => before.get(path) !== after.get(path) && needsNathan(path));
  newest();
  return [...new Set([...files, ...changed])].sort();
}

if (around.PULL_REQUEST) {
  const { pull_request: about } = JSON.parse(readFileSync(around.GITHUB_EVENT_PATH, 'utf8'));
  const files = look({ repo: around.GITHUB_REPOSITORY, number: around.PULL_REQUEST, sha: about.head.sha, count: Number(around.CHANGED) }, (path, pages) => {
    const got = spawnSync('gh', ['api', ...(pages ? ['--paginate', '--slurp'] : []), path], { encoding: 'utf8', maxBuffer: 1 << 28 });
    if (got.status !== 0) throw new Error(got.stderr || 'GitHub did not answer.');
    return JSON.parse(got.stdout);
  });
  if (files.length > 0) {
    console.log(`::error::This waits for Nathan, who merges it by hand. Nothing is wrong with it. It changes ${files.length === 1 ? 'a file' : 'files'} Nathan decides on: ${files.slice(0, 20).join(', ')}`);
    process.exit(1);
  }
  console.log('Nothing in it needs Nathan. It goes into main once the other checks have passed.');
}
