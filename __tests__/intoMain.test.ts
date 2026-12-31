import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// The scripts are modules that Node reads by itself, so each case runs in Node and writes down what it asked GitHub.
const SCRIPTS = join(__dirname, '..', 'scripts', 'demo').replace(/\\/g, '/');
type Asked = [path: string, method?: string, body?: Record<string, unknown>];
type Said = { said: string; finish: boolean; asked: Asked[]; looks: (string | null)[] };
const inNode = (code: string) => {
  const { stdout, stderr, status } = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  if (status !== 0) throw new Error(stderr);
  return JSON.parse(stdout);
};
/** `looks` is what GitHub says about the pull request at each later look, for a session that merges by itself. */
const send = (answers: { open?: unknown[]; graphql?: unknown; fails?: string; admin?: boolean; looks?: Record<string, unknown>[]; checks?: [string, string | null][]; refuses?: boolean }): Said =>
  inNode(`import { intoMain } from 'file:///${SCRIPTS.replace(/^\//, '')}/into-main.mjs';
    const a = ${JSON.stringify(answers)}; const asked = [];
    let look = 0;
    const { said, finish } = intoMain({ repo: 'someone/app', branch: 'design/softer', sha: 'abc', title: 'Softer', body: 'Why' }, (path, method, body) => {
      asked.push([path, method, body]);
      if (path === 'repos/someone/app') return { permissions: 'admin' in a ? { admin: a.admin } : undefined };
      if (path.endsWith('/merge')) { if (a.refuses) throw new Error('405'); return {}; }
      if (path.endsWith('/pulls/7')) return { state: 'open', head: { sha: 'abc' }, ...a.looks[look] };
      if (path.includes('/check-runs')) return { check_runs: (a.checks ?? []).map(([name, conclusion], i) => ({ id: 100 - i, name, conclusion })) };
      if (a.fails && path.includes(a.fails)) throw new Error('no route to GitHub');
      return path === 'graphql' ? (a.graphql ?? {}) : method === 'POST' ? { number: 7, node_id: 'PR_7', auto_merge: null } : (a.open ?? []);
    });
    const looks = finish ? (a.looks ?? []).map((_, i) => { look = i; return finish(); }) : [];
    console.log(JSON.stringify({ said, finish: Boolean(finish), asked, looks }));`);

it('opens a pull request and asks GitHub to merge it after the checks, with a merge commit', () => {
  const { said, asked } = send({});
  expect(said).toBe('#7 goes into main by itself once every check has passed.');
  expect(asked[1]).toEqual(['repos/someone/app/pulls', 'POST', { title: 'Softer', body: 'Why', head: 'design/softer', base: 'main' }]);
  expect(asked[2]![2]).toMatchObject({ query: expect.stringMatching(/enablePullRequestAutoMerge[\s\S]*MERGE/), variables: { id: 'PR_7', sha: 'abc' } });
  // It asks. It never merges, so it cannot go around what protects main.
  expect(JSON.stringify(asked)).not.toMatch(/\/merge"|bypass|admin/);
});

it('goes on with the one that is open', () => {
  const { asked } = send({ open: [{ number: 3, node_id: 'PR_3', auto_merge: null }] });
  expect(asked.map(([path]) => path)).toEqual([expect.stringContaining('head=someone:design/softer'), 'graphql']);
  expect(send({ open: [{ number: 3, node_id: 'PR_3', auto_merge: { merge_method: 'merge' } }] }).asked).toHaveLength(1);
});

it('says so when it will not go by itself, and never throws', () => {
  expect(send({ graphql: { errors: [{ message: 'Auto merge is not allowed' }] } }).said).toBe('#7 is open, and will not go into main by itself: Auto merge is not allowed');
  expect(send({ fails: 'pulls' }).said).toBe('It is not on its way into main yet: no route to GitHub');
});

// A Claude Code session on the web cannot reach GraphQL, and GitHub takes auto-merge no other way.
const WEB = { fails: 'graphql', admin: false };
const ALL: [string, string | null][] = ['ci', 'browser', 'container', 'attribution', 'branch-name', 'waits'].map((name) => [name, 'success']);
const merges = (asked: Asked[]) => asked.filter(([path]) => path.endsWith('/merge'));

it('waits for the checks and merges by itself where GitHub cannot be asked to', () => {
  const { said, asked, looks } = send({ ...WEB, looks: [{ mergeable_state: 'blocked' }, { mergeable_state: 'unknown' }, { mergeable_state: 'clean' }], checks: [...ALL, ['build', 'failure']] });
  expect(said).toMatch(/^#7 goes into main once every check has passed\. This session waits/);
  expect(looks).toEqual([null, null, '#7 is in main.']);
  // Only the commit that was sent, and only with a merge commit.
  expect(merges(asked)).toEqual([['repos/someone/app/pulls/7/merge', 'PUT', { sha: 'abc', merge_method: 'merge' }]]);
});

it('looks at every required check of that commit itself, whatever GitHub sums up', () => {
  for (const missing of ALL.map(([name]) => name)) {
    for (const checks of [ALL.filter(([name]) => name !== missing), [[missing, null] as [string, null], ...ALL], ALL.map(([name, how]) => [name, name === missing ? 'skipped' : how] as [string, string])]) {
      expect(merges(send({ ...WEB, looks: [{ mergeable_state: 'clean' }], checks }).asked)).toEqual([]);
    }
  }
});

it('goes by the newest run of a check, and not by one from before it was repaired', () => {
  const look = [{ mergeable_state: 'clean' }];
  // The newest comes first here, as GitHub lists them.
  expect(send({ ...WEB, looks: look, checks: [...ALL, ['attribution', 'failure']] }).looks).toEqual(['#7 is in main.']);
  expect(send({ ...WEB, looks: look, checks: [['attribution', 'failure'], ...ALL] }).looks).toEqual([expect.stringMatching(/did not pass: attribution/)]);
  expect(send({ ...WEB, looks: look, checks: [['waits', null], ...ALL] }).looks).toEqual([null]);
});

it('never merges for the owner, whom GitHub would let past every check', () => {
  for (const who of [{ admin: true }, {}]) {
    const { said, finish, asked } = send({ fails: 'graphql', looks: [{ mergeable_state: 'clean' }], checks: ALL, ...who });
    expect(said).toBe('#7 is open, and will not go into main by itself: no route to GitHub');
    expect(finish).toBe(false);
    expect(merges(asked)).toEqual([]);
  }
});

it('stops when it cannot go in, and says why', () => {
  const at = (look: Record<string, unknown>, checks: [string, string | null][] = []) => {
    const { looks, asked } = send({ ...WEB, looks: [look], checks });
    expect(merges(asked)).toEqual([]);
    return looks[0];
  };
  expect(at({ mergeable_state: 'blocked' }, [['waits', 'failure'], ['ci', 'failure']])).toMatch(/waits for Nathan/);
  expect(at({ mergeable_state: 'blocked' }, [['browser', 'failure']])).toMatch(/did not pass: browser/);
  expect(at({ mergeable_state: 'dirty' })).toMatch(/changed the same lines/);
  expect(at({ mergeable_state: 'clean', head: { sha: 'newer' } })).toMatch(/newer version/);
  expect(at({ mergeable_state: 'clean', state: 'closed' })).toMatch(/was closed/);
  expect(at({ state: 'closed', merged: true })).toBe('#7 is in main.');
});

it('says nothing is in main when GitHub refuses the merge', () => {
  expect(send({ ...WEB, refuses: true, checks: ALL, looks: [{ mergeable_state: 'clean' }] }).looks).toEqual([null]);
});

it('asks Nathan for exactly what may not reach the demo from a branch either', () => {
  const { OPEN, ANYWHERE, NEEDS_NATHAN }: Record<string, string[]> = inNode(`import { ANYWHERE, NEEDS_NATHAN, OPEN } from 'file:///${SCRIPTS.replace(/^\//, '')}/assemble.mjs'; console.log(JSON.stringify({ ANYWHERE, NEEDS_NATHAN, OPEN }));`);
  const owned = readFileSync(join(__dirname, '../.github/CODEOWNERS'), 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
  // In this order: the last line that fits a file is the one GitHub takes.
  const dot = (file: string) => file.startsWith('.');
  expect(owned).toEqual(['* @sourpatchdad', ...OPEN!.filter((f) => !dot(f)).map((f) => `/${f}`), ...ANYWHERE!.map((f) => `${f} @sourpatchdad`), ...OPEN!.filter(dot).map((f) => `/${f}`), ...NEEDS_NATHAN!.map((file) => `/${file} @sourpatchdad`)]);
  // A file that was renamed would silently stop waiting.
  const there = (file: string) => existsSync(join(__dirname, '..', file.replace(/\.\*$/, '.ts'))) || NEEDS_NATHAN!.includes(file.replace(/\.\*$/, '/'));
  for (const file of NEEDS_NATHAN!) expect([file, there(file)]).toEqual([file, true]);
});
