import { defineConfig } from '@playwright/test';

// The tests drive the Google Chrome that is already installed on this machine
// (channel: 'chrome'), so no browser download is needed.
//
// By default they run against the development server, which is started if it
// is not running yet. To test a built copy instead (for example the `dist`
// folder served from a sub-folder of some host), give its address:
//   E2E_BASE_URL=http://127.0.0.1:4173/ npm run test:e2e
// The address must end with a slash.
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: external ?? 'http://127.0.0.1:5173/',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    screenshot: 'only-on-failure',
  },
  webServer: external
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
