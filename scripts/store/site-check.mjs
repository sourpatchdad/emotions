// Looks at the website that site.mjs made, the way a browser does: node scripts/store/site-check.mjs
//
// Every page, in both languages, light and dark, on a phone and wider: the automatic accessibility checks, nothing wider than the window,
// nothing asked from anyone else, every link and picture there, and no movement with Reduce Motion. Then how heavy the first page is, and how
// soon it shows on a slow phone. It opens a page from the folder too, without a server.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { exit } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';

const SITE = join(fileURLToPath(new URL('.', import.meta.url)), '../../test-results/store/site');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain' };
const fileOf = (path) => {
  const at = join(SITE, decodeURIComponent(path));
  return existsSync(at) && statSync(at).isDirectory() ? join(at, 'index.html') : at;
};
const server = createServer((ask, answer) => {
  const file = fileOf(new URL(ask.url, 'http://x').pathname);
  if (!existsSync(file)) return answer.writeHead(404).end();
  answer.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(answer);
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const home = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const wrong = [];
const PAGES = ['/', '/privacy/', '/support/', '/es/', '/es/privacy/', '/es/support/'];

await Promise.all(
  PAGES.map(async (path) => {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({ colorScheme, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const say = (what) => wrong.push(`${path} ${colorScheme}: ${what}`);
      page.on('console', (m) => m.type() === 'error' && say(m.text()));
      page.on('request', (r) => !r.url().startsWith(home) && !/^(data|blob):/.test(r.url()) && say(`asks ${r.url()}`));
      page.on('response', (r) => r.status() > 399 && say(`${r.status()} ${r.url()}`));
      await page.goto(home + path, { waitUntil: 'networkidle' });
      for (const width of [320, 390, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        const bent = await page.evaluate(() => [...document.querySelectorAll('video')].some((v) => Math.abs(v.clientWidth / v.clientHeight - 9 / 16) > 0.01));
        if (bent) say(`the film has the wrong shape at ${width}`);
        if (over > 0) say(`${over} wider than ${width}`);
        if (width === 390 || width === 1440) {
          const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
          for (const v of violations) say(`at ${width}, ${v.id}: ${v.nodes.map((n) => n.html.slice(0, 90)).join(' | ')}`);
        }
      }
      // A ring in the color of the page behind it cannot be seen, and the automatic checks do not look for that.
      const rings = await page.evaluate(() => {
        const behind = (x) => (x ? (/, 0\)$|transparent/.test(getComputedStyle(x).backgroundColor) ? behind(x.parentElement) : getComputedStyle(x).backgroundColor) : '');
        return [...document.querySelectorAll('a[href]')].filter((a) => {
          a.focus({ focusVisible: true });
          const { outlineStyle, outlineColor } = getComputedStyle(a);
          return outlineStyle === 'none' || outlineColor === behind(a.parentElement);
        }).map((a) => a.textContent);
      });
      if (rings.length) say(`no ring to see around ${rings.join(', ')}`);
      if (await page.evaluate(() => document.getAnimations().length)) say('moves with Reduce Motion');
      const links = await page.evaluate(() => [...document.querySelectorAll('a[href],link[href],img[src],source[src],video[poster]')].map((x) => x.href || x.src || x.poster));
      for (const link of new Set(links)) if (link?.startsWith(home) && !existsSync(fileOf(new URL(link).pathname))) say(`${link} is not there`);
      const head = await page.evaluate(() => ({ title: document.title.length, says: document.querySelector('meta[name=description]')?.content.length, h1: document.querySelectorAll('h1').length, card: document.querySelector('meta[property="og:image"]')?.content, one: document.querySelector('link[rel=canonical]')?.href, langs: document.querySelectorAll('link[hreflang]').length }));
      if (!head.title || head.title > 65 || !head.says || head.says > 165 || head.h1 !== 1 || !head.card || !head.one || head.langs !== 3) say(`its head is ${JSON.stringify(head)}`);
      await context.close();
    }
  }),
);

// A slow phone: a fourth of the speed of this computer, on a slow 4G.
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
let bytes = 0;
cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
await page.addInitScript(() => {
  globalThis.seen = { shown: 0, moved: 0 };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (globalThis.seen.shown = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (globalThis.seen.moved += e.hadRecentInput ? 0 : e.value))).observe({ type: 'layout-shift', buffered: true });
});
await page.goto(home, { waitUntil: 'networkidle' });
const seen = await page.evaluate(() => globalThis.seen);
console.log(`On a slow phone the first page is ${Math.round(bytes / 1024)} KB, its largest part shows after ${(seen.shown / 1000).toFixed(1)} s, and things move by ${seen.moved.toFixed(3)}.`);
if (seen.shown > 2500 || seen.moved > 0.1) wrong.push('the first page is too slow, or moves while it loads');

// Only a draft is opened from its folder, and only its links name their files.
if (readFileSync(join(SITE, 'robots.txt'), 'utf8').includes('Disallow')) {
  const local = await browser.newPage();
  local.on('requestfailed', (r) => wrong.push(`from the folder, ${r.url()} fails`));
  await local.goto(pathToFileURL(join(SITE, 'index.html')).href);
  if (await local.evaluate(() => getComputedStyle(document.body).fontFamily.includes('Karla') && [...document.images].some((i) => i.naturalWidth > 0))) console.log('It opens from the folder too.');
  else wrong.push('it does not open from the folder');
}

console.log(wrong.length ? wrong.join('\n') : `${PAGES.length} pages in light and dark at six widths: nothing wrong.`);
await browser.close();
server.close();
exit(wrong.length ? 1 : 0);
