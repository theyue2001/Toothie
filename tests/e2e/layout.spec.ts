import type { Page } from '@playwright/test';
import { expect, run, startWithPet, test } from './helpers';

/**
 * The stage is 500 units wide and 800 to 1080 tall, scaled to the window.
 * These tests check that nothing is cut off or overlapping at the sizes of a
 * small phone, a tall phone, a tablet and a desktop window.
 */

const SIZES = [
  { name: 'small phone', width: 375, height: 667 },
  { name: 'tall phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1280, height: 800 },
];

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where an element is, in page pixels. */
function boxOf(page: Page, selector: string): Promise<Box> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });
}

const inside = (inner: Box, outer: Box, slack = 1): boolean =>
  inner.left >= outer.left - slack &&
  inner.top >= outer.top - slack &&
  inner.right <= outer.right + slack &&
  inner.bottom <= outer.bottom + slack;

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('the house screen fits', async ({ page }) => {
      await startWithPet(page);
      const stage = await boxOf(page, '#stage');
      expect(inside(stage, { left: 0, top: 0, right: size.width, bottom: size.height })).toBe(true);
      // no scroll bars
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);

      const hud = await boxOf(page, '.hud');
      const care = await boxOf(page, '.care');
      const nav = await boxOf(page, '.nav');
      for (const box of [hud, care, nav]) expect(inside(box, stage)).toBe(true);
      expect(hud.bottom).toBeLessThanOrEqual(care.top);
      expect(care.bottom).toBeLessThanOrEqual(nav.top + 1);

      // the pet stands between the status bar and the care buttons
      const pet = await page.evaluate(() => {
        const t = (window as unknown as { __triki: { app: { petStagePoint(): { x: number; y: number } | null } } }).__triki;
        const ui = document.getElementById('ui')!;
        const r = ui.getBoundingClientRect();
        const p = t.app.petStagePoint()!;
        return { x: r.left + p.x * (r.width / ui.offsetWidth), y: r.top + p.y * (r.width / ui.offsetWidth) };
      });
      expect(pet.y).toBeGreaterThan(hud.bottom);
      expect(pet.y).toBeLessThan(care.top);
    });

    test('panels, dialogs and the mini-games fit', async ({ page }) => {
      await startWithPet(page);
      const stage = await boxOf(page, '#stage');

      await page.locator('[data-nav="shop"]').click();
      await run(page, 400);
      await page.locator('.panel').evaluate(async (panel) => {
        await Promise.all(panel.getAnimations().map((animation) => animation.finished));
      });
      expect(inside(await boxOf(page, '.panel'), stage)).toBe(true);
      expect((await boxOf(page, '.panel')).bottom).toBeLessThanOrEqual((await boxOf(page, '.nav')).top + 1);
      await page.locator('.panel-close').click();

      await page.locator('[aria-label="設定"]').click();
      await page.locator('#btn-reset').click();
      await run(page, 400);
      expect(inside(await boxOf(page, '.dialog'), stage)).toBe(true);
      await page.locator('.dialog-buttons .btn').first().click();
      await run(page, 400);
      await page.locator('.panel-close').click();

      await page.locator('[data-nav="games"]').click();
      await page.locator('[data-game="memory"]').click();
      await run(page, 600, 400);
      for (const selector of ['.memory-grid', '.mini > .btn']) expect(inside(await boxOf(page, selector), stage)).toBe(true);
      expect((await boxOf(page, '.memory-grid')).bottom).toBeLessThanOrEqual((await boxOf(page, '.mini > .btn')).top);
      await page.locator('#btn-mini-exit').click();

      await page.locator('[data-nav="games"]').click();
      await page.locator('[data-game="spot"]').click();
      await run(page, 600, 400);
      const hint = await boxOf(page, '#btn-spot-hint');
      expect(inside(hint, stage)).toBe(true);
      expect((await boxOf(page, '.spot-pic[data-pic="b"]')).bottom).toBeLessThanOrEqual(hint.top);
      await page.locator('#btn-mini-exit').click();

      await page.locator('[data-care="brush"]').click();
      await run(page, 1500, 400);
      for (const selector of ['.brush-top', '#btn-brush-done']) expect(inside(await boxOf(page, selector), stage)).toBe(true);
    });
  });
}
