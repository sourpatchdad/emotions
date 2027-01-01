// Takes the eight screens of the store page from the app in a browser, to try a layout with. Apple wants the app itself on the
// real page, so final pictures come from an iPhone and an iPad and go in test-results/store/native (docs/store-releases.md).
//
//   npm run build:web && node scripts/store/shots/shoot.mjs [iphone|ipad] [en-US|es-MX]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, execPath } from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { LANGUAGES, SCENES, SCREENS, diary } from './scenes.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const PORT = '8096';
const only = (list) => (Object.keys(list).some((x) => argv.includes(x)) ? Object.keys(list).filter((x) => argv.includes(x)) : Object.keys(list));
const wordsIn = (lang) => {
  const folder = join(ROOT, 'src/i18n/locales', lang);
  return Object.assign({}, ...readdirSync(folder).map((f) => JSON.parse(readFileSync(join(folder, f), 'utf8'))));
};
const settings = Object.values(LANGUAGES).map((lang) => wordsIn(lang).settings);
/** The bundle writes an accent as \xe1 or \u201c. */
const escaped = (text) => text.replace(/[\u0080-\uffff]/g, (c) => (c.charCodeAt(0) < 256 ? `\\x${c.charCodeAt(0).toString(16)}` : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`));
/** A browser names itself in two sentences where a phone says "this device". The pictures are about the phone. */
const onPhone = (code) =>
  settings.reduce((all, s) => [['privacyInBrowser', 'privacyOnDevice'], ['keptInBrowser', 'keptOnDevice'], ['privacyBackups', 'privacyBackupsApple']].reduce((text, [web, phone]) => text.replaceAll(s[web], s[phone]).replaceAll(escaped(s[web]), escaped(s[phone])), all), code);

const server = spawn(execPath, [join(ROOT, 'e2e/server.mjs'), join(ROOT, 'dist'), PORT], { stdio: 'ignore' });
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());

async function take(language, device, scene) {
  const lang = LANGUAGES[language];
  const t = wordsIn(lang);
  const { width, height, scale, top, bottom } = SCREENS[device];
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: true, locale: language, colorScheme: scene.dark ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), diary(lang, scene.time));
  await context.route('**/*.js', async (route) => {
    const answer = await route.fetch();
    await route.fulfill({ response: answer, body: onPhone(await answer.text()) });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top, bottom, bottomMax: bottom } });
  await page.clock.setFixedTime(scene.time);
  await page.goto(`http://127.0.0.1:${PORT}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const settle = () => page.waitForTimeout(500);
  const app = {
    page,
    device,
    lang,
    t,
    tab: async (name) => (await page.getByRole('tab', { name, exact: true }).click(), settle()),
    press: async (name) => (await page.getByRole('button', { name }).filter({ visible: true }).first().click(), settle()),
    word: async (text) => {
      const spot = await (await page.waitForFunction((w) => {
        for (const el of document.querySelectorAll('svg text')) {
          const b = el.getBoundingClientRect();
          const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
          if ((el.textContent === w || w.startsWith(`${el.textContent} `)) && x > 0 && x < innerWidth && y > 0 && y < innerHeight - 60) return [x, y];
        }
        return null;
      }, { joy: { en: 'Joy', es: 'Alegría' }, excited: { en: 'Excited', es: 'Entusiasmo' }, heart: { en: 'Racing heart', es: 'Corazón acelerado' } }[text][lang])).jsonValue();
      await page.touchscreen.tap(...spot);
      await settle();
    },
    /** Scrolls until a heading is just out of sight: under the lower edge, or under the part an iPad's picture shows. */
    until: async (text, floor = Infinity) => {
      await page.getByText(text, { exact: true }).filter({ visible: true }).first().evaluate((el, low) => {
        let box = el.parentElement;
        while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
        box.scrollTop += el.getBoundingClientRect().top - Math.min(low ?? Infinity, box.getBoundingClientRect().bottom);
      }, floor === Infinity ? null : floor);
      await settle();
    },
    /** Scrolls a heading to just under the top bar. */
    down: async (text, from = 0.12) => {
      await page.getByText(text, { exact: true }).filter({ visible: true }).first().evaluate((el, less) => {
        el.scrollIntoView({ block: 'start' });
        for (let box = el.parentElement; box; box = box.parentElement) if (box.scrollTop > 0) { box.scrollTop -= innerHeight * less; break; }
      }, from);
      await settle();
    },
  };
  await scene.go(app);
  const shown = await page.evaluate(() => document.body.innerText);
  const web = ['privacyInBrowser', 'keptInBrowser', 'privacyBackups'].filter((key) => shown.includes(t.settings[key]));
  if (web.length > 0) throw new Error(`The picture speaks of a browser: ${web.join(', ')}`);
  const folder = join(ROOT, 'test-results/store/browser', language, device);
  mkdirSync(folder, { recursive: true });
  await page.mouse.move(0, 0);
  await page.screenshot({ path: join(folder, `${scene.file}.png`) });
  await context.close();
}

try {
  const jobs = only(LANGUAGES).flatMap((language) => only(SCREENS).flatMap((device) => SCENES.filter((s) => !argv.some((x) => /^[1-8]$/.test(x)) || argv.includes(s.file[0])).map((scene) => [language, device, scene])));
  const workers = Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [language, device, scene] = job;
      await take(language, device, scene).catch((e) => {
        console.error(`${language} ${device} ${scene.file}: ${e.message.split('\n')[0]}`);
        process.exitCode = 1;
      });
    }
  });
  await Promise.all(workers);
  console.log('test-results/store/browser');
} finally {
  await browser.close();
  server.kill();
}
