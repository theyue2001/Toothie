import { dayKey, weekKey } from './time';
import type { PeriodProgress, SaveData, TaskDef } from './types';

/** Daily and weekly counters, and the tasks that read them. */

export function emptyProgress(key: string): PeriodProgress {
  return { key, counts: {}, claimed: [] };
}

/**
 * Start a new day / week when the calendar has moved on. Only ever moves
 * forward, so replaying an old moment never wipes today's progress.
 */
export function rollPeriods(save: SaveData, t: number): void {
  const day = dayKey(t);
  if (day > save.daily.key) save.daily = emptyProgress(day);
  const week = weekKey(t);
  if (week > save.weekly.key) save.weekly = emptyProgress(week);
}

/** Count something the player (or the pet) did, for today and for this week. */
export function bump(save: SaveData, counter: string, n = 1): number {
  save.daily.counts[counter] = (save.daily.counts[counter] ?? 0) + n;
  save.weekly.counts[counter] = (save.weekly.counts[counter] ?? 0) + n;
  save.totals[counter] = (save.totals[counter] ?? 0) + n;
  return save.daily.counts[counter]!;
}

export function countToday(save: SaveData, counter: string): number {
  return save.daily.counts[counter] ?? 0;
}

export interface TaskStatus {
  def: TaskDef;
  count: number;
  done: boolean;
  claimed: boolean;
}

export function taskStatus(save: SaveData, def: TaskDef): TaskStatus {
  const period = def.period === 'daily' ? save.daily : save.weekly;
  const count = Math.min(def.goal, period.counts[def.counter] ?? 0);
  return { def, count, done: count >= def.goal, claimed: period.claimed.includes(def.id) };
}

export function claimableTasks(save: SaveData, defs: readonly TaskDef[]): number {
  return defs.filter((def) => {
    const s = taskStatus(save, def);
    return s.done && !s.claimed;
  }).length;
}

/** Mark a finished task as claimed. Returns false when it cannot be claimed. */
export function markClaimed(save: SaveData, def: TaskDef): boolean {
  const s = taskStatus(save, def);
  if (!s.done || s.claimed) return false;
  (def.period === 'daily' ? save.daily : save.weekly).claimed.push(def.id);
  return true;
}
