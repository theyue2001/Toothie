import type Phaser from 'phaser';
import type { HeroId } from '../core/types';
import { CLIENT_FX, HERO_ART } from '../data/art';
import { PET_HEIGHT, RENDER_SCALE } from './layout';

/**
 * Texture keys and loading.
 *
 * All art is SVG. Phaser turns an SVG into a bitmap when it loads it, so each
 * picture is loaded at the size it will be shown at ("house" for the small pet
 * in the room, "big" for the brushing close-up). That keeps lines crisp without
 * shipping any bitmaps.
 */

export type PetSize = 'house' | 'big';

/** Bitmap pixels per art unit (a hero's body is 200 art units tall). */
export const HERO_TEX_SCALE: Record<PetSize, number> = {
  house: (PET_HEIGHT * RENDER_SCALE) / 200,
  big: 4,
};

/** Bitmap pixels per unit of the temporary face parts (drawn in a 120 x 100 box). */
export const FACE_TEX_SCALE: Record<PetSize, number> = { house: 1.6, big: 5 };

export const FACE_PARTS = [
  'eyes_closed',
  'eyes_happy',
  'eyes_squeeze',
  'eyes_half',
  'eyes_dot',
  'eyes_wide',
  'brows_sad',
  'brows_angry',
  'mouth_smile',
  'mouth_open',
  'mouth_frown',
  'mouth_pout',
  'mouth_wavy',
  'mouth_o',
  'mouth_chew_a',
  'mouth_chew_b',
  'blush',
  'tear',
  'sweat',
  'anger',
] as const;
export type FacePart = (typeof FACE_PARTS)[number];

/** The few face parts the brushing close-up needs. */
export const BRUSH_FACE_PARTS: FacePart[] = ['eyes_closed', 'eyes_happy', 'eyes_squeeze', 'mouth_open', 'mouth_smile', 'blush'];

export const HERO_PARTS = ['body', 'cheeks', 'nose', 'brow', 'mouth', 'eyes'] as const;
export type HeroPart = (typeof HERO_PARTS)[number];

export const heroKey = (hero: HeroId, part: HeroPart, size: PetSize): string => `hero-${hero}-${part}-${size}`;
export const faceKey = (part: FacePart, size: PetSize): string => `face-${part}-${size}`;

/** Small pictures used for effects. `scale` is bitmap pixels per SVG unit. */
const COMMON_SVG: Record<string, { url: string; scale: number }> = {
  // client's own artwork
  sparkle_blue: { url: CLIENT_FX.sparkle_blue!.file, scale: 0.9 },
  sparkle_orange: { url: CLIENT_FX.sparkle_orange!.file, scale: 0.9 },
  star_orange: { url: CLIENT_FX.star_orange!.file, scale: 0.9 },
  bubble: { url: CLIENT_FX.bubble!.file, scale: 0.9 },
  bubble_small: { url: CLIENT_FX.bubble_small!.file, scale: 0.6 },
  burst: { url: CLIENT_FX.burst!.file, scale: 0.9 },
  bandage: { url: CLIENT_FX.bandage!.file, scale: 0.5 },
  floss_pick: { url: CLIENT_FX.floss_pick!.file, scale: 1.6 },
  // temporary artwork (tools/make_temp_art.py)
  heart: { url: 'assets/temp/fx/heart.svg', scale: 1.4 },
  zzz: { url: 'assets/temp/fx/zzz.svg', scale: 1.2 },
  crumb: { url: 'assets/temp/fx/crumb.svg', scale: 1.6 },
  drop: { url: 'assets/temp/fx/drop.svg', scale: 1.4 },
  foam: { url: 'assets/temp/fx/foam.svg', scale: 2 },
  dot: { url: 'assets/temp/fx/dot.svg', scale: 2 },
  coin: { url: 'assets/temp/fx/coin.svg', scale: 1.4 },
  plaque_1: { url: 'assets/temp/plaque/plaque_1.svg', scale: 0.5 },
  plaque_2: { url: 'assets/temp/plaque/plaque_2.svg', scale: 0.5 },
  plaque_3: { url: 'assets/temp/plaque/plaque_3.svg', scale: 0.5 },
  plaque_4: { url: 'assets/temp/plaque/plaque_4.svg', scale: 0.5 },
  bit_1: { url: 'assets/temp/plaque/bit_1.svg', scale: 0.7 },
  bit_2: { url: 'assets/temp/plaque/bit_2.svg', scale: 0.7 },
  bit_3: { url: 'assets/temp/plaque/bit_3.svg', scale: 0.7 },
};

/** Bitmap pixels per SVG unit of a common effect picture. */
export const fxScale = (key: string): number => COMMON_SVG[key]?.scale ?? 1;

export function queueCommon(scene: Phaser.Scene): void {
  scene.load.image('house', 'assets/client/house.png');
  for (const [key, def] of Object.entries(COMMON_SVG)) {
    if (!scene.textures.exists(key)) scene.load.svg(key, def.url, { scale: def.scale });
  }
  queueFace(scene, 'house', FACE_PARTS);
}

export function queueFace(scene: Phaser.Scene, size: PetSize, parts: readonly FacePart[]): void {
  for (const part of parts) {
    const key = faceKey(part, size);
    if (!scene.textures.exists(key)) scene.load.svg(key, `assets/temp/face/${part}.svg`, { scale: FACE_TEX_SCALE[size] });
  }
}

export function queueHero(scene: Phaser.Scene, hero: HeroId, size: PetSize): void {
  const art = HERO_ART[hero];
  for (const part of HERO_PARTS) {
    const url = art.files[part];
    const key = heroKey(hero, part, size);
    if (url && !scene.textures.exists(key)) scene.load.svg(key, url, { scale: HERO_TEX_SCALE[size] });
  }
}

/** Bigger plaque pictures and the brush, only needed in the brushing close-up. */
export function queueBrushGame(scene: Phaser.Scene, hero: HeroId): void {
  queueHero(scene, hero, 'big');
  queueFace(scene, 'big', BRUSH_FACE_PARTS);
  for (let i = 1; i <= 4; i++) {
    const key = `plaque_big_${i}`;
    if (!scene.textures.exists(key)) scene.load.svg(key, `assets/temp/plaque/plaque_${i}.svg`, { scale: 2.6 });
  }
  if (!scene.textures.exists('toothbrush')) scene.load.svg('toothbrush', 'assets/temp/props/toothbrush.svg', { scale: 2 });
}

/** Start the loader for whatever was queued; resolves when everything is in. */
export function loadQueued(scene: Phaser.Scene): Promise<void> {
  return new Promise((resolve) => {
    if (scene.load.list.size === 0 && !scene.load.isLoading()) {
      resolve();
      return;
    }
    scene.load.once('complete', () => resolve());
    if (!scene.load.isLoading()) scene.load.start();
  });
}
