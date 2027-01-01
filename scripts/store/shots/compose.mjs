// Puts the captures of the app into the pictures for the store page: a line of text, the land from the app, and the screen in a
// plain frame. The land goes on from one picture to the next, from sunrise to night. Nothing is stretched.
//
//   node scripts/store/shots/compose.mjs browser     from shoot.mjs, to judge the layout. Never for Apple
//   node scripts/store/shots/compose.mjs native      from test-results/store/native/LANGUAGE/DEVICE/NAME.png, for Apple
//   node scripts/store/shots/compose.mjs land        the land and the wheel alone, for the website
//
// It writes test-results/store/SOURCE-pictures and one sheet with all of them to look at.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, execPath, exit } from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import pictures from '../pictures.js';
import { LANGUAGES, SCENES, SCREENS, at } from './scenes.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const OUT = join(ROOT, 'test-results/store');
const PORT = '8095';
const source = argv[2];
if (!['browser', 'native', 'land'].includes(source)) {
  console.error('Say browser, native or land.');
  exit(1);
}

const server = spawn(execPath, [join(ROOT, 'e2e/server.mjs'), join(ROOT, 'dist'), PORT], { stdio: 'ignore' });
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const font = (path) => `url(data:font/ttf;base64,${readFileSync(join(ROOT, 'node_modules/@expo-google-fonts', path)).toString('base64')})`;

/** The land as the app draws it at one hour. */
async function land(hour, dark) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.clock.setFixedTime(at(hour, 20));
  await page.goto(`http://127.0.0.1:${PORT}`, { waitUntil: 'networkidle' });
  const svg = await page.evaluate(() => [...document.querySelectorAll('svg')].map((s) => s.outerHTML).filter((s) => s.includes('radialGradient') && /rotate/.test(s)).sort((a, b) => b.length - a.length)[0]);
  await context.close();
  if (!svg) throw new Error('The app shows no land over the wheel.');
  return svg;
}

/** The wheel with the land over it, as the app shows it on a wide screen, without the words and the controls. */
async function wheel(locale, hour, dark, path) {
  const context = await browser.newContext({ locale, viewport: { width: 1712, height: 1150 }, deviceScaleFactor: 1.5, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.clock.setFixedTime(at(hour, 20));
  await page.goto(`http://127.0.0.1:${PORT}`, { waitUntil: 'networkidle' });
  const top = await page.evaluate(() => {
    const large = [...document.querySelectorAll('svg')].filter((s) => s.getBoundingClientRect().width > 700);
    const style = document.createElement('style');
    style.textContent = 'body *{visibility:hidden!important}.kept,.kept *{visibility:visible!important}';
    document.head.append(style);
    for (const s of large) s.classList.add('kept');
    return Math.min(...large.map((s) => s.getBoundingClientRect().top));
  });
  const y = Math.max(0, Math.round(top));
  await page.screenshot({ path, type: 'jpeg', quality: 86, clip: { x: 112, y, width: 1600, height: 1150 - y } });
  await context.close();
}

/** What the website shows, as light as it can be: each picture in the widths a screen needs, and the card that stands for a shared link. */
async function small(folder) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const url = (path, kind) => `data:image/${kind};base64,${readFileSync(path).toString('base64')}`;
  const webp = async (from, kind, to, widths) => {
    for (const width of widths) {
      const made = await page.evaluate(async ([src, w]) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: w, height: Math.round((w * img.naturalHeight) / img.naturalWidth) });
        const pen = canvas.getContext('2d');
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.84);
      }, [url(from, kind), width]);
      writeFileSync(`${to}-${width}.webp`, Buffer.from(made.split(',')[1], 'base64'));
    }
  };
  for (const hour of ['sun', 'dusk', 'moon']) await webp(join(folder, `${hour}.jpg`), 'jpeg', join(folder, hour), [1200, 2400]);
  for (const [locale, lang] of Object.entries(LANGUAGES)) {
    for (const hour of ['morning', 'night']) await webp(join(folder, `wheel-${hour}-${lang}.jpg`), 'jpeg', join(folder, `wheel-${hour}-${lang}`), [1200, 2400]);
    for (const { file } of SCENES) {
      const shot = join(OUT, existsSync(join(OUT, 'native')) ? 'native' : 'browser', locale, 'iphone', `${file}.png`);
      mkdirSync(join(folder, 'phone', lang), { recursive: true });
      if (existsSync(shot)) await webp(shot, 'png', join(folder, 'phone', lang, file), [340, 680]);
    }
    await page.setContent(`<style>@font-face{font-family:Jost;src:${font('jost/400Regular/Jost_400Regular.ttf')}}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#fbfaf7;color:#1c1a18;text-align:center;font-family:Jost}img{position:absolute;left:0;top:-14px;width:1200px}h1{position:relative;margin:36px 0 0;font:400 84px/1 Jost;letter-spacing:-.015em}p{position:relative;margin:12px 0 0;font-size:38px}</style><img src="${url(join(folder, `wheel-morning-${lang}.jpg`), 'jpeg')}"><h1>Somatic Canvas</h1><p>${lang === 'es' ? 'El arte de sentir' : 'The art of feeling'}</p>`);
    await page.evaluate(() => Promise.all([document.fonts.load('84px Jost'), ...[...document.images].map((i) => i.decode())]));
    await page.screenshot({ path: join(folder, `card-${lang}.jpg`), type: 'jpeg', quality: 86 });
  }
  await page.close();
}

/** Draws in the page: the whole land once, as wide as all the pictures together, and the window that one picture is. */
function draw({ art, index, count, width, height, shot, says, screen, tablet, hours, pad, bright, light }) {
  const AIR = { sunrise: ['#fbd3b6', '#fde3d3', '#fbfaf7'], sun: ['#aed9ef', '#cfe8f4', '#fbfaf7'], dusk: ['#f3b3a0', '#dfc0de', '#fbfaf7'], moon: bright ? ['#5a69a6', '#47548b', '#333c68'] : ['#3a4679', '#262e52', '#17140f'] };
  const all = width * count;
  // The website's land has no iPad on it, and keeps the measure of a phone's picture.
  const broad = width > height && !light;
  // One picture is this many steps of the land wide.
  const W = broad ? 1900 : 1080;
  const u = width / W;
  const tall = height / u;
  const ridges = [
    { base: tall * 0.7, a: 46, la: 880, pa: 0.5, b: 16, lb: 330, pb: 2.1, crest: 13 },
    { base: tall * 0.79, a: 42, la: 1120, pa: 3.5, b: 11, lb: 450, pb: 0.4, crest: 12 },
    { base: tall * 0.9, a: 30, la: 1450, pa: 1.4, b: 8, lb: 520, pb: 4, crest: 10 },
  ];
  const up = (r, x) => r.a * Math.sin((2 * Math.PI * x) / r.la + r.pa) + r.b * Math.sin((2 * Math.PI * x) / r.lb + r.pb);
  // What grows where, from the left edge of one picture, a little different in each.
  const grows = [
    [],
    [[40, 'poplar', 4.6], [92, 'poplar', 5.8], [140, 'poplar', 4.2], [1000, 'bush', 4], [700, 'old', 3.6]],
    [[64, 'old', 6.6], [170, 'grass', 5], [1030, 'bush', 5], [930, 'grass', 5], [560, 'bush', 3.8]],
  ];
  /** Things that stand near the right edge stay near it on a wider picture. */
  const at = (x) => (broad && x > 540 ? W - (1080 - x) : x);
  const names = Object.keys(AIR).filter((h) => hours.includes(h));
  const wide = all / u;
  const ids = names.map((h) => `air-${h}`);
  let svg = `<svg style="position:absolute;left:${-index * width}px;top:0" width="${all}" height="${height}" viewBox="0 0 ${wide} ${tall}"><defs>`;
  names.forEach((h, i) => {
    const [low, middle, paper] = AIR[h];
    svg += `<linearGradient id="${ids[i]}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${paper}"/><stop offset=".14" stop-color="${paper}"/><stop offset=".42" stop-color="${middle}"/><stop offset=".68" stop-color="${low}"/></linearGradient>`;
    // Each hour comes in over the edge where its first picture begins.
    const from = hours.indexOf(h) * W;
    // Night is too dark to begin on the picture before it, so it starts at the edge.
    const [a, b] = h === 'moon' ? [from - 1, from] : [from - 150, from + 150];
    if (i > 0) svg += `<linearGradient id="in-${h}" gradientUnits="userSpaceOnUse" x1="${a}" x2="${b}" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="mask-${h}" maskUnits="userSpaceOnUse" x="0" y="0" width="${wide}" height="${tall}"><rect width="${wide}" height="${tall}" fill="url(#in-${h})"/></mask>`;
  });
  svg += '</defs>';
  names.forEach((h, i) => {
    const doc = new DOMParser().parseFromString(art[h], 'text/html').querySelector('svg');
    const groups = [...doc.children].filter((g) => g.tagName === 'g');
    const layers = groups.filter((g) => !g.hasAttribute('transform'));
    const sky = groups.filter((g) => g.hasAttribute('transform')).map((g) => g.innerHTML);
    const kinds = layers.map((g) => {
      const found = {};
      for (const c of g.querySelectorAll(':scope > g')) found[c.querySelector(':scope > g') ? 'old' : c.innerHTML.includes('M-0.7 1L') ? 'poplar' : c.innerHTML.includes('stroke-width="0.9"') ? 'grass' : 'bush'] = c.innerHTML;
      return found;
    });
    const first = hours.indexOf(h);
    const last = hours.lastIndexOf(h);
    svg += `<g ${i > 0 ? `mask="url(#mask-${h})"` : ''}><rect width="${wide}" height="${tall}" fill="url(#${ids[i]})"/>`;
    for (let p = first; p <= last; p++) {
      const x = p * W;
      if (h === 'moon') for (const [sx, sy, r] of [[90, 0.05, 3.4], [980, 0.04, 4], [1030, 0.22, 3], [48, 0.27, 4], [1040, 0.45, 3.6], [30, 0.5, 3], [540, 0.03, 3]]) svg += `<circle cx="${x + at(sx)}" cy="${sy * tall}" r="${r}" fill="#f1e6c4"/>`;
      // One light for each hour, in its first picture.
      const place = light ?? { sunrise: [965, 0.58], sun: [1000, 0.3], dusk: [1000, 0.55], moon: [975, 0.27] }[h];
      if (p === first) svg += `<g transform="translate(${x + at(place[0])} ${place[1] * tall}) scale(5)">${sky.at(-1)}</g>`;
      if (sky.length > 1) svg += `<g transform="translate(${x + (p === first ? 90 : at(1000))} ${(p === first ? 0.36 : 0.3) * tall}) scale(3.6)">${sky[0]}</g>`;
    }
    ridges.forEach((r, n) => {
      const fills = [...layers[n].children].filter((c) => c.tagName === 'path').slice(0, 2).map((c) => c.getAttribute('fill'));
      const line = (less) => {
        let d = '';
        for (let x = -40; x <= wide + 40; x += 12) d += `${d ? 'L' : 'M'}${x} ${(r.base - up(r, x) + less(x)).toFixed(1)}`;
        return `${d}V${tall + 60}H-40Z`;
      };
      svg += `<path d="${line(() => 0)}" fill="${fills[0]}"/><path d="${line((x) => r.crest * Math.max(0, 0.7 + 1.1 * Math.sin(x / (120 + 40 * n) + n * 2)))}" fill="${fills[1]}"/>`;
      for (let p = Math.max(0, first - 1); p <= last; p++) {
        for (const [gx, kind, size] of grows[n]) {
          const x = p * W + (p % 2 ? W - at(gx) : at(gx));
          const drawn = kinds[n][kind] ?? kinds[2][kind] ?? kinds[1][kind];
          if (drawn) svg += `<g transform="translate(${x} ${(r.base - up(r, x) + 5).toFixed(1)}) scale(${size})">${drawn}</g>`;
        }
      }
    });
    svg += '</g>';
  });
  svg += '</svg>';
  const night = hours[index] === 'moon';
  // The text, then the device. It ends under the lower edge, so the words in it stay large.
  const size = (broad ? 92 : tablet ? 70 : 98) * u;
  const scale = (width * (broad ? pad[1] : tablet ? 0.81 : 0.8)) / screen.width;
  const left = width / 2 - (broad ? pad[0] : screen.width / 2) * scale;
  const rim = (tablet ? 13 : 10) * scale;
  const round = (tablet ? 26 : 58) * scale;
  const top = height * (tablet ? 0.15 : 0.172);
  document.body.innerHTML = `${svg}
    <h1 style="position:absolute;margin:0;left:${width * 0.06}px;right:${width * 0.06}px;top:${height * 0.03}px;height:${top - height * 0.045}px;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;font:400 ${size}px/1.14 Jost;letter-spacing:-.008em;color:${night ? '#f1ece4' : '#1c1a18'}"><span>${says}</span></h1>
    <div style="position:absolute;left:${left - rim}px;top:${top}px;padding:${rim}px;background:${night ? '#c9c5d3' : '#1c1a18'};border-radius:${round + rim}px">
      <img style="display:block;width:${screen.width * scale}px;height:${screen.height * scale}px;border-radius:${round}px" src="${shot}">
      ${tablet || !screen.island ? '' : `<div style="position:absolute;left:50%;top:${rim + 14 * scale}px;width:${124 * scale}px;height:${36 * scale}px;margin-left:${-62 * scale}px;border-radius:99px;background:#12100e"></div>`}
    </div>`;
  return Promise.all([...document.images].map((img) => img.decode()));
}

try {
  const [sunrise, sun, dusk, moon] = await Promise.all([land(8), land(13), land(18), land(22, true)]);
  if (source === 'land') {
    const folder = join(OUT, 'land');
    mkdirSync(folder, { recursive: true });
    for (const locale of Object.keys(LANGUAGES)) {
      await wheel(locale, 8, false, join(folder, `wheel-morning-${LANGUAGES[locale]}.jpg`));
      await wheel(locale, 22, true, join(folder, `wheel-night-${LANGUAGES[locale]}.jpg`));
    }
    // The sun and the moon stand where the page has no words.
    for (const [hour, height, light] of [['sun', 1000, [1040, 0.4]], ['dusk', 1000, [1900, 0.5]], ['moon', 1000, [1640, 0.3]]]) {
      const page = await browser.newPage({ viewport: { width: 2400, height } });
      await page.setContent('<style>body{margin:0;overflow:hidden}</style>');
      await page.evaluate(draw, { art: { sunrise, sun, dusk, moon }, index: 0, count: 2, width: 1200, height, shot: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', says: '', screen: { width: 1, height: 1 }, tablet: false, hours: [hour, hour], light });
      await page.evaluate(() => document.querySelectorAll('h1,body>div').forEach((x) => x.remove()));
      await page.screenshot({ path: join(folder, `${hour}.jpg`), type: 'jpeg', quality: 86 });
      await page.close();
    }
    await small(folder);
    writeFileSync(join(folder, 'made-from.txt'), existsSync(join(OUT, 'native')) ? 'native' : 'browser');
    console.log('test-results/store/land');
    await browser.close();
    server.kill();
    exit(0);
  }
  const out = join(OUT, `${source}-pictures`);
  if (argv.length < 4) rmSync(out, { recursive: true, force: true });
  const list = [];
  const jobs = Object.keys(LANGUAGES).filter((language) => argv.length < 5 || argv[4] === language).flatMap((language) => Object.keys(SCREENS).filter((device) => argv.length < 4 || argv[3] === device).flatMap((device) => SCENES.map((scene, index) => ({ language, device, scene, index }))));
  const missing = jobs.map(({ language, device, scene }) => join(OUT, source, language, device, `${scene.file}.png`)).filter((file) => !existsSync(file));
  if (missing.length > 0) throw new Error(`These are missing:\n${missing.join('\n')}`);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const { language, device, scene, index } = job;
        const [width, height] = SCREENS[device].canvas;
        const bytes = readFileSync(join(OUT, source, language, device, `${scene.file}.png`));
        // A capture keeps its own shape, whichever iPhone or iPad it is from.
        const from = pictures.png(bytes);
        const screen = { width: SCREENS[device].width, height: (SCREENS[device].width * from.height) / from.width, island: source === 'browser' };
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
        await page.setContent(`<style>@font-face{font-family:Jost;src:${font('jost/400Regular/Jost_400Regular.ttf')}}body{margin:0;overflow:hidden;background:#fbfaf7}</style>`);
        await page.evaluate(() => document.fonts.load('80px Jost'));
        await page.evaluate(draw, { art: { sunrise, sun, dusk, moon }, index, count: SCENES.length, width, height, shot: `data:image/png;base64,${bytes.toString('base64')}`, says: scene.says[LANGUAGES[language]], screen, tablet: device !== 'iphone', hours: SCENES.map((s) => s.hour), pad: scene.pad, bright: true });
        const folder = join(out, language, device);
        mkdirSync(folder, { recursive: true });
        // Chrome writes a PNG without clear parts when the page has none.
        const picture = await page.screenshot({ path: join(folder, `${scene.file}.png`) });
        const made = pictures.png(picture);
        if (made.width !== width || made.height !== height || made.clear) throw new Error(`${scene.file} came out as ${made.width} by ${made.height}.`);
        list.push({ language, device, file: `${scene.file}.png`, small: picture.toString('base64'), index });
        await page.close();
      }
    }),
  );
  const row = (language, device) => `<h2>${language}, ${device}</h2><div>${list.filter((x) => x.language === language && x.device === device).sort((a, b) => a.index - b.index).map((x) => `<img class="${x.device}" src="data:image/png;base64,${x.small}">`).join('')}</div>`;
  const sheet = await browser.newPage({ viewport: { width: 2400, height: 1000 } });
  await sheet.setContent(`<style>body{margin:32px;background:#e9e5dd;font-family:sans-serif;color:#1c1a18}h2{font-weight:600;font-size:22px;margin:28px 0 12px}div{display:flex;gap:14px}div{flex-wrap:wrap}img{width:calc((100% - 98px)/8)}img.ipad{width:calc((100% - 42px)/4)}</style>${Object.keys(LANGUAGES).flatMap((l) => Object.keys(SCREENS).map((d) => row(l, d))).join('')}`);
  await sheet.screenshot({ path: join(OUT, `${source}-sheet.png`), fullPage: true });
  writeFileSync(join(out, 'README.txt'), source === 'browser' ? 'Made from a browser, to judge the layout. Not for the App Store.\n' : 'Made from an iPhone and an iPad. Nathan approves each before it is listed in store/apple/screenshots.json.\n');
  console.log(`test-results/store/${source}-pictures\ntest-results/store/${source}-sheet.png`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
