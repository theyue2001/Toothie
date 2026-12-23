import { boot, expect, reopen, run, runUntil, snapshot, test } from './helpers';

test('a new player adopts a tooth resident and is shown around', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#btn-start')).toHaveText('開始遊戲');
  await page.locator('#btn-start').click();

  // three introduction slides
  await expect(page.locator('.intro-card h2')).toHaveText('歡迎來到 TRI-KI 的世界');
  await page.locator('#btn-intro-next').click();
  await page.locator('#btn-intro-next').click();
  await expect(page.locator('#btn-intro-next')).toHaveText('去領養');
  await page.locator('#btn-intro-next').click();

  // choose the second resident and give it a name
  await expect(page.locator('.screen.adopt h2')).toHaveText('選一位牙齒居民');
  await expect(page.locator('#pet-name')).not.toHaveValue('');
  await page.locator('.hero-card[data-hero="molar"]').click();
  await expect(page.locator('.hero-card[data-hero="molar"]')).toHaveClass(/is-chosen/);
  await page.locator('#pet-name').fill('阿牙');
  await page.locator('#btn-adopt').click();
  // the pet's pictures load, then the walkthrough starts half a second later
  await runUntil(page, () => page.locator('.tut-card').isVisible());

  // the walkthrough has four steps
  await expect(page.locator('.tut-card')).toBeVisible();
  for (let step = 1; step <= 4; step++) {
    await expect(page.locator('.tut-count')).toHaveText(`${step} / 4`);
    await page.locator('#btn-tut-next').click();
  }
  await expect(page.locator('.tut-card')).toHaveCount(0);

  await expect(page.locator('#ui')).toHaveAttribute('data-screen', 'home');
  await expect(page.locator('.who-name')).toHaveText('阿牙');
  const s = await snapshot(page);
  expect(s.diary).toContain('adopted');
  expect(s.coins).toBeGreaterThan(0);

  // the save survives a reload, and the walkthrough is not shown again
  await reopen(page);
  await expect(page.locator('#btn-start')).toHaveText('繼續遊戲');
  await expect(page.locator('.title-foot')).toContainText('阿牙');
  await page.locator('#btn-start').click();
  await expect(page.locator('#ui')).toHaveAttribute('data-screen', 'home');
  await run(page, 1500);
  await expect(page.locator('.tut-card')).toHaveCount(0);
  await expect(page.locator('.who-name')).toHaveText('阿牙');
});

test('an empty name is not accepted', async ({ page }) => {
  await boot(page);
  await page.locator('#btn-start').click();
  await page.locator('.intro-skip').click();
  await page.locator('#pet-name').fill('   ');
  await page.locator('#btn-adopt').click();
  await expect(page.locator('.toast')).toContainText('取個名字');
  await expect(page.locator('.screen.adopt')).toBeVisible();
});

test('a welcome present arrives a little after moving in', async ({ page }) => {
  await boot(page);
  await page.locator('#btn-start').click();
  await page.locator('.intro-skip').click();
  await page.locator('#btn-adopt').click();
  await runUntil(page, () => page.locator('.tut-card').isVisible());
  await page.locator('#btn-tut-skip').click();
  await run(page, 1000);
  expect((await snapshot(page)).items).toEqual([]);

  await run(page, 75_000, 500);
  await expect(page.locator('.dialog h2')).toBeVisible();
  const s = await snapshot(page);
  expect(s.diary).toContain('gift');
  expect(s.items).toHaveLength(1);
  await page.locator('.dialog-buttons .btn').first().click();
  await run(page, 500);

  // the present is now in the album
  await page.locator('[aria-label="收藏圖鑑"]').click();
  await expect(page.locator('.item-tile:not(.is-locked)')).toHaveCount(1);
});
