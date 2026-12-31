import { App, expect, test } from './app';
import { SAID, look, resize, walk, type Lang } from './layout';

// The check-in screen never needs scrolling: whatever is picked, said or gone wrong, every word and
// button is on the screen, and the wheel stays where it was. Set SHOTS to a folder to keep pictures.

const PHONES: [number, number][] = [[320, 568], [360, 640], [375, 667], [390, 844], [393, 852], [402, 874], [430, 932], [440, 956]];
/** The same phones with all of the browser's own bars around the page, and with the few that stay as it scrolls. */
const ALL_BARS: [number, number][] = [[320, 454], [360, 512], [375, 553], [390, 664], [393, 659], [430, 739], [440, 763]];
const FEW_BARS: [number, number][] = [[320, 528], [360, 584], [375, 628], [390, 745], [393, 741], [412, 732], [430, 814], [440, 838]];

type Edges = { top: number; bottom: number; left?: number; right?: number };
/** The same phones with the app opened from the home screen, under the clock and over the home indicator. */
const INSTALLED: [number, number, Edges][] = [
  [320, 568, { top: 20, bottom: 0 }], [360, 640, { top: 24, bottom: 0 }], [375, 667, { top: 20, bottom: 0 }], [390, 844, { top: 47, bottom: 34 }],
  [393, 852, { top: 59, bottom: 34 }], [402, 874, { top: 62, bottom: 34 }], [430, 932, { top: 59, bottom: 34 }], [440, 956, { top: 62, bottom: 34 }],
];
/** Turned on their side the words stand beside the wheel, clear of the notch. */
const SIDEWAYS: [number, number, Edges][] = [[568, 320, { top: 0, bottom: 0 }], [667, 375, { top: 0, bottom: 0 }], [844, 390, { top: 0, bottom: 21, left: 47, right: 47 }], [956, 440, { top: 0, bottom: 21, left: 62, right: 62 }]];

/** Comes to every state once, and looks at each on every size in light and dark. */
async function everyState(app: App, lang: Lang, sizes: readonly [number, number, Edges?][]) {
  const { page } = app;
  const home = page.viewportSize()!;
  const wrong: string[] = [];
  const phone = sizes.some(([, , edges]) => edges) ? await page.context().newCDPSession(page) : null;
  const setEdges = (insets: Edges) => phone?.send('Emulation.setSafeAreaInsetsOverride', { insets });
  const rims = new Map<string, Set<number>>();
  await app.open({ diary: true });
  for await (const { name, buttons } of walk(app, lang)) {
    for (const [width, height, edges] of sizes) {
      const size = `${width} by ${height}`;
      if (edges) await setEdges({ left: 0, right: 0, ...edges });
      await resize(page, width, height);
      // The edges of a phone reach the page over a twentieth of a second.
      if (edges) await page.waitForTimeout(150);
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const seen = await look(page, buttons);
        wrong.push(...seen.wrong.map((w) => `${size}, ${colorScheme}, ${name}: ${w}`));
        rims.set(size, (rims.get(size) ?? new Set()).add(seen.rim));
        const folder = process.env.SHOTS;
        if (folder) await page.screenshot({ path: `${folder}/${lang}-${width}x${height}-${colorScheme}-${name.replaceAll(' ', '-')}.png` });
      }
    }
    await setEdges({ top: 0, bottom: 0, left: 0, right: 0 });
    await resize(page, home.width, home.height);
  }
  expect.soft(wrong).toEqual([]);
  expect([...rims].filter(([, all]) => all.size > 1).map(([size, all]) => `${size}: the rim stood at ${[...all].join(', ')}`)).toEqual([]);
}

// A recording of every resize takes longer than the test, and what is wrong is said in words.
test.use({ trace: 'off' });
test.describe.configure({ mode: 'parallel' });

for (const lang of ['en', 'es'] as const) {
  test.describe(lang === 'en' ? 'in English' : 'in Spanish', () => {
    test.use({ locale: SAID[lang].locale });
    test.setTimeout(120_000);
    test('nothing scrolls or is hidden in any state on a small phone', async ({ app }) => everyState(app, lang, PHONES.slice(0, 4)));
    test('nor on a large one', async ({ app }) => everyState(app, lang, PHONES.slice(4)));
    test('nor between all the bars of a browser on a small phone', async ({ app }) => everyState(app, lang, ALL_BARS.slice(0, 4)));
    test('nor between them on a large one', async ({ app }) => everyState(app, lang, ALL_BARS.slice(4)));
    test('nor between the bars that stay on a small phone', async ({ app }) => everyState(app, lang, FEW_BARS.slice(0, 4)));
    test('nor between those on a large one', async ({ app }) => everyState(app, lang, FEW_BARS.slice(4)));
    for (const [name, sizes] of [['nor from the home screen', INSTALLED], ['nor on its side', SIDEWAYS]] as const) {
      test(name, async ({ app, browserName }) => {
        test.skip(browserName !== 'chromium', 'Only Chrome can pretend to have a notch.');
        await everyState(app, lang, sizes);
      });
    }
  });
}

for (const [zoom, width, height] of [[150, 260, 563], [200, 195, 422]] as const) {
  test(`zoomed in to ${zoom} percent, the page scrolls as one and every button can be reached`, async ({ app }) => {
    const { page } = app;
    await app.open();
    await app.word('Grateful');
    await app.word('Racing heart');
    await expect(app.button('Remove Racing heart')).toBeVisible();
    await resize(page, width, height);
    const scrolling = await page.evaluate(() =>
      [...document.querySelectorAll('*')].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1 && el.getBoundingClientRect().width > 0).map((el) => el.contains(document.querySelector('[role="slider"]'))),
    );
    expect(scrolling.filter((whole) => !whole)).toEqual([]);
    for (const name of ['Settings', 'Save check-in', 'Add a note']) {
      await app.button(name).scrollIntoViewIfNeeded();
      await app.button(name).click({ trial: true });
    }
    await app.press('Save check-in');
    await expect(app.text('Saved in this browser.')).toBeVisible();
  });
}

test('many words picked faster than the page is drawn', async ({ app }) => {
  const { page } = app;
  await app.open({ diary: true });
  await page.locator('[role="slider"]').first().focus();
  // Five feelings, one too many and six sensations, with no frame drawn in between. Setting the page again for
  // each one once took more layouts in a row than React allows, and closed the app.
  const keys = (n: number) => Array.from({ length: n }, () => ['ArrowRight', 'Enter']).flat();
  await page.evaluate(async (all) => {
    for (const key of all) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      await Promise.resolve();
    }
  }, ['ArrowUp', 'ArrowUp', ...keys(6), 'ArrowUp', ...keys(6)]);
  await expect(app.button('Save check-in')).toBeVisible();
  await expect(app.button('Add a note')).toBeVisible();
  for (const [width, height] of [[320, 454], [320, 568], [390, 844]] as const) {
    await resize(page, width, height);
    expect((await look(page, ['Save check-in', 'Add a note'])).wrong).toEqual([]);
  }
});

for (const [width, height] of [[320, 568], [375, 667], [390, 844]] as const) {
  test(`no frame moves the wheel or runs over it while words come and go, at ${width} by ${height}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width, height }, locale: 'en-US', reducedMotion: 'no-preference' });
    const app = new App(await context.newPage());
    await app.open({ diary: true });
    await app.page.evaluate(() => {
      const seen = ((window as unknown as { seen: { rims: number[]; over: number; frames: number } }).seen = { rims: [] as number[], over: 0, frames: 0 });
      const watch = () => {
        const words = document.querySelector('[data-testid="over-the-wheel"]')!.getBoundingClientRect();
        const rim = Math.round(document.querySelector('[role="slider"]')!.getBoundingClientRect().top);
        if (!seen.rims.includes(rim)) seen.rims.push(rim);
        if (words.bottom > rim + 0.5) seen.over++;
        seen.frames++;
        requestAnimationFrame(watch);
      };
      watch();
    });
    // Turned from rest, the week makes way for the word being read.
    const turn = async () => {
      await app.page.mouse.move(width * 0.75, height * 0.7);
      await app.page.mouse.down();
      for (let i = 1; i <= 10; i++) await app.page.mouse.move(width * (0.75 - i * 0.04), height * 0.7);
      await app.page.mouse.up();
      await app.page.waitForTimeout(900);
    };
    await turn();
    await expect(app.button('Choose this')).toBeVisible();
    await app.press('Choose this');
    await app.page.waitForTimeout(300);
    await turn();
    await app.press('Add this');
    await app.page.waitForTimeout(500);
    const seen = await app.page.evaluate(() => (window as unknown as { seen: { rims: number[]; over: number; frames: number } }).seen);
    await context.close();
    expect(seen.rims).toHaveLength(1);
    expect(seen.over).toBe(0);
    // It was watching. WebKit on Windows draws the fewest.
    expect(seen.frames).toBeGreaterThan(20);
  });
}

for (const [width, height] of [[375, 667], [390, 664], [390, 844], [430, 932]] as const) {
  test(`another word is plainly one more, at ${width} by ${height}`, async ({ app }) => {
    const { page } = app;
    await page.setViewportSize({ width, height });
    await app.open();
    await app.word('Grateful');
    const chip = app.button('Remove Grateful');
    const before = await chip.boundingBox();
    // The wheel turns to another word. What was picked stays where it was, and the filled button adds the new one.
    await page.locator('[role="slider"]').focus();
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
    const add = app.button('Add this');
    await expect(add).toBeVisible();
    await expect(chip).toBeVisible();
    expect(Math.abs((await chip.boundingBox())!.y - before!.y)).toBeLessThanOrEqual(8);
    const fill = (name: string) => app.button(name).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await fill('Add this')).not.toBe(await fill('Save check-in'));
    await add.click();
    await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(2);
    await expect(chip).toBeVisible();
  });
}

for (const [width, height] of [[320, 568], [375, 667], [390, 844], [402, 874]] as const) {
  test(`what is picked stays put as a word is held and let go, and all of it is named once saved, at ${width} by ${height}`, async ({ app }) => {
    const { page } = app;
    await page.setViewportSize({ width, height });
    await app.open();
    for (const name of ['Grateful', 'Relieved', 'Racing heart']) await app.word(name);
    const chip = app.button('Remove Grateful');
    await expect(app.button('Remove Racing heart')).toBeVisible();
    const top = (await chip.boundingBox())!.y;
    await app.word('Joy');
    await expect(app.button('Remove Racing heart').or(app.button(/^See all/))).toBeVisible();
    for (const name of ['Excited', 'Playful']) {
      await app.hold(name);
      expect((await chip.boundingBox())!.y).toBe(top);
      await page.waitForTimeout(600);
      expect((await chip.boundingBox())!.y).toBe(top);
    }
    await app.word('Playful');
    await app.press('Save check-in');
    const names = app.text('Grateful, Relieved, Playful, Racing heart');
    await expect(names).toBeVisible();
    expect(await names.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  });
}

test('a word that is picked offers to be taken out, not added again', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.hold('Grateful');
  await expect(app.button('Add this')).toHaveCount(0);
  await app.press('Remove this');
  await expect(app.button('Remove Grateful')).toHaveCount(0);
});

test('the journal and the patterns scroll as pages do', async ({ app }) => {
  await app.open({ diary: true });
  for (const [tab, last] of [['Journal', /Heavy arms or legs/], ['Patterns', /^See in Journal$/]] as const) {
    await app.go(tab);
    if (tab === 'Patterns') await app.press('Anxious');
    await app.page.setViewportSize({ width: 375, height: 553 });
    await app.page.mouse.move(190, 300);
    // The journal draws its rows as they come near.
    await expect(async () => {
      await app.page.mouse.wheel(0, 2000);
      await expect(app.page.getByRole('button', { name: last }).last()).toBeInViewport({ timeout: 200 });
    }).toPass({ timeout: 5_000 });
  }
});
