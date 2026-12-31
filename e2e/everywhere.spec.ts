import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type App } from './app';
import { NOW } from './diary';

const PAGES: [string, (app: App) => Promise<void>][] = [
  ['check in', async () => undefined],
  ['not sure', (app) => app.press("I'm not sure")],
  ['journal', (app) => app.go('Journal')],
  ['one check-in', async (app) => {
    await app.go('Journal');
    await app.press(/Called Mom/);
  }],
  ['one check-in being changed', async (app) => {
    await app.go('Journal');
    await app.edit(/Called Mom/);
  }],
  ['filter', async (app) => {
    await app.go('Journal');
    await app.press('Filter');
  }],
  ['patterns', (app) => app.go('Patterns')],
  ['a feeling in patterns', async (app) => {
    await app.go('Patterns');
    await app.press('Anxious');
  }],
  ['every month in patterns', async (app) => {
    await app.go('Patterns');
    await app.press(/^October\./);
    await app.press('All time');
  }],
  ['sharing', async (app) => {
    await app.go('Journal');
    await app.press('Share check-ins');
  }],
  ['settings', (app) => app.press('Settings')],
];

for (const scheme of ['light', 'dark'] as const) {
  test(`every page passes the automatic accessibility checks in ${scheme}`, { tag: '@demo' }, async ({ app }) => {
    test.setTimeout(60_000);
    await app.page.emulateMedia({ colorScheme: scheme });
    for (const [name, visit] of PAGES) {
      await app.open({ diary: true });
      await visit(app);
      await app.page.waitForTimeout(400);
      // This experimental rule joins separate lines of text with no space between them, so no label can match.
      const { violations } = await new AxeBuilder({ page: app.page }).disableRules('label-content-name-mismatch').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect.soft(violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160)).join(' | ')}`)).toEqual([]);
    }
  });
}

test('changes language at once and remembers it', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await app.press('Settings');
  await app.choose('Español');
  await app.press('Cerrar');
  await expect(app.text('¿Qué sientes?')).toBeVisible();
  await app.reload();
  await app.go('Diario');
  await expect(app.button(/Gratitud/)).toBeVisible();
});

test('follows the device into dark mode, and can be told to stay light', async ({ app }) => {
  const paper = () => app.page.evaluate(() => {
    let at: Element | null = document.elementFromPoint(5, 200);
    while (at && getComputedStyle(at).backgroundColor === 'rgba(0, 0, 0, 0)') at = at.parentElement;
    return at && getComputedStyle(at).backgroundColor;
  });
  await app.page.emulateMedia({ colorScheme: 'dark' });
  await app.open();
  const night = await paper();
  await app.press('Settings');
  await app.choose('Light');
  await app.press('Close');
  await expect.poll(paper).not.toBe(night);
  const day = await paper();
  await app.page.reload();
  await expect.poll(paper).toBe(day);
});

for (const [width, height] of [
  [320, 568], [360, 800], [375, 667], [390, 844], [393, 852], [402, 874], [430, 932], [440, 956],
  [844, 390], [720, 450], [683, 384],
  [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080],
]) {
  test(`fits ${width} by ${height}`, { tag: height === 568 || height === 852 ? '@demo' : [] }, async ({ app }) => {
    await app.page.setViewportSize({ width, height });
    await app.open({ diary: true });
    const fits = () => app.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const within = async (name: string) => {
      // On screen, and nothing lies over any corner of it.
      const clear = () =>
        app.button(name).evaluate((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          const middle = (left + right) / 2;
          return [[left + 12, top + 6], [middle, top + 2], [middle, bottom - 2], [right - 12, bottom - 6]].every(([x, y]) => el.contains(document.elementFromPoint(x, y)));
        });
      await expect.poll(clear, { message: `"${name}" is in view` }).toBe(true);
    };
    await within("I'm not sure");
    await app.word('Joy');
    await within('Just Joy');
    await app.word('Grateful');
    await within('Save check-in');
    await within('Add a note');
    expect(await fits()).toBe(true);
    for (const tab of ['Journal', 'Patterns']) {
      await app.go(tab);
      expect(await fits()).toBe(true);
    }
    await app.press('Anxious');
    await expect(app.text('Days you felt anxious')).toBeVisible();
    expect(await fits()).toBe(true);
    await app.press('Settings');
    await within('Close');
  });
}

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('pages and lists come to rest whole, however quickly they are tapped', async ({ app }) => {
    const { page } = app;
    await app.open({ diary: true });
    const rest = async (it: ReturnType<typeof app.button>) => {
      await expect(it).toBeVisible();
      // Everything around it is fully there, and nothing is held at a height any more.
      await expect.poll(() => it.evaluate((el) => {
        let seen = 1;
        for (let at: Element | null = el; at; at = at.parentElement) seen *= Number(getComputedStyle(at).opacity);
        return seen === 1 && document.getAnimations().every((a) => a.playState === 'finished');
      })).toBe(true);
    };
    await app.press('Settings');
    await app.press('Close');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await app.go('Journal');
    for (let i = 0; i < 3; i++) await app.press('Calendar');
    await rest(app.button(/October 21, 2 check-ins/));
    await app.press(/October 21, 2 check-ins/);
    await expect(app.button(/Quiet house/)).toHaveCount(0);
    await app.press(/October 21, 2 check-ins/);
    await rest(app.button(/Quiet house/));
    await app.press(/Called Mom/);
    await rest(app.button('Edit'));
    await app.press('Edit');
    await rest(page.getByRole('dialog').getByRole('textbox').first());
    await app.press('Done');
    await rest(app.button('Edit'));
  });

  test('a page that closes in the dark shows no white behind it', async ({ app }) => {
    const { page } = app;
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.open();
    // The page fades as time goes by, so time has to.
    await page.clock.setSystemTime(NOW);
    await app.press('Settings');
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      const seen = ((window as unknown as { seen: Set<string> }).seen = new Set<string>());
      const watch = () => {
        for (const el of document.querySelectorAll('*')) {
          const b = el.getBoundingClientRect();
          if (b.width > innerWidth * 0.9 && b.height > innerHeight * 0.5) seen.add(getComputedStyle(el).backgroundColor);
        }
        requestAnimationFrame(watch);
      };
      watch();
    });
    await app.press('Close');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
    expect(seen.length).toBeGreaterThan(1);
    expect(seen).not.toContain('rgb(255, 255, 255)');
  });
});
