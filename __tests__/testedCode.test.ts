import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Run = { event: string; ref: string; attempt: string; repo: string; sha: string; now: number };
const { CHECKS, tested } = jest.requireActual<{ CHECKS: string[]; tested(run: Run, ask: (path: string) => unknown): { same: boolean; why: string } }>('../scripts/ci/tested.js');

const { LONG } = jest.requireActual<{ LONG: Record<string, { proof: string }> }>('../scripts/ci/ran.js');

const REPO = 'someone/app';
const id = (c: string) => c.repeat(40);
const [MAIN, HEAD, TRIED, TREE, OTHER, BEFORE] = ['a', 'b', 'c', 'd', 'e', 'f'].map(id);
const NOW = Date.parse('2026-12-31T12:00:00Z');
const RUN: Run = { event: 'push', ref: 'refs/heads/main', attempt: '1', repo: REPO, sha: MAIN, now: NOW };

const fine = () => ({
  pulls: [{ number: 7, merged_at: '2026-12-31T11:00:00Z', merge_commit_sha: MAIN, base: { ref: 'main' }, head: { sha: HEAD, repo: { full_name: REPO } as { full_name: string } | null } }],
  runs: [{ id: 1, run_number: 1, head_sha: HEAD, event: 'pull_request', path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success' as string | null, updated_at: '2026-12-31T10:00:00Z', run_attempt: 1, display_title: `Tested ${TRIED} for #7 A title`, html_url: 'https://example.com/1' }],
  jobs: CHECKS.map((name) => ({ name, steps: name in LONG ? [{ name: LONG[name].proof, conclusion: 'success' }] : [], conclusion: 'success', run_id: 1, head_sha: HEAD, completed_at: '2026-12-31T10:00:00Z' })),
  parents: { [MAIN]: [BEFORE, HEAD], [TRIED]: [BEFORE, HEAD] } as Record<string, string[]>,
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
    const which = path.split('/').at(-1)!;
    const tree = r.trees[which];
    if (!tree) throw new Error('Not Found (HTTP 404)');
    return { tree: { sha: tree }, parents: r.parents[which].map((sha) => ({ sha })) };
  });
  return { ...got, asked };
};

/** What GitHub calls a run: the line in the workflow, read as YAML reads it, with everything filled in. */
const nameOfRun = () => {
  const line = /^run-name: (.*)$/m.exec(readFileSync(join(__dirname, '../.github/workflows/ci.yml'), 'utf8'))![1];
  const quoted = /^(['"])(.*)\1$/.exec(line);
  return (quoted ? quoted[2] : line.replace(/ #.*$/, ''))
    .replace('${{ github.sha }}', TRIED)
    .replace('${{ github.event.pull_request.number }}', '7')
    .replace('${{ github.event.pull_request.title }}', "Don't cut #9: a title");
};

it('reads the name that the workflow really gives its runs', () => {
  expect(nameOfRun()).toBe(`Tested ${TRIED} for #7 Don't cut #9: a title`);
  expect(answer((r) => void (r.runs[0].display_title = nameOfRun())).same).toBe(true);
});

it('is the same when the pull request passed every check on the very tree that is on main', () => {
  const { same, why, asked } = answer();
  expect(why).toContain('#7 tested exactly these files');
  expect(same).toBe(true);
  // Asked about the commit that was tested, and about this one. Not about the branch.
  expect(asked.slice(-2)).toEqual([`git/commits/${TRIED}`, `git/commits/${MAIN}`]);
});

// As GitHub really records it (run 52892481357, December 30, 2026): only the failed check ran again. The run has the new time,
// and the check that had passed is listed under the new try with the time it really ended.
const again = (r: Records, passed: string) => {
  Object.assign(r.runs[0], { run_attempt: 2, updated_at: '2026-12-31T11:30:00Z' });
  r.jobs.forEach((j) => (j.completed_at = j.name === 'browser' ? '2026-12-31T11:30:00Z' : passed));
};

it('takes a run whose failed check was run again, when the others are recent too', () => {
  expect(answer((r) => again(r, '2026-12-30T12:30:00Z')).same).toBe(true);
});

it('counts a whole day from the end of each check, to the minute', () => {
  const at = (time: string) => answer((r) => void (r.jobs[2].completed_at = time)).same;
  expect(at('2026-12-30T12:00:00Z')).toBe(true);
  expect(at('2026-12-30T11:59:59Z')).toBe(false);
});

it.each<[string, (r: Records) => void]>([
  ['only a failed check ran again, and the others passed two days ago', (r) => again(r, '2026-12-29T12:00:00Z')],
  ['one of them passed a day and a minute ago', (r) => again(r, '2026-12-30T11:59:00Z')],
  ['the browser tests were passed on from another run', (r) => void (r.jobs[1].steps[0].conclusion = 'skipped')],
  ['a check does not say what it did', (r) => void (r.jobs[2].steps = [])],
  ['a check has no end', (r) => void Object.assign(r.jobs[0], { completed_at: null })],
  ['a check ends in the future', (r) => void (r.jobs[0].completed_at = '2027-01-01T00:00:00Z')],
  ['the run belongs to another pull request with the same commit', (r) => void (r.runs[0].display_title = `Tested ${TRIED} for #8 A title`)],
  ['its own run passed, and a newer one for the same commit belongs to another', (r) => void r.runs.push({ ...r.runs[0], id: 2, run_number: 2, display_title: `Tested ${TRIED} for #8 A title` })],
  ['its number only begins like this one', (r) => void (r.runs[0].display_title = `Tested ${TRIED} for #77 A title`)],
  ['the name points to a commit of something else with the same files', (r) => void (r.parents[TRIED] = [BEFORE, OTHER])],
  ['the name points to the last commit alone, not joined to main', (r) => void (r.parents[TRIED] = [HEAD])],
  ['it was joined to another main', (r) => void (r.parents[TRIED] = [OTHER, HEAD])],
  ['it was merged as one new commit', (r) => void (r.parents[MAIN] = [BEFORE])],
  ['a check belongs to another run', (r) => void (r.jobs[0].run_id = 2)],
  ['a check is of another commit', (r) => void (r.jobs[0].head_sha = OTHER)],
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
  ['the time of a check makes no sense', (r) => void (r.jobs[1].completed_at = 'soon')],
  ['one check was skipped', (r) => void (r.jobs[1].conclusion = 'skipped')],
  ['one check is missing', (r) => void r.jobs.pop()],
  ['there is a check this does not know', (r) => void r.jobs.push({ ...r.jobs[0], name: 'new' })],
  ['the run does not say what it tested', (r) => void (r.runs[0].display_title = 'A title')],
  ['only a title claims it', (r) => void (r.runs[0].display_title = `A title Tested ${TRIED} for #7`)],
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
    expect(read('ci.yml')).toMatch(/^run-name: 'Tested \$\{\{ github\.sha \}\} for #\$\{\{ github\.event\.pull_request\.number \}\} /m);
    // Every job always starts. Inside one, steps are left out only when ran.js says so.
    expect(read('ci.yml')).not.toMatch(/^ {4}if:/m);
    expect([...new Set([...read('ci.yml').matchAll(/^ {8}if: (.*)$/gm)].map(([, rule]) => rule))].sort()).toEqual(['failure()', "steps.ran.outputs.same != 'true'"]);
    for (const { proof } of Object.values(LONG)) expect(read('ci.yml')).toContain(`- name: ${proof}\n        if: steps.ran.outputs.same != 'true'\n`);
  });

  it('publishes only after the checks, or when they passed on the same files', () => {
    const text = read('web-image.yml');
    expect(jobsOf(text)).toEqual(['tested', 'checks', 'image']);
    expect(text).toContain("if: ${{ !cancelled() && needs.tested.outputs.same != 'true' }}");
    const [, rule] = /needs: \[tested, checks\][\s\S]*?if: >-\n([\s\S]*?)\n {4}runs-on/.exec(text)!;
    const publishes = (checks: string, job: string, same: string, ref = 'refs/heads/main', stopped = false, event_name = 'workflow_dispatch') =>
      new Function('cancelled', 'github', 'needs', `return ${rule.trim().replace(/^\$\{\{|\}\}$/g, '')}`)(() => stopped, { ref, event_name }, { checks: { result: checks }, tested: { result: job, outputs: { same } } });
    expect(publishes('success', 'success', 'false')).toBe(true);
    expect(publishes('success', 'failure', '')).toBe(true);
    expect(publishes('skipped', 'success', 'true')).toBe(true);
    for (const checks of ['failure', 'cancelled']) for (const same of ['true', 'false', '']) expect(publishes(checks, 'success', same)).toBe(false);
    for (const [job, same] of [['success', 'false'], ['success', ''], ['failure', 'true'], ['failure', ''], ['skipped', 'true']]) expect(publishes('skipped', job, same)).toBe(false);
    expect(publishes('success', 'success', 'false', 'refs/heads/fix/a-thing')).toBe(false);
    expect(publishes('skipped', 'success', 'true', 'refs/heads/main', true)).toBe(false);
    // A merge is checked and makes no image.
    expect(publishes('success', 'success', 'false', 'refs/heads/main', false, 'push')).toBe(false);
  });
});
