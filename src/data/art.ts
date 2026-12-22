import type { HeroId } from '../core/types';
import manifest from './art-manifest.json';

/**
 * Where the artwork is and how it is put together.
 * art-manifest.json is written by tools/extract_art.py from the client's files.
 */

export interface HeroArt {
  /** Client character sheet entry this hero was taken from. */
  source: string;
  files: Partial<Record<'body' | 'eyes' | 'brow' | 'nose' | 'cheeks' | 'mouth', string>>;
  /** Size of every part's box, in art units (the body is 200 units tall). */
  w: number;
  h: number;
  /** Where the feet are inside that box (0..1). */
  ox: number;
  oy: number;
  bodyW: number;
  eyeL: [number, number];
  eyeR: [number, number];
  eyeSize: [number, number];
  mouth: [number, number];
  mouthSize: [number, number];
}

export const HERO_ART = manifest.heroes as unknown as Record<HeroId, HeroArt>;

/**
 * How the temporary expression parts (public/assets/temp/face) sit on each
 * hero. Those parts are drawn with the eyes 40 units apart, so by default they
 * are scaled by "this hero's eye distance / 40"; the numbers here are small
 * per-hero corrections found by looking at the result.
 */
export interface FaceFit {
  /** Multiplies the default scale of eyes, brows and extras. */
  eyeScale: number;
  /** Multiplies the default scale of the temporary mouths. */
  mouthScale: number;
  /** Extra offset of the temporary mouth from the hero's own mouth, art units. */
  mouthDy: number;
  /**
   * This hero's own mouth already is a big smile: keep it when happy and show
   * the joy with smiling eyes instead.
   */
  keepMouthWhenHappy?: boolean;
  /** Plaque spots on the body, art units from the feet (x right, y up is negative). */
  plaque: [number, number, number][];
  /** Where the bandage goes when sick: x, y, scale, angle. */
  bandage: [number, number, number, number];
}

export const FACE_FIT: Record<HeroId, FaceFit> = {
  heart: {
    eyeScale: 1,
    mouthScale: 1,
    mouthDy: 0,
    plaque: [
      [-46, -150, 0.42],
      [52, -118, 0.36],
      [-30, -86, 0.34],
      [34, -166, 0.3],
    ],
    bandage: [-38, -158, 0.4, -18],
  },
  molar: {
    eyeScale: 1.45,
    mouthScale: 2,
    mouthDy: -4,
    keepMouthWhenHappy: true,
    plaque: [
      [-56, -150, 0.42],
      [60, -128, 0.38],
      [-50, -62, 0.34],
      [54, -60, 0.32],
    ],
    bandage: [-52, -160, 0.42, -16],
  },
  bigeye: {
    eyeScale: 1.25,
    mouthScale: 1.05,
    mouthDy: 6,
    plaque: [
      [58, -160, 0.4],
      [-52, -92, 0.36],
      [56, -72, 0.36],
      [-28, -60, 0.3],
    ],
    bandage: [58, -168, 0.42, 16],
  },
};

/** The client's 19 characters, used on cards and in the mini-games. */
export const ALL_CHARS = manifest.chars as unknown as Record<
  string,
  { label: string; file: string; w: number; h: number; ox: number; oy: number }
>;

export const CLIENT_FX = manifest.fx as unknown as Record<string, { file: string; w: number; h: number }>;
