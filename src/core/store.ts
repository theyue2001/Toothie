import { CONDITION_INFO } from '../data/strings';
import { FOOD_BY_ID } from '../data/foods';
import { ITEMS } from '../data/items';
import { TASK_BY_ID, TASKS } from '../data/tasks';
import { TIPS } from '../data/tips';
import { Emitter } from './emitter';
import { bondStageIndex, levelFromXp, type LevelInfo } from './level';
import { CONDITION_CARE, derivePetState, isSleepTime, urgentNeed, type Need } from './petState';
import { bump, claimableTasks, countToday, markClaimed, rollPeriods, taskStatus, type TaskStatus } from './progress';
import { hashInts, randomSeed, Rng } from './rng';
import { cleanName, loadFrom, newSave, SAVE_KEY, writeTo, type StorageLike } from './save';
import { addDiary, addItem, advance, type AdvanceResult } from './sim';
import { applyEffects, clampStat, roundEffects } from './stats';
import { DAY, HOUR, tzOffsetMs } from './time';
import { TUNING } from './tuning';
import type {
  ConditionId,
  DiaryEntry,
  FoodDef,
  HeroId,
  PetStateId,
  Reward,
  SaveData,
  Stats,
  TaskDef,
  TipDef,
} from './types';

export interface Granted {
  coins: number;
  xp: number;
  item?: string;
  /** Levels gained by this reward (usually 0). */
  levelUps: number;
  level: number;
}

export interface BrushResult {
  score: number;
  stars: 1 | 2 | 3;
  cleanGain: number;
  curedPlaque: boolean;
  /** False once today's rewarded brushings are used up. */
  rewarded: boolean;
  granted: Granted;
  tip: TipDef;
}

export interface CareResult {
  ok: boolean;
  reason?: 'out';
  cured: ConditionId[];
  /** Problems this care cannot fix; the player is told what to do instead. */
  remaining: ConditionId[];
  effects: Partial<Stats>;
  rewarded: boolean;
  granted: Granted;
}

export interface FeedResult {
  ok: boolean;
  reason?: 'unknown' | 'out' | 'sleeping' | 'full' | 'coins';
  food?: FoodDef;
  effects?: Partial<Stats>;
}

export interface PetResult {
  kind: 'ignored' | 'woke' | 'poked' | 'petted';
}

export interface MiniGameResult {
  rewarded: boolean;
  granted: Granted;
}

export interface ClaimResult {
  def: TaskDef;
  granted: Granted;
}

export interface StoreEvents extends Record<string, unknown> {
  /** Something in the save changed: redraw what shows it. */
  change: undefined;
  /** New diary entries from the pet's own life. */
  entries: AdvanceResult;
  levelup: { level: number; coins: number };
  bondstage: { index: number; title: string; granted: Granted };
  /** The save was wiped and a new one started. */
  reset: undefined;
}

const NO_GRANT: Reward = {};

/**
 * The one place that changes the save. Screens call these actions and listen
 * on `bus`; nothing here touches the DOM or Phaser, so it runs in unit tests.
 */
export class GameStore {
  save: SaveData;
  readonly bus = new Emitter<StoreEvents>();
  /** False when the browser refused to store the save. */
  storageOk = true;
  /** There was a save in storage that could not be read. */
  hadBrokenSave = false;

  private transient: { state: PetStateId; until: number } | null = null;
  private awakeUntil = 0;
  private pokeTimes: number[] = [];

  constructor(
    private readonly storage: StorageLike,
    private readonly realClock: () => number = Date.now,
  ) {
    const loaded = loadFrom(storage, realClock());
    this.hadBrokenSave = loaded.corrupted;
    this.save = loaded.save ?? newSave(realClock(), randomSeed());
  }

  // ─────────── time ───────────

  /** Game time: the real clock plus whatever the demo tools skipped. */
  now(): number {
    return this.realClock() + this.save.timeOffset;
  }

  /** Let time pass up to now. Call once after loading and then every few seconds. */
  tick(): AdvanceResult {
    const result = advance(this.save, this.now());
    if (result.entries.length > 0) this.bus.emit('entries', result);
    this.commit();
    return result;
  }

  // ─────────── reading ───────────

  get hasPet(): boolean {
    return this.save.pet !== null;
  }

  get petName(): string {
    return this.save.pet?.name ?? '牙齒居民';
  }

  petState(): PetStateId {
    const real = this.realClock();
    if (this.transient && real >= this.transient.until) this.transient = null;
    return derivePetState({
      stats: this.save.stats,
      conditions: this.save.conditions,
      sleepTime: isSleepTime(this.now()),
      awake: real < this.awakeUntil,
      transient: this.transient?.state ?? null,
    });
  }

  /** The look the pet would have with nothing special going on. */
  baseState(): PetStateId {
    return derivePetState({
      stats: this.save.stats,
      conditions: this.save.conditions,
      sleepTime: false,
      awake: true,
      transient: null,
    });
  }

  isNight(): boolean {
    return isSleepTime(this.now());
  }

  level(): LevelInfo {
    return levelFromXp(this.save.xp);
  }

  bondTitle(): string {
    return TUNING.bondStages[bondStageIndex(this.save.stats.bond)]!.title;
  }

  need(): Need | null {
    return urgentNeed(this.save.stats, this.save.conditions);
  }

  tasks(): TaskStatus[] {
    return TASKS.map((def) => taskStatus(this.save, def));
  }

  claimableTasks(): number {
    return claimableTasks(this.save, TASKS);
  }

  unreadDiary(): number {
    return this.save.diary.filter((e) => !e.read).length;
  }

  newsReadToday(): boolean {
    return countToday(this.save, 'news') > 0;
  }

  /** The same tip all day, a different one tomorrow. */
  todayTip(): TipDef {
    const now = this.now();
    const day = Math.floor((now - tzOffsetMs(now)) / DAY);
    return TIPS[hashInts(20261222, day) % TIPS.length]!;
  }

  /** How many more times the pet will eat before it is full. */
  feedsLeft(): number {
    const cfg = TUNING.care.feed;
    const now = this.now();
    const recent = this.save.feedTimes.filter((t) => now - t < cfg.fullWindowMs && t <= now);
    return Math.max(0, cfg.fullAfter - recent.length);
  }

  // ─────────── the pet's momentary looks ───────────

  /**
   * Force a look for a while (eating, being cleaned, out of the house...).
   * While the pet is out, nothing else can take over.
   */
  setTransient(state: PetStateId, ms: number, force = false): void {
    if (!force && this.transient?.state === 'out' && state !== 'out' && this.realClock() < this.transient.until) return;
    this.transient = { state, until: this.realClock() + ms };
    this.bus.emit('change', undefined);
  }

  clearTransient(state?: PetStateId): void {
    if (!this.transient) return;
    if (state && this.transient.state !== state) return;
    this.transient = null;
    this.bus.emit('change', undefined);
  }

  /** Wake the pet (it goes back to sleep after a while at night). */
  wake(): void {
    this.awakeUntil = this.realClock() + TUNING.sleep.awakeMs;
    this.bus.emit('change', undefined);
  }

  // ─────────── actions ───────────

  adopt(hero: HeroId, name: string): void {
    const now = this.now();
    const fresh = newSave(now, this.save.seed || randomSeed());
    fresh.timeOffset = this.save.timeOffset;
    fresh.settings = { ...this.save.settings };
    fresh.flags.introSeen = true;
    fresh.pet = { hero, name: cleanName(name) || '牙牙', adoptedAt: now };
    // A welcome present arrives soon, so the first visit already has a story.
    fresh.scripted.push({ eventId: 'gift', at: now + 70_000 });
    this.save = fresh;
    addDiary(this.save, {
      t: now,
      kind: 'system',
      eventId: 'adopted',
      title: '新的開始',
      text: `${fresh.pet.name} 搬進牙齒小屋了！從今天起，請多多照顧。`,
      read: true,
    });
    this.transient = null;
    this.awakeUntil = this.realClock() + TUNING.sleep.awakeMs;
    this.commit();
  }

  rename(name: string): boolean {
    const cleaned = cleanName(name);
    if (!this.save.pet || !cleaned) return false;
    this.save.pet.name = cleaned;
    this.commit();
    return true;
  }

  /** The player tapped the pet. */
  pet(): PetResult {
    const state = this.petState();
    const real = this.realClock();
    if (!this.save.pet || state === 'out' || state === 'eating' || state === 'cleaning') return { kind: 'ignored' };
    if (state === 'sleeping') {
      this.wake();
      return { kind: 'woke' };
    }
    if (this.isNight()) this.awakeUntil = real + TUNING.sleep.awakeMs;
    // still cross about being poked: more taps do not count as petting
    if (this.transient?.state === 'angry') return { kind: 'poked' };

    const cfg = TUNING.care.pet;
    this.pokeTimes = this.pokeTimes.filter((t) => real - t < cfg.pokeWindowMs);
    this.pokeTimes.push(real);
    if (this.pokeTimes.length >= cfg.pokeLimit) {
      this.pokeTimes = [];
      this.setTransient('angry', cfg.angryMs);
      return { kind: 'poked' };
    }

    rollPeriods(this.save, this.now());
    const n = bump(this.save, 'pet');
    if (n <= cfg.moodPerDay) applyEffects(this.save.stats, { mood: 1 });
    if (n <= cfg.bondPerDay) this.addBond(1);
    this.commit();
    return { kind: 'petted' };
  }

  /** The brushing mini-game ended with `rawScore` (0..1) of the plaque removed. */
  finishBrush(rawScore: number): BrushResult {
    const cfg = TUNING.care.brush;
    const score = Math.max(0, Math.min(1, rawScore));
    const now = this.now();
    rollPeriods(this.save, now);

    const before = this.save.stats.clean;
    applyEffects(this.save.stats, {
      clean: Math.max(cfg.cleanGainMin, cfg.cleanGain * score),
      mood: cfg.moodGain,
      health: cfg.healthGain * score,
    });
    const cleanGain = Math.round(this.save.stats.clean - before);

    let curedPlaque = false;
    if (score >= cfg.clearsPlaqueAt) curedPlaque = this.cure(['plaque']).length > 0;

    const rewarded = bump(this.save, 'brush') <= cfg.rewardedPerDay;
    const granted = this.grant(
      rewarded
        ? { coins: Math.max(1, Math.round(cfg.coins * score)), xp: Math.max(1, Math.round(cfg.xp * score)) }
        : NO_GRANT,
    );
    if (rewarded) this.addBond(cfg.bondGain);

    const tip = TIPS[this.save.tipCursor % TIPS.length]!;
    this.save.tipCursor += 1;

    addDiary(this.save, {
      t: now,
      kind: 'care',
      eventId: 'care_brush',
      title: '刷牙',
      text: `你幫 ${this.petName} 刷了牙，清潔完成度 ${Math.round(score * 100)}%。`,
      effects: roundEffects({ clean: cleanGain }),
      coins: granted.coins || undefined,
      read: true,
    });
    if (score >= 0.6) this.setTransient('happy', 5000);
    this.commit();
    return {
      score,
      stars: score >= 0.9 ? 3 : score >= 0.6 ? 2 : 1,
      cleanGain,
      curedPlaque,
      rewarded,
      granted,
      tip,
    };
  }

  floss(): CareResult {
    const cfg = TUNING.care.floss;
    if (this.petState() === 'out') return this.refused();
    const now = this.now();
    rollPeriods(this.save, now);

    const effects = applyEffects(this.save.stats, { clean: cfg.cleanGain, mood: cfg.moodGain });
    const cured = this.cure(['food_stuck']);
    const rewarded = bump(this.save, 'floss') <= cfg.rewardedPerDay;
    const granted = this.grant(rewarded ? { coins: cfg.coins, xp: cfg.xp } : NO_GRANT);
    if (rewarded) this.addBond(cfg.bondGain);
    if (cured.length > 0) {
      addDiary(this.save, {
        t: now,
        kind: 'care',
        eventId: 'care_floss',
        title: '使用牙線',
        text: `你用牙線幫 ${this.petName} 把牙縫清乾淨了。`,
        effects: roundEffects(effects),
        read: true,
      });
    }
    this.commit();
    return { ok: true, cured, remaining: [...this.save.conditions], effects, rewarded, granted };
  }

  /** Dental clinic: the proposal's 牙醫診所 and 健康檢查 are one visit here. */
  clinic(): CareResult {
    const cfg = TUNING.care.clinic;
    if (this.petState() === 'out') return this.refused();
    const now = this.now();
    rollPeriods(this.save, now);

    const needsDentist = this.save.conditions.filter((id) => CONDITION_CARE[id] === 'clinic');
    const wasWeak = this.save.stats.health < TUNING.state.sickHealthBelow;
    const cured = this.cure(needsDentist);
    const treated = cured.length > 0 || wasWeak;
    const effects = applyEffects(this.save.stats, {
      health: treated ? cfg.healthGainCured : cfg.healthGainRoutine,
      mood: cfg.moodGain,
    });
    const rewarded = bump(this.save, 'clinic') <= cfg.rewardedPerDay;
    const granted = this.grant(rewarded ? { coins: cfg.coins, xp: cfg.xp } : NO_GRANT);
    if (rewarded) this.addBond(cfg.bondGain);

    const names = cured.map((id) => `「${CONDITION_INFO[id].name}」`).join('、');
    addDiary(this.save, {
      t: now,
      kind: 'care',
      eventId: 'care_clinic',
      title: '牙醫診所',
      text:
        cured.length > 0
          ? `你帶 ${this.petName} 到牙醫診所，牙醫師把${names}處理好了。`
          : `你帶 ${this.petName} 到牙醫診所做健康檢查，牙醫師說保持得不錯！`,
      effects: roundEffects(effects),
      read: true,
    });
    this.commit();
    return { ok: true, cured, remaining: [...this.save.conditions], effects, rewarded, granted };
  }

  /** Buy a food and feed it straight away. */
  feed(foodId: string): FeedResult {
    const food = FOOD_BY_ID[foodId];
    if (!food) return { ok: false, reason: 'unknown' };
    const state = this.petState();
    if (state === 'out') return { ok: false, reason: 'out', food };
    // No snacks in bed: a sleeping pet has to be woken first.
    if (state === 'sleeping') return { ok: false, reason: 'sleeping', food };
    if (this.feedsLeft() <= 0) return { ok: false, reason: 'full', food };
    if (this.save.coins < food.price) return { ok: false, reason: 'coins', food };

    const cfg = TUNING.care.feed;
    const now = this.now();
    rollPeriods(this.save, now);
    this.save.coins -= food.price;
    const effects = applyEffects(this.save.stats, food.effects);
    this.save.feedTimes = [...this.save.feedTimes.filter((t) => now - t < cfg.fullWindowMs && t <= now), now];
    if (bump(this.save, 'feed') <= cfg.bondPerDay) this.addBond(cfg.bondGain);
    if (food.sweet) bump(this.save, 'sweets');
    this.commit();
    return { ok: true, food, effects };
  }

  /** The daily "牙齒小報". Returns true the first time it is read today. */
  readNews(): boolean {
    rollPeriods(this.save, this.now());
    const first = bump(this.save, 'news') === 1;
    if (first) this.addBond(TUNING.care.news.bondGain);
    this.commit();
    return first;
  }

  finishMiniGame(game: 'memory' | 'spot'): MiniGameResult {
    const cfg = TUNING.miniGames[game];
    rollPeriods(this.save, this.now());
    const rewarded = bump(this.save, game) <= cfg.rewardedPerDay;
    const granted = this.grant(rewarded ? { coins: cfg.coins, xp: cfg.xp } : NO_GRANT);
    if (rewarded) {
      applyEffects(this.save.stats, { mood: cfg.moodGain });
      this.addBond(1);
    }
    this.commit();
    return { rewarded, granted };
  }

  claimTask(taskId: string): ClaimResult | null {
    const def = TASK_BY_ID[taskId];
    if (!def) return null;
    rollPeriods(this.save, this.now());
    if (!markClaimed(this.save, def)) return null;

    const reward: Reward = { coins: def.reward.coins, xp: def.reward.xp, item: def.reward.item };
    if (def.reward.newItem) {
      // A collectible the player does not have yet; a few extra coins once the album is full.
      const missing = ITEMS.filter((item) => item.id !== 'badge_checkup' && !this.save.items[item.id]);
      if (missing.length > 0) {
        const rng = new Rng(hashInts(this.save.seed, this.save.diarySeq + this.save.xp));
        reward.item = rng.pick(missing).id;
      } else {
        reward.coins = (reward.coins ?? 0) + 30;
      }
    }
    const granted = this.grant(reward);
    this.commit();
    return { def, granted };
  }

  markDiaryRead(): void {
    let changed = false;
    for (const entry of this.save.diary) {
      if (!entry.read) {
        entry.read = true;
        changed = true;
      }
    }
    if (changed) this.commit();
  }

  setSound(on: boolean): void {
    this.save.settings.sound = on;
    this.commit();
  }

  setFlag(flag: keyof SaveData['flags'], value: boolean): void {
    this.save.flags[flag] = value;
    this.commit();
  }

  /** Wipe everything and start over. */
  resetAll(): void {
    try {
      this.storage.removeItem(SAVE_KEY);
    } catch {
      // ignore: the new save below overwrites it anyway
    }
    this.save = newSave(this.realClock(), randomSeed());
    this.transient = null;
    this.awakeUntil = 0;
    this.pokeTimes = [];
    this.persist();
    this.bus.emit('reset', undefined);
    this.bus.emit('change', undefined);
  }

  // ─────────── demo tools (settings → 展示工具) ───────────

  /** Jump ahead in time and show what happened, as if the player had been away. */
  debugFastForward(hours: number): AdvanceResult {
    this.save.timeOffset += Math.max(0, hours) * HOUR;
    this.awakeUntil = 0;
    const result = advance(this.save, this.now());
    result.offline = true;
    if (result.entries.length > 0) this.bus.emit('entries', result);
    this.commit();
    return result;
  }

  debugSetStats(stats: Partial<Stats>): void {
    for (const [key, value] of Object.entries(stats) as [keyof Stats, number][]) {
      this.save.stats[key] = clampStat(value);
    }
    this.save.bondStage = Math.min(this.save.bondStage, bondStageIndex(this.save.stats.bond));
    this.commit();
  }

  debugToggleCondition(id: ConditionId): void {
    if (this.save.conditions.includes(id)) this.cure([id]);
    else this.save.conditions.push(id);
    this.commit();
  }

  debugTriggerEvent(eventId: string): DiaryEntry | null {
    this.save.scripted.push({ eventId, at: this.now() });
    return this.tick().entries[0] ?? null;
  }

  debugAddCoins(n: number): void {
    this.save.coins = Math.max(0, this.save.coins + n);
    this.commit();
  }

  // ─────────── internals ───────────

  persist(): void {
    this.storageOk = writeTo(this.storage, this.save);
  }

  private commit(): void {
    this.persist();
    this.bus.emit('change', undefined);
  }

  private refused(): CareResult {
    return {
      ok: false,
      reason: 'out',
      cured: [],
      remaining: [...this.save.conditions],
      effects: {},
      rewarded: false,
      granted: { coins: 0, xp: 0, levelUps: 0, level: this.level().level },
    };
  }

  private cure(ids: readonly ConditionId[]): ConditionId[] {
    const cured = this.save.conditions.filter((id) => ids.includes(id));
    if (cured.length > 0) this.save.conditions = this.save.conditions.filter((id) => !ids.includes(id));
    return cured;
  }

  private grant(reward: Reward): Granted {
    const before = levelFromXp(this.save.xp).level;
    if (reward.coins) this.save.coins += reward.coins;
    if (reward.xp) this.save.xp += reward.xp;
    if (reward.item) addItem(this.save, reward.item);
    const level = levelFromXp(this.save.xp).level;
    const levelUps = level - before;
    if (levelUps > 0) {
      const coins = levelUps * TUNING.level.coinsPerLevelUp;
      this.save.coins += coins;
      this.bus.emit('levelup', { level, coins });
    }
    const granted: Granted = { coins: reward.coins ?? 0, xp: reward.xp ?? 0, levelUps, level };
    if (reward.item) granted.item = reward.item;
    return granted;
  }

  private addBond(amount: number): void {
    if (amount <= 0) return;
    this.save.stats.bond = clampStat(this.save.stats.bond + amount);
    const index = bondStageIndex(this.save.stats.bond);
    if (index <= this.save.bondStage) return;
    this.save.bondStage = index;
    const title = TUNING.bondStages[index]!.title;
    const granted = this.grant(TUNING.bondStageReward);
    addDiary(this.save, {
      t: this.now(),
      kind: 'system',
      eventId: 'bond_stage',
      title: '親密度提升',
      text: `你和 ${this.petName} 的感情更好了，現在是「${title}」！`,
      coins: granted.coins,
      xp: granted.xp,
      read: true,
    });
    this.bus.emit('bondstage', { index, title, granted });
  }
}
