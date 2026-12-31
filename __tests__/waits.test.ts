import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

type File = { filename: string; previous_filename?: string; status?: string };
const script = pathToFileURL(join(__dirname, '../scripts/ci/waits.mjs')).href;
// The script is a module that Node reads by itself, so all cases run in one Node.
const CASES: Record<string, [File[] | null, number]> = {
  page: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'docs/scripts/a.md' }], 2],
  script: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'scripts/look.mjs' }], 2],
  workflow: [[{ filename: '.github/workflows/new.yml' }], 1],
  storage: [[{ filename: 'src/storage/store.ts' }], 1],
  movedAway: [[{ filename: 'src/ui/store.ts', previous_filename: 'src/storage/store.ts' }], 1],
  almost: [[{ filename: 'docs/package.json' }, { filename: '__tests__/theme.test.ts' }, { filename: 'src/domain/checkInWords.ts' }, { filename: 'src/ui/storage/a.ts' }], 4],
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
  for (const name of ['guards', 'packages', 'native', 'saved', 'deleted', 'lookalikes']) expect(said[name]).toEqual(CASES[name]![0]!.map((f) => f.filename).sort());
});

it('answers for one commit only, the newest before and after it looks', () => {
  const out = JSON.parse(spawnSync(process.execPath, ['--input-type=module', '-e', `import { look } from '${script}';
    const run = (...heads) => { try { return look({ repo: 'a/b', number: 1, sha: 'one', count: 1 }, (path) => (path.includes('files') ? [[{ filename: 'src/a.ts' }]] : { head: { sha: heads.shift() } })); } catch (e) { return e.message; } };
    console.log(JSON.stringify([run('one', 'one'), run('two', 'two'), run('one', 'two')]));`], { encoding: 'utf8' }).stdout);
  expect(out).toEqual([[], expect.stringMatching(/about one, and the pull request is at two/), expect.stringMatching(/at two/)]);
});

it('does not pass when GitHub names only some of the files', () => {
  for (const name of ['missing', 'none', 'nothing']) expect(said[name]).toMatch(/^GitHub named/);
});

it('runs from main, and never fetches the pull request', () => {
  const workflow = readFileSync(join(__dirname, '../.github/workflows/waits.yml'), 'utf8').replace(/^\s*#.*$/gm, '');
  expect(workflow).toContain('pull_request_target:');
  expect(workflow).toContain('ref: main');
  expect(workflow).not.toMatch(/head|write|npm/);
});
