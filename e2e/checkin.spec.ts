import { App, expect, test } from './app';

test('first visit: the wheel is ready, with nothing in the way', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await expect(app.text('What are you feeling?')).toBeVisible();
  await expect(app.button("I'm not sure")).toBeVisible();
  await expect(app.page.getByRole('dialog')).toHaveCount(0);
});

test('a feeling is saved in two taps and is still there after a reload', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Save check-in');
  await expect(app.text('Saved in this browser.')).toBeVisible();
  await app.reload();
  await app.go('Journal');
  await expect(app.button(/Grateful/)).toBeVisible();
});

test('a note is optional, and adding one later keeps one check-in', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Save check-in');
  await app.press('Add a note');
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('The neighbors shared their tomatoes.');
  await app.press('Save changes');
  await app.go('Journal');
  await expect(app.button(/Grateful.*tomatoes/)).toBeVisible();
  await expect(app.page.getByRole('button', { name: /Grateful/ })).toHaveCount(1);
});

test('a sensation can be saved with no feeling', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await app.word('Racing heart');
  await app.press('Save check-in');
  await app.go('Journal');
  await expect(app.button(/^Racing heart, .*PM$/)).toBeVisible();
});

test('words from different families and sensations go in one check-in', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await expect(app.text('Tap any words that fit. Turn the wheel for more.')).toBeVisible();
  await app.word('Connected');
  await expect(app.text('How does your body feel? Tap the outer ring.')).toBeVisible();
  const more = app.text('You can add more, from any color.');
  await expect(more).toBeHidden();
  await app.word('Peaceful');
  await expect(more).toBeVisible();
  for (const word of ['Warm chest', 'Relaxed muscles']) await app.word(word);
  await expect(more).toBeHidden();
  await app.press('Save check-in');
  await app.go('Journal');
  await expect(app.button(/Connected, Peaceful.*Warm chest, Relaxed muscles/)).toBeVisible();
});

test.describe('in Spanish', () => {
  test.use({ locale: 'es-MX' });
  test('the line that says what to do has room on a usual phone', async ({ app }) => {
    await app.open();
    await expect(app.text('Toca palabras que te sirvan. Gira para ver más.')).toBeVisible();
    for (const word of ['Paz', 'Gratitud']) await app.word(word);
    await expect(app.text('Puedes agregar más, de cualquier color.')).toBeVisible();
  });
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
  await expect(app.text(/^Is one of these closer/)).toBeVisible();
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

test('what was picked and written is still there after the page is closed', { tag: '@demo' }, async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Add a note');
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('Half a thought.');
  await app.page.reload();
  await expect(app.button('Remove Grateful')).toBeVisible();
  await app.press('Edit note');
  await expect(app.page.getByRole('textbox', { name: 'What happened?' })).toHaveValue('Half a thought.');
  await app.page.getByRole('dialog').getByRole('button', { name: 'Save check-in' }).click();
  await expect(app.text('Saved in this browser.')).toBeVisible();
  await app.reload();
  await expect(app.button("I'm not sure")).toBeVisible();
});

test('a note on a saved check-in is not dropped without asking', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Save check-in');
  await app.press('Add a note');
  const note = app.page.getByRole('textbox', { name: 'What happened?' });
  await note.fill('Keep me.');
  let asked = 0;
  app.page.on('dialog', (d) => {
    asked++;
    setTimeout(() => void d.dismiss(), 100);
  });
  await app.press('Cancel');
  await app.page.keyboard.press('Escape');
  await expect.poll(() => asked).toBe(2);
  await expect(note).toHaveValue('Keep me.');
});

test('passing through the day with the Tab key changes nothing', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await app.press('Add a note');
  const day = app.button(/^Day: /);
  const before = await day.getAttribute('aria-label');
  await day.click();
  await app.page.keyboard.press('Tab');
  await app.page.keyboard.press('Tab');
  await expect(app.page.getByRole('slider', { name: 'Day' })).toBeFocused();
  expect(await day.getAttribute('aria-label')).toBe(before);
  await app.page.keyboard.press('ArrowUp');
  await expect(day).not.toHaveAttribute('aria-label', before!);
});

test('keeps the drafts of two tabs apart, and gives a new tab the one that was left', async ({ app, context }) => {
  await app.open();
  const other = new App(await context.newPage());
  await other.open();
  await app.word('Grateful');
  await other.word('Relieved');
  await expect(app.button('Remove Grateful')).toBeVisible();
  await expect(other.button('Remove Relieved')).toBeVisible();
  await other.page.reload();
  await expect(other.button('Remove Relieved')).toBeVisible();
  await expect(other.button('Remove Grateful')).toHaveCount(0);
  await other.press('Save check-in');
  await expect(other.text('Saved in this browser.')).toBeVisible();
  await app.page.reload();
  await expect(app.button('Remove Grateful')).toBeVisible();
  await app.page.close();
  const third = new App(await context.newPage());
  await third.open();
  await expect(third.button('Remove Grateful')).toBeVisible();
});

test('keeps a copied tab apart from the first one', async ({ app }) => {
  await app.open();
  await app.word('Grateful');
  await expect.poll(() => app.page.evaluate(() => JSON.stringify({ ...localStorage }).includes('joy.grateful'))).toBe(true);
  // A window a page opens gets a copy of its sessionStorage, as a duplicated tab does.
  const [page] = await Promise.all([app.page.waitForEvent('popup'), app.page.evaluate(() => void window.open(location.href))]);
  const copy = new App(page);
  await copy.word('Relieved');
  await expect(copy.button('Remove Grateful')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('unsaved.')).length === 2)).toBe(true);
  await Promise.all([page.reload(), app.page.reload()]);
  await expect(app.button('Remove Grateful')).toBeVisible();
  await expect(copy.button('Remove Relieved')).toBeVisible();
});

test('answers a sentence, and says where help is', async ({ app }) => {
  await app.open();
  await app.press("I'm not sure");
  const box = app.page.getByRole('textbox', { name: 'Describe it in your own words' });
  await box.fill('everything is too much');
  await expect(app.button(/^Overwhelmed/)).toBeVisible();
  await box.fill('I want to die');
  await expect(app.text(/local emergency number/)).toBeVisible();
  await expect(app.button('Call 988')).toBeVisible();
  // Everything else is still there to choose or write.
  await expect(app.button(/^Something hurts|Sadness/)).toBeVisible();
  await expect(app.button('Write what you notice')).toBeVisible();
  // The words typed are kept nowhere.
  const kept = await app.page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  expect(kept).not.toMatch(/want to die|too much/);
  await app.press('Write what you notice');
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('A made-up note.');
  await app.page.getByRole('dialog').getByRole('button', { name: 'Save check-in' }).click();
  await expect(app.text('Saved in this browser.')).toBeVisible();
});
