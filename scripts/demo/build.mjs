// Builds the web app as the demo: node scripts/demo/build.mjs COMMIT
// It is the ordinary web build that also knows which demo it is, so it can say "Demo" and offer a newer one.
// To try the mark on this computer, any commit does: node scripts/demo/build.mjs $(git rev-parse HEAD)
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, env as around, execPath, exit } from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const commit = argv[2] ?? '';
if (!/^[0-9a-f]{40}$/.test(commit)) {
  console.error('Which commit is this? Give all 40 characters.');
  exit(1);
}
const { version } = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;
const made = new Date().toISOString();
const done = spawnSync(execPath, [join(ROOT, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', 'dist'], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...around, EXPO_PUBLIC_DEMO_BUILD: `${version} ${commit} ${made}` },
});
// What the page asks for to learn whether there is a newer demo, and what the server checks before it uses this one.
if (done.status === 0) writeFileSync(join(ROOT, 'dist', 'version.json'), JSON.stringify({ build: commit, version, made }));
exit(done.status ?? 1);
