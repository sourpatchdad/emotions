import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { eachWithItsOwnRepository, git, home, page, save, start, write } from './helpers/demoRepository';

type File = { filename: string; previous_filename?: string; status?: string };
const script = pathToFileURL(join(__dirname, '../scripts/ci/waits.mjs')).href;
// The script is a module that Node reads by itself, so all cases run in one Node.
const CASES: Record<string, [File[] | null, number]> = {
  page: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'docs/scripts/a.md' }], 2],
  script: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'scripts/look.mjs' }], 2],
  workflow: [[{ filename: '.github/workflows/new.yml' }], 1],
  storage: [[{ filename: 'src/storage/store.ts' }], 1],
  movedAway: [[{ filename: 'src/ui/store.ts', previous_filename: 'src/storage/store.ts' }], 1],
  almost: [[{ filename: 'docs/my-package.json' }, { filename: '__tests__/theme.test.ts' }, { filename: 'src/domain/checkInWords.ts' }, { filename: 'src/ui/storage/a.ts' }], 4],
  obeyed: [['src/package.json', 'src/ui/Package.json', 'docs/AGENTS.md', 'src/CLAUDE.md', 'src/.claude/settings.json', 'e2e/.npmrc', 'src/.babelrc', 'src/tsconfig.json', 'e2e/playwright.config.ts', 'src/node_modules/a/index.ts', '.impeccable/surfaces/.x.md'].map((filename) => ({ filename })), 11],
  kinds: [['src/ui/a.js', 'public/sw.js', 'src/a.mjs', 'src/ui/run', 'assets/a.sh', 'docs/a.ps1', '.impeccable/config.json'].map((filename) => ({ filename })), 7],
  deleted: [[{ filename: 'src/storage/where.ts', status: 'removed' }, { filename: 'scripts/ci/waits.mjs', status: 'removed' }], 2],
  movedIn: [[{ filename: 'src/storage/store.ts', previous_filename: 'src/ui/store.ts', status: 'renamed' }], 1],
  mixed: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'DESIGN.md' }, { filename: 'package.json' }], 3],
  lookalikes: [['src/storage.ts', 'src/Storage/store.ts', 'src/\u017ftorage/store.ts', 'src/features/backup.ts', 'src/settings/store.ios.ts', 'src/domain/checkIn.native.ts', 'Docs/ios-releases.md'].map((filename) => ({ filename })), 7],
  design: [['src/theme/index.ts', 'src/features/journal/JournalScreen.tsx', 'src/i18n/locales/es/journal.json', 'assets/icon.png', 'public/index.html', 'e2e/fit.spec.ts', 'docs/next-build.md', '.impeccable/design.json', 'DESIGN.md', 'CHANGELOG.md'].map((filename) => ({ filename })), 10],
  guards: [['.github/CODEOWNERS', '.github/workflows/waits.yml', 'scripts/ci/waits.mjs', 'scripts/demo/assemble.mjs', '__tests__/waits.test.ts', 'AGENTS.md', 'CLAUDE.md', '.claude/settings.json', '.mcp.json'].map((filename) => ({ filename })), 9],
  packages: [['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', '.npmrc', 'patches/a.patch', 'node_modules/a/index.js'].map((filename) => ({ filename })), 7],
  native: [['app.json', 'app.config.ts', 'eas.json', 'ios/Podfile', 'android/build.gradle', 'react-native.config.js', 'metro.config.cjs', 'babel.config.js', 'docs/ios-releases.md', '__tests__/nativeBuilds.test.ts'].map((filename) => ({ filename })), 10],
  saved: [['src/storage/sqlite/migrations.ts', 'src/features/backup/backupFile.ts', 'src/domain/checkIn.ts', 'src/settings/store.ts', '__tests__/savedForever.test.ts', '__tests__/stores.test.ts'].map((filename) => ({ filename })), 6],
  missing: [[{ filename: 'src/ui/Sheet.tsx' }], 2],
  none: [[], 0],
  nothing: [null, 1],
};
const said: Record<string, string[] | string> = JSON.parse(
  spawnSync(process.execPath, ['--input-type=module', '-e', `import { held } from '${script}';
    const out = {};
    for (const [name, [files, count]] of Object.entries(${JSON.stringify(CASES)})) try { out[name] = held(files, count); } catch (e) { out[name] = e.message; }
    console.log(JSON.stringify(out));`], { encoding: 'utf8' }).stdout,
);

it('holds back what Nathan decides, and nothing else', () => {
  expect(said).toMatchObject({ page: [], almost: [], script: ['scripts/look.mjs'], workflow: ['.github/workflows/new.yml'], storage: ['src/storage/store.ts'], movedAway: ['src/storage/store.ts'], movedIn: ['src/storage/store.ts'], mixed: ['package.json'] });
});

it('lets a design go, and holds back what watches over it, packages, phone builds and saved check-ins, known by name or not', () => {
  expect(said.design).toEqual([]);
  for (const name of ['guards', 'packages', 'native', 'saved', 'deleted', 'lookalikes', 'obeyed', 'kinds']) expect(said[name]).toEqual(CASES[name]![0]!.map((f) => f.filename).sort());
});

/** A pull request whose files are the page alone, as GitHub lists them. `really` is what the merge would change in main. */
type Trial = { heads?: string[]; bases?: string[]; mains?: string[]; really?: string[] };
const trial = (cases: Trial[]): (string[] | string)[] =>
  JSON.parse(spawnSync(process.execPath, ['--input-type=module', '-e', `import { look } from '${script}';
    const run = ({ heads = [], bases = [], mains = [], really = ['src/a.ts'] }) => {
      const ask = (path) => path.includes('/files') ? [[{ filename: 'src/a.ts' }]]
        : path.endsWith('/ref/heads/main') ? { object: { sha: mains.shift() ?? 'main' } }
        : { head: { sha: heads.shift() ?? 'one' }, base: { ref: bases.shift() ?? 'main' }, changed_files: 1 };
      try { return look({ repo: 'a/b', number: 1, sha: 'one' }, ask, (main, sha) => (sha === 'one' ? really : ['scripts/another-commit'])); } catch (e) { return e.message; }
    };
    console.log(JSON.stringify(${JSON.stringify(cases)}.map(run)));`], { encoding: 'utf8' }).stdout);

it('answers for one commit only, the newest before and after it looks', () => {
  expect(trial([{}, { heads: ['two'] }, { heads: ['one', 'two'] }])).toEqual([[], expect.stringMatching(/about one, and the pull request is at two/), expect.stringMatching(/at two/)]);
});

it('answers for main only, wherever the pull request pointed in between', () => {
  const elsewhere = expect.stringMatching(/goes into design\/other now, and this is about main/);
  expect(trial([{ bases: ['design/other'] }, { bases: ['main', 'design/other'] }])).toEqual([elsewhere, elsewhere]);
});

it('answers for the newest main only', () => {
  expect(trial([{ mains: ['main', 'later'] }, { mains: ['later', 'later'] }])).toEqual([expect.stringMatching(/^main moved on/), []]);
});

it('sees what main would really get, also when the list leaves it out', () => {
  expect(trial([{ really: ['src/a.ts', 'scripts/ci/waits.mjs'] }, { really: ['ios/Podfile'] }])).toEqual([['scripts/ci/waits.mjs'], ['ios/Podfile']]);
});

describe('works out the merge itself', () => {
  eachWithItsOwnRepository();
  /** What the merge of this branch would change in the newest main. "origin" holds it as GitHub holds a pull request. */
  const really = (branch: string, sha = git('rev-parse', branch)) => {
    git('push', '-q', 'origin', `${branch}:refs/pull/1/head`);
    // A copy with nothing but the newest commit of main, as a workflow has it.
    const copy = join(home, `copy-${Math.random()}`);
    git('clone', '-q', '--depth', '1', '--branch', 'main', pathToFileURL(join(home, 'origin')).href, copy);
    const { stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `import { difference, git } from '${script}';
      try { console.log(JSON.stringify(difference('${git('rev-parse', 'main')}', '${sha}', 1, git))); } catch (e) { console.log(JSON.stringify(e.message)); }`], { cwd: copy, encoding: 'utf8' });
    if (!stdout) throw new Error(stderr);
    return JSON.parse(stdout) as string[] | string;
  };
  const settle = (file: string, text: string) => { write(file, text); save(`Change ${file}`); };
  const onMain = (change: () => void) => { git('switch', '-q', 'main'); change(); git('push', '-q', 'origin', 'main'); };

  it('against the newest main, and not the one from when it was opened', () => {
    start('design/softer');
    settle('src/page.txt', page(0, 'ONE'));
    expect(really('design/softer')).toEqual(['src/page.txt']);
    onMain(() => settle('package.json', '{"a":1}\n'));
    expect(really('design/softer')).toEqual(['src/page.txt']);
    onMain(() => settle('src/page.txt', page(0, 'UNO')));
    expect(really('design/softer')).toMatch(/changed the same lines/);
  });

  it('and does not take a commit that is gone for a conflict', () => {
    start('design/softer');
    settle('src/page.txt', page(0, 'ONE'));
    expect(really('design/softer', '1'.repeat(40))).not.toMatch(/changed the same lines/);
    expect(typeof really('design/softer', '1'.repeat(40))).toBe('string');
  });

  it('and sees what would undo something that reached main after the branch had it', () => {
    start('chore/for-nathan');
    settle('package.json', '{"a":1}\n');
    git('switch', '-q', '-c', 'design/softer');
    settle('package.json', '{}\n');
    settle('src/page.txt', page(0, 'ONE'));
    expect(really('design/softer')).toEqual(['src/page.txt']);
    onMain(() => git('merge', '-q', '--no-ff', '-m', 'Merge chore/for-nathan', 'chore/for-nathan'));
    expect(really('design/softer')).toEqual(['package.json', 'src/page.txt']);
  });
});

it('looks at every open pull request again when main moved, and says which it could not', () => {
  const [asked, failed] = JSON.parse(spawnSync(process.execPath, ['--input-type=module', '-e', `import { again } from '${script}';
    const asked = []; console.log = () => {};
    const failed = again('a/b', (path, _, method) => {
      if (method) { asked.push([method, path]); if (path.includes('/33/')) throw new Error('no'); return null; }
      if (path.includes('/pulls?')) return [1, 2, 3, 4].map((number) => ({ number, head: { sha: 'c' + number } }));
      const n = Number(/head_sha=c(.)/.exec(path)[1]);
      return { workflow_runs: n === 4 ? [] : [{ id: n * 11, status: n === 2 ? 'in_progress' : 'completed' }, { id: 99, status: 'completed' }] };
    });
    process.stdout.write(JSON.stringify([asked, failed]));`], { encoding: 'utf8' }).stdout);
  expect(asked).toEqual([['POST', 'repos/a/b/actions/runs/11/rerun'], ['POST', 'repos/a/b/actions/runs/33/rerun']]);
  expect(failed).toEqual(['#3: no', '#4: it was never looked at']);
});

it('does not pass when GitHub names only some of the files', () => {
  for (const name of ['missing', 'none', 'nothing']) expect(said[name]).toMatch(/^GitHub named/);
});

it.each(['waits', 'waits-again'])('runs %s from main, and never checks out or runs the pull request', (name) => {
  const workflow = readFileSync(join(__dirname, `../.github/workflows/${name}.yml`), 'utf8').replace(/^\s*#.*$/gm, '');
  expect(workflow).toContain(name === 'waits' ? 'pull_request_target:' : 'push:\n    branches: [main]');
  if (name === 'waits') expect(workflow).toContain('types: [opened, edited, synchronize, reopened, ready_for_review]');
  expect(workflow.match(/^\s*ref: .*$/gm)!.map((line) => line.trim())).toEqual(['ref: main']);
  expect(workflow).not.toMatch(name === 'waits' ? /head|write|npm/ : /head|contents: write|pull-requests: write|checks|statuses|npm/);
});
