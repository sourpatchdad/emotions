// Stops a pull request that changes something Nathan decides, so it cannot go into main by itself. The check "waits" is
// required, and only Nathan can merge past it, as the owner. That is how such a pull request goes in, Nathan's own too.
//
// .github/CODEOWNERS asks for the review. GitHub does not hold a pull request back for that when no approvals are required in
// general, at least not one by the owner, so this does.
//
// waits.yml runs this from main and never from the pull request, so a branch cannot change the rule it is held to.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { argv, env as around } from 'node:process';
import { needsNathan } from '../demo/assemble.mjs';

/** What has to wait, from GitHub's list of changed files. A file that moved counts at both places. */
export function held(files, count) {
  if (!Array.isArray(files) || files.length === 0 || files.length !== count) throw new Error(`GitHub named ${files?.length ?? 'no'} of ${count} changed files.`);
  return [...new Set(files.flatMap((f) => [f.filename, f.previous_filename]).filter((name) => name && needsNathan(name)))].sort();
}

/**
 * What main would hold differently after the merge. Git works it out from what is stored: nothing is checked out and nothing of the
 * pull request runs. GitHub makes a trial merge too, and keeps the old one when main moves on.
 */
export function difference(main, sha, number, git) {
  // A look that is started again uses the workflow file it began with, and an older one brings no history.
  const short = git('rev-parse', '--is-shallow-repository').out.trim() === 'true';
  git('fetch', '--quiet', '--no-tags', ...(short ? ['--unshallow'] : []), 'origin', main, `refs/pull/${number}/head`);
  const done = git('merge-tree', '--write-tree', '--no-messages', '--name-only', main, sha);
  if (done.conflict) throw new Error('It and main changed the same lines. Merge main into it, keep what both meant, and push. This looks again then.');
  return git('diff', '-z', '--name-only', '--no-renames', main, done.out.trim()).out.split('\0').filter(Boolean);
}

/**
 * Looks twice. At the files GitHub lists for the pull request, and at what main would hold after the merge: when main was merged into
 * the branch, the list can leave something out. GitHub answers about the pull request as it is at that moment, and this is about one
 * commit joined to main. So that commit, that main and main as the place it goes to have to be the newest, before and after.
 */
export function look({ repo, number, sha }, ask, changed) {
  const newest = () => {
    const now = ask(`repos/${repo}/pulls/${number}`);
    if (!sha || now.head.sha !== sha) throw new Error(`This run is about ${sha}, and the pull request is at ${now.head.sha} now. That one has a run of its own.`);
    if (now.base.ref !== 'main') throw new Error(`The pull request goes into ${now.base.ref} now, and this is about main.`);
    return { ...now, main: ask(`repos/${repo}/git/ref/heads/main`).object.sha };
  };
  const now = newest();
  const files = held(ask(`repos/${repo}/pulls/${number}/files?per_page=100`, true).flat(), now.changed_files);
  const really = changed(now.main, sha, number).filter(needsNathan);
  if (newest().main !== now.main) throw new Error('main moved on in the meantime. Run this again.');
  return [...new Set([...files, ...really])].sort();
}

/** After main moved, every open pull request is looked at again, because what a merge would change may be different now. */
export function again(repo, ask) {
  const failed = [];
  const open = ask(`repos/${repo}/pulls?state=open&base=main&per_page=100`);
  for (const { number, head } of open) {
    // The newest first. One that is still going looks at the newest main itself before it ends.
    const [run] = ask(`repos/${repo}/actions/workflows/waits.yml/runs?event=pull_request_target&head_sha=${head.sha}&per_page=20`).workflow_runs;
    try {
      if (!run) throw new Error('it was never looked at');
      if (run.status === 'completed') ask(`repos/${repo}/actions/runs/${run.id}/rerun`, false, 'POST');
      console.log(`#${number} is looked at again.`);
    } catch (e) {
      failed.push(`#${number}: ${e.message.split('\n')[0]}`);
    }
  }
  return failed;
}

export const github = (path, pages, method = 'GET', body) => {
  const got = spawnSync('gh', ['api', '-X', method, ...(pages ? ['--paginate', '--slurp'] : []), ...(body ? ['--input', '-'] : []), path], { encoding: 'utf8', input: body ? JSON.stringify(body) : '', maxBuffer: 1 << 28 });
  if (got.status !== 0) throw new Error(got.stderr || 'GitHub did not answer.');
  return got.stdout ? JSON.parse(got.stdout) : null;
};

export const git = (...args) => {
  const got = spawnSync('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  // It names a tree when it could try the merge, and nothing when a commit is missing.
  const conflict = args[0] === 'merge-tree' && got.status === 1 && /^[0-9a-f]{40}/.test(got.stdout);
  if (got.status !== 0 && !conflict) throw new Error(got.stderr || 'Git did not answer.');
  return { conflict, out: got.stdout };
};

if (argv[2] === 'again') {
  const failed = again(around.GITHUB_REPOSITORY, github);
  if (failed.length > 0) {
    console.log(`::error::Not looked at again: ${failed.join('. ')}`);
    process.exit(1);
  }
} else if (around.PULL_REQUEST) {
  const { pull_request: about } = JSON.parse(readFileSync(around.GITHUB_EVENT_PATH, 'utf8'));
  const files = look({ repo: around.GITHUB_REPOSITORY, number: around.PULL_REQUEST, sha: about.head.sha }, github, (main, sha, number) => difference(main, sha, number, git));
  if (files.length > 0) {
    console.log(`::error::This waits for Nathan, who merges it by hand. Nothing is wrong with it. It changes ${files.length === 1 ? 'a file' : 'files'} Nathan decides on: ${files.slice(0, 20).join(', ')}`);
    process.exit(1);
  }
  console.log('Nothing in it needs Nathan. It goes into main once the other checks have passed.');
}
