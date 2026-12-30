// Takes the README pictures from the app itself, with made-up check-ins on a fixed date.
//
//   npx expo export --platform web
//   npm install --no-save playwright-core
//   node scripts/screenshots.mjs
//
// It uses the Chrome on this computer. The short film of a pick also needs ffmpeg; without it
// the film is left as it was. Everything lands in docs/images.

import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMOTIONS } from '../src/domain/vocabulary/emotions.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.SITE ?? join(ROOT, 'dist');
const OUT = join(ROOT, 'docs', 'images');
// Another project's copy works too: PLAYWRIGHT_FROM=/path/to/project/package.json
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright-core');

const PHONE = { width: 390, height: 780 };
const NOW = new Date(2026, 9, 22, 18, 40);
const STORE = 'feelings-wheel.check-ins.v1';

// ---- Made-up check-ins ----
// [days ago, hour, feelings, who, where, note]. No real person wrote any of these.
const DIARY = [
  [0, 8, ['joy.peaceful'], '', 'Home', ''],
  [1, 9, ['fear.anxious'], 'Sam', 'Work', ''],
  [1, 19, ['joy.grateful'], 'Mom', 'Home', 'Called Mom on the walk back. She laughed about the garden.'],
  [2, 13, ['joy.playful'], 'Sam', 'Park', ''],
  [3, 20, ['sadness.lonely', 'fear.anxious'], '', 'Home', ''],
  [4, 10, ['joy.excited'], 'Sam', 'Home', ''],
  [5, 18, ['anger.frustrated'], 'Sam', 'Work', ''],
  [5, 21, ['joy.peaceful'], '', 'Home', ''],
  [7, 12, ['surprise.amazed', 'joy.excited'], 'Mom', 'Park', ''],
  [8, 9, ['joy.grateful'], 'Sam', 'Home', ''],
  [9, 17, ['anger.annoyed'], '', 'Work', ''],
  [10, 20, ['sadness.disappointed'], 'Sam', 'Home', ''],
  [11, 8, ['joy.peaceful'], '', 'Park', ''],
  [11, 13, ['joy.playful'], 'Sam', 'Park', ''],
  [11, 20, ['joy.grateful'], 'Sam', 'Home', ''],
  [13, 11, ['fear.anxious', 'surprise.confused'], '', 'Work', ''],
  [14, 19, ['joy.excited'], 'Mom', 'Home', ''],
  [16, 15, ['disgust.judgmental'], '', 'Work', ''],
  [17, 20, ['sadness.lonely'], '', 'Home', ''],
  [18, 10, ['joy.grateful', 'sadness.melancholy'], 'Mom', 'Home', ''],
  [20, 9, ['joy.playful'], 'Sam', 'Park', ''],
];

function diary() {
  const checkIns = [];
  const entries = [];
  DIARY.forEach(([days, hour, feelings, who, place, what], i) => {
    const at = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days, hour, 10);
    checkIns.push({ id: `c${i}`, created_at: at.toISOString(), direction: 'inside-out', who, what, place });
    feelings.forEach((id, n) => {
      const nuance = EMOTIONS.flatMap((e) => e.children).find((x) => x.id === id);
      if (!nuance) throw new Error(`No feeling called ${id}`);
      const symptom = nuance.symptoms[i % nuance.symptoms.length];
      entries.push({ id: `c${i}e${n}`, check_in_id: `c${i}`, position: n, core_id: id.split('.')[0], nuance_id: id, symptom_id: symptom.id });
    });
  });
  return JSON.stringify({ checkIns, entries });
}

// ---- The app, served from its web export ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png' };
if (!existsSync(join(SITE, 'index.html'))) throw new Error('Run "npx expo export --platform web" first.');
const server = createServer((req, res) => {
  const asked = join(SITE, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  const file = existsSync(asked) && statSync(asked).isFile() ? asked : join(SITE, 'index.html');
  res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: 'chrome' });

async function open({ lang = 'en-US', scheme = 'light', still = true, scale = 2 } = {}) {
  const context = await browser.newContext({
    viewport: PHONE,
    deviceScaleFactor: scale,
    locale: lang,
    colorScheme: scheme,
    hasTouch: true,
    reducedMotion: still ? 'reduce' : 'no-preference',
  });
  await context.addInitScript(([k, v]) => {
    localStorage.setItem(k, v);
    // The tutorial shows the first time each page opens, and would cover it.
    for (const page of ['checkIn', 'history', 'moments', 'share']) localStorage.setItem(`help.${page}`, '1');
  }, [STORE, diary()]);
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
      if (el.textContent === w && x > 0 && x < innerWidth && y > 0 && y < innerHeight - 50) return { x, y };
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

const shots = new Map();
async function shoot(page, name) {
  await page.waitForTimeout(500);
  shots.set(name, await page.screenshot());
}

/** Phones side by side on a clear ground, so the picture sits on a light or a dark page. */
async function plate(file, names) {
  const page = await browser.newPage({ viewport: { width: 1320, height: 900 }, deviceScaleFactor: 1.5 });
  const phones = names
    .map((n) => {
      const paper = n.endsWith('dark') ? '#17140f' : '#fbfaf7';
      // The journal page wears its color up to the top edge.
      const top = n === 'journal' ? 0 : 22;
      return `<div style="background:${paper};padding-top:${top}px"><img src="data:image/png;base64,${shots.get(n).toString('base64')}"></div>`;
    })
    .join('');
  await page.setContent(`<style>
    body{margin:0;background:transparent}
    main{display:inline-flex;gap:36px;padding:2px}
    div{padding-bottom:10px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 1.5px #8d887e66}
    img{display:block;width:${PHONE.width}px}
  </style><main>${phones}</main>`);
  await page.locator('main').screenshot({ path: join(OUT, file), omitBackground: true });
  await page.close();
}

/** One pick, from the whole wheel to a body signal, one frame at a time. */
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
  for (const word of ['Joy', 'Grateful', 'Warm chest']) {
    const { x, y } = await wedge(page, word);
    await page.touchscreen.tap(x, y);
    await roll(1200);
  }
  await roll(800);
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
  await pick(page, 'Joy');
  await shoot(page, 'zoom');
  await page.context().close();

  page = await open();
  await pick(page, 'Joy', 'Grateful', 'Warm chest', 'Anger', 'Frustrated', 'Clenched jaw');
  await page.getByRole('button', { name: 'Add the details' }).click();
  await page.waitForTimeout(300);
  const boxes = page.getByRole('textbox');
  await boxes.first().fill('Dinner ran late and I snapped about the dishes. Sam made tea and we talked it through.');
  await page.getByRole('button', { name: 'Sam' }).first().click();
  await page.getByRole('button', { name: 'Home' }).first().click();
  await page.evaluate(() => document.activeElement?.blur());
  await shoot(page, 'journal');
  await page.context().close();

  page = await open();
  await page.getByRole('tab', { name: 'History' }).click();
  await page.getByRole('tab', { name: 'Month' }).click();
  await shoot(page, 'month');
  await page.getByRole('tab', { name: 'Moments' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /^Show, / }).click();
  await page.getByRole('button', { name: 'Feeling', exact: true }).click();
  await page.getByRole('button', { name: /^Joy, / }).click();
  // Close the next line down, so the moments show.
  await page.getByRole('button', { name: /^Feeling, Any/ }).click();
  await shoot(page, 'moments');
  await page.context().close();

  page = await open({ lang: 'es-MX', scheme: 'dark' });
  await shoot(page, 'spanish-dark');
  await page.context().close();

  await plate('check-in.png', ['wheel', 'zoom', 'journal']);
  await plate('looking-back.png', ['month', 'moments', 'spanish-dark']);
  await film('pick.gif');
} finally {
  await browser.close();
  server.close();
}
