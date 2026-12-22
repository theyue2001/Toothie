/** Shared types for the pure game logic (no DOM, no Phaser in src/core). */

export type StatKey = 'health' | 'clean' | 'mood' | 'bond';
export const STAT_KEYS: readonly StatKey[] = ['health', 'clean', 'mood', 'bond'];
export type Stats = Record<StatKey, number>;

/** The nine looks the client's proposal lists (企劃書 四-2). */
export type PetStateId =
  | 'normal'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'sick'
  | 'sleeping'
  | 'eating'
  | 'out'
  | 'cleaning';
export const PET_STATES: readonly PetStateId[] = [
  'normal',
  'happy',
  'sad',
  'angry',
  'sick',
  'sleeping',
  'eating',
  'out',
  'cleaning',
];

/** Problems caused by health events; each one names the care that fixes it. */
export type ConditionId = 'plaque' | 'food_stuck' | 'cavity_risk' | 'crack' | 'sensitive';
export type CareAction = 'brush' | 'floss' | 'clinic';

export type HeroId = 'heart' | 'molar' | 'bigeye';

export type DayPart = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night';

/** life = everyday routine; the other three are the proposal's event tables. */
export type EventKind = 'life' | 'daily' | 'surprise' | 'health';
export type EventTag = 'social' | 'food' | 'explore' | 'rest';

export interface EventCondition {
  cleanBelow?: number;
  cleanAbove?: number;
  moodBelow?: number;
  moodAbove?: number;
  healthBelow?: number;
  bondAbove?: number;
}

export interface GameEventDef {
  id: string;
  kind: EventKind;
  /** Short name, as written in the client's proposal where it comes from there. */
  title: string;
  /** Diary sentences; one is picked at random. `{name}` is the pet's name. */
  text: string[];
  parts: DayPart[];
  weight: number;
  tags?: EventTag[];
  effects?: Partial<Stats>;
  coins?: number;
  /** One of these is brought home (an item the player lacks is preferred). */
  items?: string[];
  addsCondition?: ConditionId;
  /** The pet leaves the house for this one. */
  outing?: boolean;
  when?: EventCondition;
  /** Weight multipliers that apply while the given condition is true. */
  boost?: { when: EventCondition; factor: number }[];
  /** Minimum number of 2-hour slots before the same event may happen again. */
  cooldownSlots?: number;
}

export type DiaryKind = EventKind | 'care' | 'system';

export interface DiaryEntry {
  id: number;
  /** When it happened (ms since epoch, game time). */
  t: number;
  kind: DiaryKind;
  eventId: string;
  title: string;
  text: string;
  effects?: Partial<Stats>;
  coins?: number;
  xp?: number;
  item?: string;
  condition?: ConditionId;
  outing?: boolean;
  /** It happened while the player was away. */
  offline?: boolean;
  read?: boolean;
}

export interface PetInfo {
  hero: HeroId;
  name: string;
  adoptedAt: number;
}

export interface PeriodProgress {
  /** Day key (YYYY-MM-DD) or the Monday of the week this progress belongs to. */
  key: string;
  counts: Record<string, number>;
  claimed: string[];
}

export interface SaveData {
  version: 1;
  seed: number;
  createdAt: number;
  /** Game time up to which the simulation has been run. */
  lastSeen: number;
  /** Last 2-hour slot whose event roll has been used (never re-rolled). */
  lastSlot: number;
  /** Demo tool: milliseconds added to the real clock. */
  timeOffset: number;
  pet: PetInfo | null;
  stats: Stats;
  conditions: ConditionId[];
  coins: number;
  xp: number;
  items: Record<string, number>;
  diary: DiaryEntry[];
  diarySeq: number;
  /** event id -> slot index when it last happened. */
  eventLast: Record<string, number>;
  daily: PeriodProgress;
  weekly: PeriodProgress;
  /** Highest bond stage already celebrated. */
  bondStage: number;
  /** Times of recent feedings (for the "I'm full" limit). */
  feedTimes: number[];
  /** How many brushing tips have been shown (cycles through the list). */
  tipCursor: number;
  /** Events that will happen at a set time (welcome gift, demo tools). */
  scripted: { eventId: string; at: number }[];
  flags: { introSeen: boolean; tutorialDone: boolean };
  settings: { sound: boolean };
  totals: Record<string, number>;
}

export interface Reward {
  coins?: number;
  xp?: number;
  item?: string;
}

export interface FoodDef {
  id: string;
  name: string;
  icon: string;
  price: number;
  sweet: boolean;
  effects: Partial<Stats>;
  note: string;
}

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  category: 'photo' | 'souvenir' | 'card' | 'badge';
  desc: string;
  /** Where it comes from, shown while it is still locked. */
  hint: string;
}

export interface TipDef {
  id: string;
  title: string;
  text: string;
}

export interface TaskDef {
  id: string;
  period: 'daily' | 'weekly';
  title: string;
  desc: string;
  /** Name of the counter in daily / weekly progress. */
  counter: string;
  goal: number;
  reward: Reward & { newItem?: boolean };
  rewardLabel: string;
}

export interface HeroDef {
  id: HeroId;
  /** Shown on the adoption card. */
  title: string;
  personality: string;
  intro: string;
  defaultNames: string[];
  /** Event weight multipliers for this personality. */
  likes: Partial<Record<EventTag, number>>;
}
