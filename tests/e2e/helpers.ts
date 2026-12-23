import { expect, test as base, type Page } from '@playwright/test';
import type { GameStore } from '../../src/core/store';
import type { HeroId } from '../../src/core/types';
import type { App } from '../../src/ui/app';

/**
 * Shared set-up for the browser tests.
 *
 * Every test starts with a fixed date and time (Playwright's fake clock), so
 * the simulation behaves the same on every run. The game's timers and its
 * animation loop follow that clock, and the clock is stopped as soon as the
 * game is open: game time moves only when `run()` moves it, however fast or
 * slow the computer is (`reopen()` lets it run while the page reloads). CSS animations follow real time instead, which is why
 * `run()` also waits for them.
 */

/** The debugging handle the game puts on `window` (see src/main.ts). */
export interface Triki {
  store: GameStore;
  app: App;
  game: { scene: { getScene(key: string): unknown } };
}

export const MORNING = '2026-12-22T10:00:00+08:00';
export const NIGHT = '2026-12-22T23:30:00+08:00';

/** `test`, plus a check that nothing went wrong in the browser console. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') problems.push(`console: ${m.text()}`);
      });
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
      page.on('response', (r) => {
        if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`);
      });
      await use(problems);
      expect(problems, 'errors in the browser').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Open the game on the title screen, at the given date and time. */
export async function boot(page: Page, iso = MORNING): Promise<void> {
  await page.clock.install({ time: new Date(iso) });
  await page.goto('./');
  await page.locator('#btn-start').waitFor();
  await freezeClock(page);
}

/**
 * Reload the page, as a player closing and opening the game again. The game
 * cannot start while the clock is stopped, so the clock runs while it loads.
 */
export async function reopen(page: Page): Promise<void> {
  await page.clock.resume();
  await page.reload();
  await page.locator('#btn-start').waitFor();
  await freezeClock(page);
}

/** Run `fn` inside the page with the game's debugging handle. */
export function game<R, A = null>(page: Page, fn: (t: Triki, arg: A) => R | Promise<R>, arg?: A): Promise<R> {
  return page.evaluate(`(${fn.toString()})(window.__triki, ${JSON.stringify(arg ?? null)})`) as Promise<R>;
}

/**
 * Stop the fake clock from running in real time: from here on, game time only
 * moves when `run()` moves it. Left running, the clock follows real time, and on
 * a slow computer (CI draws every frame in software) a test that counts on a
 * short stretch of game time fails: the pet has finished eating, an outing is
 * already over, six pokes no longer fall within 2.6 seconds. `boot()` calls it.
 */
export async function freezeClock(page: Page): Promise<void> {
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
}

/**
 * Let the game run for `ms` of its own time, then let CSS animations settle.
 *
 * CSS animations and transitions follow real time, not the fake clock. The wait
 * of `settle` milliseconds is enough on a fast computer; on a slow one (CI draws
 * in software) an animation can still be half way, so after that wait this also
 * waits until every animation that has an end has finished.
 */
export async function run(page: Page, ms: number, settle = 300): Promise<void> {
  await page.clock.runFor(ms);
  if (settle > 0) {
    await page.waitForTimeout(settle);
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => undefined)),
      ),
    );
  }
}

/**
 * Run the game a little at a time until `done()` holds. For steps that wait on
 * real time as well as game time, such as loading the pet's pictures after
 * adoption: a fixed `run()` can end before the pictures arrive.
 */
export async function runUntil(page: Page, done: () => Promise<boolean>, maxMs = 10_000): Promise<void> {
  for (let t = 0; t < maxMs; t += 100) {
    if (await done()) return;
    await run(page, 100, 50);
  }
  if (!(await done())) throw new Error(`still waiting after ${maxMs} ms of game time`);
}

export interface StartOptions {
  iso?: string;
  hero?: HeroId;
  name?: string;
  /** Keep the welcome present that arrives 70 seconds after adoption. */
  gift?: boolean;
}

/** Skip the first-visit screens: start in the house with a pet already adopted. */
export async function startWithPet(page: Page, opts: StartOptions = {}): Promise<void> {
  await boot(page, opts.iso);
  await game(
    page,
    (t, a) => {
      t.store.adopt(a.hero, a.name);
      t.store.setFlag('tutorialDone', true);
      if (!a.gift) t.store.save.scripted = [];
      t.store.persist();
    },
    { hero: opts.hero ?? ('heart' as HeroId), name: opts.name ?? '糰子', gift: opts.gift ?? false },
  );
  await reopen(page);
  await page.locator('#btn-start').click();
  await expect(page.locator('#ui')).toHaveAttribute('data-screen', 'home');
  await run(page, 1500);
}

export interface Snapshot {
  screen: string;
  state: string;
  mode: string;
  stats: { health: number; clean: number; mood: number; bond: number };
  coins: number;
  xp: number;
  level: number;
  conditions: string[];
  items: string[];
  diary: string[];
}

/** What the game currently says is true. */
export function snapshot(page: Page): Promise<Snapshot> {
  return game(page, (t) => {
    const s = t.store.save;
    const round = (n: number): number => Math.round(n);
    return {
      screen: document.getElementById('ui')!.dataset.screen ?? '',
      state: t.store.petState(),
      mode: t.app.home.shownMode,
      stats: { health: round(s.stats.health), clean: round(s.stats.clean), mood: round(s.stats.mood), bond: round(s.stats.bond) },
      coins: s.coins,
      xp: s.xp,
      level: t.store.level().level,
      conditions: [...s.conditions],
      items: Object.keys(s.items),
      diary: s.diary.map((d) => d.eventId),
    };
  });
}

/** A point of the stage (design units, 500 wide) in page pixels. */
export function stageToPage(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([sx, sy]) => {
      const ui = document.getElementById('ui')!;
      const rect = ui.getBoundingClientRect();
      const scale = rect.width / ui.offsetWidth;
      return { x: rect.left + sx! * scale, y: rect.top + sy! * scale };
    },
    [x, y],
  );
}

/** Tap the pet where it stands in the house. */
export async function tapPet(page: Page): Promise<void> {
  const p = await game(page, (t) => t.app.petStagePoint());
  if (!p) throw new Error('the pet is not in the house');
  const at = await stageToPage(page, p.x, p.y);
  await page.mouse.click(at.x, at.y);
}

/** Close the open dialog with its first button, or with the one that has `label`. */
export async function closeDialog(page: Page, label?: string): Promise<void> {
  const buttons = page.locator('.dialog-buttons .btn');
  await (label ? buttons.filter({ hasText: label }) : buttons).first().click();
  await run(page, 400);
}
