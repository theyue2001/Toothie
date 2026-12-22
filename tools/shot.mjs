// Small helper for manual checks: open a page of the dev server in the installed
// Chrome, wait, print console errors and save a screenshot.
//
// usage: node tools/shot.mjs <path> <out.png> [--wait=ms] [--w=390] [--h=844]
//        [--eval="js expression evaluated in the page, result printed"]
//        [--tap=x,y] (CSS px, may be repeated)
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith('--') && !a.startsWith('--tap=')).map((a) => {
    const i = a.indexOf('=');
    return i < 0 ? [a.slice(2), 'true'] : [a.slice(2, i), a.slice(i + 1)];
  }),
);
const taps = args.filter((a) => a.startsWith('--tap=')).map((a) => a.slice(6).split(',').map(Number));
const [path = '/', out = 'shot.png'] = args.filter((a) => !a.startsWith('--'));
const width = Number(flags.w ?? 390);
const height = Number(flags.h ?? 844);
const base = flags.base ?? 'http://127.0.0.1:5173';

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: Number(flags.dpr ?? 2),
  hasTouch: true,
  locale: 'zh-TW',
  timezoneId: 'Asia/Taipei',
});
const page = await context.newPage();
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => problems.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));
page.on('response', (r) => {
  if (r.status() >= 400) problems.push(`[http ${r.status()}] ${r.url()}`);
});

await page.goto(base + path, { waitUntil: 'load' });
await page.waitForTimeout(Number(flags.wait ?? 2500));
for (const [x, y] of taps) {
  await page.mouse.click(x, y);
  await page.waitForTimeout(400);
}
if (flags.eval) {
  const result = await page.evaluate(flags.eval);
  console.log('eval:', JSON.stringify(result, null, 1));
}
await page.screenshot({ path: out });
console.log(problems.length ? problems.join('\n') : 'no console problems');
console.log('saved', out);
await browser.close();
