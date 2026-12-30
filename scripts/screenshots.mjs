// Takes the README pictures from the app itself, with made-up check-ins on a fixed date.
//
//   npm run build:web
//   npm run screenshots
//
// It uses the Chrome on this computer. The short film of a pick also needs ffmpeg; without it
// the film is left as it was. Everything lands in docs/images.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { DIARY, EARLIER, NOW, earlier } from '../e2e/diary.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs', 'images');
const PHONE = { width: 390, height: 780 };
const NARROW = { width: 320, height: 568 };
const PORT = '8098';
const url = `http://127.0.0.1:${PORT}`;

// More days than the tests need, so the month has something to show. No real person wrote any of these.
const MONTH = [
  ...DIARY,
  [2, 13, ['joy.playful'], [], 'Sam', 'The park', ''],
  [4, 10, ['joy.excited'], ['body.energized'], 'Sam', 'Home', ''],
  [7, 12, ['surprise.amazed', 'joy.excited'], [], 'Mom', 'The park', ''],
  [10, 20, ['sadness.disappointed'], ['body.sinking-stomach'], 'Sam', 'Home', ''],
  [11, 8, ['joy.peaceful'], ['body.slow-breathing'], '', 'The park', ''],
  [13, 11, ['fear.anxious', 'surprise.confused'], [], '', 'Work', ''],
  [16, 15, ['shame.embarrassed'], ['body.warm-face'], '', 'Work', ''],
  [17, 20, ['low.exhausted'], ['body.heavy-limbs'], '', 'Home', ''],
  [18, 10, ['joy.grateful', 'sadness.lonely'], [], 'Mom', 'Home', ''],
  [20, 9, ['connection.loved'], ['body.warm-chest'], 'Sam', 'The park', ''],
];

const server = spawn(process.execPath, [join(ROOT, 'e2e/server.mjs'), join(ROOT, 'dist'), PORT], { stdio: 'inherit' });
const browser = await chromium.launch({ channel: 'chrome' });

async function open({ lang = 'en-US', scheme = 'light', still = true, scale = 2, size = PHONE } = {}) {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: scale,
    locale: lang,
    colorScheme: scheme,
    hasTouch: true,
    reducedMotion: still ? 'reduce' : 'no-preference',
  });
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [EARLIER, earlier(MONTH)]);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  if (still) await page.clock.setFixedTime(NOW);
  else await page.clock.install({ time: NOW });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  if (!still) await page.clock.runFor(1000);
  return page;
}

/** Where a word on the wheel is, so a tap lands on its wedge. */
async function wedge(page, word) {
  const at = await page.evaluate((w) => {
    for (const el of document.querySelectorAll('svg text')) {
      const b = el.getBoundingClientRect();
      const x = b.x + b.width / 2;
      const y = b.y + b.height / 2;
      if ((el.textContent === w || w.startsWith(`${el.textContent} `)) && x > 0 && x < innerWidth && y > 0 && y < innerHeight - 50) return { x, y };
    }
    return null;
  }, word);
  if (!at) throw new Error(`"${word}" is not on screen`);
  return at;
}

async function pick(page, ...words) {
  for (const word of words) {
    const { x, y } = await wedge(page, word);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(250);
  }
}

const press = async (page, role, name) => {
  await page.getByRole(role, { name }).filter({ visible: true }).first().click();
  await page.waitForTimeout(300);
};

const shots = new Map();
async function shoot(page, name) {
  await page.waitForTimeout(500);
  shots.set(name, await page.screenshot());
}

/** Phones side by side on a clear ground, so the picture sits on a light or a dark page. */
async function plate(file, names, size = PHONE) {
  const page = await browser.newPage({ viewport: { width: 1320, height: 900 }, deviceScaleFactor: 1.5 });
  const phones = names
    .map((n) => {
      const paper = n.endsWith('dark') ? '#17140f' : n === 'journal' ? '#ece7de' : '#fbfaf7';
      return `<div style="background:${paper};padding-top:22px"><img src="data:image/png;base64,${shots.get(n).toString('base64')}"></div>`;
    })
    .join('');
  await page.setContent(`<style>
    body{margin:0;background:transparent}
    main{display:inline-flex;gap:36px;padding:2px}
    div{padding-bottom:10px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 1.5px #8d887e66}
    img{display:block;width:${size.width}px}
  </style><main>${phones}</main>`);
  await page.locator('main').screenshot({ path: join(OUT, file), omitBackground: true });
  await page.close();
}

/** From the whole wheel to a saved check-in, one frame at a time. */
async function film(file) {
  if (spawnSync('ffmpeg', ['-version']).error) return console.log('No ffmpeg, so the film was left as it was.');
  const frames = mkdtempSync(join(tmpdir(), 'wheel-'));
  const page = await open({ still: false, scale: 1 });
  let n = 0;
  const roll = async (ms) => {
    for (let t = 0; t < ms; t += 40) {
      await page.clock.runFor(40);
      await page.screenshot({ path: join(frames, `${String(n++).padStart(4, '0')}.png`), clip: { x: 0, y: 0, ...PHONE } });
    }
  };
  await roll(600);
  for (const word of ['Joy', 'Grateful', 'Slow breathing']) {
    const { x, y } = await wedge(page, word);
    await page.touchscreen.tap(x, y);
    await roll(1200);
  }
  await page.getByRole('button', { name: 'Save check-in' }).tap();
  await roll(1600);
  const made = spawnSync('ffmpeg', [
    '-v', 'error', '-y', '-framerate', '25', '-i', join(frames, '%04d.png'),
    '-vf', 'split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=none', join(OUT, file),
  ]);
  rmSync(frames, { recursive: true });
  if (made.status !== 0) throw new Error(String(made.stderr));
}

try {
  mkdirSync(OUT, { recursive: true });
  let page = await open();
  await shoot(page, 'wheel');
  await press(page, 'button', "I'm not sure");
  await shoot(page, 'unsure');
  await page.context().close();

  page = await open();
  await pick(page, 'Joy');
  await shoot(page, 'family');
  await page.context().close();

  page = await open();
  await press(page, 'tab', 'Journal');
  await shoot(page, 'journal');
  await press(page, 'button', /Called Mom/);
  await shoot(page, 'entry');
  await page.context().close();

  page = await open({ lang: 'es-MX', scheme: 'dark' });
  await press(page, 'tab', 'Patrones');
  await shoot(page, 'patterns-dark');
  await page.context().close();

  page = await open({ size: NARROW });
  await pick(page, 'Joy');
  await shoot(page, 'narrow');
  // Round the hub, from the right to the left.
  await page.mouse.move(250, 330);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(250 - i * 14, 330 - Math.sin((i / 12) * Math.PI) * 24);
  await page.mouse.up();
  await shoot(page, 'narrow-turned');
  await page.context().close();

  page = await open({ size: NARROW, lang: 'es-MX', scheme: 'dark' });
  await pick(page, 'Alegría');
  await shoot(page, 'narrow-dark');
  await page.context().close();

  await plate('narrow-phone.png', ['narrow', 'narrow-turned', 'narrow-dark'], NARROW);
  await plate('check-in.png', ['wheel', 'family', 'unsure']);
  await plate('looking-back.png', ['journal', 'entry', 'patterns-dark']);
  await film('pick.gif');
} finally {
  await browser.close();
  server.kill();
}
