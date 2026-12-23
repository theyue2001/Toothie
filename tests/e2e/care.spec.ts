import type { Page } from '@playwright/test';
import { closeDialog, expect, freezeClock, game, run, snapshot, stageToPage, startWithPet, tapOn, tapPet, test } from './helpers';

/** Where the big pet stands in the brushing close-up (stage units). */
function brushTarget(page: Page): Promise<{ x: number; y: number; w: number; h: number }> {
  return game(page, (t) => {
    const scene = t.game.scene.getScene('brush') as { pet: { x: number; y: number; width: number; height: number } };
    return { x: scene.pet.x, y: scene.pet.y, w: scene.pet.width, h: scene.pet.height };
  });
}

function brushProgress(page: Page): Promise<number> {
  return game(page, (t) => (t.game.scene.getScene('brush') as { progress: number }).progress);
}

/** Drag the brush in rows across the whole body until `until` of the plaque is gone. */
async function scrub(page: Page, until: number): Promise<void> {
  const pet = await brushTarget(page);
  const left = pet.x - pet.w / 2 - 6;
  const right = pet.x + pet.w / 2 + 6;
  let row = 0;
  for (let pass = 0; pass < 4; pass++) {
    for (let y = pet.y - pet.h - 6 + pass * 9; y <= pet.y + 8; y += 22) {
      const a = await stageToPage(page, row % 2 ? right : left, y);
      const b = await stageToPage(page, row % 2 ? left : right, y);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      await page.mouse.up();
      await run(page, 80, 0);
      row += 1;
      if ((await brushProgress(page)) >= until) return;
    }
  }
  throw new Error(`could only brush off ${Math.round((await brushProgress(page)) * 100)}%`);
}

test('petting makes friends; poking again and again makes it cross', async ({ page }) => {
  await startWithPet(page);
  // Being cross depends on six taps within 2.6 seconds of game time; keep game
  // time from running ahead on a slow computer.
  await freezeClock(page);
  const before = await snapshot(page);
  await tapPet(page);
  await run(page, 1200);
  const petted = await snapshot(page);
  expect(petted.stats.bond).toBeGreaterThan(before.stats.bond);

  for (let i = 0; i < 8; i++) {
    await tapPet(page);
    await run(page, 120, 0);
  }
  await run(page, 300);
  const poked = await snapshot(page);
  expect(poked.state).toBe('angry');
  await expect(page.locator('.state-chip')).toHaveText('生氣');

  // one more tap while it is cross is not a friendly pat
  await run(page, 1200);
  await tapPet(page);
  await run(page, 300);
  expect((await snapshot(page)).stats.bond).toBe(poked.stats.bond);

  await run(page, 6000);
  expect((await snapshot(page)).state).not.toBe('angry');
});

test('a snack costs coins, and after a few the pet is full', async ({ page }) => {
  await startWithPet(page);
  const before = await snapshot(page);

  await page.locator('[data-nav="shop"]').click();
  await page.locator('[data-food="apple"]').click();
  await run(page, 500);
  const eating = await snapshot(page);
  expect(eating.coins).toBeLessThan(before.coins);
  expect(eating.state).toBe('eating');
  await expect(page.locator('.panel')).toHaveCount(0);
  await run(page, 4500);

  // water is free: feed it until it has had enough
  for (let guard = 0; guard < 10 && (await game(page, (t) => t.store.feedsLeft())) > 0; guard++) {
    await page.locator('[data-nav="shop"]').click();
    await page.locator('[data-food="water"]').click();
    await run(page, 4500);
  }
  expect(await game(page, (t) => t.store.feedsLeft())).toBe(0);

  const full = await snapshot(page);
  await page.locator('[data-nav="shop"]').click();
  await page.locator('[data-food="water"]').click();
  await expect(page.locator('.toast')).toContainText('吃飽了');
  expect((await snapshot(page)).stats).toEqual(full.stats);
});

/** Count how often the game saves and announces a change (which redraws an open panel). */
function countChanges(page: Page): Promise<void> {
  return game(page, (t) => {
    const w = window as unknown as { __changes: number };
    w.__changes = 0;
    t.store.bus.on('change', () => (w.__changes += 1));
  });
}
function changes(page: Page): Promise<number> {
  return game(page, () => (window as unknown as { __changes: number }).__changes);
}

test('a snack is still bought when the finger is down while the game redraws the panel', async ({ page }) => {
  await startWithPet(page);
  const before = await snapshot(page);
  await page.locator('[data-nav="shop"]').click();
  const apple = page.locator('[data-food="apple"]');
  await apple.waitFor();
  await freezeClock(page); // the pet eats for 3.3 s of game time; do not let a slow computer use it up
  await countChanges(page);

  // finger down on the apple ...
  const box = (await apple.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // ... the game's 5-second tick saves and redraws while it is held ...
  await run(page, 5200, 0);
  expect(await changes(page), 'the game should have announced a change while the finger was down').toBeGreaterThan(0);
  // ... and the finger lifts: still a tap
  await page.mouse.up();
  await run(page, 500);

  const after = await snapshot(page);
  expect(after.coins).toBeLessThan(before.coins);
  expect(after.state).toBe('eating');
});

test('a redraw leaves untouched parts of the open panel alone, and updates the ones that changed', async ({ page }) => {
  await startWithPet(page);
  await page.locator('[data-nav="shop"]').click();
  await page.locator('[data-food="apple"]').waitFor();
  await freezeClock(page);
  await game(page, () => {
    const el = document.querySelector('[data-food="apple"]') as unknown as { __mark?: boolean };
    el.__mark = true;
  });
  const marked = (): Promise<boolean> =>
    game(page, () => !!(document.querySelector('[data-food="apple"]') as unknown as { __mark?: boolean } | null)?.__mark);

  await countChanges(page);
  await run(page, 5200);
  expect(await changes(page)).toBeGreaterThan(0);
  expect(await marked(), 'the same button is still there after the tick').toBe(true);

  // real change: coins go up, the panel shows the new number and keeps working
  const coins = (await snapshot(page)).coins;
  await game(page, (t) => t.store.debugAddCoins(7));
  await run(page, 300);
  await expect(page.locator('.panel .note-coins')).toHaveText(String(coins + 7));
  await tapOn(page, '[data-food="apple"]');
  await run(page, 500);
  expect((await snapshot(page)).state).toBe('eating');
});

test('a panel that is scrolling smoothly is not interrupted by a redraw', async ({ page }) => {
  await startWithPet(page);
  await page.locator('[aria-label="設定"]').click();
  await page.locator('#demo-tools summary').click();
  const top = await game(page, () => {
    const body = document.querySelector('.panel-body') as HTMLElement;
    const max = body.scrollHeight - body.clientHeight;
    body.scrollTo({ top: max, behavior: 'smooth' });
    return max;
  });
  expect(top).toBeGreaterThan(300);
  await countChanges(page);
  await run(page, 5200, 0); // a tick lands while the scroll is under way
  // The scroll follows real time and is slow on a slow computer: wait for it to
  // arrive. A scroll cut short by the redraw would stop and never get there.
  await expect
    .poll(() => game(page, () => (document.querySelector('.panel-body') as HTMLElement).scrollTop), { timeout: 30_000 })
    .toBeGreaterThan(top - 2);
});

test('sweets are fun but leave the teeth dirtier', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => t.store.debugSetStats({ mood: 50, clean: 80 }));
  const before = await snapshot(page);
  await page.locator('[data-nav="shop"]').click();
  await expect(page.locator('[data-food="bubble_tea"]')).toHaveClass(/is-sweet/);
  await page.locator('[data-food="bubble_tea"]').click();
  await run(page, 600);
  const after = await snapshot(page);
  expect(after.stats.clean).toBeLessThan(before.stats.clean);
  expect(after.stats.mood).toBeGreaterThan(before.stats.mood);
});

test('floss clears food stuck between the teeth', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => t.store.debugToggleCondition('food_stuck'));
  await run(page, 600);
  await expect(page.locator('[data-care="floss"]')).toHaveClass(/is-urgent/);
  expect((await snapshot(page)).conditions).toEqual(['food_stuck']);

  await page.locator('[data-care="floss"]').click();
  await run(page, 3500);
  expect((await snapshot(page)).conditions).toEqual([]);
  await expect(page.locator('[data-care="floss"]')).not.toHaveClass(/is-urgent/);
});

test('the clinic mends a cracked tooth and completes the weekly check-up task', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => {
    t.store.debugToggleCondition('crack');
    t.store.debugSetStats({ health: 55 });
  });
  await run(page, 600);
  const sick = await snapshot(page);
  expect(sick.state).toBe('sick');
  await expect(page.locator('[data-care="clinic"]')).toHaveClass(/is-urgent/);

  await page.locator('[data-care="clinic"]').click();
  await expect(page.locator('.dialog h2')).toHaveText('牙醫診所');
  await run(page, 3000, 500);
  await expect(page.locator('.dialog h2')).toHaveText('檢查完成');
  const cured = await snapshot(page);
  expect(cured.conditions).toEqual([]);
  expect(cured.stats.health).toBeGreaterThan(sick.stats.health);
  await closeDialog(page);

  // the weekly task can now be claimed, and it comes with a badge
  await page.locator('[data-nav="tasks"]').click();
  const task = page.locator('.task-card[data-task="weekly_checkup"]');
  await expect(task).toHaveClass(/is-ready/);
  await task.locator('.btn').click();
  await expect(page.locator('.dialog h2')).toHaveText('任務完成！');
  const rewarded = await snapshot(page);
  expect(rewarded.coins).toBeGreaterThan(cured.coins);
  expect(rewarded.items).toContain('badge_checkup');
  await closeDialog(page);
  await expect(task).toHaveClass(/is-claimed/);
});

test('brushing everything off ends the game by itself with three stars', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => {
    t.store.debugSetStats({ clean: 22 });
    t.store.debugToggleCondition('plaque');
  });
  await run(page, 800);
  const dirty = await snapshot(page);
  expect(dirty.conditions).toEqual(['plaque']);
  await expect(page.locator('[data-care="brush"]')).toHaveClass(/is-urgent/);

  await page.locator('[data-care="brush"]').click();
  await expect(page.locator('#ui')).toHaveAttribute('data-screen', 'brush');
  await run(page, 1500);
  expect(await brushProgress(page)).toBe(0);
  await expect(page.locator('.brush-hint')).toBeVisible();

  await scrub(page, 0.94);
  await run(page, 3000, 500);
  await expect(page.locator('.dialog h2')).toHaveText('刷牙完成！');
  await expect(page.locator('.dialog .star.on')).toHaveCount(3);
  await expect(page.locator('.dialog .tip-card')).toBeVisible();
  const clean = await snapshot(page);
  expect(clean.screen).toBe('home');
  expect(clean.conditions).toEqual([]);
  expect(clean.stats.clean).toBeGreaterThan(dirty.stats.clean + 40);
  expect(clean.coins).toBeGreaterThan(dirty.coins);
  await closeDialog(page);

  // today's brushing task is done
  await page.locator('[data-nav="tasks"]').click();
  await expect(page.locator('.task-card[data-task="daily_brush"]')).toHaveClass(/is-ready/);
});

test('a hurried brush still counts, with one star', async ({ page }) => {
  await startWithPet(page);
  await game(page, (t) => t.store.debugSetStats({ clean: 30 }));
  const before = await snapshot(page);
  await page.locator('[data-care="brush"]').click();
  await run(page, 1500);
  await page.locator('#btn-brush-done').click();
  await run(page, 1200, 500);
  await expect(page.locator('.dialog h2')).toHaveText('刷牙完成！');
  await expect(page.locator('.dialog .star.on')).toHaveCount(1);
  expect((await snapshot(page)).stats.clean).toBeGreaterThan(before.stats.clean);
});

test('leaving the brushing game early changes nothing', async ({ page }) => {
  await startWithPet(page);
  const before = await snapshot(page);
  await page.locator('[data-care="brush"]').click();
  await run(page, 1500);
  expect((await snapshot(page)).state).toBe('cleaning');
  await page.locator('#btn-brush-quit').click();
  await run(page, 600);
  const after = await snapshot(page);
  expect(after.screen).toBe('home');
  expect(after.state).not.toBe('cleaning');
  expect(after.stats).toEqual(before.stats);
  expect(after.coins).toBe(before.coins);
});
