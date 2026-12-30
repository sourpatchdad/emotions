import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from './app';

// Only a demo build has these: node scripts/demo/build.mjs COMMIT. Any other build skips them.
test.beforeEach(async ({ request }) => {
  const type = (await request.get('/version.json')).headers()['content-type'] ?? '';
  test.skip(!type.includes('json'), 'This is not a demo build.');
});

test('says on every page that this is the demo, and changes nothing that is saved', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await expect(app.page.getByRole('dialog')).toHaveCount(0);
  for (const tab of ['Check in', 'Journal', 'Patterns']) {
    await app.go(tab);
    await app.press('About this demo');
    await expect(app.text(/stays in this browser/)).toBeVisible();
    await app.press('Close');
    await expect(app.page.getByRole('dialog')).toHaveCount(0);
  }
  await app.go('Journal');
  await expect(app.button(/Called Mom/)).toBeVisible();
});

test('says which build it is, in light and dark', { tag: '@demo' }, async ({ app }) => {
  // Each browser asks about the clipboard in its own way, so this one only listens.
  await app.page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => void (document.title = text) } }));
  const { build, version } = await (await app.page.request.get('/version.json')).json();
  for (const colorScheme of ['light', 'dark'] as const) {
    await app.page.emulateMedia({ colorScheme });
    await app.open();
    await app.press('About this demo');
    await expect(app.text(new RegExp(`Version ${version}, build ${build.slice(0, 7)}, `))).toBeVisible();
    await app.page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page: app.page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  }
  await app.press('Copy build details');
  await expect(app.text('Copied.')).toBeVisible();
  expect(await app.page.title()).toContain(build.slice(0, 7));
});

test('offers a newer demo without taking it, and a refresh keeps what is being written', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.page.route('**/version.json', (route) => route.fulfill({ json: { build: 'f'.repeat(40) } }));
  // As when someone comes back to the page from another app.
  await app.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(app.text('New')).toBeVisible();
  await expect(app.page.getByRole('dialog')).toHaveCount(0);
  await expect(app.button('Remove Grateful')).toBeVisible();
  await app.press('There is a newer version of the demo.');
  await Promise.all([app.page.waitForEvent('load'), app.press('Refresh')]);
  await expect(app.button('Remove Grateful')).toBeVisible();
  await app.press('Save check-in');
  await app.go('Journal');
  await expect(app.button(/Grateful/)).toBeVisible();
});
