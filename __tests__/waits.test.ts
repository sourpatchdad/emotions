import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

type File = { filename: string; previous_filename?: string };
const script = pathToFileURL(join(__dirname, '../scripts/ci/waits.mjs')).href;
// The script is a module that Node reads by itself, so all cases run in one Node.
const CASES: Record<string, [File[] | null, number]> = {
  page: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'docs/scripts/a.md' }], 2],
  script: [[{ filename: 'src/ui/Sheet.tsx' }, { filename: 'scripts/look.mjs' }], 2],
  workflow: [[{ filename: '.github/workflows/new.yml' }], 1],
  storage: [[{ filename: 'src/storage/store.ts' }], 1],
  movedAway: [[{ filename: 'src/ui/store.ts', previous_filename: 'src/storage/store.ts' }], 1],
  almost: [[{ filename: 'docs/package.json' }, { filename: 'package.json.md' }], 2],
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
  expect(said).toMatchObject({ page: [], almost: [], script: ['scripts/look.mjs'], workflow: ['.github/workflows/new.yml'], storage: ['src/storage/store.ts'], movedAway: ['src/storage/store.ts'] });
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
