import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { at, eachWithItsOwnRepository, experiment, git, page, plan, publish, push, run, save, start, write } from './helpers/demoRepository';

eachWithItsOwnRepository();

it('leaves the demo alone for a branch that never asked to be on it', () => {
  start('design/quiet');
  write('src/page.txt', page(0, 'ONE'));
  save('Try a louder one');
  push('design/quiet');
  expect(plan('design/quiet').publish).toBe(false);
});

it('puts an experiment on the demo, and says who made it and what it is', () => {
  const sha = experiment('design/louder', 0, 'ONE');
  const { out, said } = publish('design/louder');
  expect(at(out)).toMatch(/^ONE\ntwo/);
  expect(git('log', '-1', '--format=%an', out)).toBe('Ana');
  expect(JSON.parse(said)).toEqual({ by: 'Ana', what: 'Say ONE', on: [sha], versions: [{ build: out.slice(0, 7), changes: [] }] });
  expect(at('origin/main')).toMatch(/^one/);
});

it('shows two experiments together, and takes one off without the other', () => {
  experiment('design/first', 0, 'ONE');
  publish('design/first');
  experiment('design/last', 8, 'NINE', 'Sam');
  expect(at(publish('design/last').out)).toMatch(/^ONE[\s\S]*NINE$/);
  git('switch', '-q', 'design/first');
  save('Take this off the demo', 'off');
  push('design/first');
  expect(at(publish('design/first').out)).toMatch(/^one[\s\S]*NINE$/);
  // Its work is still on its branch, and it can go back on.
  save('Put this on the demo', 'on');
  push('design/first');
  const again = publish('design/first');
  expect(at(again.out)).toMatch(/^ONE[\s\S]*NINE$/);
  expect(JSON.parse(again.said).what).toBe('Say ONE');
});

it('takes one experiment into the app, and keeps the other on the demo', () => {
  experiment('design/first', 0, 'ONE');
  publish('design/first');
  experiment('design/last', 8, 'NINE');
  publish('design/last');
  git('switch', '-q', 'main');
  git('merge', '-q', '--no-ff', '-m', 'Merge design/last', 'design/last');
  push('main');
  git('push', '-q', 'origin', ':design/last');
  git('fetch', '-q', '--prune', 'origin');
  expect(at('origin/main')).toMatch(/^one[\s\S]*NINE$/);
  const { out } = publish('main');
  expect(at(out)).toMatch(/^ONE[\s\S]*NINE$/);
  expect(git('log', '-1', '--format=%B', out)).toMatch(/1 experiment\n[\s\S]*Experiment: design\/first/);
});

it('says which experiment is in the way of a new one, and changes nothing', () => {
  experiment('design/first', 4, 'FIVE');
  const before = publish('design/first').out;
  experiment('fix/same-line', 4, 'cinco');
  const { status, said, out } = publish('fix/same-line');
  expect({ status, out }).toEqual({ status: 2, out: 'stop=conflict' });
  expect(said).toMatch(/fix\/same-line and design\/first change the same places: src\/page\.txt/);
  expect(git('rev-parse', 'origin/demo')).toBe(before);
});

describe('what each version brought', () => {
  /** Every change after a build, as the server reads it, oldest first. */
  const since = (build: string, { said }: { said: string }) => {
    const { versions } = JSON.parse(said) as { versions: { build: string; changes: { by: string; what: string; commit: string }[] }[] };
    const n = versions.findIndex((v) => v.build === build.slice(0, 7));
    expect(n).toBeGreaterThanOrEqual(0);
    return versions.slice(0, n).flatMap((v) => v.changes).reverse().map((c) => `${c.by}: ${c.what} ${c.commit}`);
  };

  it('is told for each one that arrived in between, with who made it', () => {
    experiment('design/first', 0, 'ONE');
    const { out: live } = publish('design/first');
    const two = experiment('design/middle', 4, 'FIVE', 'dardar');
    publish('design/middle');
    const three = experiment('design/last', 8, 'NINE', 'Sam Smith');
    expect(since(live, publish('design/last'))).toEqual([`Darleny: Say FIVE ${two.slice(0, 7)}`, `Sam: Say NINE ${three.slice(0, 7)}`]);
  });

  it('holds a merge into main too', () => {
    experiment('design/first', 0, 'ONE');
    const { out: live } = publish('design/first');
    experiment('design/last', 8, 'NINE', 'Sam');
    publish('design/last');
    git('switch', '-q', 'main');
    write('src/other.txt', 'more\n');
    save('Say more');
    push('main');
    expect(since(live, publish('main'))).toEqual([expect.stringMatching(/^Sam: Say NINE /), expect.stringMatching(/^Sam: Say more /)]);
  });

  it('leaves out what was taken off again before anyone saw it, and still finds every version', () => {
    experiment('design/first', 0, 'ONE');
    const { out: live } = publish('design/first');
    experiment('design/brief', 4, 'FIVE');
    const { out: brief } = publish('design/brief');
    git('switch', '-q', 'design/brief');
    save('Take this off the demo', 'off');
    push('design/brief');
    const off = publish('design/brief');
    expect(since(live, off).join()).not.toMatch(/Ana: Say FIVE/);
    expect(since(brief, off)).toEqual([expect.stringMatching(/^Ana: Off the demo: Say FIVE /)]);
  });

  it('says a change pushed twice once', () => {
    experiment('design/first', 0, 'ONE');
    const { out: live } = publish('design/first');
    experiment('design/last', 8, 'NINE');
    publish('design/last');
    save('Put this on the demo', 'on');
    const newest = push('design/last');
    expect(since(live, publish('design/last'))).toEqual([`Ana: Say NINE ${newest.slice(0, 7)}`]);
  });
});

it('leaves out an experiment the app has moved past, and lets everyone else go on', () => {
  experiment('design/old', 4, 'FIVE');
  publish('design/old');
  git('switch', '-q', 'main');
  write('src/page.txt', page(4, 'cinco'));
  save('Say it in Spanish');
  push('main');
  const { out } = publish('main');
  expect(at(out)).toMatch(/cinco/);
  expect(git('log', '-1', '--format=%B', out)).toMatch(/Left-out: design\/old [0-9a-f]{40} conflict/);
  experiment('design/new', 8, 'NINE');
  expect(at(publish('design/new').out)).toMatch(/cinco[\s\S]*NINE$/);
  // Its own next push says what to do about it.
  expect(publish('design/old')).toMatchObject({ status: 2, out: 'stop=behind-main' });
});

it('keeps showing the version of an experiment that last passed, while a newer one is broken', () => {
  experiment('design/first', 0, 'ONE');
  publish('design/first');
  write('src/page.txt', page(0, 'BROKEN'));
  save('Break it');
  push('design/first'); // Its checks fail, so nothing is published.
  experiment('design/last', 8, 'NINE');
  expect(at(publish('design/last').out)).toMatch(/^ONE[\s\S]*NINE$/);
});

it('keeps what decides builds, releases and storage off the demo until it is in main', () => {
  const guarded = ['.eas/workflows/build.yml', '.github/workflows/demo.yml', 'Dockerfile', 'app.json', 'deploy/nginx.conf', 'eas.json', 'package-lock.json', 'package.json', 'scripts/demo/assemble.mjs', 'src/storage/store.ts'];
  start('feature/reach-further');
  write('src/page.txt', page(0, 'ONE'));
  guarded.forEach((file) => write(file, 'something else\n'));
  save('Change how it is built', 'on');
  push('feature/reach-further');
  const { status, out, said } = publish('feature/reach-further');
  expect({ status, out }).toEqual({ status: 2, out: 'stop=needs-nathan' });
  expect(said).toContain(`it changes: ${guarded.join(', ')}.`);
});

it('sees an older package file that a branch would bring back by the way it was merged', () => {
  const settle = (text: string, message: string) => { write('package.json', text); save(message); };
  git('branch', '-q', '--no-track', 'design/softer', 'origin/main');
  git('switch', '-q', 'main');
  settle('{"a":1}\n', 'A package');
  const then = git('rev-parse', 'HEAD');
  git('switch', '-q', 'design/softer');
  write('src/page.txt', page(0, 'ONE'));
  save('Say ONE');
  const first = git('rev-parse', 'HEAD');
  git('switch', '-q', 'main');
  git('merge', '-q', '--no-ff', '-m', 'Merge design/softer', first);
  git('push', '-q', 'origin', 'main');
  git('switch', '-q', 'design/softer');
  git('merge', '-q', '--no-ff', '--no-commit', then);
  git('checkout', '-q', first, '--', 'package.json');
  save('Merge main');
  write('src/page.txt', page(8, 'NINE'));
  save('Say NINE', 'on');
  push('design/softer');
  // Git's own list of what the branch changed does not have it.
  expect(git('diff', '--name-only', 'origin/main...design/softer')).toBe('src/page.txt');
  const made = run('make', JSON.stringify(plan('design/softer')));
  expect(made).toMatchObject({ status: 2, said: expect.stringMatching(/Nathan has to review this[\s\S]*package\.json/) });
});

it('refuses what was not made from the branches, whatever the plan says', () => {
  const sha = experiment('design/first', 0, 'ONE');
  const made = plan('design/first');
  write('eas.json', '{}\n');
  save('Not this');
  expect(run('verify', JSON.stringify(made), git('rev-parse', 'HEAD'))).toMatchObject({ status: 2, out: 'stop=refused' });
  expect(run('verify', JSON.stringify({ ...made, experiments: [] }), sha).out).toBe('stop=again');
});

it('never puts an older version over a newer one', () => {
  experiment('design/first', 0, 'ONE');
  const older = plan('design/first');
  const built = run('make', JSON.stringify(older)).out;
  write('src/page.txt', page(0, 'UNO'));
  save('Say UNO');
  push('design/first');
  expect(run('verify', JSON.stringify(older), built)).toMatchObject({ status: 3, out: 'stop=newer' });
});

it('builds again when two people publish at once, so neither is lost', () => {
  experiment('design/first', 0, 'ONE');
  experiment('design/last', 8, 'NINE', 'Sam');
  const slow = plan('design/last');
  const built = run('make', JSON.stringify(slow)).out;
  publish('design/first');
  expect(run('verify', JSON.stringify(slow), built)).toMatchObject({ status: 3, out: 'stop=again' });
  expect(at(publish('design/last').out)).toMatch(/^ONE[\s\S]*NINE$/);
});

it('only ever adds to the demo branch', () => {
  experiment('design/first', 0, 'ONE');
  const one = publish('design/first').out;
  save('Take this off the demo', 'off');
  push('design/first');
  const two = publish('design/first').out;
  expect(git('merge-base', one, two)).toBe(one);
});

it('keeps the list of experiments when someone commits on the demo branch by hand', () => {
  const sha = experiment('design/first', 0, 'ONE');
  publish('design/first');
  git('switch', '-q', '--detach', 'origin/demo');
  // The latest date Git can write. It must not keep anyone else from publishing.
  git('commit', '-q', '--allow-empty', '-m', 'By hand', '--date=@4102444800 +0000');
  git('push', '-q', 'origin', 'HEAD:refs/heads/demo');
  git('fetch', '-q', 'origin');
  expect(plan('main').experiments).toEqual([{ branch: 'design/first', sha }]);
  expect(at(publish('main').out)).toMatch(/^ONE/);
});

it('looks at every changed file, whatever letters its name has', () => {
  start('design/letters');
  write('.github/workflows/é.yml', 'on: push\n');
  save('A small thing', 'on');
  push('design/letters');
  expect(publish('design/letters')).toMatchObject({ status: 2, out: 'stop=needs-nathan' });
});

describe('the two workflows', () => {
  const read = (name: string) => readFileSync(join(__dirname, '../.github/workflows', name), 'utf8').replace(/^\s*#.*$/gm, '');

  it("run a branch's code only where it can read and nothing more", () => {
    const text = read('demo.yml');
    expect(text).toMatch(/permissions:\n {2}contents: read\n/);
    expect(text).not.toMatch(/: write|secrets\.|github\.token|pull_request_target|self-hosted/);
  });

  it("publish from main's own files, with no secret of anyone's", () => {
    const text = read('demo-publish.yml');
    expect(text.match(/ref: .*/g)).toEqual(['ref: main']);
    expect(text).not.toMatch(/secrets\.|self-hosted|npm |npx |--force/);
    // Names and titles come from a branch. In a script they would run, so they arrive as settings.
    for (const [, script] of text.matchAll(/run: \|\n((?: {10}.*\n|\n)+)/g)) expect(script).not.toContain('${{');
  });
});
