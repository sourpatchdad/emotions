import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Run = { event: string; ref: string; attempt: string; repo: string; sha: string; now: number };
const { CHECKS, tested } = jest.requireActual<{ CHECKS: string[]; tested(run: Run, ask: (path: string) => unknown): { same: boolean; why: string } }>('../scripts/ci/tested.js');

const REPO = 'someone/app';
const id = (c: string) => c.repeat(40);
const [MAIN, HEAD, TRIED, TREE, OTHER] = ['a', 'b', 'c', 'd', 'e'].map(id);
const NOW = Date.parse('2026-12-31T12:00:00Z');
const RUN: Run = { event: 'push', ref: 'refs/heads/main', attempt: '1', repo: REPO, sha: MAIN, now: NOW };

const fine = () => ({
  pulls: [{ number: 7, merged_at: '2026-12-31T11:00:00Z', merge_commit_sha: MAIN, base: { ref: 'main' }, head: { sha: HEAD, repo: { full_name: REPO } as { full_name: string } | null } }],
  runs: [{ id: 1, run_number: 1, head_sha: HEAD, event: 'pull_request', path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success' as string | null, updated_at: '2026-12-31T10:00:00Z', display_title: `Tested ${TRIED} A title`, html_url: 'https://example.com/1' }],
  jobs: CHECKS.map((name) => ({ name, conclusion: 'success' })),
  trees: { [MAIN]: TREE, [TRIED]: TREE } as Record<string, string>,
});
type Records = ReturnType<typeof fine>;
const answer = (change: (r: Records) => void = () => {}, run: Partial<Run> = {}) => {
  const r = fine();
  change(r);
  const asked: string[] = [];
  const got = tested({ ...RUN, ...run }, (path: string) => {
    asked.push(path);
    if (path.endsWith('/pulls')) return r.pulls;
    if (path.includes('/ci.yml/runs')) return { workflow_runs: r.runs };
    if (path.includes('/jobs')) return { jobs: r.jobs };
    const tree = r.trees[path.split('/').at(-1)!];
    if (!tree) throw new Error('Not Found (HTTP 404)');
    return { tree: { sha: tree } };
  });
  return { ...got, asked };
};

it('is the same when the pull request passed every check on the very tree that is on main', () => {
  const { same, why, asked } = answer();
  expect(why).toContain('#7 tested exactly these files');
  expect(same).toBe(true);
  // Asked about the commit that was tested, and about this one. Not about the branch.
  expect(asked.slice(-2)).toEqual([`git/commits/${TRIED}`, `git/commits/${MAIN}`]);
});

it.each<[string, (r: Records) => void]>([
  ['main moved after the checks', (r) => void (r.trees[MAIN] = OTHER)],
  ['the tested commit cannot be read any more', (r) => void delete r.trees[TRIED]],
  ['the commit came by no pull request', (r) => void (r.pulls = [])],
  ['it is not the merge itself', (r) => void (r.pulls[0].merge_commit_sha = OTHER)],
  ['two pull requests claim it', (r) => void r.pulls.push(r.pulls[0])],
  ['it was merged into another branch', (r) => void (r.pulls[0].base.ref = 'demo')],
  ['it came from a fork', (r) => void (r.pulls[0].head.repo = { full_name: 'other/app' })],
  ['it came from a repository that is gone', (r) => void (r.pulls[0].head.repo = null)],
  ['nothing was checked', (r) => void (r.runs = [])],
  ['the checks were of an earlier commit', (r) => void (r.runs[0].head_sha = OTHER)],
  ['another workflow passed', (r) => void (r.runs[0].path = '.github/workflows/branch-name.yml')],
  ['the checks failed', (r) => void (r.runs[0].conclusion = 'failure')],
  ['the checks still run', (r) => void Object.assign(r.runs[0], { status: 'in_progress', conclusion: null })],
  ['an earlier try passed and the newest failed', (r) => void r.runs.push({ ...r.runs[0], id: 2, run_number: 2, conclusion: 'failure' })],
  ['the checks are a day old', (r) => void (r.runs[0].updated_at = '2026-12-30T11:59:00Z')],
  ['the time of the checks makes no sense', (r) => void (r.runs[0].updated_at = 'soon')],
  ['one check was skipped', (r) => void (r.jobs[1].conclusion = 'skipped')],
  ['one check is missing', (r) => void r.jobs.pop()],
  ['there is a check this does not know', (r) => void r.jobs.push({ name: 'new', conclusion: 'success' })],
  ['the run does not say what it tested', (r) => void (r.runs[0].display_title = 'A title')],
  ['only a title claims it', (r) => void (r.runs[0].display_title = `A title Tested ${TRIED}`)],
])('runs everything when %s', (_, change) => {
  const { same, why } = answer(change);
  expect(same).toBe(false);
  expect(why).toMatch(/\.$/);
});

it.each([{ event: 'workflow_dispatch' }, { ref: 'refs/heads/fix/a-thing' }, { attempt: '2' }])('runs everything for %o, and asks nothing', (run) => {
  const { same, asked } = answer(undefined, run);
  expect(same).toBe(false);
  expect(asked).toEqual([]);
});

it('runs everything when GitHub answers something else', () => {
  expect(tested(RUN, () => ({ message: 'Server Error' })).same).toBe(false);
  expect(tested(RUN, () => null).same).toBe(false);
  expect(tested(RUN, () => { throw new Error('timeout'); }).same).toBe(false);
});

describe('the workflows', () => {
  const read = (name: string) => readFileSync(join(__dirname, '../.github/workflows', name), 'utf8');
  const jobsOf = (text: string) => [...text.slice(text.indexOf('\njobs:')).matchAll(/^ {2}([\w-]+):$/gm)].map(([, name]) => name);

  it('has the checks this looks for, and names each run by the commit it tests', () => {
    expect(jobsOf(read('ci.yml'))).toEqual(CHECKS);
    expect(read('ci.yml')).toMatch(/^run-name: Tested \$\{\{ github\.sha \}\} /m);
    // A pull request always runs all of it.
    expect(read('ci.yml')).not.toMatch(/^ {4}if:/m);
  });

  it('publishes only after the checks, or when they passed on the same files', () => {
    const text = read('web-image.yml');
    expect(jobsOf(text)).toEqual(['tested', 'checks', 'image']);
    expect(text).toContain("if: ${{ !cancelled() && needs.tested.outputs.same != 'true' }}");
    const [, rule] = /needs: \[tested, checks\][\s\S]*?if: >-\n([\s\S]*?)\n {4}runs-on/.exec(text)!;
    const publishes = (checks: string, job: string, same: string, ref = 'refs/heads/main', stopped = false) =>
      new Function('cancelled', 'github', 'needs', `return ${rule.trim().replace(/^\$\{\{|\}\}$/g, '')}`)(() => stopped, { ref }, { checks: { result: checks }, tested: { result: job, outputs: { same } } });
    expect(publishes('success', 'success', 'false')).toBe(true);
    expect(publishes('success', 'failure', '')).toBe(true);
    expect(publishes('skipped', 'success', 'true')).toBe(true);
    for (const checks of ['failure', 'cancelled']) for (const same of ['true', 'false', '']) expect(publishes(checks, 'success', same)).toBe(false);
    for (const [job, same] of [['success', 'false'], ['success', ''], ['failure', 'true'], ['failure', ''], ['skipped', 'true']]) expect(publishes('skipped', job, same)).toBe(false);
    expect(publishes('success', 'success', 'false', 'refs/heads/fix/a-thing')).toBe(false);
    expect(publishes('skipped', 'success', 'true', 'refs/heads/main', true)).toBe(false);
  });
});
