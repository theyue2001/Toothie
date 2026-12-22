import { describe, expect, it } from 'vitest';
import { newSave, parseSave } from '../../src/core/save';
import { advance, applyEvent, eventWeight } from '../../src/core/sim';
import { Rng } from '../../src/core/rng';
import { HOUR, MINUTE, slotIndex } from '../../src/core/time';
import { TUNING } from '../../src/core/tuning';
import type { GameEventDef, SaveData } from '../../src/core/types';
import { EVENTS, EVENT_BY_ID } from '../../src/data/events';
import { ITEM_BY_ID } from '../../src/data/items';

const at = (hour: number, minute = 0, dayOffset = 0): number =>
  new Date(2026, 0, 5 + dayOffset, hour, minute).getTime();

function adopted(seed: number, t = at(8)): SaveData {
  const save = newSave(t, seed);
  save.pet = { hero: 'heart', name: '圓圓', adoptedAt: t };
  return save;
}

const clone = (save: SaveData): SaveData => parseSave(JSON.stringify(save), save.lastSeen)!;

describe('event data', () => {
  it('has the fifteen events of the proposal, five of each kind', () => {
    for (const kind of ['daily', 'surprise', 'health'] as const) {
      expect(EVENTS.filter((e) => e.kind === kind)).toHaveLength(5);
    }
  });

  it('only refers to items that exist, and every event has text', () => {
    for (const def of EVENTS) {
      expect(def.text.length).toBeGreaterThan(0);
      expect(def.parts.length).toBeGreaterThan(0);
      for (const item of def.items ?? []) expect(ITEM_BY_ID[item], `${def.id} → ${item}`).toBeDefined();
    }
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
  });

  it('can always find something to do in every part of the day', () => {
    const save = adopted(1);
    for (const hour of [7, 12, 15, 20, 23, 3]) {
      const t = at(hour);
      const possible = EVENTS.filter((def) => eventWeight(save, def, slotIndex(t, TUNING.sim.slotMs), t) > 0);
      expect(possible.length, `hour ${hour}`).toBeGreaterThan(1);
    }
  });
});

describe('advance', () => {
  it('does nothing before a pet is adopted', () => {
    const save = newSave(at(8), 5);
    const r = advance(save, at(8, 0, 3));
    expect(r.entries).toHaveLength(0);
    expect(save.stats).toEqual(TUNING.stats.initial);
  });

  it('replays exactly the same life for the same seed', () => {
    const a = adopted(2024);
    const b = adopted(2024);
    advance(a, at(22));
    advance(b, at(22));
    expect(a.diary.length).toBeGreaterThan(0);
    expect(b.diary).toEqual(a.diary);
    expect(b.stats).toEqual(a.stats);
  });

  it('gives different lives to different seeds', () => {
    const lives = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const save = adopted(seed);
      advance(save, at(22));
      lives.add(save.diary.map((e) => e.eventId).join(','));
    }
    expect(lives.size).toBeGreaterThan(6);
  });

  it('never re-rolls a slot: asking again gives nothing new', () => {
    const save = adopted(77);
    const first = advance(save, at(20));
    const again = advance(save, at(20));
    expect(first.entries.length).toBeGreaterThan(0);
    expect(again.entries).toHaveLength(0);
    // ...and reloading the page in between changes nothing either
    const reloaded = clone(save);
    expect(advance(reloaded, at(20)).entries).toHaveLength(0);
  });

  it('happens at the same moments whether the game stayed open or was closed', () => {
    const closed = adopted(31);
    advance(closed, at(18));

    const open = adopted(31);
    for (let t = at(8); t <= at(18); t += 5 * MINUTE) advance(open, t);

    expect(open.diary.map((e) => e.t)).toEqual(closed.diary.map((e) => e.t));
    expect(open.lastSlot).toBe(closed.lastSlot);
  });

  it('puts at most one event in a slot, in time order, never in the future', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const save = adopted(seed);
      const now = at(21);
      advance(save, now);
      const slots = save.diary.map((e) => slotIndex(e.t, TUNING.sim.slotMs));
      expect(new Set(slots).size).toBe(slots.length);
      expect([...slots].sort((x, y) => x - y)).toEqual(slots);
      for (const e of save.diary) expect(e.t).toBeLessThanOrEqual(now);
    }
  });

  it('is gentle after a long absence: few events, values not below the floors', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const save = adopted(seed);
      const now = at(16, 0, 30);
      const r = advance(save, now);
      expect(r.offline).toBe(true);
      expect(r.entries.length).toBeLessThanOrEqual(TUNING.sim.maxEventsPerAdvance);
      for (const e of r.entries) {
        expect(e.offline).toBe(true);
        expect(now - e.t).toBeLessThanOrEqual(TUNING.sim.maxSlotsLookBack * TUNING.sim.slotMs);
      }
      expect(save.stats.health).toBeGreaterThanOrEqual(TUNING.stats.floors.health);
      expect(save.stats.clean).toBeGreaterThanOrEqual(TUNING.stats.floors.clean);
      expect(save.stats.mood).toBeGreaterThanOrEqual(TUNING.stats.floors.mood);
      expect(save.conditions.length).toBeLessThanOrEqual(TUNING.sim.maxOpenConditions);
    }
  });

  it('does not simulate or re-roll when the clock goes backwards', () => {
    const save = adopted(9);
    advance(save, at(20));
    const diary = save.diary.length;
    const slot = save.lastSlot;
    const stats = { ...save.stats };

    const back = advance(save, at(14));
    expect(back.clockWentBack).toBe(true);
    expect(back.entries).toHaveLength(0);
    expect(save.lastSlot).toBe(slot);
    expect(save.stats).toEqual(stats);

    // walking forward again over hours already lived adds nothing
    for (let t = at(14); t <= at(20); t += 10 * MINUTE) advance(save, t);
    expect(save.diary.length).toBe(diary);
  });

  it('recovers when the device clock used to be far in the future', () => {
    const save = adopted(9, at(8, 0, 400));
    advance(save, at(20, 0, 400));
    const r = advance(save, at(9));
    expect(r.clockWentBack).toBe(true);
    expect(save.lastSlot).toBe(slotIndex(at(9), TUNING.sim.slotMs));
    // life goes on from the corrected date
    advance(save, at(21));
    expect(save.diary.some((e) => e.t > at(9) && e.t <= at(21))).toBe(true);
  });

  it('fires a scripted event once, at its time', () => {
    const save = adopted(3, at(8));
    save.scripted.push({ eventId: 'gift', at: at(8, 1) });
    expect(advance(save, at(8, 0, 0) + 30_000).entries).toHaveLength(0);
    const r = advance(save, at(8, 2));
    expect(r.entries.map((e) => e.eventId)).toContain('gift');
    expect(save.items.mystery_box).toBe(1);
    expect(save.scripted).toHaveLength(0);
    expect(advance(save, at(8, 3)).entries).toHaveLength(0);
  });

  it('starts a new day of tasks at midnight and a new week on Monday', () => {
    const save = adopted(4, at(21));
    save.daily.counts.brush = 1;
    save.weekly.counts.clinic = 1;
    advance(save, at(23, 30));
    expect(save.daily.counts.brush).toBe(1);
    advance(save, at(0, 10, 1));
    expect(save.daily.counts.brush).toBeUndefined();
    expect(save.weekly.counts.clinic).toBe(1);
    advance(save, at(0, 10, 7));
    expect(save.weekly.counts.clinic).toBeUndefined();
  });

  it('keeps the diary from growing without end', () => {
    const save = adopted(8);
    for (let day = 0; day < 60; day++) advance(save, at(20, 0, day));
    expect(save.diary.length).toBeLessThanOrEqual(TUNING.sim.diaryMax);
    expect(save.diary.length).toBeGreaterThan(20);
  });
});

describe('events', () => {
  const slotAt = (t: number) => slotIndex(t, TUNING.sim.slotMs);

  it('applies effects, items and the diary entry', () => {
    const save = adopted(1, at(13));
    save.stats.mood = 50;
    save.stats.clean = 80;
    const entry = applyEvent(save, EVENT_BY_ID.bubble_tea!, at(13), new Rng(1), { slot: slotAt(at(13)) });
    expect(save.stats.mood).toBe(58);
    expect(save.stats.clean).toBe(70);
    expect(entry.effects).toEqual({ mood: 8, clean: -10 });
    expect(['bubble_tea_cup', 'receipt']).toContain(entry.item);
    expect(save.items[entry.item!]).toBe(1);
    expect(entry.text).toContain('圓圓');
    expect(entry.text).not.toContain('{name}');
    expect(save.weekly.counts.items).toBe(1);
  });

  it('brings home an item the player does not have yet', () => {
    for (let seed = 0; seed < 30; seed++) {
      const save = adopted(1, at(13));
      save.items.bubble_tea_cup = 2;
      const entry = applyEvent(save, EVENT_BY_ID.bubble_tea!, at(13), new Rng(seed));
      expect(entry.item).toBe('receipt');
    }
  });

  it('does not stack the same health problem, nor more than the limit', () => {
    const save = adopted(1, at(13));
    const t = at(13);
    expect(eventWeight(save, EVENT_BY_ID.food_stuck!, slotAt(t), t)).toBeGreaterThan(0);
    save.conditions = ['food_stuck'];
    expect(eventWeight(save, EVENT_BY_ID.food_stuck!, slotAt(t), t)).toBe(0);
    save.conditions = ['plaque', 'sensitive'];
    expect(eventWeight(save, EVENT_BY_ID.food_stuck!, slotAt(t), t)).toBe(0);
  });

  it('only lets "長期清潔不足" happen when the pet really is dirty', () => {
    const save = adopted(1, at(13));
    const t = at(13);
    expect(eventWeight(save, EVENT_BY_ID.long_dirty!, slotAt(t), t)).toBe(0);
    save.stats.clean = 30;
    expect(eventWeight(save, EVENT_BY_ID.long_dirty!, slotAt(t), t)).toBeGreaterThan(0);
  });

  it('respects the time of day and the cooldown', () => {
    const save = adopted(1);
    const noon = at(13);
    const night = at(23);
    const def = EVENT_BY_ID.bubble_tea!;
    expect(eventWeight(save, def, slotAt(night), night)).toBe(0);
    expect(eventWeight(save, def, slotAt(noon), noon)).toBeGreaterThan(0);
    save.eventLast[def.id] = slotAt(noon) - 1;
    expect(eventWeight(save, def, slotAt(noon), noon)).toBe(0);
    save.eventLast[def.id] = slotAt(noon) - def.cooldownSlots!;
    expect(eventWeight(save, def, slotAt(noon), noon)).toBeGreaterThan(0);
  });

  it('goes out less when the mood is low or the pet needs the dentist', () => {
    const t = at(15);
    const def = EVENT_BY_ID.park_walk!;
    const fine = adopted(1);
    const glum = adopted(1);
    glum.stats.mood = 32;
    const ill = adopted(1);
    ill.conditions = ['crack'];
    const base = eventWeight(fine, def, slotAt(t), t);
    expect(eventWeight(glum, def, slotAt(t), t)).toBeLessThan(base);
    expect(eventWeight(ill, def, slotAt(t), t)).toBeLessThan(base);
  });

  it("follows the pet's personality", () => {
    const t = at(15);
    const def = EVENT_BY_ID.park_walk!; // an "explore" event
    const explorer = adopted(1);
    explorer.pet!.hero = 'bigeye';
    const homebody = adopted(1);
    expect(eventWeight(explorer, def, slotAt(t), t)).toBeGreaterThan(eventWeight(homebody, def, slotAt(t), t));
  });

  it('accepts a custom event table', () => {
    const only: GameEventDef[] = [
      { id: 'test', kind: 'life', title: 't', text: ['{name}!'], parts: ['morning', 'noon', 'afternoon', 'evening', 'night'], weight: 1 },
    ];
    const save = adopted(11);
    advance(save, at(8) + 30 * HOUR, only);
    expect(save.diary.length).toBeGreaterThan(0);
    expect(save.diary.every((e) => e.eventId === 'test')).toBe(true);
  });
});
