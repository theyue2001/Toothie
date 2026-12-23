// Drive the game through several steps in a browser and save screenshots
// along the way. For manual checks while developing; the repeatable tests
// live in tests/e2e.
//
// usage: node tools/drive.mjs <scenario.mjs> [--w=390] [--h=844] [--dpr=2] [--out=dir] [--base=url]
//                             [--browser=chrome|webkit] [--mobile]
//
//   --browser=chrome   the Google Chrome installed on this machine (the default)
//   --browser=webkit   Playwright's WebKit, the engine behind Safari
//                      (download it once with `npx playwright install webkit`)
//   --mobile           behave like a phone browser: the page's viewport meta tag is used
//
// The scenario file exports `default async function (t)` where t has:
//   t.page                 the Playwright page
//   t.shot(name)           save <out>/<name>.png
//   t.wait(ms)
//   t.tap(selector)        tap a DOM element (the first match)
//   t.tapStage(x, y)       tap a point given in stage design units (500 wide)
//   t.drag(points, ms)     drag through stage points
//   t.game(fn, arg)        run fn(window.__triki, arg) in the page
//   t.log(...)
import { chromium, webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith('--')).map((a) => {
    const i = a.indexOf('=');
    return i < 0 ? [a.slice(2), 'true'] : [a.slice(2, i), a.slice(i + 1)];
  }),
);
const scenarioPath = args.find((a) => !a.startsWith('--'));
if (!scenarioPath) {
  console.error('usage: node tools/drive.mjs <scenario.mjs> [--w=390] [--h=844] [--out=dir] [--browser=chrome|webkit] [--mobile]');
  process.exit(2);
}
const outDir = resolve(flags.out ?? '.tools/work/shots');
mkdirSync(outDir, { recursive: true });
const base = flags.base ?? 'http://127.0.0.1:5173';

const browser = flags.browser === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({
  viewport: { width: Number(flags.w ?? 390), height: Number(flags.h ?? 844) },
  deviceScaleFactor: Number(flags.dpr ?? 2),
  hasTouch: true,
  isMobile: flags.mobile === 'true',
  locale: 'zh-TW',
  timezoneId: 'Asia/Taipei',
});
const page = await context.newPage();
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}\n${e.stack ?? ''}`));
page.on('requestfailed', (r) => {
  // a reload or navigation cancels whatever was still loading: that is not a fault
  // (Chrome reports it as net::ERR_ABORTED, WebKit as a cancelled load)
  const why = r.failure()?.errorText ?? '';
  if (why === 'net::ERR_ABORTED' || /cancel/i.test(why)) return;
  problems.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`);
});
page.on('response', (r) => {
  if (r.status() >= 400) problems.push(`[http ${r.status()}] ${r.url()}`);
});

/** Stage design units -> CSS pixels of the page. */
async function toPage(x, y) {
  return page.evaluate(
    ([sx, sy]) => {
      const ui = document.getElementById('ui');
      const rect = ui.getBoundingClientRect();
      const scale = rect.width / ui.offsetWidth;
      return { x: rect.left + sx * scale, y: rect.top + sy * scale };
    },
    [x, y],
  );
}

const t = {
  page,
  base,
  log: (...a) => console.log(...a),
  wait: (ms) => page.waitForTimeout(ms),
  shot: async (name) => {
    const file = `${outDir}/${name}.png`;
    await page.screenshot({ path: file });
    console.log('shot', file);
  },
  tap: async (selector) => {
    await page.locator(selector).first().click();
  },
  tapStage: async (x, y) => {
    const p = await toPage(x, y);
    await page.mouse.click(p.x, p.y);
  },
  drag: async (points, ms = 600) => {
    const first = await toPage(points[0][0], points[0][1]);
    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    const stepMs = ms / Math.max(1, points.length - 1);
    for (const [x, y] of points.slice(1)) {
      const p = await toPage(x, y);
      await page.mouse.move(p.x, p.y, { steps: 4 });
      await page.waitForTimeout(stepMs);
    }
    await page.mouse.up();
  },
  game: (fn, arg) => page.evaluate(`(${fn.toString()})(window.__triki, ${JSON.stringify(arg ?? null)})`),
};

let failed = false;
try {
  const scenario = (await import(pathToFileURL(resolve(scenarioPath)).href)).default;
  await scenario(t);
} catch (err) {
  failed = true;
  console.error('SCENARIO FAILED:', err?.stack ?? err);
  try {
    await page.screenshot({ path: `${outDir}/_failure.png` });
    console.log('shot', `${outDir}/_failure.png`);
  } catch {
    /* the page is gone */
  }
}
// identical messages are shown once with a count, and long ones are cut
const counts = new Map();
for (const p of problems) {
  const key = p.split('\n').slice(0, 3).join('\n').slice(0, 400);
  counts.set(key, (counts.get(key) ?? 0) + 1);
}
const lines = [...counts].slice(0, 12).map(([text, n]) => (n > 1 ? `(x${n}) ${text}` : text));
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${lines.join('\n')}` : 'no console problems');
await browser.close();
process.exit(failed ? 1 : 0);
