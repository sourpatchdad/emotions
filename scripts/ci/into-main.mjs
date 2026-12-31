// Merges every open pull request that is finished. Only the workflow "Into main" runs this, from main, with a token that GitHub
// holds to every rule of main. Finished means: not a draft, from this repository, every required check passed for its newest commit,
// and a new look finds nothing that waits for Nathan (waits.mjs). That look is made right before the merge, against the newest main.
import { env as around } from 'node:process';
import { difference, git, github, look } from './waits.mjs';

/** What main asks for, by the names of the jobs, as in its protection on GitHub. A check beyond these can fail and hold up nothing. */
export const REQUIRED = ['ci', 'browser', 'container', 'attribution', 'branch-name', 'waits'];
/** What a push to main would start. GitHub starts nothing by itself after a merge that a workflow made. */
export const AFTER = ['demo.yml', 'web-image.yml', 'waits-again.yml'];

/** The newest run of each required check. One that ran again is listed beside its earlier runs. */
export const newestOf = (runs) => REQUIRED.flatMap((name) => runs.filter((c) => c.name === name).sort((a, b) => b.id - a.id).slice(0, 1));

const sleep = (seconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);

/** Merges one, or says why not. */
function one(repo, number, ask, changed, pause) {
  let now = ask(`repos/${repo}/pulls/${number}`);
  // GitHub works out whether it can be merged when someone asks.
  for (let i = 0; now.mergeable_state === 'unknown' && i < 6; i++) {
    pause(3);
    now = ask(`repos/${repo}/pulls/${number}`);
  }
  const { sha } = now.head;
  if (now.state !== 'open' || now.base.ref !== 'main') return 'does not go into main';
  if (now.draft) return 'is a draft';
  if (now.head.repo?.full_name !== repo) return 'comes from another repository';
  const checks = newestOf(ask(`repos/${repo}/commits/${sha}/check-runs?filter=latest&per_page=100`).check_runs);
  const missing = REQUIRED.filter((name) => !checks.some((c) => c.name === name && c.conclusion === 'success'));
  if (missing.length > 0) return `has not passed yet: ${missing.join(', ')}`;
  // "unstable" is GitHub's word for: every rule is met, and a check that is not required has not passed.
  if (!['clean', 'unstable', 'has_hooks'].includes(now.mergeable_state)) return `cannot be merged, GitHub says: ${now.mergeable_state}`;
  const waits = look({ repo, number, sha }, ask, changed);
  if (waits.length > 0) return `waits for Nathan: ${waits.join(', ')}`;
  ask(`repos/${repo}/pulls/${number}/merge`, false, 'PUT', { sha, merge_method: 'merge' });
  return null;
}

export function mergeFinished(repo, ask, changed, pause = sleep) {
  const said = [];
  let merged = 0;
  for (const { number } of ask(`repos/${repo}/pulls?state=open&base=main&sort=created&direction=asc&per_page=100`)) {
    let why;
    try {
      why = one(repo, number, ask, changed, pause);
    } catch (e) {
      // One that GitHub refuses, or that changed since, holds up no other. Its next check brings this back.
      why = `was not merged: ${e.message.split('\n')[0]}`;
    }
    if (why === null) merged++;
    said.push(`#${number} ${why ?? 'is in main now.'}`);
  }
  if (merged > 0) for (const name of AFTER) ask(`repos/${repo}/actions/workflows/${name}/dispatches`, false, 'POST', { ref: 'main' });
  return said;
}

if (around.GITHUB_WORKFLOW === 'Into main') {
  const said = mergeFinished(around.GITHUB_REPOSITORY, github, (main, sha, number) => difference(main, sha, number, git));
  console.log(said.join('\n') || 'Nothing is open.');
}
