import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// The scripts are modules that Node reads by itself, so each case runs in Node and writes down what it asked GitHub.
const SCRIPTS = join(__dirname, '..', 'scripts', 'demo').replace(/\\/g, '/');
type Asked = [path: string, method?: string, body?: Record<string, unknown>];
const inNode = (code: string) => {
  const { stdout, stderr, status } = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  if (status !== 0) throw new Error(stderr);
  return JSON.parse(stdout);
};
const send = (answers: { open?: unknown[]; graphql?: unknown; fails?: string }): { said: string; asked: Asked[] } =>
  inNode(`import { intoMain } from 'file:///${SCRIPTS.replace(/^\//, '')}/into-main.mjs';
    const a = ${JSON.stringify(answers)}; const asked = [];
    const said = intoMain({ repo: 'someone/app', branch: 'design/softer', sha: 'abc', title: 'Softer', body: 'Why' }, (path, method, body) => {
      asked.push([path, method, body]);
      if (a.fails && path.includes(a.fails)) throw new Error('no route to GitHub');
      return path === 'graphql' ? (a.graphql ?? {}) : method === 'POST' ? { number: 7, node_id: 'PR_7', auto_merge: null } : (a.open ?? []);
    });
    console.log(JSON.stringify({ said, asked }));`);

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

it('asks Nathan for exactly what may not reach the demo from a branch either', () => {
  const needs: string[] = inNode(`import { NEEDS_NATHAN } from 'file:///${SCRIPTS.replace(/^\//, '')}/assemble.mjs'; console.log(JSON.stringify(NEEDS_NATHAN));`);
  const owned = readFileSync(join(__dirname, '../.github/CODEOWNERS'), 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
  expect(owned.sort()).toEqual(needs.map((file) => `/${file} @sourpatchdad`).sort());
});
