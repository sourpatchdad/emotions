import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './app';

// Two things side by side on a tablet. A phone, and a tablet's window made narrow, keep one over the other.
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const pane = (page: Page) => page.getByRole('region');

for (const [width, height] of [[834, 1194], [1024, 768], [1032, 1376], [1194, 834], [1376, 1032]]) {
  test(`reads a check-in beside the list at ${width} by ${height}`, async ({ app }) => {
    const { page } = app;
    await page.setViewportSize({ width, height });
    await app.open({ diary: true });
    await app.go('Journal');
    // Nothing opens by itself.
    await expect(app.text(/^Tap a check-in to read it here/)).toBeVisible();
    await expect(pane(page)).toHaveCount(0);
    await app.press(/^Lonely/);
    await expect(pane(page)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await fits(page)).toBe(true);
    // The list is still there, and another one takes the place of the first.
    await app.press(/^Anxious/);
    await expect(pane(page)).toHaveCount(1);
    await expect(pane(page)).toHaveAccessibleName(/^Anxious/);
    await app.press('Close');
    await expect(app.text(/^Tap a check-in to read it here/)).toBeVisible();
    // Nothing stays over the screen, so it can still be tapped.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await app.press(/^Lonely/);
    await app.press('Close');
    await app.go('Patterns');
  });
}

test('asks about changes before another check-in takes their place', async ({ app }) => {
  const { page } = app;
  await page.setViewportSize({ width: 1032, height: 1376 });
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/^Lonely/);
  await app.press('Edit');
  const note = pane(page).getByRole('textbox').first();
  await note.fill('Something made up for a test.');
  // As long as a person takes, at the least. A browser that answers at once was told not to ask.
  const answer = (yes: boolean) => page.once('dialog', (d) => void setTimeout(() => void (yes ? d.accept() : d.dismiss()), 100));
  answer(false);
  await app.press(/^Anxious/);
  await expect(note).toHaveValue('Something made up for a test.');
  answer(true);
  await app.press(/^Anxious/);
  await expect(pane(page)).toHaveAccessibleName(/^Anxious/);
  // What was discarded is gone for good.
  await app.press(/^Lonely/);
  await expect(pane(page)).toHaveAccessibleName(/^Lonely/);
  await expect(app.text('Something made up for a test.')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('made up for a test');
});

test('leaves an open check-in and its changes where they are while another tab is in front', async ({ app }) => {
  const { page } = app;
  await page.setViewportSize({ width: 1032, height: 1376 });
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/^Lonely/);
  await app.press('Edit');
  await pane(page).getByRole('textbox').first().fill('Something made up for a test.');
  await app.go('Patterns');
  await expect(pane(page)).toBeHidden();
  await app.go('Journal');
  await expect(pane(page).getByRole('textbox').first()).toHaveValue('Something made up for a test.');
});

test('keeps an open check-in, and changes to it, while the window gets narrow and wide again', async ({ app }) => {
  const { page } = app;
  await page.setViewportSize({ width: 1376, height: 1032 });
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/^Lonely/);
  await app.press('Edit');
  await pane(page).getByRole('textbox').first().fill('Something made up for a test.');
  for (const [width, height] of [[1032, 1376], [688, 1032], [507, 1032], [375, 1032], [1376, 1032]]) {
    await page.setViewportSize({ width, height });
    const at = width > 800 ? pane(page) : page.getByRole('dialog');
    await expect(at).toBeVisible();
    await expect(at.getByRole('textbox').first()).toHaveValue('Something made up for a test.');
    expect(await fits(page)).toBe(true);
  }
  await app.press('Save changes');
  await expect(app.button(/^Lonely.*Something made up for a test/)).toBeVisible();
});

test('Back closes the check-in beside the list', async ({ app }) => {
  const { page } = app;
  await page.setViewportSize({ width: 1032, height: 1376 });
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/^Lonely/);
  await expect(pane(page)).toBeVisible();
  await page.goBack();
  await expect(pane(page)).toHaveCount(0);
  await expect(app.button(/^Lonely/)).toBeVisible();
});

test('keeps Patterns inside a window that is wide and low, where nothing stands under the two halves', async ({ app }) => {
  const { page } = app;
  await page.setViewportSize({ width: 1180, height: 600 });
  await app.open({ diary: true });
  await app.go('Patterns');
  const month = await page.getByRole('button', { name: /October 31/ }).boundingBox();
  const words = await app.text('All of October').boundingBox();
  expect(month!.x + month!.width).toBeLessThan(words!.x);
  expect(await fits(page)).toBe(true);
});

test('shows a whole month under Patterns, and the days of one feeling', async ({ app }) => {
  const { page } = app;
  await page.setViewportSize({ width: 1376, height: 1032 });
  await app.open({ diary: true });
  await app.go('Patterns');
  await expect(app.text(/^What you saved in/)).toBeVisible();
  await app.press('Anxious');
  await expect(app.text('Days you felt anxious')).toBeVisible();
  // A phone still waits until something is tapped.
  await page.setViewportSize({ width: 390, height: 844 });
  await app.press('Whole month');
  await expect(page.getByText(/^What you saved in/)).toHaveCount(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`passes the automatic accessibility checks side by side in ${scheme}`, async ({ app }) => {
    const { page } = app;
    await page.setViewportSize({ width: 1032, height: 1376 });
    await page.emulateMedia({ colorScheme: scheme });
    await app.open({ diary: true });
    const check = async (name: string) => {
      await page.waitForTimeout(400);
      const { violations } = await new AxeBuilder({ page }).disableRules('label-content-name-mismatch').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect.soft(violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160)).join(' | ')}`)).toEqual([]);
    };
    await app.go('Journal');
    await check('the month beside the list');
    await app.press(/^Anxious/);
    await check('a check-in beside the list');
    await app.press('Edit');
    await check('the same one being changed');
    await app.press('Share this check-in');
    await check('sharing it');
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await app.press('Close');
    await app.go('Patterns');
    await check('patterns');
  });
}
