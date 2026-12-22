import { HERO_BY_ID } from '../data/characters';
import { EVENT_BY_ID, EVENTS } from '../data/events';
import { CONDITION_CARE } from './petState';
import { bump, rollPeriods } from './progress';
import { hashInts, Rng } from './rng';
import { applyEffects, decay, roundEffects } from './stats';
import { dayPart, HOUR, slotIndex, slotStart, tzOffsetMs } from './time';
import { TUNING } from './tuning';
import type { DiaryEntry, EventCondition, GameEventDef, SaveData, Stats } from './types';

/**
 * The pet's own life.
 *
 * Time is cut into 2-hour slots. Each slot gets its own random numbers from
 * (save seed, slot number), which decide whether something happens in that
 * slot and exactly when. `advance` replays every slot between the last visit
 * and now, so the same thing happens whether the game was open or closed, and
 * reloading the page can never re-roll a slot or hand out a reward twice:
 * `save.lastSlot` remembers how far the rolls have been used.
 */

export interface AdvanceResult {
  entries: DiaryEntry[];
  /** Time since the simulation last ran. */
  awayMs: number;
  /** The gap was long enough to count as "the player was away". */
  offline: boolean;
  /** The device clock is behind the save; nothing was simulated. */
  clockWentBack: boolean;
}

interface Moment {
  at: number;
  slot?: number;
  rng: Rng;
  def?: GameEventDef;
}

export function advance(save: SaveData, now: number, defs: readonly GameEventDef[] = EVENTS): AdvanceResult {
  const cfg = TUNING.sim;
  const result: AdvanceResult = { entries: [], awayMs: 0, offline: false, clockWentBack: false };
  const offset = tzOffsetMs(now);
  const current = slotIndex(now, cfg.slotMs, offset);

  if (!save.pet) {
    // Nobody lives here yet.
    save.lastSeen = now;
    save.lastSlot = current;
    return result;
  }

  const gap = now - save.lastSeen;
  if (gap < 0) {
    result.clockWentBack = true;
    save.lastSeen = now;
    if (save.lastSlot - current > cfg.clockResetSlots) {
      // The clock was far in the future before (wrong date on the device?).
      // Start counting from here instead of waiting for that date to come.
      save.lastSlot = current;
      save.daily.key = '';
      save.weekly.key = '';
    }
    rollPeriods(save, now);
    return result;
  }
  result.awayMs = gap;
  result.offline = gap > cfg.offlineGapMs;

  // 1. Which slots have an event, and when.
  const first = Math.max(save.lastSlot + 1, current - cfg.maxSlotsLookBack + 1);
  let decided = Math.max(save.lastSlot, first - 1);
  const rolled: Moment[] = [];
  for (let slot = first; slot <= current; slot++) {
    const rng = new Rng(hashInts(save.seed, slot));
    const at = slotStart(slot, cfg.slotMs, offset) + Math.floor(rng.next() * cfg.slotMs);
    if (at > now) break; // its moment has not come yet (only the current slot can do this)
    decided = slot;
    const chance = dayPart(at) === 'night' ? cfg.eventChanceNight : cfg.eventChanceDay;
    if (rng.next() < chance) rolled.push({ at, slot, rng });
  }
  const moments = rolled.slice(-cfg.maxEventsPerAdvance);

  // Events with a fixed time (welcome gift, demo tools).
  for (const s of save.scripted) {
    if (s.at > now) continue;
    const def = EVENT_BY_ID[s.eventId] ?? defs.find((d) => d.id === s.eventId);
    if (def) moments.push({ at: s.at, def, rng: new Rng(hashInts(save.seed ^ 0x5bd1e995, save.diarySeq + s.at)) });
  }
  save.scripted = save.scripted.filter((s) => s.at > now);
  moments.sort((a, b) => a.at - b.at);

  // 2. Walk through the time that passed: ordinary decay, with events in between.
  let cursor = Math.max(save.lastSeen, now - TUNING.stats.maxOfflineHours * HOUR);
  for (const m of moments) {
    const at = Math.min(now, Math.max(cursor, m.at));
    decay(save.stats, save.conditions, (at - cursor) / HOUR);
    cursor = at;
    rollPeriods(save, at);
    const def = m.def ?? chooseEvent(save, m.slot!, at, m.rng, defs);
    if (def) result.entries.push(applyEvent(save, def, at, m.rng, { offline: result.offline, slot: m.slot }));
  }
  decay(save.stats, save.conditions, (now - cursor) / HOUR);

  save.lastSeen = now;
  save.lastSlot = decided;
  rollPeriods(save, now);
  trimDiary(save);
  return result;
}

function matches(when: EventCondition, stats: Stats): boolean {
  if (when.cleanBelow !== undefined && !(stats.clean < when.cleanBelow)) return false;
  if (when.cleanAbove !== undefined && !(stats.clean > when.cleanAbove)) return false;
  if (when.moodBelow !== undefined && !(stats.mood < when.moodBelow)) return false;
  if (when.moodAbove !== undefined && !(stats.mood > when.moodAbove)) return false;
  if (when.healthBelow !== undefined && !(stats.health < when.healthBelow)) return false;
  if (when.bondAbove !== undefined && !(stats.bond > when.bondAbove)) return false;
  return true;
}

/** How likely `def` is right now (0 = cannot happen). Exported for tests and tuning. */
export function eventWeight(save: SaveData, def: GameEventDef, slot: number, at: number): number {
  if (!def.parts.includes(dayPart(at))) return 0;
  if (def.when && !matches(def.when, save.stats)) return 0;
  const last = save.eventLast[def.id];
  if (last !== undefined && def.cooldownSlots && slot >= last && slot - last < def.cooldownSlots) return 0;
  if (def.addsCondition) {
    if (save.conditions.includes(def.addsCondition)) return 0;
    if (save.conditions.length >= TUNING.sim.maxOpenConditions) return 0;
  }

  let weight = def.weight;
  for (const boost of def.boost ?? []) {
    if (matches(boost.when, save.stats)) weight *= boost.factor;
  }
  const likes = save.pet ? HERO_BY_ID[save.pet.hero]?.likes : undefined;
  for (const tag of def.tags ?? []) weight *= likes?.[tag] ?? 1;
  if (def.outing) {
    // 心情值過低：降低外出意願。 A pet that needs the dentist mostly stays home, too.
    if (save.stats.mood < TUNING.state.sadMoodBelow) weight *= 0.4;
    if (save.conditions.some((id) => CONDITION_CARE[id] === 'clinic')) weight *= 0.25;
  }
  return weight;
}

function chooseEvent(
  save: SaveData,
  slot: number,
  at: number,
  rng: Rng,
  defs: readonly GameEventDef[],
): GameEventDef | null {
  return rng.weighted(defs, (def) => eventWeight(save, def, slot, at));
}

export function applyEvent(
  save: SaveData,
  def: GameEventDef,
  at: number,
  rng: Rng,
  opts: { offline?: boolean; slot?: number } = {},
): DiaryEntry {
  const applied = def.effects ? applyEffects(save.stats, def.effects, TUNING.stats.floors) : undefined;

  let item: string | undefined;
  if (def.items && def.items.length > 0) {
    const fresh = def.items.filter((id) => !save.items[id]);
    item = rng.pick(fresh.length > 0 ? fresh : def.items);
    addItem(save, item);
  }
  if (def.coins) save.coins += def.coins;

  let condition = def.addsCondition;
  if (condition) {
    if (save.conditions.includes(condition)) condition = undefined;
    else save.conditions.push(condition);
  }
  if (opts.slot !== undefined) save.eventLast[def.id] = opts.slot;

  const entry: DiaryEntry = {
    id: ++save.diarySeq,
    t: at,
    kind: def.kind,
    eventId: def.id,
    title: def.title,
    text: fillName(rng.pick(def.text), save),
  };
  const shown = roundEffects(applied);
  if (shown) entry.effects = shown;
  if (def.coins) entry.coins = def.coins;
  if (item) entry.item = item;
  if (condition) entry.condition = condition;
  if (def.outing) entry.outing = true;
  if (opts.offline) entry.offline = true;
  save.diary.push(entry);
  return entry;
}

export function addItem(save: SaveData, itemId: string): void {
  save.items[itemId] = (save.items[itemId] ?? 0) + 1;
  bump(save, 'items');
}

export function addDiary(save: SaveData, entry: Omit<DiaryEntry, 'id'>): DiaryEntry {
  const full: DiaryEntry = { ...entry, id: ++save.diarySeq };
  save.diary.push(full);
  trimDiary(save);
  return full;
}

export function fillName(text: string, save: SaveData): string {
  return text.replaceAll('{name}', save.pet?.name ?? '牙齒居民');
}

function trimDiary(save: SaveData): void {
  const extra = save.diary.length - TUNING.sim.diaryMax;
  if (extra > 0) save.diary.splice(0, extra);
}
