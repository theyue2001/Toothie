import type { Stats } from './types';

const MIN = 60_000;
const HOUR = 60 * MIN;

/**
 * Every number that shapes the game's balance lives here, so the client can
 * ask for "slower decay" or "more coins" without anyone hunting through code.
 */
export const TUNING = {
  stats: {
    initial: { health: 80, clean: 72, mood: 75, bond: 8 } as Stats,
    /** Points lost per hour, online or offline. */
    decayPerHour: { clean: 3.5, mood: 2 },
    /** Below this cleanliness the teeth slowly lose health... */
    dirtyBelow: 40,
    healthLossPerHourWhenDirty: 2,
    /** ...and above this (with no open health problem) they recover. */
    cleanAbove: 70,
    healthGainPerHourWhenClean: 1,
    /**
     * Decay and offline events never push a value below its floor: a child who
     * was away for a week comes back to a pet that needs care, not a ruined one.
     */
    floors: { health: 40, clean: 25, mood: 30, bond: 0 } as Stats,
    /** Only this many hours of an absence count for decay. */
    maxOfflineHours: 24,
  },

  /** Thresholds that turn numbers into the pet's look. */
  state: {
    sickHealthBelow: 35,
    sadMoodBelow: 40,
    sadCleanBelow: 35,
    angryMoodBelow: 30,
    angryCleanBelow: 35,
    happyMoodAbove: 75,
    happyCleanAbove: 60,
    happyHealthAbove: 60,
  },

  /** Plaque spots shown on the pet in the house, by cleanliness. */
  plaqueSpots: [
    { below: 55, spots: 1 },
    { below: 45, spots: 2 },
    { below: 35, spots: 3 },
    { below: 28, spots: 4 },
  ],

  sim: {
    /** Life is rolled once per slot. */
    slotMs: 2 * HOUR,
    eventChanceDay: 0.72,
    eventChanceNight: 0.3,
    /** Slots older than this are forgotten after a long absence. */
    maxSlotsLookBack: 12,
    maxEventsPerAdvance: 6,
    /** A gap longer than this counts as "the player was away". */
    offlineGapMs: 5 * MIN,
    /** A clock that is this far behind the save is treated as a reset clock. */
    clockResetSlots: 12,
    diaryMax: 80,
    /** No new health problem while this many are already open. */
    maxOpenConditions: 2,
  },

  sleep: {
    /** Local time, in minutes after midnight. */
    fromMin: 22 * 60,
    toMin: 6 * 60 + 30,
    /** After being woken by a touch the pet stays up this long. */
    awakeMs: 3 * MIN,
  },

  outing: {
    /** How long the house stays empty when an outing happens while playing. */
    onlineMs: 14_000,
    /** A pet that left less than this long ago is still out when the game opens. */
    stillOutMs: 20 * MIN,
    /** ...and then comes home this long after the game opens. */
    returnAfterMs: 4_500,
  },

  care: {
    brush: {
      /** Cleanliness gained for a perfect score. */
      cleanGain: 62,
      cleanGainMin: 6,
      moodGain: 4,
      healthGain: 3,
      bondGain: 3,
      coins: 10,
      xp: 8,
      /** Brushing more often than this per day still cleans, but pays nothing. */
      rewardedPerDay: 3,
      /** Score needed to clear the "plaque" problem. */
      clearsPlaqueAt: 0.7,
      /** The mini-game ends by itself at this cleaned fraction. */
      autoFinishAt: 0.94,
    },
    floss: { cleanGain: 10, moodGain: 2, bondGain: 2, coins: 3, xp: 4, rewardedPerDay: 2 },
    clinic: {
      healthGainCured: 25,
      healthGainRoutine: 8,
      moodGain: 3,
      bondGain: 3,
      coins: 8,
      xp: 12,
      rewardedPerDay: 1,
    },
    pet: { bondPerDay: 5, moodPerDay: 10, pokeLimit: 6, pokeWindowMs: 2600, angryMs: 4200 },
    feed: { bondGain: 1, bondPerDay: 3, fullAfter: 3, fullWindowMs: 45 * MIN },
    news: { xp: 0, bondGain: 1 },
  },

  miniGames: {
    memory: { coins: 8, xp: 6, rewardedPerDay: 3, moodGain: 3 },
    spot: { coins: 8, xp: 6, rewardedPerDay: 3, moodGain: 3 },
  },

  /** Bond stages: reaching one is a small "memorial event". */
  bondStages: [
    { at: 0, title: '剛認識' },
    { at: 25, title: '朋友' },
    { at: 50, title: '好朋友' },
    { at: 75, title: '最佳拍檔' },
  ],
  bondStageReward: { coins: 30, xp: 20 },

  level: {
    /** XP needed to go from level n to n + 1 is base + step * (n - 1). */
    base: 40,
    step: 20,
    coinsPerLevelUp: 15,
  },

  startCoins: 30,
} as const;
