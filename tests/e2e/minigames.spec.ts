import type { Page } from '@playwright/test';
import { closeDialog, expect, run, snapshot, startWithPet, test } from './helpers';

/** How wide the picture side of every card is drawn: nothing at all while a card is face down. */
const pictureWidths = (page: Page): Promise<number[]> =>
  page.locator('.memory-card .memory-front').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));

test('memory game: matching every pair pays a reward', async ({ page }) => {
  await startWithPet(page);
  const before = await snapshot(page);
  await page.locator('[data-nav="games"]').click();
  await page.locator('[data-game="memory"]').click();
  await expect(page.locator('#ui')).toHaveAttribute('data-screen', 'mini');
  await expect(page.locator('.memory-card')).toHaveCount(12);
  await run(page, 2600, 500); // the cards are shown for a moment, then turn over
  await expect(page.locator('.memory-card.is-open')).toHaveCount(0);
  expect((await pictureWidths(page)).filter((w) => w > 0)).toEqual([]); // no picture can be seen

  // which cards belong together
  const faces = await page.locator('.memory-card .memory-img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src') ?? ''));
  const byFace = new Map<string, number[]>();
  faces.forEach((face, index) => byFace.set(face, [...(byFace.get(face) ?? []), index]));
  const pairs = [...byFace.values()];
  expect(pairs).toHaveLength(6);

  // a wrong pair turns back over
  await page.locator(`.memory-card[data-index="${pairs[0]![0]}"]`).click();
  await run(page, 300, 450);
  const shown = await pictureWidths(page); // only the card that was tapped shows its picture
  expect(shown.filter((w) => w > 0)).toHaveLength(1);
  expect(shown[pairs[0]![0]!]).toBeGreaterThan(40);
  await page.locator(`.memory-card[data-index="${pairs[1]![0]}"]`).click();
  await run(page, 1500, 300);
  await expect(page.locator('.memory-card.is-open')).toHaveCount(0);

  for (const [a, b] of pairs) {
    await page.locator(`.memory-card[data-index="${a}"]`).click();
    await run(page, 300, 100);
    await page.locator(`.memory-card[data-index="${b}"]`).click();
    await run(page, 600, 100);
  }
  await run(page, 1200, 500);
  await expect(page.locator('.dialog h2')).toBeVisible();
  const after = await snapshot(page);
  expect(after.coins).toBeGreaterThan(before.coins);
  expect(after.xp).toBeGreaterThan(before.xp);

  await closeDialog(page, '回小屋');
  expect((await snapshot(page)).screen).toBe('home');
});

test('spot the difference: a miss, a hint, then all five', async ({ page }) => {
  await startWithPet(page);
  const before = await snapshot(page);
  await page.locator('[data-nav="games"]').click();
  await page.locator('[data-game="spot"]').click();
  await run(page, 600, 500);
  await expect(page.locator('.spot-pic')).toHaveCount(2);

  const pic = page.locator('.spot-pic[data-pic="b"]');
  const box = (await pic.boundingBox())!;
  const unit = box.width / (await pic.evaluate((el) => (el as HTMLElement).offsetWidth));
  type WithAnswers = HTMLElement & { spotAnswers(): { x: number; y: number }[] };
  const answers = await page.locator('.screen.spot').evaluate((el) => (el as WithAnswers).spotAnswers());
  expect(answers).toHaveLength(5);

  // a tap far from every difference is a miss
  const far = [
    { x: 8, y: 8 },
    { x: 444, y: 8 },
  ].find((c) => answers.every((a) => Math.hypot(a.x - c.x, a.y - c.y) > 70))!;
  await page.mouse.click(box.x + far.x * unit, box.y + far.y * unit);
  await run(page, 200, 100);
  await expect(page.locator('.mini-score b')).toHaveText('0/5');

  await page.locator('#btn-spot-hint').click();
  await expect(page.locator('.spot-hint')).toHaveCount(2);
  await run(page, 1700);

  for (const [i, a] of answers.entries()) {
    await page.mouse.click(box.x + a.x * unit, box.y + a.y * unit);
    await run(page, 300, 100);
    await expect(page.locator('.mini-score b')).toHaveText(`${i + 1}/5`);
  }
  await run(page, 1000, 500);
  await expect(page.locator('.dialog h2')).toHaveText('全部找到了！');
  // one hint was used, so not the full three stars
  await expect(page.locator('.dialog .star.on')).toHaveCount(2);
  const after = await snapshot(page);
  expect(after.coins).toBeGreaterThan(before.coins);

  await closeDialog(page, '再玩一次');
  await expect(page.locator('.mini-score b')).toHaveText('0/5');
  await page.locator('#btn-mini-exit').click();
  await run(page, 400);
  expect((await snapshot(page)).screen).toBe('home');
});
