import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

type File = { mode: string; type: string; sha: string; path: string };
type Asked = { name: string; event: string; attempt: string; repo: string; tree: File[]; now: number };
const { LONG, filesFor, ran } = jest.requireActual<{
  LONG: Record<string, { proof: string }>;
  filesFor(name: string, tree: File[]): string;
  ran(run: Asked, ask: (path: string) => unknown): { same: boolean; why: string };
}>('../scripts/ci/ran.js');

const id = (c: string) => c.repeat(40);
const [HEAD, TRIED, BEFORE] = ['b', 'c', 'f'].map(id);
const NOW = Date.parse('2026-12-31T12:00:00Z');
const file = (path: string, sha = id('1')): File => ({ mode: '100644', type: 'blob', sha, path });
const APP = ['src/app/App.tsx', 'e2e/zoom.spec.ts', 'package-lock.json', '.github/workflows/ci.yml', 'deploy/nginx.conf', 'Dockerfile', 'docs/a.md', '__tests__/a.test.ts', 'scripts/demo.mjs'].map((path) => file(path));

const fine = () => ({
  run: { id: 1, path: '.github/workflows/ci.yml', event: 'pull_request', head_sha: HEAD, head_repository: { full_name: 'someone/app' } as { full_name: string } | null, created_at: '2026-12-31T10:00:00Z', display_title: `Tested ${TRIED} for #7 A title` },
  job: { name: 'browser', conclusion: 'success', run_id: 1, head_sha: HEAD, completed_at: '2026-12-31T10:10:00Z', html_url: 'https://example.com/1', steps: [{ name: LONG.browser!.proof, conclusion: 'success' }] },
  parents: [BEFORE, HEAD],
  tree: APP.map((f) => ({ ...f })),
  truncated: false,
});
type Records = ReturnType<typeof fine>;
const answer = (change: (r: Records) => void = () => {}, asked: Partial<Asked> = {}) => {
  const r = fine();
  change(r);
  let questions = 0;
  const got = ran({ name: 'browser', event: 'pull_request', attempt: '1', repo: 'someone/app', tree: APP, now: NOW, ...asked }, (path) => {
    questions += 1;
    if (path.includes('/ci.yml/runs')) return { workflow_runs: [r.run] };
    if (path.includes('/jobs')) return { jobs: [r.job] };
    if (path === `git/commits/${TRIED}`) return { parents: r.parents.map((sha) => ({ sha })), tree: { sha: id('d') } };
    if (path.startsWith(`git/trees/${id('d')}`)) return { tree: r.tree, truncated: r.truncated };
    throw new Error('Not Found (HTTP 404)');
  });
  return { ...got, questions };
};
const change = (path: string) => APP.map((f) => (f.path === path ? { ...f, sha: id('2') } : f));

it('does not repeat a check that passed on the same app, whichever pull request it was', () => {
  expect(answer()).toMatchObject({ same: true, why: expect.stringContaining('https://example.com/1') });
  expect(answer(undefined, { event: 'push' }).same).toBe(true);
});

it.each(['docs/a.md', '__tests__/a.test.ts', 'scripts/demo.mjs'])('does not mind a change to %s', (path) => {
  expect(answer(undefined, { tree: change(path) }).same).toBe(true);
});

it.each(['src/app/App.tsx', 'e2e/zoom.spec.ts', 'package-lock.json', '.github/workflows/ci.yml'])('runs when %s is another', (path) => {
  expect(answer(undefined, { tree: change(path) }).same).toBe(false);
});

it('runs when a file came, went, moved or is of another kind', () => {
  expect(answer(undefined, { tree: [...APP, file('something-new.json')] }).same).toBe(false);
  expect(answer(undefined, { tree: APP.slice(1) }).same).toBe(false);
  expect(answer(undefined, { tree: APP.map((f, i) => (i ? f : { ...f, path: 'src/app/Other.tsx' })) }).same).toBe(false);
  expect(answer(undefined, { tree: APP.map((f, i) => (i ? f : { ...f, mode: '120000' })) }).same).toBe(false);
});

it('knows what each check can see', () => {
  const seen = (name: string) => filesFor(name, APP).split('\n').map((line) => line.split(' ')[2]);
  expect(seen('browser')).toEqual(expect.arrayContaining(['src/app/App.tsx', 'e2e/zoom.spec.ts']));
  expect(seen('browser')).not.toEqual(expect.arrayContaining(['Dockerfile']));
  expect(seen('container')).toEqual(expect.arrayContaining(['src/app/App.tsx', 'Dockerfile', 'deploy/nginx.conf']));
  expect(seen('container')).not.toContain('e2e/zoom.spec.ts');
});

it.each<[string, (r: Records) => void]>([
  ['it was itself passed on', (r) => void (r.job.steps[0].conclusion = 'skipped')],
  ['the job does not say what it did', (r) => void (r.job.steps = [])],
  ['it failed', (r) => void (r.job.conclusion = 'failure')],
  ['it ended more than a day ago', (r) => void (r.job.completed_at = '2026-12-30T11:59:59Z')],
  ['it ends in the future', (r) => void (r.job.completed_at = '2027-01-01T00:00:00Z')],
  ['it belongs to another run', (r) => void (r.job.run_id = 2)],
  ['it is of another commit', (r) => void (r.job.head_sha = BEFORE)],
  ['the run names a commit of something else', (r) => void (r.parents = [BEFORE, BEFORE])],
  ['the run names a commit that was not joined to main', (r) => void (r.parents = [HEAD])],
  ['the run does not say what it tested', (r) => void (r.run.display_title = 'A title')],
  ['the run came from a fork', (r) => void (r.run.head_repository = { full_name: 'other/app' })],
  ['the run came from a repository that is gone', (r) => void (r.run.head_repository = null)],
  ['it was another workflow', (r) => void (r.run.path = '.github/workflows/other.yml')],
  ['GitHub lists only some of the files', (r) => void (r.truncated = true)],
])('runs when the one before does not count: %s', (_, make) => expect(answer(make).same).toBe(false));

it.each([{ event: 'workflow_dispatch' }, { attempt: '2' }])('runs, and asks nothing, for %o', (asked) => {
  expect(answer(undefined, asked)).toMatchObject({ same: false, questions: 0 });
});

it('runs when GitHub does not answer, or answers something else', () => {
  const ask = { name: 'browser', event: 'pull_request', attempt: '1', repo: 'someone/app', tree: APP, now: NOW };
  for (const reply of [() => null, () => ({ message: 'Server Error' }), () => { throw new Error('timeout'); }]) expect(ran(ask, reply).same).toBe(false);
});

it('is right that the app never reads what it leaves out', () => {
  const files = (at: string): string[] => readdirSync(at).flatMap((name) => { const path = join(at, name); return statSync(path).isDirectory() ? files(path) : [path]; });
  const root = join(__dirname, '..');
  const reads = ['src', 'e2e'].flatMap((folder) => files(join(root, folder))).filter((path) => /\.[jt]sx?$|\.mjs$/.test(path))
    .filter((path) => /(?:from|import|require|readFile\w*)[\s(]*['"`](\.{1,2}\/)*(docs|scripts|__tests__|__mocks__|\.impeccable|\.claude|\.github)\//.test(readFileSync(path, 'utf8')));
  expect(reads).toEqual([]);
});
