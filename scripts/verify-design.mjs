// The quick check for a change to how the app looks: npm run verify:design
// It needs no browser and changes nothing. Everything runs at once and each part says what it means.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const bin = (file) => join(ROOT, 'node_modules', file);

const CHECKS = [
  { name: 'The code fits together', bad: 'Something is misspelled, missing or used in a way it does not allow.', run: ['typescript/bin/tsc', '--noEmit', '--pretty', 'false'] },
  { name: 'The code is tidy', bad: 'A leftover, such as a name nothing uses any more.', run: ['eslint/bin/eslint.js', '.', '--max-warnings', '0'] },
  {
    name: 'Colors, type, pictures, words and wheel labels follow the design',
    bad: 'Each line below says what to use instead. If the design itself is changing, change DESIGN.md and the theme first.',
    run: ['jest/bin/jest.js', '--ci', '--silent', '--maxWorkers', String(Math.max(1, Math.floor(availableParallelism() / 2))),
      'designRules', 'theme', 'pictures', 'locales', 'wheelLabels', 'wheelScene', 'fit.test', 'timeMark', 'icons', 'EntryPainting', 'JournalScreen', 'CheckInScreen', 'PatternsScreen', 'SettingsSheet', 'EmotionWheel'],
  },
];

/** Parts of the app a visual change does not need. Changing one is allowed, and Nathan should know. */
const ASK = [
  [/^src\/(storage|features\/backup)\//, 'how check-ins are saved, copied or restored'],
  [/^src\/domain\//, 'what a check-in is, the words, or searching and filtering'],
  [/^src\/features\/sharing\//, 'what is shared'],
  [/^(app\.json|eas\.json|plugins\/|package(-lock)?\.json|Dockerfile|deploy\/|scripts\/|\.github\/)/, 'how the app is built or published'],
];

const start = (command, args) =>
  new Promise((done) => {
    const child = spawn(command, args, { cwd: ROOT });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.stderr.on('data', (d) => (text += d));
    child.on('error', (e) => done({ code: 1, text: e.message }));
    child.on('close', (code) => done({ code: code ?? 1, text }));
  });

const results = await Promise.all(
  CHECKS.map(async (check) => {
    const { code, text } = await start(process.execPath, [bin(check.run[0]), ...check.run.slice(1)]);
    console.log(`${code === 0 ? 'Pass' : 'FAIL'}  ${check.name}`);
    return { ...check, code, text };
  }),
);

const failed = results.filter((r) => r.code !== 0);
for (const { name, bad, text } of failed) {
  // A design rule says what to do in a sentence of its own. Without one, show what the tool said, from the first thing that went wrong.
  const said = [...text.matchAll(/^\s*\+\s+"(src\/.*)",$/gm)].map((m) => `- ${m[1].replaceAll('\\"', '"')}`);
  const from = Math.max(0, text.search(/^\s+●/m));
  const details = text.slice(from).trim().split('\n').slice(0, 60).join('\n');
  console.log(`\n${name}: not yet.\n${bad}\n\n${said.length > 0 ? `${said.join('\n')}\n\n` : ''}${details}`);
}

const [committed, open, fresh] = await Promise.all([
  start('git', ['diff', '--name-only', 'origin/main...HEAD']),
  start('git', ['diff', '--name-only', 'HEAD']),
  start('git', ['ls-files', '--others', '--exclude-standard']),
]);
if (committed.code !== 0) console.log('\nThis copy does not know the main branch, so only changes not committed yet were looked at for Nathan.');
const changed = [...new Set([committed, open, fresh].flatMap((r) => (r.code === 0 ? r.text.split('\n').filter(Boolean) : [])))];
const ask = ASK.map(([where, what]) => [what, changed.filter((f) => where.test(f))]).filter(([, files]) => files.length > 0);
if (ask.length > 0) {
  console.log('\nFor Nathan to look at. This branch changes more than how the app looks:');
  for (const [what, files] of ask) console.log(`- ${what}: ${files.slice(0, 5).join(', ')}${files.length > 5 ? ` and ${files.length - 5} more` : ''}`);
  console.log('Put these on a branch of their own and name them in the pull request. Some cannot be on the demo before they are in main.');
}

console.log(failed.length === 0 ? '\nThe design checks pass. Look at the screens next: npm run look' : '\nFix the parts above and run it again.');
process.exitCode = failed.length === 0 ? 0 : 1;
