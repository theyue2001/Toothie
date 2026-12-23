import { closeDialog, expect, game, reopen, run, snapshot, startWithPet, test } from './helpers';

test('the pet can be renamed, but not to nothing', async ({ page }) => {
  await startWithPet(page, { name: '糰子' });
  await page.locator('[aria-label="設定"]').click();
  await page.getByRole('button', { name: '改名' }).click();
  await page.locator('#rename-input').fill('小蘋果牙牙');
  await closeDialog(page, '確定');
  await expect(page.locator('.who-name')).toHaveText('小蘋果牙牙');

  await page.getByRole('button', { name: '改名' }).click();
  await page.locator('#rename-input').fill('   ');
  await closeDialog(page, '確定');
  await expect(page.locator('.toast')).toContainText('不能是空的');
  await expect(page.locator('.who-name')).toHaveText('小蘋果牙牙');

  // the new name is what was saved
  await reopen(page);
  await expect(page.locator('.title-foot')).toContainText('小蘋果牙牙');
});

test('the sound switch is remembered', async ({ page }) => {
  await startWithPet(page);
  await page.locator('[aria-label="設定"]').click();
  await expect(page.locator('#btn-sound')).toContainText('開');
  await page.locator('#btn-sound').click();
  await run(page, 100); // the panel is redrawn on the next frame
  await expect(page.locator('#btn-sound')).toContainText('關');
  expect(await game(page, (t) => t.store.save.settings.sound)).toBe(false);

  await reopen(page);
  await page.locator('#btn-start').click();
  await run(page, 1500);
  await page.locator('[aria-label="設定"]').click();
  await expect(page.locator('#btn-sound')).toContainText('關');
});

test('levelling up and reaching a new friendship stage are celebrated', async ({ page }) => {
  await startWithPet(page);
  // two points short of level 2; flossing away a problem is worth more than that
  await game(page, (t) => {
    t.store.save.xp = t.store.level().need - 2;
    t.store.debugToggleCondition('food_stuck');
  });
  await run(page, 500);
  await page.locator('[data-care="floss"]').click();
  await run(page, 4000, 500);
  await expect(page.locator('.dialog h2')).toHaveText('升到 Lv.2 了！');
  await closeDialog(page);
  await expect(page.locator('.who-level')).toHaveText('Lv.2');

  // one point short of the next stage; a snack adds one
  await game(page, (t) => t.store.debugSetStats({ bond: 24 }));
  await page.locator('[data-nav="shop"]').click();
  await page.locator('[data-food="water"]').click();
  await run(page, 3000, 500);
  await expect(page.locator('.dialog h2')).toHaveText('親密度提升！');
  await expect(page.locator('.dialog-body')).toContainText('朋友');
});

test('clearing the record asks first, then starts over', async ({ page }) => {
  await startWithPet(page);
  await page.locator('[aria-label="設定"]').click();
  await page.locator('#btn-reset').click();
  await expect(page.locator('.dialog h2')).toHaveText('要清除紀錄嗎？');
  await closeDialog(page, '先不要');
  expect(await game(page, (t) => t.store.hasPet)).toBe(true);

  await page.locator('#btn-reset').click();
  await closeDialog(page, '清除');
  await run(page, 1200, 400);
  expect(await game(page, (t) => t.store.hasPet)).toBe(false);
  await expect(page.locator('#btn-start')).toHaveText('開始遊戲');

  await reopen(page);
  await expect(page.locator('#btn-start')).toHaveText('開始遊戲');
  expect((await snapshot(page)).diary).toEqual([]);
});
