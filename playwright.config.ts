import { defineConfig } from '@playwright/test';

// Two browsers are set up:
//
//   chrome  The Google Chrome that is already installed on this machine
//           (channel: 'chrome'), so no browser download is needed.
//           `npm run test:e2e` uses this one.
//   webkit  Playwright's own build of WebKit, the engine behind Safari on
//           iPhone, iPad and Mac. It has to be downloaded once with
//           `npx playwright install webkit`. `npm run test:e2e:webkit` uses it.
//
// A bare `npx playwright test` runs both.
//
// By default the tests run against the development server, which is started if
// it is not running yet. To test a built copy instead (for example the `dist`
// folder served from a sub-folder of some host), give its address:
//   E2E_BASE_URL=http://127.0.0.1:4173/ npm run test:e2e
// The address must end with a slash.

// This file runs in Node. The project does not load Node's type definitions
// (the game itself is browser code), so the one thing used from Node is declared here.
declare const process: { env: Record<string, string | undefined> };

const external = process.env.E2E_BASE_URL;

// Several tests fast-forward the game's clock by a minute or more, and the game
// draws every simulated frame. On a computer with a graphics card that takes a
// few seconds; on a CI runner, which draws in software, the longest test takes
// five minutes. CI therefore sets E2E_TIMEOUT_MS to give each test longer.
const timeout = Number(process.env.E2E_TIMEOUT_MS) || 60_000;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  timeout,
  // One test at a time, but each test counts on its own when CI splits the run
  // into shards (otherwise a whole file always stays together).
  fullyParallel: true,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: external ?? 'http://127.0.0.1:5173/',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: external
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
