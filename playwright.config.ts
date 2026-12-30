import { defineConfig } from '@playwright/test';

// Tests the web build in dist, or a site that is already running: SITE_URL=http://127.0.0.1:8080 npm run test:web
const running = process.env.SITE_URL;
const local = 'http://127.0.0.1:8099';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  workers: 1,
  timeout: 20_000,
  expect: { timeout: 3_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: running ?? local,
    // The Chrome that is already on the computer, here and on GitHub's machines.
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    locale: 'en-US',
    actionTimeout: 3_000,
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: running ? undefined : { command: 'node e2e/server.mjs dist 8099', url: local, reuseExistingServer: false },
});
