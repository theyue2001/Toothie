import Phaser from 'phaser';
import { fxScale } from './assets';

/** Small one-shot effects. Each picture removes itself when its tween ends. */

const DEPTH = 4000;

function sprite(scene: Phaser.Scene, x: number, y: number, key: string, size: number): Phaser.GameObjects.Image {
  const image = scene.add.image(x, y, key).setDepth(DEPTH);
  // `size` is the wanted width in world units
  image.setScale(size / image.width);
  return image;
}

/** Hearts floating up (being petted, a present, a level-up...). */
export function hearts(scene: Phaser.Scene, x: number, y: number, count = 3): void {
  for (let i = 0; i < count; i++) {
    const h = sprite(scene, x + Phaser.Math.Between(-16, 16), y + Phaser.Math.Between(-6, 6), 'heart', 15);
    const s = h.scale;
    h.setScale(0).setAngle(Phaser.Math.Between(-18, 18));
    scene.tweens.add({ targets: h, scale: s, duration: 180, delay: i * 90, ease: 'Back.easeOut' });
    scene.tweens.add({
      targets: h,
      y: h.y - Phaser.Math.Between(34, 52),
      x: h.x + Phaser.Math.Between(-12, 12),
      alpha: 0,
      duration: 950,
      delay: i * 90,
      ease: 'Sine.easeOut',
      onComplete: () => h.destroy(),
    });
  }
}

/** Twinkles from the client's own sparkle drawings. */
export function sparkles(scene: Phaser.Scene, x: number, y: number, count = 4, spread = 46): void {
  for (let i = 0; i < count; i++) {
    const key = i % 3 === 2 ? 'sparkle_orange' : 'sparkle_blue';
    const sx = x + Phaser.Math.Between(-spread, spread);
    const sy = y + Phaser.Math.Between(-spread, spread * 0.5);
    const sp = sprite(scene, sx, sy, key, Phaser.Math.Between(11, 19));
    const s = sp.scale;
    sp.setScale(0);
    scene.tweens.add({
      targets: sp,
      scale: s,
      angle: Phaser.Math.Between(-25, 25),
      duration: 220,
      delay: i * 70,
      yoyo: true,
      hold: 160,
      ease: 'Sine.easeOut',
      onComplete: () => sp.destroy(),
    });
  }
}

/** Little bits flying out (crumbs while eating, drops while flossing). */
export function scatter(scene: Phaser.Scene, x: number, y: number, key: string, count = 5, size = 7): void {
  for (let i = 0; i < count; i++) {
    const c = sprite(scene, x, y, key, size + Phaser.Math.Between(-2, 2));
    const angle = Phaser.Math.FloatBetween(-Math.PI * 0.95, -Math.PI * 0.05);
    const dist = Phaser.Math.Between(14, 30);
    scene.tweens.add({
      targets: c,
      x: x + Math.cos(angle) * dist,
      y: { value: y + Math.sin(angle) * dist + 18, ease: 'Quad.easeIn' },
      angle: Phaser.Math.Between(-160, 160),
      alpha: { value: 0, delay: 260 },
      duration: 520,
      onComplete: () => c.destroy(),
    });
  }
}

/** Coins popping up and fading (rewards earned in the house). */
export function coins(scene: Phaser.Scene, x: number, y: number, count = 3): void {
  for (let i = 0; i < Math.min(count, 6); i++) {
    const c = sprite(scene, x + Phaser.Math.Between(-14, 14), y, 'coin', 16);
    c.setAlpha(0);
    scene.tweens.add({
      targets: c,
      y: y - Phaser.Math.Between(40, 62),
      alpha: { from: 1, to: 0 },
      duration: 900,
      delay: i * 110,
      ease: 'Cubic.easeOut',
      onComplete: () => c.destroy(),
    });
  }
}

/** A "pop" ring from the client's burst drawing. */
export function burst(scene: Phaser.Scene, x: number, y: number, size = 60): void {
  const b = sprite(scene, x, y, 'burst', size);
  const s = b.scale;
  b.setScale(s * 0.3).setAlpha(0.9);
  scene.tweens.add({ targets: b, scale: s, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => b.destroy() });
}

/** An emoji that flies in an arc to a point and shrinks away (food going to the mouth). */
export function flyEmoji(
  scene: Phaser.Scene,
  emoji: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  onArrive: () => void,
): void {
  const text = scene.add
    .text(from.x, from.y, emoji, { fontSize: '56px', padding: { top: 8, bottom: 8, left: 4, right: 4 } })
    .setOrigin(0.5)
    .setScale(0.5)
    .setDepth(DEPTH + 1);
  scene.tweens.add({ targets: text, x: to.x, duration: 620, ease: 'Sine.easeInOut' });
  scene.tweens.add({
    targets: text,
    y: to.y,
    duration: 620,
    ease: 'Back.easeIn',
    onComplete: () => {
      scene.tweens.add({ targets: text, scale: 0, duration: 420, onComplete: () => text.destroy() });
      onArrive();
    },
  });
}

/** How many texture pixels one SVG unit of an effect picture has (re-exported for scenes). */
export { fxScale };
