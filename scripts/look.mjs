// Pictures of the app to look at while a design changes: npm run look
//
//   npm run look                    every screen
//   npm run look journal patterns   only these
//
// It builds the web app, opens it with made-up check-ins and puts one sheet for each screen in
// test-results/look: a usual phone in light and dark, and a small one in Spanish. Nothing here is committed.
// SITE_URL=http://127.0.0.1:8081 npm run look uses an app that is already running and builds nothing.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { EARLIER, NOW, earlier } from '../e2e/diary.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'test-results', 'look');
const PORT = '8097';
const url = env.SITE_URL ?? `http://127.0.0.1:${PORT}`;
const wordsIn = (lang) => {
  const folder = join(ROOT, 'src/i18n/locales', lang);
  return Object.assign({}, ...readdirSync(folder).map((f) => JSON.parse(readFileSync(join(folder, f), 'utf8'))));
};
const TEXT = { en: wordsIn('en'), es: wordsIn('es') };

/** Hard ones on purpose: five feelings, a long note, three on one day, only a note, only a sensation. No real person wrote any of these. */
const DIARY = [
  [0, 18, ['joy.grateful', 'calm.relieved'], ['body.warm-chest'], 'Mom', 'Home', 'She finally called back. We talked for almost an hour about nothing in particular, the neighbors, the new dog, the soup I keep getting wrong. It was quiet after that, the good kind.'],
  [0, 13, ['fear.overwhelmed', 'anger.frustrated', 'fear.anxious'], ['body.tight-chest', 'body.shallow-breathing'], 'Sam', 'Work', 'Three meetings, none of them mine.'],
  [0, 7, ['joy.peaceful'], ['body.slow-breathing'], '', 'Home', ''],
  [1, 22, ['sadness.lonely'], [], '', 'Home', 'Quiet house tonight.'],
  [2, 20, ['joy.playful', 'joy.excited', 'connection.loved', 'joy.grateful', 'surprise.amazed'], [], 'Lee, Ana', 'The park', 'Everybody came. Somebody brought a kite.'],
  [4, 9, [], ['body.racing-heart', 'body.restless-hands'], '', 'The train', ''],
  [5, 16, [], [], '', '', 'Nothing to name today. Rain on the skylight and a long book.'],
  [8, 6, ['disgust.uncomfortable', 'shame.embarrassed'], ['body.tight-stomach'], '', 'Work', ''],
];

const tab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
const press = (page, name) => page.getByRole('button', { name }).first().click();

/** Each screen, and how to come to it. `empty` starts with no check-ins. */
const SCREENS = {
  'check-in': { go: async () => undefined },
  journal: { go: (page, t) => tab(page, t.tabs.journal) },
  calendar: { go: async (page, t) => (await tab(page, t.tabs.journal), press(page, t.journal.calendar)) },
  entry: { go: async (page, t) => (await tab(page, t.tabs.journal), press(page, /She finally called back/)) },
  patterns: { go: (page, t) => tab(page, t.tabs.patterns) },
  settings: { go: async (page, t) => (await tab(page, t.tabs.journal), press(page, t.settings.label)) },
  'empty-journal': { empty: true, go: (page, t) => tab(page, t.tabs.journal) },
  'empty-patterns': { empty: true, go: (page, t) => tab(page, t.tabs.patterns) },
};
const PHONES = [
  { says: 'Light', size: [390, 844], scheme: 'light', lang: 'en' },
  { says: 'Dark', size: [390, 844], scheme: 'dark', lang: 'en' },
  { says: 'Small phone, in Spanish', size: [320, 568], scheme: 'light', lang: 'es' },
];

const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !(name in SCREENS));
if (unknown.length > 0) {
  console.error(`There is no screen called ${unknown.join(' or ')}. There are: ${Object.keys(SCREENS).join(', ')}.`);
  process.exit(1);
}

if (!env.SITE_URL) {
  console.log('Building the app to look at. This takes about half a minute.');
  const built = spawnSync(process.execPath, [join(ROOT, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', 'dist'], { cwd: ROOT, encoding: 'utf8' });
  if (built.status !== 0) {
    console.error(`The app does not build yet.\n\n${built.stdout}\n${built.stderr}`);
    process.exit(1);
  }
}
const server = env.SITE_URL ? null : spawn(process.execPath, [join(ROOT, 'e2e/server.mjs'), join(ROOT, 'dist'), PORT], { stdio: 'inherit' });

let browser;
try {
  // Chrome if the computer has it, or else the browser that comes with the tests.
  browser = await chromium.launch(env.CHROME_PATH ? { executablePath: env.CHROME_PATH } : { channel: 'chrome' }).catch(() => chromium.launch());
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const name of asked.length > 0 ? asked : Object.keys(SCREENS)) {
    const { go, empty } = SCREENS[name];
    const shots = await Promise.all(
      PHONES.map(async ({ says, size: [width, height], scheme, lang }) => {
        const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale: lang === 'es' ? 'es-MX' : 'en-US', reducedMotion: 'reduce', hasTouch: true });
        if (!empty) await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [EARLIER, earlier(DIARY)]);
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        await page.clock.setFixedTime(NOW);
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await go(page, TEXT[lang]);
        await page.waitForTimeout(400);
        const picture = (await page.screenshot()).toString('base64');
        await context.close();
        return `<figure>${says}<img width="${width}" src="data:image/png;base64,${picture}"></figure>`;
      }),
    );
    const page = await browser.newPage({ viewport: { width: 1170, height: 900 }, deviceScaleFactor: 1.5 });
    await page.setContent(`<style>body{margin:16px;display:flex;gap:16px;background:#8f8a81;color:#fff;font:600 15px sans-serif}figure{margin:0}img{display:block;margin-top:6px}</style>${shots.join('')}`);
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
    await page.close();
    console.log(`test-results/look/${name}.png`);
  }
} catch (e) {
  console.error(`The pictures were not taken. ${e.message}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
}
// A trial. It is closed and never merged.
