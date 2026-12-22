import { TUNING } from './tuning';

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level needs in total. */
  need: number;
}

/** XP needed to go from `level` to the next one. */
export function xpForNext(level: number): number {
  return TUNING.level.base + TUNING.level.step * (level - 1);
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  while (left >= xpForNext(level)) {
    left -= xpForNext(level);
    level += 1;
  }
  return { level, into: left, need: xpForNext(level) };
}

/** Index of the highest bond stage reached. */
export function bondStageIndex(bond: number): number {
  let index = 0;
  TUNING.bondStages.forEach((stage, i) => {
    if (bond >= stage.at) index = i;
  });
  return index;
}
