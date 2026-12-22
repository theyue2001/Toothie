import { TUNING } from './tuning';
import { STAT_KEYS, type ConditionId, type Stats } from './types';

export function clampStat(v: number): number {
  return Math.max(0, Math.min(100, v));
}

/**
 * Add `effects` to `stats` in place and return what actually changed.
 *
 * - Bond never goes down.
 * - With `floors`, a negative change stops at the floor. A value that is
 *   already below its floor is left where it is.
 */
export function applyEffects(stats: Stats, effects: Partial<Stats>, floors?: Stats): Partial<Stats> {
  const applied: Partial<Stats> = {};
  for (const key of STAT_KEYS) {
    const delta = effects[key];
    if (!delta) continue;
    if (key === 'bond' && delta < 0) continue;
    const before = stats[key];
    let after = before + delta;
    if (delta < 0 && floors) after = Math.max(Math.min(before, floors[key]), after);
    after = clampStat(after);
    if (after !== before) {
      stats[key] = after;
      applied[key] = after - before;
    }
  }
  return applied;
}

/** Let `hours` of ordinary life pass: teeth get dirtier, mood drifts down. */
export function decay(stats: Stats, conditions: readonly ConditionId[], hours: number): void {
  const cfg = TUNING.stats;
  let left = Math.max(0, hours);
  while (left > 1e-9) {
    const dt = Math.min(0.25, left);
    left -= dt;
    lower(stats, 'clean', cfg.decayPerHour.clean * dt, cfg.floors.clean);
    lower(stats, 'mood', cfg.decayPerHour.mood * dt, cfg.floors.mood);
    if (stats.clean < cfg.dirtyBelow) {
      lower(stats, 'health', cfg.healthLossPerHourWhenDirty * dt, cfg.floors.health);
    } else if (stats.clean >= cfg.cleanAbove && conditions.length === 0) {
      stats.health = clampStat(stats.health + cfg.healthGainPerHourWhenClean * dt);
    }
  }
}

function lower(stats: Stats, key: keyof Stats, amount: number, floor: number): void {
  if (stats[key] <= floor) return;
  stats[key] = Math.max(floor, stats[key] - amount);
}

/** Keep only the changes worth showing (at least one whole point). */
export function roundEffects(effects: Partial<Stats> | undefined): Partial<Stats> | undefined {
  if (!effects) return undefined;
  const out: Partial<Stats> = {};
  let any = false;
  for (const key of STAT_KEYS) {
    const v = effects[key];
    if (v === undefined) continue;
    const r = Math.round(v);
    if (r !== 0) {
      out[key] = r;
      any = true;
    }
  }
  return any ? out : undefined;
}
