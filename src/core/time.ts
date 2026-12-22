import type { DayPart } from './types';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Minutes after local midnight (0 .. 1439). */
export function localMinutes(t: number): number {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The Monday (local) of the week `t` falls in, as YYYY-MM-DD. */
export function weekKey(t: number): string {
  const d = new Date(t);
  const sinceMonday = (d.getDay() + 6) % 7;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - sinceMonday);
  return dayKey(monday.getTime());
}

/** Time-of-day blocks, as in the proposal's daily schedule table. */
export function dayPart(t: number): DayPart {
  const m = localMinutes(t);
  if (m < 6 * 60) return 'night';
  if (m < 11 * 60) return 'morning';
  if (m < 14 * 60) return 'noon';
  if (m < 18 * 60) return 'afternoon';
  if (m < 22 * 60) return 'evening';
  return 'night';
}

/** True between `fromMin` and `toMin` (minutes after midnight), wrapping past midnight. */
export function inDailyWindow(t: number, fromMin: number, toMin: number): boolean {
  const m = localMinutes(t);
  return fromMin <= toMin ? m >= fromMin && m < toMin : m >= fromMin || m < toMin;
}

/** Difference between UTC and local time at `t`, in ms (local = utc - offset). */
export function tzOffsetMs(t: number): number {
  return new Date(t).getTimezoneOffset() * MINUTE;
}

/** Index of the slot `t` is in; slots start at local midnight. */
export function slotIndex(t: number, slotMs: number, offsetMs: number = tzOffsetMs(t)): number {
  return Math.floor((t - offsetMs) / slotMs);
}

export function slotStart(index: number, slotMs: number, offsetMs: number): number {
  return index * slotMs + offsetMs;
}

/** "08:05" */
export function clockLabel(t: number): string {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "12/22（二）" */
export function dateLabel(t: number): string {
  const d = new Date(t);
  const week = '日一二三四五六'[d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}（${week}）`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
