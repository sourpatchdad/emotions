// Merges every open pull request that is finished. Only the workflow "Into main" runs this, from main. Finished means: not a draft,
// from this repository, every required check passed for its newest commit, and a new look finds nothing that waits for Nathan
// (waits.mjs). That look is made right before the merge, against the newest main.
//
// It reads with the workflow's own token and merges as a GitHub App, because GitHub starts nothing after a merge by the first.
import { spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { createSign } from 'node:crypto';
import { env as around } from 'node:process';
import { difference, git, github, look } from './waits.mjs';

/** What main asks for, by the names of the jobs, as in its protection on GitHub. A check beyond these can fail and hold up nothing. */
export const REQUIRED = ['ci', 'browser', 'container', 'attribution', 'branch-name', 'waits'];
/** These take seconds. The rest take minutes, and bring this back when they end. */
const QUICK = ['attribution', 'branch-name', 'waits'];

/** The newest run of each required check. One that ran again is listed beside its earlier runs. */
export const newestOf = (runs) => REQUIRED.flatMap((name) => runs.filter((c) => c.name === name).sort((a, b) => b.id - a.id).slice(0, 1));

const sleep = (seconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);

/** Merges one, or says why not. */
function one(repo, number, ask, changed, merge, pause) {
  let now, missing;
  for (let i = 0; i < 12; i++) {
    if (i > 0) pause(5);
    now = ask(`repos/${repo}/pulls/${number}`);
    if (now.state !== 'open' || now.base.ref !== 'main') return 'does not go into main';
    if (now.draft) return 'is a draft';
    if (now.head.repo?.full_name !== repo) return 'comes from another repository';
    const checks = newestOf(ask(`repos/${repo}/commits/${now.head.sha}/check-runs?filter=latest&per_page=100`).check_runs);
    missing = REQUIRED.filter((name) => !checks.some((c) => c.name === name && c.conclusion === 'success'));
    const going = missing.every((name) => QUICK.includes(name) && !checks.find((c) => c.name === name)?.conclusion);
    // GitHub works out whether it can be merged when someone asks.
    if (!going || (missing.length === 0 && now.mergeable_state !== 'unknown')) break;
  }
  if (missing.length > 0) return `has not passed yet: ${missing.join(', ')}`;
  // "unstable" is GitHub's word for: every rule is met, and a check that is not required has not passed.
  if (!['clean', 'unstable', 'has_hooks'].includes(now.mergeable_state)) return `cannot be merged, GitHub says: ${now.mergeable_state}`;
  const { sha } = now.head;
  const waits = look({ repo, number, sha }, ask, changed);
  if (waits.length > 0) return `waits for Nathan: ${waits.join(', ')}`;
  merge(`repos/${repo}/pulls/${number}/merge`, { sha, merge_method: 'merge' });
  return null;
}

export function mergeFinished(repo, ask, changed, merge, pause = sleep) {
  return ask(`repos/${repo}/pulls?state=open&base=main&sort=created&direction=asc&per_page=100`).map(({ number }) => {
    let why;
    try {
      why = one(repo, number, ask, changed, merge, pause);
    } catch (e) {
      // One that GitHub refuses, or that changed since, holds up no other. Its next check brings this back.
      why = `was not merged: ${e.message.split('\n')[0]}`;
    }
    return `#${number} ${why ?? 'is in main now.'}`;
  });
}

/** Asks GitHub as someone else than the workflow. The key and the token go in by the surroundings and are never printed. */
const as = (token, method, path, body) => {
  const got = spawnSync('gh', ['api', '-X', method, path, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body ? JSON.stringify(body) : '', env: { ...around, APP_KEY: '', GH_TOKEN: token } });
  if (got.status !== 0) throw new Error(got.stderr || 'GitHub did not answer.');
  return JSON.parse(got.stdout);
};

/** What the App signs to say that it is itself. Good for five minutes. */
export function signed(app, key, now = Date.now()) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const seconds = Math.floor(now / 1000);
  const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: seconds - 30, exp: seconds + 300, iss: String(app) })}`;
  return `${text}.${createSign('RSA-SHA256').update(text).sign(key, 'base64url')}`;
}

/** A token for this repository alone, that can merge and nothing beyond. It ends by itself within the hour. */
function tokenOf(repo) {
  const itself = signed(around.APP, around.APP_KEY);
  const { id } = as(itself, 'GET', `repos/${repo}/installation`);
  return as(itself, 'POST', `app/installations/${id}/access_tokens`, { repositories: [repo.split('/')[1]], permissions: { contents: 'write', pull_requests: 'write' } }).token;
}

if (around.GITHUB_WORKFLOW === 'Into main') {
  const repo = around.GITHUB_REPOSITORY;
  if (!around.APP || !around.APP_KEY) {
    console.log('::error::The App that merges is not set up. docs/demo-deployments.md says how.');
    process.exit(1);
  }
  let token;
  const merge = (path, body) => as((token ??= tokenOf(repo)), 'PUT', path, body);
  const said = mergeFinished(repo, github, (main, sha, number) => difference(main, sha, number, git), merge);
  console.log(said.join('\n') || 'Nothing is open.');
}
