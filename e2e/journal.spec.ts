import { readFile } from 'node:fs/promises';
import { App, expect, test } from './app';

test('check-ins from the earlier version are all here, and its copy is kept', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await expect(app.button(/Called Mom/)).toBeVisible();
  await app.press('Filter');
  await expect(app.button('Show 10 check-ins')).toBeVisible();
  expect(await app.page.evaluate(() => localStorage.getItem('feelings-wheel.check-ins.v1')?.includes('Called Mom'))).toBe(true);
});

test('edits a check-in and keeps the change', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  await app.page.getByRole('dialog').getByRole('textbox').first().fill('Called Mom. We planned the garden.');
  await app.press('Save changes');
  // The page closes once it is saved.
  await expect(app.page.getByRole('dialog')).toHaveCount(0);
  // The journal is still one layer over Check in.
  await app.reload(1);
  await app.go('Journal');
  await expect(app.button(/We planned the garden/)).toBeVisible();
});

test('keeps unsaved changes to a saved check-in through a reload', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  const note = app.page.getByRole('textbox', { name: 'What happened?' });
  await note.fill('Called Mom, and');
  await app.page.reload();
  await app.go('Journal');
  await app.press(/Called Mom/);
  await expect(note).toHaveValue('Called Mom, and');
  await expect(app.text('You made these changes earlier. They are not saved yet.')).toBeVisible();
  await app.press('Save changes');
  await expect(app.button(/Called Mom, and/)).toBeVisible();
  await app.press(/Called Mom, and/);
  await expect(app.button('Save changes')).toHaveCount(0);
});

test('gives changes a closed tab left to the next one that opens that check-in', async ({ app, context }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('Called Mom, and');
  const next = new App(await context.newPage());
  await expect.poll(() => app.page.evaluate(() => JSON.stringify({ ...localStorage }).includes('Called Mom, and'))).toBe(true);
  await app.page.close();
  await next.open();
  await next.go('Journal');
  await next.press(/Called Mom/);
  await expect(next.page.getByRole('textbox', { name: 'What happened?' })).toHaveValue('Called Mom, and');
  await expect(next.text('You made these changes earlier. They are not saved yet.')).toBeVisible();
});

test('deletes only after a yes', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Quiet house/);
  app.page.once('dialog', (d) => d.dismiss());
  await app.press('Delete this check-in');
  await expect(app.button('Delete this check-in')).toBeVisible();
  app.page.once('dialog', (d) => d.accept());
  await app.press('Delete this check-in');
  await expect(app.button('Delete this check-in')).toHaveCount(0);
  await expect(app.page.getByRole('button', { name: /Quiet house/ })).toHaveCount(0);
});

test('searches notes, and tells no match from an empty journal', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  const search = app.page.getByRole('textbox', { name: 'Search', exact: true });
  await search.fill('garden');
  await expect(app.text('1 of 10 check-ins')).toBeVisible();
  await search.fill('zebra');
  await expect(app.text('No check-ins match')).toBeVisible();
});

test('narrows by feeling and lets go again', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press('Filter');
  await app.page.getByRole('dialog').getByRole('button', { name: 'Anxious', exact: true }).click();
  await app.press('Show 3 check-ins');
  await expect(app.page.getByRole('button', { name: /AM|PM/ })).toHaveCount(3);
  await app.press('Remove filter: Anxious');
  await expect(app.button(/Called Mom/)).toBeVisible();
});

test('patterns show what a day, a feeling and a place in the body hold, and open a check-in', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Patterns');
  await expect(app.text('All of October')).toBeVisible();
  await app.press(/October 21, 2 check-ins/);
  await expect(app.text('Check-ins on this day')).toBeVisible();
  await expect(app.page.getByLabel(/^Grateful, Evening, Called Mom/)).toBeVisible();
  await expect(app.button(/Called Mom/)).toHaveCount(0);
  await app.press('Anxious');
  await expect(app.text('Days you felt anxious')).toBeVisible();
  await expect(app.text('Who with')).toBeVisible();
  // A tap on the body narrows the feeling and never leaves it.
  await app.press(/^Chest\./);
  await expect(app.text('Days you felt anxious here')).toBeVisible();
  await app.press('See in Journal');
  await expect(app.text('1 of 10 check-ins')).toBeVisible();
  await app.press('Back to Patterns');
  await expect(app.text('Days you felt anxious here')).toBeVisible();
  await app.press('Whole month');
  await expect(app.text('All of October')).toBeVisible();
});

test('a saved copy brings everything back in an empty browser', async ({ app, browser, baseURL }) => {
  await app.open({ diary: true });
  await app.press('Settings');
  const download = app.page.waitForEvent('download');
  await app.press('Save a copy');
  const file = await (await download).path();
  expect(JSON.parse(await readFile(file, 'utf8')).checkIns).toHaveLength(10);

  const other = await browser.newPage({ baseURL });
  const { App } = await import('./app');
  const fresh = new App(other);
  await fresh.open();
  await fresh.press('Settings');
  const chooser = other.waitForEvent('filechooser');
  await fresh.press('Restore a copy');
  await (await chooser).setFiles(file);
  await expect(fresh.text('10 check-ins added.')).toBeVisible();
  await fresh.press('Close');
  await fresh.go('Journal');
  await expect(fresh.button(/Called Mom/)).toBeVisible();
  await other.close();
});

test('names the filters in use shortly, and clears them all beside the count', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press('Filter');
  const sheet = app.page.getByRole('dialog').last();
  for (const name of ['Last 30 days', 'Evening', 'Playful']) await sheet.getByText(name, { exact: true }).click();
  await sheet.getByRole('button', { name: 'Show 1 check-in' }).click();
  await expect(app.button('Remove filter: Last 30 days')).toBeVisible();
  const [count, clear] = [await app.text(/^1 of 10/).boundingBox(), await app.button('Clear all').boundingBox()];
  // On one line, not under each other.
  expect(Math.abs(count!.y + count!.height / 2 - clear!.y - clear!.height / 2)).toBeLessThan(4);
  // On a small phone they stand in two rows, far enough apart for a finger.
  await app.page.setViewportSize({ width: 320, height: 568 });
  const at = async (name: string) => (await app.button(`Remove filter: ${name}`).boundingBox())!.y;
  const rows = [...new Set([await at('Playful'), await at('Evening'), await at('Last 30 days')])];
  expect(rows).toHaveLength(2);
  expect(Math.abs(rows[1] - rows[0])).toBeGreaterThanOrEqual(44);
  await app.press('Clear all');
  await expect(app.button(/^Remove filter/)).toHaveCount(0);
  await expect(app.button('Clear all')).toHaveCount(0);
});

test('shares no note, name, place or time until each is switched on', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press('Share check-ins');
  const sheet = app.page.getByRole('dialog');
  await app.press('Format, Picture');
  await sheet.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(sheet.getByText(/Feelings: Grateful/).first()).toBeVisible();
  await expect(sheet.getByText(/She laughed about the garden|Who: Mom|Where: Home|7:10/)).toHaveCount(0);
  await expect(sheet.getByText('Not included: times, notes, people, places.')).toBeVisible();
  await app.press('What to include, Dates, feelings, body sensations');
  await sheet.getByRole('checkbox', { name: 'Notes', exact: true }).click();
  await expect(sheet.getByText(/She laughed about the garden/).first()).toBeVisible();
});

test('shares one check-in as a square picture with its own painting', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/Called Mom/);
  await app.press('Share this check-in');
  const picture = app.page.getByRole('dialog').last().getByRole('img').first();
  /** The picture's shape, and how much of its upper half is color and not paper. */
  const seen = () =>
    picture.evaluate(async (el) => {
      const img = (el instanceof HTMLImageElement ? el : el.querySelector('img'))!;
      const page = Object.assign(document.createElement('canvas'), { width: 100, height: 100 });
      const ctx = page.getContext('2d')!;
      await img.decode();
      ctx.drawImage(img, 0, 0, 100, 100);
      const { data } = ctx.getImageData(0, 0, 100, 55);
      let color = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 25) color++;
      return { ratio: img.naturalWidth / img.naturalHeight, painted: color / 5500 };
    });
  await expect(picture).toBeVisible();
  const { ratio, painted } = await seen();
  expect(ratio).toBe(1);
  expect(painted).toBeGreaterThan(0.4);
});

test('shares on light paper or dark, with the body when it is asked for', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/Called Mom/);
  await app.press('Share this check-in');
  const sheet = app.page.getByRole('dialog').last();
  const picture = sheet.getByRole('img').first();
  /** How tall it is for its width, and how light its paper is. */
  const seen = () =>
    picture.evaluate(async (el) => {
      const img = (el instanceof HTMLImageElement ? el : el.querySelector('img'))!;
      const ctx = Object.assign(document.createElement('canvas'), { width: 10, height: 10 }).getContext('2d')!;
      await img.decode();
      ctx.drawImage(img, 0, 0, 10, 10, 0, 0, 10, 10);
      return { tall: img.naturalHeight > img.naturalWidth, light: ctx.getImageData(5, 5, 1, 1).data[0] > 128 };
    });
  await expect.poll(seen).toEqual({ tall: false, light: true });
  await sheet.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect.poll(seen).toEqual({ tall: false, light: false });
  await sheet.getByRole('checkbox', { name: 'Drawing of the body' }).click();
  await expect.poll(seen).toEqual({ tall: true, light: false });
  // The body says what was felt in it, so it goes with the body sensations.
  await sheet.getByRole('checkbox', { name: 'Body sensations' }).click();
  await expect.poll(seen).toEqual({ tall: false, light: false });
  await expect(sheet.getByRole('checkbox', { name: 'Drawing of the body' })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(sheet.getByRole('button', { name: 'Dark', exact: true })).toHaveCount(0);
});

test('asks before sharing changes that are not saved, and never shows what was taken out', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('Good call.');
  await app.button('Mom').click();
  await app.press('Share this check-in');
  await app.press('Share without saving');
  const sheet = app.page.getByRole('dialog').last();
  for (const name of ['Times', 'Notes', 'Places']) await sheet.getByRole('checkbox', { name, exact: true }).click();
  // Nobody is named anymore, so there is nobody to include.
  await expect(sheet.getByRole('checkbox', { name: 'People', exact: true })).toHaveCount(0);
  const [download] = [sheet.getByRole('button', { name: /^(Share|Download)$/ })];
  for (const [format, seen] of [['Picture', () => sheet.getByRole('img')], ['PDF', () => sheet.getByRole('img')], ['Text', () => sheet.getByText(/Good call/)]] as const) {
    await sheet.getByRole('button', { name: format, exact: true }).click();
    await expect(download).toBeEnabled();
    await expect(seen().first()).toBeVisible();
    // A picture says the same to a screen reader.
    const words = () => sheet.evaluate((el) => el.textContent + [...el.querySelectorAll('img, [role=img]')].map((i) => `${i.getAttribute('alt')} ${i.getAttribute('aria-label')}`).join(' '));
    await expect.poll(words).toContain('Good call.');
    expect(await words()).not.toMatch(/She laughed|Mom/);
  }
});

test('keeps both notes when two tabs change the same check-in, until one is chosen', async ({ app, context }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  const note = (page: App) => page.page.getByRole('textbox', { name: 'What happened?' });
  await note(app).fill('From the first tab.');
  const other = new App(await context.newPage());
  await other.open();
  await other.go('Journal');
  await other.edit(/Called Mom/);
  await note(other).fill('From the second tab.');
  await other.press('Save changes');
  await expect(app.text('Changed in two places')).toBeVisible();
  // It is still a question after the first tab is closed and its draft is found again.
  await app.page.close();
  await other.page.reload();
  await other.go('Journal');
  await other.press(/From the second tab/);
  await expect(other.text('Changed in two places')).toBeVisible();
  await expect(other.button('Save changes')).toBeDisabled();
  await other.press('Note: Keep both');
  await expect(note(other)).toHaveValue('From the second tab.\n\nFrom the first tab.');
  await other.press('Save changes');
  await expect(other.button(/From the second tab/)).toBeVisible();
});

test('does not lose words typed on a check-in that another tab deletes', async ({ app, context }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Quiet house/);
  await app.page.getByRole('textbox', { name: 'What happened?' }).fill('Quiet house, and a call.');
  const other = new App(await context.newPage());
  await other.open();
  await other.go('Journal');
  await other.edit(/Quiet house/);
  other.page.once('dialog', (d) => d.accept());
  await other.press('Delete this check-in');
  await expect(app.text(/This check-in was deleted somewhere else/)).toBeVisible();
  await app.press('Save it again');
  await expect(app.button(/Quiet house, and a call/)).toBeVisible();
});

test('patterns stay as they were left while another page is open', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Patterns');
  await app.press('Lonely');
  const row = app.page.getByLabel(/^Lonely, Mon 19/);
  const top = () => row.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  /** How far down its page is. */
  const down = () =>
    row.evaluate((el) => {
      let at: Element | null = el;
      while (at && !(/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight)) at = at.parentElement;
      return Math.round(at?.scrollTop ?? 0);
    });
  // The tap changed how tall the page is, and it glides there.
  await expect(row).toBeVisible();
  const moving = () => app.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  await expect.poll(moving).toBe(0);
  await app.page.mouse.move(195, 500);
  await app.page.mouse.wheel(0, 90);
  // The browser scrolls a moment after the wheel has turned.
  await expect.poll(down).toBe(90);
  await expect.poll(async () => (await top()) < 844).toBe(true);
  const before = await top();
  await app.go('Journal');
  await app.go('Patterns');
  await expect(app.text('Days you felt lonely')).toBeVisible();
  expect(await down()).toBe(90);
  expect(await top()).toBe(before);
});

test('goes from a check-in to others with the same word and back to it', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/Called Mom/);
  await app.press(/^All 2 times you felt grateful/);
  await expect(app.text('2 of 10 check-ins')).toBeVisible();
  await app.press('Back to the check-in');
  await expect(app.page.getByRole('dialog').getByText(/Called Mom/)).toBeVisible();
  await app.press('Close');
  await expect(app.button(/Quiet house/)).toBeVisible();
});

test('puts what was typed in the search in a note only when asked', async ({ app }) => {
  await app.open();
  await app.press("I'm not sure");
  const search = app.page.getByPlaceholder('Describe it in your own words');
  await search.fill('zzz sideways day');
  await app.press('Back');
  expect(await app.page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('sideways');
  await app.press("I'm not sure");
  await expect(search).toHaveValue('');
  await search.fill('zzz sideways day');
  await app.press('Put this in a note');
  await expect(app.page.getByRole('textbox', { name: 'What happened?' })).toHaveValue('zzz sideways day');
});
