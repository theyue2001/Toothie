import { inDailyWindow } from './time';
import { TUNING } from './tuning';
import type { CareAction, ConditionId, PetStateId, Stats } from './types';

/** Which care fixes which health problem (from the proposal's health-event table). */
export const CONDITION_CARE: Record<ConditionId, CareAction> = {
  plaque: 'brush',
  food_stuck: 'floss',
  cavity_risk: 'clinic',
  crack: 'clinic',
  sensitive: 'clinic',
};

/** Most urgent first. */
const CONDITION_ORDER: ConditionId[] = ['cavity_risk', 'crack', 'sensitive', 'food_stuck', 'plaque'];

export function isSleepTime(t: number): boolean {
  return inDailyWindow(t, TUNING.sleep.fromMin, TUNING.sleep.toMin);
}

export interface StateContext {
  stats: Stats;
  conditions: readonly ConditionId[];
  /** Local night hours. */
  sleepTime: boolean;
  /** The player woke the pet up a moment ago. */
  awake: boolean;
  /** A look forced by what is happening right now (eating, being brushed, out...). */
  transient: PetStateId | null;
}

/** Turn numbers and circumstances into one of the nine looks. */
export function derivePetState(c: StateContext): PetStateId {
  if (c.transient) return c.transient;
  if (c.sleepTime && !c.awake) return 'sleeping';

  const T = TUNING.state;
  const { stats, conditions } = c;
  if (stats.health < T.sickHealthBelow || conditions.some((id) => CONDITION_CARE[id] === 'clinic')) return 'sick';
  if (conditions.includes('food_stuck') || (stats.mood < T.angryMoodBelow && stats.clean < T.angryCleanBelow)) {
    return 'angry';
  }
  if (conditions.includes('plaque') || stats.mood < T.sadMoodBelow || stats.clean < T.sadCleanBelow) return 'sad';
  if (stats.mood >= T.happyMoodAbove && stats.clean >= T.happyCleanAbove && stats.health >= T.happyHealthAbove) {
    return 'happy';
  }
  return 'normal';
}

export interface Need {
  care: CareAction;
  condition?: ConditionId;
}

/** What the pet most needs from the player right now, if anything. */
export function urgentNeed(stats: Stats, conditions: readonly ConditionId[]): Need | null {
  for (const id of CONDITION_ORDER) {
    if (conditions.includes(id)) return { care: CONDITION_CARE[id], condition: id };
  }
  if (stats.health < TUNING.state.sickHealthBelow) return { care: 'clinic' };
  if (stats.clean < TUNING.stats.dirtyBelow) return { care: 'brush' };
  return null;
}

/** How many plaque spots to draw on the pet in the house (0..4). */
export function plaqueSpotCount(clean: number, conditions: readonly ConditionId[]): number {
  let spots = 0;
  for (const step of TUNING.plaqueSpots) {
    if (clean < step.below) spots = Math.max(spots, step.spots);
  }
  if (conditions.includes('plaque')) spots = Math.max(spots, 3);
  return spots;
}
