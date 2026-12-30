import { expect, test } from './app';

// A browser gives plain http on another machine less than https or localhost: no locks, no randomUUID.
// People who host the web version at home meet this first.
const HOST = 'feelings.test';
const site = new URL(process.env.SITE_URL ?? 'http://127.0.0.1:8099');
const address = `http://${HOST}:${site.port || 80}`;

test.use({ baseURL: address, launchOptions: { args: [`--host-resolver-rules=MAP ${HOST} ${site.hostname}`] } });

test('starts, saves and keeps a draft on plain http', async ({ app }) => {
  await app.open();
  expect(await app.page.evaluate(() => [isSecureContext, 'locks' in navigator, 'randomUUID' in crypto])).toEqual([false, false, false]);
  await app.word('Grateful');
  await expect(app.button('Remove Grateful')).toBeVisible();
  await expect.poll(() => app.page.evaluate(() => JSON.stringify({ ...localStorage }).includes('joy.grateful'))).toBe(true);
  await app.page.reload();
  await expect(app.button('Remove Grateful')).toBeVisible();
  await app.press('Save check-in');
  await expect(app.text('Saved in this browser.')).toBeVisible();
  await app.page.reload();
  await app.go('Journal');
  await expect(app.button(/Grateful/)).toBeVisible();
});
