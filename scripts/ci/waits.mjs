// Stops a pull request that changes something Nathan decides, so it cannot go into main by itself. The check "waits" is
// required, and only Nathan can merge past it, as the owner. That is how such a pull request goes in, Nathan's own too.
//
// .github/CODEOWNERS asks for the review. GitHub does not hold a pull request back for that when no approvals are required in
// general, at least not one by the owner, so this does.
//
// waits.yml runs this from main and never from the pull request, so a branch cannot change the rule it is held to.
import { spawnSync } from 'node:child_process';
import { env as around } from 'node:process';
import { needsNathan } from '../demo/assemble.mjs';

/** What has to wait, from GitHub's list of changed files. A file that moved counts at both places. */
export function held(files, count) {
  if (!Array.isArray(files) || files.length === 0 || files.length !== count) throw new Error(`GitHub named ${files?.length ?? 'no'} of ${count} changed files.`);
  return [...new Set(files.flatMap((f) => [f.filename, f.previous_filename]).filter((name) => name && needsNathan(name)))].sort();
}

if (around.PULL_REQUEST) {
  const got = spawnSync('gh', ['api', '--paginate', '--slurp', `repos/${around.GITHUB_REPOSITORY}/pulls/${around.PULL_REQUEST}/files?per_page=100`], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (got.status !== 0) throw new Error(got.stderr || 'GitHub did not answer.');
  const files = held(JSON.parse(got.stdout).flat(), Number(around.CHANGED));
  if (files.length > 0) {
    console.log(`::error::This waits for Nathan, who merges it by hand. Nothing is wrong with it. It changes ${files.length === 1 ? 'a file' : 'files'} Nathan decides on: ${files.slice(0, 20).join(', ')}`);
    process.exit(1);
  }
  console.log('Nothing in it needs Nathan. It goes into main once the other checks have passed.');
}
