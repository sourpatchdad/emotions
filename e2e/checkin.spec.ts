import { expect, test } from './app';

test('first visit: the wheel is ready, with nothing in the way', async ({ app }) => {
  await app.open();
  await expect(app.text('What are you feeling?')).toBeVisible();
  await expect(app.button("I'm not sure")).toBeVisible();
  await expect(app.page.getByRole('dialog')).toHaveCount(0);
});

test('a feeling is saved in two taps and is still there after a reload', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Save check-in');
  await expect(app.text('Saved in this browser.')).toBeVisible();
  await app.page.reload();
  await app.go('Journal');
  await expect(app.button(/Grateful/)).toBeVisible();
});

test('a note is optional, and adding one later keeps one check-in', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Save check-in');
  await app.press('Add a note');
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('The neighbors shared their tomatoes.');
  await app.press('Save note');
  await app.go('Journal');
  await expect(app.button(/Grateful.*tomatoes/)).toBeVisible();
  await expect(app.page.getByRole('button', { name: /Grateful/ })).toHaveCount(1);
});

test('a sensation can be saved with no feeling', async ({ app }) => {
  await app.open();
  await app.word('Racing heart');
  await app.press('Save check-in');
  await app.go('Journal');
  await expect(app.button(/^Racing heart, .*PM$/)).toBeVisible();
});

test('starting from the body offers words and chooses none', async ({ app }) => {
  await app.open();
  await app.press("I'm not sure");
  await app.page.getByRole('dialog').getByRole('tab', { name: 'In your body' }).click();
  await app.page.getByRole('button', { name: /^Tight chest/ }).first().click();
  await expect(app.text('Do any of these fit?')).toBeVisible();
  await app.press('Save without a feeling');
  await app.go('Journal');
  await expect(app.button(/^Tight chest, .*PM$/)).toBeVisible();
});

test('several feelings go in one check-in', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.word('Playful');
  await app.word('Connection');
  await app.press('Just Connection');
  await app.press('Save check-in');
  await app.go('Journal');
  await expect(app.button(/Grateful, Playful, Connection/)).toBeVisible();
});

test('someone who is not sure can look words up and leave without saving', async ({ app }) => {
  await app.open();
  await app.press("I'm not sure");
  await app.page.getByLabel('Describe it in your own words').fill('left out');
  await expect(app.page.getByRole('dialog').getByRole('button')).not.toHaveCount(0);
  await app.press('Back');
  await app.go('Journal');
  await expect(app.text('Nothing here yet')).toBeVisible();
});

test('works with only a keyboard', async ({ app }) => {
  await app.open();
  const wheel = app.page.getByLabel('Feelings wheel', { exact: true });
  for (let i = 0; i < 12 && !(await wheel.evaluate((el) => el === document.activeElement)); i++) await app.page.keyboard.press('Tab');
  await expect(wheel).toBeFocused();
  await app.page.keyboard.press('ArrowUp');
  await app.page.keyboard.press('ArrowRight');
  await expect(wheel).toHaveAttribute('aria-valuetext', /\w+\. \w+/);
  await app.page.keyboard.press('Enter');
  await expect(app.text('Is one of these closer?')).toBeVisible();
  await app.page.keyboard.press('ArrowRight');
  await app.page.keyboard.press('Enter');
  const save = app.button('Save check-in');
  for (let i = 0; i < 12 && !(await save.evaluate((el) => el === document.activeElement)); i++) await app.page.keyboard.press('Shift+Tab');
  await app.page.keyboard.press('Enter');
  await expect(app.text('Saved in this browser.')).toBeVisible();
});

test('says at once when the browser will not keep check-ins', async ({ page, app }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get: () => { throw new DOMException('denied', 'SecurityError'); } });
  });
  await app.open();
  await expect(app.text(/This browser won't let the app save/)).toBeVisible();
});
