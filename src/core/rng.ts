/** Small seeded random numbers: the same seed always gives the same sequence. */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mix two integers into one well-spread 32-bit seed. */
export function hashInts(a: number, b: number): number {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h ^ ((b / 4294967296) | 0), 0x27d4eb2f) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

export class Rng {
  private readonly gen: () => number;

  constructor(seed: number) {
    this.gen = mulberry32(seed);
  }

  /** 0 <= x < 1 */
  next(): number {
    return this.gen();
  }

  /** Integer in 0 .. n-1 */
  int(n: number): number {
    return Math.floor(this.gen() * n);
  }

  range(min: number, max: number): number {
    return min + this.gen() * (max - min);
  }

  chance(p: number): boolean {
    return this.gen() < p;
  }

  pick<T>(list: readonly T[]): T {
    return list[this.int(list.length)]!;
  }

  /** Pick by weight; returns null when the list is empty or all weights are 0. */
  weighted<T>(list: readonly T[], weightOf: (item: T) => number): T | null {
    let total = 0;
    const weights = list.map((item) => {
      const w = Math.max(0, weightOf(item));
      total += w;
      return w;
    });
    if (total <= 0) return null;
    let roll = this.gen() * total;
    for (let i = 0; i < list.length; i++) {
      roll -= weights[i]!;
      if (roll < 0) return list[i]!;
    }
    return list[list.length - 1]!;
  }
}

/** A fresh, non-deterministic seed for a new save. */
export function randomSeed(): number {
  return (Math.floor(Math.random() * 4294967296) ^ (Date.now() & 0xffffffff)) >>> 0;
}
