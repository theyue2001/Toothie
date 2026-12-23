import { NIGHT, closeDialog, expect, game, run, snapshot, startWithPet, tapPet, test } from './helpers';

test('after a day away the game tells what happened meanwhile', async ({ page }) => {
  await startWithPet(page);
  // a fixed seed, so the same things happen on every run of this test
  await game(page, (t) => {
    t.store.save.seed = 20261222;
    t.store.debugSetStats({ clean: 90 });
  });
  const before = await snapshot(page);

  await page.locator('[aria-label="設定"]').click();
  await page.locator('#demo-tools summary').click();
  await page.locator('[data-ff="24"]').click();
  await run(page, 9000, 500);

  await expect(page.locator('.dialog h2')).toHaveText('歡迎回來！');
  expect(await page.locator('.dialog .diary-row').count()).toBeGreaterThan(0);
  const after = await snapshot(page);
  expect(after.diary.length).toBeGreaterThan(before.diary.length);
  expect(after.stats.clean).toBeLessThan(before.stats.clean);
  // being away is never a disaster: nothing drops to zero in one day
  expect(after.stats.health).toBeGreaterThan(20);
  expect(after.stats.clean).toBeGreaterThan(0);

  await closeDialog(page, '看日記');
  await expect(page.locator('.panel .diary-row').first()).toBeVisible();
});

test('the pet goes out, can be called home, and brings back a story', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => t.app.demoTriggerEvent('picnic'));
  await run(page, 7000);
  const out = await snapshot(page);
  expect(out.state).toBe('out');
  expect(out.mode).toBe('out');
  await expect(page.locator('.outcard')).toBeVisible();
  await expect(page.locator('.care')).toBeHidden();

  // nothing can be done to a pet that is not there
  await page.locator('[data-nav="games"]').click();
  await page.locator('[data-game="brush"]').click();
  await expect(page.locator('.toast')).toContainText('出門了');
  expect((await snapshot(page)).screen).toBe('home');
  await page.locator('.panel-close').click();
  await run(page, 400); // the panel slides away

  await page.locator('.outcard .btn').click();
  await run(page, 6000, 500);
  await expect(page.locator('.dialog h2')).toHaveText('與朋友外出野餐');
  const back = await snapshot(page);
  expect(back.items).toContain('picnic_photo');
  expect(back.stats.mood).toBeGreaterThan(out.stats.mood - 1);
  await closeDialog(page);
  expect((await snapshot(page)).mode).toBe('home');
  await expect(page.locator('.care')).toBeVisible();
});

test('a health event points to the care that fixes it', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => t.app.demoTriggerEvent('food_stuck'));
  await run(page, 1500, 500);
  await expect(page.locator('.dialog h2')).toHaveText('食物卡在牙縫中');
  await expect(page.locator('.dialog .need-line')).toContainText('牙線');
  expect((await snapshot(page)).conditions).toEqual(['food_stuck']);

  await closeDialog(page, '用牙線');
  await run(page, 3500);
  expect((await snapshot(page)).conditions).toEqual([]);
});

test('at night the pet sleeps: no snacks in bed, and a tap wakes it', async ({ page }) => {
  await startWithPet(page, { iso: NIGHT });
  await run(page, 9000);
  const asleep = await snapshot(page);
  expect(asleep.state).toBe('sleeping');
  expect(asleep.mode).toBe('inBed');
  await expect(page.locator('.state-chip')).toHaveText('睡覺');

  await page.locator('[data-nav="shop"]').click();
  await page.locator('[data-food="apple"]').click();
  await expect(page.locator('.toast')).toContainText('睡著了');
  expect((await snapshot(page)).coins).toBe(asleep.coins);
  await page.locator('.panel-close').click();
  await run(page, 400);

  await tapPet(page);
  await run(page, 4000);
  const awake = await snapshot(page);
  expect(awake.state).not.toBe('sleeping');
  expect(awake.mode).toBe('home');
});

test("reading today's tooth news completes the daily task", async ({ page }) => {
  await startWithPet(page);
  const before = await snapshot(page);
  await page.locator('[data-nav="diary"]').click();
  await expect(page.locator('.news-card')).not.toHaveClass(/is-read/);
  await page.locator('.news-card').click();
  await expect(page.locator('.dialog h2')).toHaveText('牙齒小報');
  await closeDialog(page, '我讀完了');
  await expect(page.locator('.news-card')).toHaveClass(/is-read/);

  await page.locator('[data-nav="tasks"]').click();
  const task = page.locator('.task-card[data-task="daily_news"]');
  await expect(task).toHaveClass(/is-ready/);
  await task.locator('.btn').click();
  await expect(page.locator('.dialog h2')).toHaveText('任務完成！');
  expect((await snapshot(page)).xp).toBeGreaterThan(before.xp);
});
