import { describe, expect, it } from 'vitest';
import { levelFromXp, xpForNext, bondStageIndex } from '../../src/core/level';
import { derivePetState, plaqueSpotCount, urgentNeed } from '../../src/core/petState';
import { Rng, hashInts, mulberry32 } from '../../src/core/rng';
import { applyEffects, decay } from '../../src/core/stats';
import { dayKey, dayPart, inDailyWindow, slotIndex, weekKey, HOUR } from '../../src/core/time';
import { TUNING } from '../../src/core/tuning';
import type { Stats } from '../../src/core/types';

/** Local time on Monday 2026-01-05 (+ day offset). */
export const at = (hour: number, minute = 0, dayOffset = 0): number =>
  new Date(2026, 0, 5 + dayOffset, hour, minute).getTime();

const stats = (over: Partial<Stats> = {}): Stats => ({ health: 80, clean: 80, mood: 60, bond: 10, ...over });

describe('rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('stays inside 0..1 and spreads out', () => {
    const rng = new Rng(7);
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });

  it('mixes neighbouring slots into different seeds', () => {
    const seen = new Set<number>();
    for (let slot = 247000; slot < 247200; slot++) seen.add(hashInts(123, slot));
    expect(seen.size).toBe(200);
  });

  it('weighted pick ignores zero weights and returns null when nothing is possible', () => {
    const rng = new Rng(1);
    for (let i = 0; i < 50; i++) expect(rng.weighted(['a', 'b', 'c'], (x) => (x === 'b' ? 1 : 0))).toBe('b');
    expect(rng.weighted(['a'], () => 0)).toBeNull();
    expect(rng.weighted([], () => 1)).toBeNull();
  });
});

describe('time', () => {
  it('names the parts of the day like the schedule table', () => {
    expect(dayPart(at(7))).toBe('morning');
    expect(dayPart(at(12))).toBe('noon');
    expect(dayPart(at(15))).toBe('afternoon');
    expect(dayPart(at(20))).toBe('evening');
    expect(dayPart(at(23))).toBe('night');
    expect(dayPart(at(3))).toBe('night');
  });

  it('makes day and week keys from local dates', () => {
    expect(dayKey(at(0, 5))).toBe('2026-01-05');
    expect(dayKey(at(23, 59))).toBe('2026-01-05');
    expect(weekKey(at(9))).toBe('2026-01-05'); // Monday
    expect(weekKey(at(9, 0, 6))).toBe('2026-01-05'); // Sunday of the same week
    expect(weekKey(at(9, 0, 7))).toBe('2026-01-12');
  });

  it('starts a new slot every two hours from local midnight', () => {
    const slot = TUNING.sim.slotMs;
    expect(slotIndex(at(0, 0), slot)).toBe(slotIndex(at(1, 59), slot));
    expect(slotIndex(at(2, 0), slot)).toBe(slotIndex(at(0, 0), slot) + 1);
  });

  it('handles a window that wraps past midnight', () => {
    const { fromMin, toMin } = TUNING.sleep;
    expect(inDailyWindow(at(23), fromMin, toMin)).toBe(true);
    expect(inDailyWindow(at(3), fromMin, toMin)).toBe(true);
    expect(inDailyWindow(at(7), fromMin, toMin)).toBe(false);
    expect(inDailyWindow(at(21, 59), fromMin, toMin)).toBe(false);
  });
});

describe('stats', () => {
  it('clamps to 0..100 and reports what really changed', () => {
    const s = stats({ mood: 95 });
    expect(applyEffects(s, { mood: 10, clean: -200 })).toEqual({ mood: 5, clean: -80 });
    expect(s.mood).toBe(100);
    expect(s.clean).toBe(0);
  });

  it('never lowers bond', () => {
    const s = stats({ bond: 30 });
    applyEffects(s, { bond: -10 });
    expect(s.bond).toBe(30);
  });

  it('stops a loss at the floor, and leaves a value already under it alone', () => {
    const floors = TUNING.stats.floors;
    const s = stats({ clean: 30 });
    applyEffects(s, { clean: -20 }, floors);
    expect(s.clean).toBe(floors.clean);
    const low = stats({ clean: 10 });
    applyEffects(low, { clean: -20 }, floors);
    expect(low.clean).toBe(10);
  });

  it('makes teeth dirtier and the mood lower over time', () => {
    const s = stats({ clean: 80, mood: 60 });
    decay(s, [], 2);
    expect(s.clean).toBeCloseTo(80 - 2 * TUNING.stats.decayPerHour.clean, 5);
    expect(s.mood).toBeCloseTo(60 - 2 * TUNING.stats.decayPerHour.mood, 5);
  });

  it('never decays below the floors, however long the absence', () => {
    const s = stats();
    decay(s, [], 24 * 30);
    expect(s.clean).toBe(TUNING.stats.floors.clean);
    expect(s.mood).toBe(TUNING.stats.floors.mood);
    expect(s.health).toBe(TUNING.stats.floors.health);
  });

  it('costs health only while dirty, and heals while clean and problem-free', () => {
    const dirty = stats({ clean: 30, health: 80 });
    decay(dirty, [], 1);
    expect(dirty.health).toBeCloseTo(78, 5);

    const clean = stats({ clean: 100, health: 80 });
    decay(clean, [], 1);
    expect(clean.health).toBeCloseTo(81, 5);

    const cleanButIll = stats({ clean: 100, health: 80 });
    decay(cleanButIll, ['sensitive'], 1);
    expect(cleanButIll.health).toBe(80);
  });
});

describe('pet state', () => {
  const ctx = (over: Partial<Parameters<typeof derivePetState>[0]> = {}) => ({
    stats: stats(),
    conditions: [],
    sleepTime: false,
    awake: false,
    transient: null,
    ...over,
  });

  it('is normal with middling numbers and happy with good ones', () => {
    expect(derivePetState(ctx())).toBe('normal');
    expect(derivePetState(ctx({ stats: stats({ mood: 90, clean: 90 }) }))).toBe('happy');
  });

  it('is sad when dirty or bored', () => {
    expect(derivePetState(ctx({ stats: stats({ clean: 30 }) }))).toBe('sad');
    expect(derivePetState(ctx({ stats: stats({ mood: 35 }) }))).toBe('sad');
    expect(derivePetState(ctx({ conditions: ['plaque'] }))).toBe('sad');
  });

  it('is angry with food stuck between the teeth', () => {
    expect(derivePetState(ctx({ conditions: ['food_stuck'] }))).toBe('angry');
  });

  it('is sick with low health or a problem only the dentist can fix', () => {
    expect(derivePetState(ctx({ stats: stats({ health: 20 }) }))).toBe('sick');
    expect(derivePetState(ctx({ conditions: ['crack'] }))).toBe('sick');
    expect(derivePetState(ctx({ conditions: ['food_stuck', 'sensitive'] }))).toBe('sick');
  });

  it('sleeps at night unless woken, and a forced look wins over everything', () => {
    expect(derivePetState(ctx({ sleepTime: true }))).toBe('sleeping');
    expect(derivePetState(ctx({ sleepTime: true, awake: true }))).toBe('normal');
    expect(derivePetState(ctx({ sleepTime: true, transient: 'eating' }))).toBe('eating');
  });

  it('names the most urgent care', () => {
    expect(urgentNeed(stats(), [])).toBeNull();
    expect(urgentNeed(stats({ clean: 20 }), [])).toEqual({ care: 'brush' });
    expect(urgentNeed(stats(), ['plaque', 'food_stuck'])).toEqual({ care: 'floss', condition: 'food_stuck' });
    expect(urgentNeed(stats(), ['plaque', 'cavity_risk'])).toEqual({ care: 'clinic', condition: 'cavity_risk' });
  });

  it('shows more plaque spots the dirtier the pet is', () => {
    expect(plaqueSpotCount(90, [])).toBe(0);
    expect(plaqueSpotCount(50, [])).toBe(1);
    expect(plaqueSpotCount(20, [])).toBe(4);
    expect(plaqueSpotCount(90, ['plaque'])).toBe(3);
  });
});

describe('level and bond', () => {
  it('needs more XP for each level', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, into: 0, need: xpForNext(1) });
    expect(levelFromXp(xpForNext(1)).level).toBe(2);
    expect(levelFromXp(xpForNext(1) + xpForNext(2) + 5)).toEqual({ level: 3, into: 5, need: xpForNext(3) });
    expect(xpForNext(2)).toBeGreaterThan(xpForNext(1));
  });

  it('finds the bond stage', () => {
    expect(bondStageIndex(0)).toBe(0);
    expect(bondStageIndex(25)).toBe(1);
    expect(bondStageIndex(74)).toBe(2);
    expect(bondStageIndex(100)).toBe(3);
  });
});

export { HOUR };
