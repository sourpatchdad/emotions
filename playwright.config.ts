import { env as around } from 'node:process';
import { defineConfig } from '@playwright/test';

// Tests the web build in dist, or a site that is already running: SITE_URL=http://127.0.0.1:8080 npm run test:web
const running = process.env.SITE_URL;
const local = 'http://127.0.0.1:8099';

// A Claude Code session on the web says where its Chrome is. Everywhere else Playwright finds it.
const at = around.CHROME_PATH;
const chrome = at ? { launchOptions: { executablePath: at } } : { channel: 'chrome' };

export default defineConfig({
  testDir: 'e2e',
  // Its own folder, because a run empties it. The pictures in test-results/look and test-results/store stay.
  outputDir: 'test-results/browser',
  workers: 1,
  timeout: 20_000,
  expect: { timeout: 3_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: running ?? local,
    viewport: { width: 390, height: 844 },
    locale: 'en-US',
    actionTimeout: 3_000,
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  // Chrome is already on the computer, here and on GitHub's machines. The other two come with
  // `npx playwright install firefox webkit`: ALL_BROWSERS=1 npm run test:web -- --project=webkit
  projects: [
    { name: 'chrome', use: chrome },
    ...(process.env.ALL_BROWSERS ? [{ name: 'webkit', use: { browserName: 'webkit' as const } }, { name: 'firefox', use: { browserName: 'firefox' as const } }].map((p) => ({ ...p, testIgnore: '**/plainHttp*' })) : []),
  ],
  webServer: running ? undefined : { command: 'node e2e/server.mjs dist 8099', url: local, reuseExistingServer: false },
});
