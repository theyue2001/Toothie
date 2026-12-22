import { emptyProgress } from './progress';
import { clampStat } from './stats';
import { dayKey, slotIndex, weekKey } from './time';
import { TUNING } from './tuning';
import { STAT_KEYS, type ConditionId, type DiaryEntry, type HeroId, type SaveData } from './types';

/**
 * The save lives in the browser's localStorage: no account, no server, and
 * nothing personal is stored beyond the name the child gives the pet.
 */

export const SAVE_KEY = 'triki.save.v1';
/** A save that could not be read is moved here instead of being thrown away. */
export const BROKEN_KEY = 'triki.save.broken';
export const SAVE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const HEROES: HeroId[] = ['heart', 'molar', 'bigeye'];
const CONDITIONS: ConditionId[] = ['plaque', 'food_stuck', 'cavity_risk', 'crack', 'sensitive'];

export function newSave(now: number, seed: number): SaveData {
  return {
    version: SAVE_VERSION,
    seed: seed >>> 0,
    createdAt: now,
    lastSeen: now,
    lastSlot: slotIndex(now, TUNING.sim.slotMs),
    timeOffset: 0,
    pet: null,
    stats: { ...TUNING.stats.initial },
    conditions: [],
    coins: TUNING.startCoins,
    xp: 0,
    items: {},
    diary: [],
    diarySeq: 0,
    eventLast: {},
    daily: emptyProgress(dayKey(now)),
    weekly: emptyProgress(weekKey(now)),
    bondStage: 0,
    feedTimes: [],
    tipCursor: 0,
    scripted: [],
    flags: { introSeen: false, tutorialDone: false },
    settings: { sound: true },
    totals: {},
  };
}

/**
 * Read a save written by this or an older version. Anything missing or of the
 * wrong shape falls back to a safe default, so a damaged field never crashes
 * the game. Returns null when the text is not a save at all.
 */
export function parseSave(text: string, now: number): SaveData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || typeof raw.version !== 'number' || raw.version < 1) return null;
  if (raw.version > SAVE_VERSION) return null; // written by a newer game: do not guess

  // (Future versions: migrate `raw` step by step here before reading it.)

  const base = newSave(now, num(raw.seed, 1));
  const save: SaveData = base;
  save.createdAt = num(raw.createdAt, now);
  save.lastSeen = num(raw.lastSeen, now);
  save.lastSlot = Math.floor(num(raw.lastSlot, base.lastSlot));
  save.timeOffset = Math.max(0, num(raw.timeOffset, 0));

  if (isRecord(raw.pet) && HEROES.includes(raw.pet.hero as HeroId) && typeof raw.pet.name === 'string') {
    save.pet = {
      hero: raw.pet.hero as HeroId,
      name: cleanName(raw.pet.name) || '牙牙',
      adoptedAt: num(raw.pet.adoptedAt, save.createdAt),
    };
  }
  if (isRecord(raw.stats)) {
    for (const key of STAT_KEYS) save.stats[key] = clampStat(num(raw.stats[key], base.stats[key]));
  }
  if (Array.isArray(raw.conditions)) {
    save.conditions = CONDITIONS.filter((id) => (raw.conditions as unknown[]).includes(id));
  }
  save.coins = Math.max(0, Math.floor(num(raw.coins, base.coins)));
  save.xp = Math.max(0, Math.floor(num(raw.xp, 0)));
  save.items = numberMap(raw.items);
  save.eventLast = numberMap(raw.eventLast);
  save.totals = numberMap(raw.totals);
  if (Array.isArray(raw.diary)) {
    save.diary = (raw.diary as unknown[]).filter(isDiaryEntry).slice(-TUNING.sim.diaryMax);
  }
  save.diarySeq = Math.max(num(raw.diarySeq, 0), ...save.diary.map((e) => e.id), 0);
  save.daily = progress(raw.daily, base.daily.key);
  save.weekly = progress(raw.weekly, base.weekly.key);
  save.bondStage = Math.max(0, Math.floor(num(raw.bondStage, 0)));
  if (Array.isArray(raw.feedTimes)) {
    save.feedTimes = (raw.feedTimes as unknown[]).filter((v): v is number => typeof v === 'number').slice(-10);
  }
  save.tipCursor = Math.max(0, Math.floor(num(raw.tipCursor, 0)));
  if (Array.isArray(raw.scripted)) {
    save.scripted = (raw.scripted as unknown[])
      .filter((s): s is { eventId: string; at: number } => isRecord(s) && typeof s.eventId === 'string' && typeof s.at === 'number')
      .slice(0, 20);
  }
  if (isRecord(raw.flags)) {
    save.flags.introSeen = raw.flags.introSeen === true;
    save.flags.tutorialDone = raw.flags.tutorialDone === true;
  }
  if (isRecord(raw.settings)) save.settings.sound = raw.settings.sound !== false;
  return save;
}

export interface LoadResult {
  save: SaveData | null;
  /** There was something stored, but it could not be read. */
  corrupted: boolean;
}

export function loadFrom(storage: StorageLike, now: number): LoadResult {
  let text: string | null;
  try {
    text = storage.getItem(SAVE_KEY);
  } catch {
    return { save: null, corrupted: false };
  }
  if (text === null) return { save: null, corrupted: false };
  const save = parseSave(text, now);
  if (save) return { save, corrupted: false };
  try {
    storage.setItem(BROKEN_KEY, text);
  } catch {
    // nothing more we can do
  }
  return { save: null, corrupted: true };
}

/** Returns false when the browser refuses to store (private mode, full disk...). */
export function writeTo(storage: StorageLike, save: SaveData): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Trim, drop control characters and keep at most 8 characters. */
export function cleanName(name: string): string {
  const cleaned = name
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(cleaned).slice(0, 8).join('');
}

/** For tests and for browsers where localStorage is unavailable. */
export class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function numberMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(v)) return out;
  for (const [key, value] of Object.entries(v)) {
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

function progress(v: unknown, fallbackKey: string) {
  if (!isRecord(v) || typeof v.key !== 'string') return emptyProgress(fallbackKey);
  return {
    key: v.key,
    counts: numberMap(v.counts),
    claimed: Array.isArray(v.claimed) ? (v.claimed as unknown[]).filter((c): c is string => typeof c === 'string') : [],
  };
}

function isDiaryEntry(v: unknown): v is DiaryEntry {
  return (
    isRecord(v) &&
    typeof v.id === 'number' &&
    typeof v.t === 'number' &&
    typeof v.kind === 'string' &&
    typeof v.eventId === 'string' &&
    typeof v.title === 'string' &&
    typeof v.text === 'string'
  );
}
