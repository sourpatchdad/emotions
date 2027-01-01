import { App, expect, test } from './app';

const sheets = (app: App) => app.page.getByRole('dialog');
const note = (app: App) => app.page.getByRole('textbox', { name: 'What happened?' });
/** Waits until the browser's history has as many entries as there are things to leave. */
const layers = (app: App, count: number) => expect.poll(() => app.page.evaluate(() => (history.state as { feelingsDepth?: number } | null)?.feelingsDepth ?? 0)).toBe(count);
const back = (app: App) => app.page.goBack({ waitUntil: 'commit' });

const ELSEWHERE = 'data:text/html,Another site';
const left = (app: App) => expect.poll(() => app.page.url()).toBe(ELSEWHERE);
/** Chrome swaps one page for another as a site is left. Asked in the middle of that, it refuses, so this asks again. */
const forward = (app: App) => expect(() => app.page.goForward({ waitUntil: 'commit' })).toPass();
test.beforeEach(({ page }) => page.goto(ELSEWHERE));

test('Back leaves the app at once when nothing is open', async ({ app }) => {
  await app.open();
  await back(app);
  await left(app);
});

test('Back closes the page on top, then the one under it, then returns to the tab before', { tag: '@demo' }, async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  await app.press('Change words');
  await layers(app, 3);
  await expect(app.text('What fits?')).toBeVisible();
  await back(app);
  await expect(app.text('What fits?')).toHaveCount(0);
  await expect(note(app)).toHaveValue(/Called Mom/);
  await back(app);
  await expect(sheets(app)).toHaveCount(0);
  await expect(app.tab('Journal')).toHaveAttribute('aria-selected', 'true');
  await layers(app, 1);
  await back(app);
  await expect(app.tab('Check in')).toHaveAttribute('aria-selected', 'true');
  await back(app);
  await left(app);
});

test('Back asks before it drops changes, as often as it is pressed', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  await note(app).fill('Not saved yet.');
  await layers(app, 2);
  const asked: string[] = [];
  let yes = false;
  app.page.on('dialog', (d) => {
    asked.push(d.message());
    // As long as a person takes, at the least.
    setTimeout(() => void (yes ? d.accept() : d.dismiss()), 100);
  });
  for (const times of [1, 2]) {
    await back(app);
    await expect.poll(() => asked.length).toBe(times);
    await layers(app, 2);
    await expect(note(app)).toHaveValue('Not saved yet.');
  }
  yes = true;
  await back(app);
  await expect(sheets(app)).toHaveCount(0);
  await expect(app.button(/Called Mom/)).toBeVisible();
  await layers(app, 1);
});

test('Back returns from the journal to Patterns, which are as they were', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Patterns');
  await app.press('Lonely');
  const link = app.button('See in Journal');
  const top = () => link.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await link.scrollIntoViewIfNeeded();
  const before = await top();
  await link.click();
  await expect(app.tab('Journal')).toHaveAttribute('aria-selected', 'true');
  await expect(app.button(/Quiet house/)).toBeVisible();
  await back(app);
  await expect(app.tab('Patterns')).toHaveAttribute('aria-selected', 'true');
  expect(await top()).toBe(before);
  await layers(app, 1);
  await back(app);
  await expect(app.tab('Check in')).toHaveAttribute('aria-selected', 'true');
  await back(app);
  await left(app);
});

test('Back goes from check-ins with the same word to the one they were opened from', async ({ app }) => {
  await app.open({ diary: true });
  await app.go('Journal');
  await app.press(/Called Mom/);
  await app.press(/^All 2 times you felt grateful/);
  await expect(app.text('2 of 10 check-ins')).toBeVisible();
  await layers(app, 2);
  await back(app);
  await expect(sheets(app).getByText(/Called Mom/)).toBeVisible();
  await layers(app, 2);
  await back(app);
  await expect(sheets(app)).toHaveCount(0);
  await expect(app.button(/Quiet house/)).toBeVisible();
});

test('Back closes an opened feeling and keeps what was picked and written', async ({ app }) => {
  await app.open();
  await app.word('Joy');
  await expect(app.button('Just Joy')).toBeVisible();
  await app.word('Playful');
  await expect(app.button('Remove Playful')).toBeVisible();
  await layers(app, 0);
  await app.word('Calm');
  await expect(app.button('Just Calm')).toBeVisible();
  await layers(app, 1);
  await back(app);
  await expect(app.button('Just Calm')).toHaveCount(0);
  await expect(app.button('Remove Playful')).toBeVisible();
  await app.press('Add a note');
  await note(app).fill('Swings with the kids.');
  await layers(app, 1);
  await back(app);
  await expect(sheets(app)).toHaveCount(0);
  await layers(app, 0);
  // Leaving the site loses nothing either.
  await back(app);
  await left(app);
  await forward(app);
  await app.press('Edit note');
  await expect(note(app)).toHaveValue('Swings with the kids.');
});

test('pages closed by their own button, and a reload, leave nothing for Back to do', async ({ app }) => {
  await app.open({ diary: true });
  await app.press('Settings');
  await layers(app, 1);
  await app.press('Close');
  await layers(app, 0);
  await app.go('Journal');
  await app.press(/Called Mom/);
  await layers(app, 2);
  await app.page.reload();
  await expect(app.tab('Check in')).toBeVisible();
  await layers(app, 0);
  await back(app);
  await left(app);
});

test('Back is not stuck when the browser no longer shows questions, and the changes are kept', async ({ app }) => {
  await app.page.addInitScript(() => void (window.confirm = () => false));
  await app.open({ diary: true });
  await app.go('Journal');
  await app.edit(/Called Mom/);
  await note(app).fill('Not saved yet.');
  await expect.poll(() => app.page.evaluate(() => JSON.stringify({ ...localStorage }))).toContain('Not saved yet.');
  await layers(app, 2);
  await back(app);
  await expect(sheets(app)).toHaveCount(0);
  await app.press(/Called Mom/);
  await expect(note(app)).toHaveValue('Not saved yet.');
  await expect(app.text('You made these changes earlier. They are not saved yet.')).toBeVisible();
  await app.press('Save changes');
  await expect(app.button(/Not saved yet/)).toBeVisible();
  await expect.poll(() => app.page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('Not saved yet.');
});
