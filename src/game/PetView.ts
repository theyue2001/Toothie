import Phaser from 'phaser';
import type { HeroId, PetStateId } from '../core/types';
import { FACE_FIT, HERO_ART } from '../data/art';
import {
  FACE_TEX_SCALE,
  HERO_PARTS,
  HERO_TEX_SCALE,
  faceKey,
  fxScale,
  heroKey,
  type FacePart,
  type HeroPart,
  type PetSize,
} from './assets';

/**
 * The pet as a small puppet.
 *
 * The client's drawing is used as it is: one body picture plus its own eyes,
 * mouth, cheeks... each on its own layer. Life comes from moving those layers:
 * the body breathes and squashes around the feet, the face slides a little to
 * "look" somewhere, the eyes are swapped for a closed pair to blink, and the
 * other moods swap in the temporary expression parts.
 *
 * Inside `body` everything is measured in art units (the body is 200 tall,
 * the feet are at 0,0, up is negative y).
 */

type EyesLook = 'orig' | 'closed' | 'happy' | 'squeeze' | 'half' | 'dot' | 'wide';
type MouthLook = 'orig' | 'smile' | 'open' | 'frown' | 'pout' | 'wavy' | 'o' | 'chew';
type Extra = 'blush' | 'tear' | 'sweat' | 'anger';

interface Expression {
  eyes: EyesLook;
  mouth: MouthLook;
  brows?: 'sad' | 'angry';
  extras: Extra[];
  bandage?: boolean;
  blink: boolean;
  /** Now and then the blink is a long, smiling one. */
  smileBlink?: boolean;
}

const EXPRESSIONS: Record<PetStateId, Expression> = {
  // "normal" is the client's own face, untouched.
  normal: { eyes: 'orig', mouth: 'orig', extras: [], blink: true },
  happy: { eyes: 'orig', mouth: 'open', extras: ['blush'], blink: true, smileBlink: true },
  sad: { eyes: 'half', mouth: 'frown', brows: 'sad', extras: ['tear'], blink: true },
  angry: { eyes: 'dot', mouth: 'pout', brows: 'angry', extras: ['anger'], blink: true },
  sick: { eyes: 'half', mouth: 'wavy', brows: 'sad', extras: ['sweat'], bandage: true, blink: true },
  sleeping: { eyes: 'closed', mouth: 'o', extras: [], blink: false },
  eating: { eyes: 'happy', mouth: 'chew', extras: ['blush'], blink: false },
  out: { eyes: 'orig', mouth: 'orig', extras: [], blink: true },
  cleaning: { eyes: 'squeeze', mouth: 'open', extras: ['blush'], blink: false },
};

interface Motion {
  /** One breath, in ms, and how much the body swells (fraction of its height). */
  breathMs: number;
  breath: number;
  /** Side-to-side rocking, degrees. */
  sway: number;
  swayMs: number;
  /** Constant lean towards where it faces, degrees. */
  lean: number;
  /** Trembling, art units. */
  shiver: number;
}

const MOTION: Record<PetStateId, Motion> = {
  normal: { breathMs: 2600, breath: 0.018, sway: 1.1, swayMs: 5200, lean: 0, shiver: 0 },
  happy: { breathMs: 1500, breath: 0.028, sway: 2.6, swayMs: 1500, lean: 0, shiver: 0 },
  sad: { breathMs: 3600, breath: 0.012, sway: 0.5, swayMs: 6000, lean: 4.5, shiver: 0 },
  angry: { breathMs: 850, breath: 0.022, sway: 0.4, swayMs: 900, lean: -2.5, shiver: 0 },
  sick: { breathMs: 3200, breath: 0.014, sway: 0.6, swayMs: 4200, lean: 5, shiver: 1.1 },
  sleeping: { breathMs: 4200, breath: 0.034, sway: 0, swayMs: 4200, lean: 0, shiver: 0 },
  eating: { breathMs: 420, breath: 0.03, sway: 1.2, swayMs: 840, lean: 0, shiver: 0 },
  out: { breathMs: 2600, breath: 0.018, sway: 1.1, swayMs: 5200, lean: 0, shiver: 0 },
  cleaning: { breathMs: 340, breath: 0.02, sway: 2.2, swayMs: 680, lean: 0, shiver: 0 },
};

const MOUTH_TEX: Record<Exclude<MouthLook, 'orig' | 'chew'>, FacePart> = {
  smile: 'mouth_smile',
  open: 'mouth_open',
  frown: 'mouth_frown',
  pout: 'mouth_pout',
  wavy: 'mouth_wavy',
  o: 'mouth_o',
};
const EYES_TEX: Record<Exclude<EyesLook, 'orig'>, FacePart> = {
  closed: 'eyes_closed',
  happy: 'eyes_happy',
  squeeze: 'eyes_squeeze',
  half: 'eyes_half',
  dot: 'eyes_dot',
  wide: 'eyes_wide',
};
const EXTRAS: Extra[] = ['blush', 'tear', 'sweat', 'anger'];

/** Angle of the body when lying on the bed, degrees (head towards the pillow). */
const LYING_ANGLE = -61;
const DEG = Math.PI / 180;

export interface PetViewOptions {
  hero: HeroId;
  size: PetSize;
  /** Body height in design units. */
  height: number;
}

interface Walk {
  x: number;
  y: number;
  speed: number;
  hopHeight: number;
  onArrive?: () => void;
}

interface Hop {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  dur: number;
  height: number;
  onLand?: () => void;
}

export class PetView {
  readonly hero: HeroId;
  readonly root: Phaser.GameObjects.Container;
  readonly height: number;
  /** Body width in design units. */
  readonly width: number;

  private readonly scene: Phaser.Scene;
  private readonly size: PetSize;
  private readonly unit: number;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly lift: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Container;
  private readonly mouthBox: Phaser.GameObjects.Container;
  private readonly parts: Partial<Record<HeroPart, Phaser.GameObjects.Image>> = {};
  private readonly tempEyes: Phaser.GameObjects.Image;
  private readonly tempBrows: Phaser.GameObjects.Image;
  private readonly tempMouth: Phaser.GameObjects.Image;
  private readonly extras = {} as Record<Extra, Phaser.GameObjects.Image>;
  private readonly bandage: Phaser.GameObjects.Image;
  private readonly foodBit: Phaser.GameObjects.Image;
  private readonly plaques: Phaser.GameObjects.Image[] = [];
  /** +1 when the drawing itself faces right, -1 when it faces left. */
  private readonly artFacing: 1 | -1;

  private state: PetStateId = 'normal';
  private exp: Expression = EXPRESSIONS.normal;
  /** +1 = shown as drawn, -1 = mirrored. */
  private flip = 1;
  private time = 0;
  // squash & stretch spring
  private sq = 0;
  private sqV = 0;
  private tilt = 0;
  private lying = 0;
  private lyingTarget = 0;
  // looking around
  private lookX = 0;
  private lookY = 0;
  private lookTX = 0;
  private lookTY = 0;
  private lookHeldUntil = 0;
  private nextGlance = 1;
  // blinking
  private blinkUntil = 0;
  private blinkSmile = false;
  private nextBlink = 1.5;
  private chewAt = 0;
  private chewOpen = false;
  // moving
  private walk: Walk | null = null;
  private hop: Hop | null = null;
  private restUntil = 0;

  constructor(scene: Phaser.Scene, opts: PetViewOptions) {
    this.scene = scene;
    this.hero = opts.hero;
    this.size = opts.size;
    this.height = opts.height;
    this.unit = opts.height / 200;
    const art = HERO_ART[this.hero];
    const fit = FACE_FIT[this.hero];
    this.width = art.bodyW * this.unit;
    const eyeMidX = (art.eyeL[0] + art.eyeR[0]) / 2;
    const eyeMidY = (art.eyeL[1] + art.eyeR[1]) / 2;
    this.artFacing = eyeMidX >= 0 ? 1 : -1;

    this.root = scene.add.container(0, 0);
    this.shadow = scene.add.ellipse(0, 0, this.width * 0.82, this.width * 0.2, 0x1b4f7a, 0.2);
    this.lift = scene.add.container(0, 0);
    this.body = scene.add.container(0, 0);
    this.face = scene.add.container(0, 0);
    this.mouthBox = scene.add.container(0, 0);
    this.root.add([this.shadow, this.lift]);
    this.lift.add(this.body);

    // the client's own layers, all in one shared box
    const texScale = HERO_TEX_SCALE[this.size];
    for (const part of HERO_PARTS) {
      const key = heroKey(this.hero, part, this.size);
      if (!art.files[part] || !scene.textures.exists(key)) continue;
      this.parts[part] = scene.add.image(0, 0, key).setOrigin(art.ox, art.oy).setScale(1 / texScale);
    }

    // temporary expression parts
    const eyeDist = Math.hypot(art.eyeR[0] - art.eyeL[0], art.eyeR[1] - art.eyeL[1]);
    const headAngle = Math.atan2(art.eyeR[1] - art.eyeL[1], art.eyeR[0] - art.eyeL[0]);
    const faceScale = ((eyeDist / 40) * fit.eyeScale) / FACE_TEX_SCALE[this.size];
    const mouthScale = ((eyeDist / 40) * fit.mouthScale) / FACE_TEX_SCALE[this.size];
    const faceImage = (part: FacePart): Phaser.GameObjects.Image =>
      scene.add
        .image(eyeMidX, eyeMidY, this.faceTexture(part))
        .setScale(faceScale)
        .setRotation(headAngle)
        .setVisible(false);
    this.tempEyes = faceImage('eyes_closed');
    this.tempBrows = faceImage('eyes_closed');
    for (const extra of EXTRAS) this.extras[extra] = faceImage(extra);
    // the mouth pictures have their mouth around (0, 27) in a -60..60 x -50..50 box
    this.tempMouth = scene.add
      .image(art.mouth[0], art.mouth[1] + fit.mouthDy, this.faceTexture('mouth_smile'))
      .setOrigin(0.5, 0.77)
      .setScale(mouthScale)
      .setRotation(headAngle)
      .setVisible(false);

    const [bx, by, bs, ba] = fit.bandage;
    this.bandage = scene.add
      .image(bx, by, 'bandage')
      .setScale((bs * 1) / fxScale('bandage'))
      .setAngle(ba)
      .setVisible(false);
    this.foodBit = scene.add
      .image(art.mouth[0] + 7, art.mouth[1] + fit.mouthDy + 2, 'bit_1')
      .setScale(0.5 / fxScale('bit_1'))
      .setVisible(false);
    fit.plaque.forEach(([px, py, ps], i) => {
      const key = `plaque_${(i % 4) + 1}`;
      this.plaques.push(
        scene.add
          .image(px, py, key)
          .setScale(ps / fxScale(key))
          .setAngle(i * 47)
          .setVisible(false),
      );
    });

    // stacking order, bottom to top
    const add = (target: Phaser.GameObjects.Container, ...objects: (Phaser.GameObjects.GameObject | undefined)[]): void => {
      for (const o of objects) if (o) target.add(o);
    };
    add(this.body, this.parts.body, ...this.plaques, this.face, this.mouthBox, this.bandage);
    add(this.face, this.parts.cheeks, this.extras.blush, this.parts.nose, this.parts.brow, this.parts.eyes);
    add(this.face, this.tempEyes, this.tempBrows, this.extras.tear, this.extras.sweat, this.extras.anger);
    add(this.mouthBox, this.parts.mouth, this.tempMouth, this.foodBit);

    this.applyExpression();
    this.layout(0);
  }

  // ─────────── what the rest of the game asks for ───────────

  get currentState(): PetStateId {
    return this.state;
  }

  get x(): number {
    return this.root.x;
  }

  get y(): number {
    return this.root.y;
  }

  get moving(): boolean {
    return this.walk !== null || this.hop !== null;
  }

  setPosition(x: number, y: number): this {
    this.root.setPosition(x, y);
    this.root.setDepth(y);
    return this;
  }

  setState(state: PetStateId, pop = true): void {
    if (state === this.state) return;
    this.state = state;
    this.exp = EXPRESSIONS[state];
    this.blinkUntil = 0;
    this.applyExpression();
    if (pop) this.sqV -= 1.6;
  }

  /** 0..4 plaque spots on the body, and a food bit by the mouth. */
  setDirt(spots: number, foodStuck: boolean): void {
    this.plaques.forEach((p, i) => {
      const show = i < spots;
      if (show && !p.visible) {
        p.setVisible(true).setAlpha(0);
        this.scene.tweens.add({ targets: p, alpha: 1, duration: 500 });
      } else if (!show && p.visible) {
        p.setVisible(false);
      }
    });
    this.foodBit.setVisible(foodStuck);
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
  }

  setAlpha(alpha: number): void {
    this.root.setAlpha(alpha);
  }

  /** Face left (-1) or right (+1). */
  faceDirection(dir: number): void {
    if (dir === 0) return;
    this.flip = Math.sign(dir) === this.artFacing ? 1 : -1;
  }

  /** Look towards a point in the world for a while. */
  lookAt(worldX: number, worldY: number, holdSeconds = 1.6): void {
    const dx = worldX - this.root.x;
    const dy = worldY - (this.root.y - this.height * 0.62);
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    const reach = Math.min(1, dist / (this.height * 0.9));
    this.lookTX = (dx / dist) * 5.5 * reach * this.flip;
    this.lookTY = (dy / dist) * 3.6 * reach;
    this.lookHeldUntil = this.time + holdSeconds;
  }

  /** Push the squash spring: negative squashes down, positive stretches up. */
  squash(impulse: number): void {
    this.sqV += impulse;
  }

  /** Hop on the spot. */
  jump(height = 12, onLand?: () => void): void {
    if (this.hop || this.lying > 0.1) {
      onLand?.();
      return;
    }
    this.sqV += 1.4;
    this.hop = {
      fromX: this.root.x,
      fromY: this.root.y,
      toX: this.root.x,
      toY: this.root.y,
      t: 0,
      dur: 0.3 + height * 0.006,
      height,
      onLand,
    };
  }

  /** Hop-walk to a point. */
  walkTo(x: number, y: number, opts: { speed?: number; hopHeight?: number; onArrive?: () => void } = {}): void {
    this.walk = { x, y, speed: opts.speed ?? 70, hopHeight: opts.hopHeight ?? 7, onArrive: opts.onArrive };
  }

  stop(): void {
    this.walk = null;
  }

  /** Lie down (on the bed) or get up. */
  setLying(lying: boolean): void {
    this.lyingTarget = lying ? 1 : 0;
  }

  /** Where a speech bubble should point: just above the head, in world units. */
  headTop(): { x: number; y: number } {
    if (this.lying > 0.5) {
      const a = LYING_ANGLE * DEG;
      return {
        x: this.root.x + Math.sin(a) * this.height * 0.75,
        y: this.root.y - Math.cos(a) * this.height * 0.75 - this.width * 0.5,
      };
    }
    return { x: this.root.x, y: this.root.y - this.height + this.lift.y - 4 };
  }

  /** The mouth, in world units (food flies here). */
  mouthPoint(): { x: number; y: number } {
    const art = HERO_ART[this.hero];
    return {
      x: this.root.x + art.mouth[0] * this.unit * this.flip,
      y: this.root.y + art.mouth[1] * this.unit + this.lift.y,
    };
  }

  /** True when a world point is on the pet. */
  contains(worldX: number, worldY: number): boolean {
    if (!this.root.visible) return false;
    const top = this.headTop();
    if (this.lying > 0.5) {
      return Math.hypot(worldX - (this.root.x + top.x) / 2, worldY - (this.root.y + top.y) / 2) < this.height * 0.55;
    }
    const dx = Math.abs(worldX - this.root.x);
    const dy = worldY - this.root.y;
    return dx < this.width / 2 + 10 && dy < 10 && dy > -this.height - 10;
  }

  /** Convert a world point to art units (feet at 0,0), following every squash and tilt. */
  worldToArt(worldX: number, worldY: number): { x: number; y: number } {
    const p = this.body.getLocalPoint(worldX, worldY);
    return { x: p.x, y: p.y };
  }

  /** Put a picture on the body, above the skin and below the face (the plaque layer). */
  addBodyOverlay(image: Phaser.GameObjects.Image): void {
    this.body.addAt(image, 1);
  }

  destroy(): void {
    this.root.destroy(true);
  }

  // ─────────── every frame ───────────

  update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    this.time += dt;
    this.stepMovement(dt);
    this.stepFace(dt);
    this.layout(dt);
  }

  private stepMovement(dt: number): void {
    if (this.hop) {
      const h = this.hop;
      h.t = Math.min(1, h.t + dt / h.dur);
      this.root.x = h.fromX + (h.toX - h.fromX) * h.t;
      this.root.y = h.fromY + (h.toY - h.fromY) * h.t;
      this.lift.y = -Math.sin(Math.PI * h.t) * h.height;
      this.root.setDepth(this.root.y);
      if (h.t >= 1) {
        this.hop = null;
        this.lift.y = 0;
        this.sqV -= 1.5 + h.height * 0.08; // land with a squash
        this.restUntil = this.time + 0.05;
        h.onLand?.();
      }
      return;
    }
    if (!this.walk || this.time < this.restUntil) return;
    const w = this.walk;
    const dx = w.x - this.root.x;
    const dy = w.y - this.root.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.5) {
      this.walk = null;
      w.onArrive?.();
      return;
    }
    const step = Math.min(dist, 22);
    if (Math.abs(dx) > 2) this.faceDirection(dx);
    this.sqV += 1.1;
    this.hop = {
      fromX: this.root.x,
      fromY: this.root.y,
      toX: this.root.x + (dx / dist) * step,
      toY: this.root.y + (dy / dist) * step,
      t: 0,
      dur: Math.max(0.16, step / w.speed),
      height: w.hopHeight,
    };
  }

  private stepFace(dt: number): void {
    // glance around when nothing is holding the gaze
    if (this.time > this.lookHeldUntil && this.time > this.nextGlance) {
      if (this.state === 'sleeping' || Math.random() < 0.4) {
        this.lookTX = 0;
        this.lookTY = 0;
      } else {
        this.lookTX = (Math.random() * 2 - 1) * 4.5;
        this.lookTY = (Math.random() * 2 - 1) * 2.2;
      }
      this.nextGlance = this.time + 1.4 + Math.random() * 3.2;
    }
    const ease = Math.min(1, dt * 9);
    this.lookX += (this.lookTX - this.lookX) * ease;
    this.lookY += (this.lookTY - this.lookY) * ease;

    // blink
    if (this.exp.blink) {
      if (this.blinkUntil === 0 && this.time >= this.nextBlink) {
        this.blinkSmile = Boolean(this.exp.smileBlink) && Math.random() < 0.45;
        this.blinkUntil = this.time + (this.blinkSmile ? 0.9 : 0.11);
        const again = !this.blinkSmile && Math.random() < 0.18;
        this.nextBlink = this.blinkUntil + (again ? 0.14 : 2.2 + Math.random() * 3.4);
        this.refreshEyes();
      } else if (this.blinkUntil !== 0 && this.time >= this.blinkUntil) {
        this.blinkUntil = 0;
        this.refreshEyes();
      }
    }

    // chew
    if (this.exp.mouth === 'chew' && this.time >= this.chewAt) {
      this.chewOpen = !this.chewOpen;
      this.chewAt = this.time + 0.17;
      this.tempMouth.setTexture(this.faceTexture(this.chewOpen ? 'mouth_chew_b' : 'mouth_chew_a'));
    }
  }

  /** Put every layer where this moment's numbers say it should be. */
  private layout(dt: number): void {
    const m = MOTION[this.state];

    // spring for squash & stretch
    const steps = dt > 0.02 ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.sqV += (-230 * this.sq - 13 * this.sqV) * h;
      this.sq += this.sqV * h;
    }
    this.sq = Phaser.Math.Clamp(this.sq, -0.35, 0.35);

    const breath = Math.sin((this.time * 1000 * Math.PI * 2) / m.breathMs) * m.breath;
    const sy = 1 + breath + this.sq;
    const sx = 1 - breath * 0.6 - this.sq * 0.75;
    this.body.setScale(this.unit * sx * this.flip, this.unit * sy);

    this.lying += (this.lyingTarget - this.lying) * Math.min(1, dt * 7);
    if (Math.abs(this.lyingTarget - this.lying) < 0.002) this.lying = this.lyingTarget;
    const sway = Math.sin((this.time * 1000 * Math.PI * 2) / m.swayMs) * m.sway;
    const want = m.lean + sway;
    this.tilt += (want - this.tilt) * Math.min(1, dt * 6);
    const upright = this.tilt * this.flip * this.artFacing;
    this.body.setRotation((upright * (1 - this.lying) + LYING_ANGLE * this.lying) * DEG);
    this.body.x = m.shiver ? Math.sin(this.time * 46) * m.shiver * this.unit : 0;

    this.face.setPosition(this.lookX, this.lookY);
    this.mouthBox.setPosition(this.lookX * 0.8, this.lookY * 0.8);

    const lifted = -this.lift.y;
    this.shadow.setScale(Math.max(0.55, 1 - lifted * 0.02));
    this.shadow.setAlpha((1 - this.lying) * Math.max(0.35, 1 - lifted * 0.03));
  }

  // ─────────── expressions ───────────

  private faceTexture(part: FacePart): string {
    const key = faceKey(part, this.size);
    return this.scene.textures.exists(key) ? key : faceKey('eyes_closed', this.size);
  }

  private hasFace(part: FacePart): boolean {
    return this.scene.textures.exists(faceKey(part, this.size));
  }

  private applyExpression(): void {
    const e = this.exp;
    const fit = FACE_FIT[this.hero];

    let mouth: MouthLook = e.mouth;
    if (this.state === 'happy' && fit.keepMouthWhenHappy) mouth = 'orig';
    if (mouth !== 'orig' && mouth !== 'chew' && !this.hasFace(MOUTH_TEX[mouth])) mouth = 'orig';
    const ownMouth = mouth === 'orig' && Boolean(this.parts.mouth);
    this.parts.mouth?.setVisible(ownMouth);
    this.tempMouth.setVisible(!ownMouth);
    if (!ownMouth) {
      const part: FacePart = mouth === 'chew' ? 'mouth_chew_a' : mouth === 'orig' ? 'mouth_smile' : MOUTH_TEX[mouth];
      this.tempMouth.setTexture(this.faceTexture(part));
    }

    const brows = e.brows && this.hasFace(`brows_${e.brows}`) ? e.brows : undefined;
    this.tempBrows.setVisible(Boolean(brows));
    if (brows) this.tempBrows.setTexture(this.faceTexture(`brows_${brows}`));
    this.parts.brow?.setVisible(!brows);

    for (const extra of EXTRAS) {
      let show = e.extras.includes(extra) && this.hasFace(extra);
      // a hero drawn with cheeks keeps its own instead of the temporary blush
      if (extra === 'blush' && this.parts.cheeks) show = false;
      this.extras[extra].setVisible(show);
    }
    this.bandage.setVisible(Boolean(e.bandage));
    this.refreshEyes();
  }

  private refreshEyes(): void {
    let look: EyesLook = this.exp.eyes;
    if (this.state === 'happy' && FACE_FIT[this.hero].keepMouthWhenHappy) look = 'happy';
    if (this.blinkUntil !== 0) look = this.blinkSmile ? 'happy' : 'closed';
    if (look !== 'orig' && !this.hasFace(EYES_TEX[look])) look = this.hasFace('eyes_closed') ? 'closed' : 'orig';
    const own = look === 'orig' && Boolean(this.parts.eyes);
    this.parts.eyes?.setVisible(own);
    this.tempEyes.setVisible(!own);
    if (!own) this.tempEyes.setTexture(this.faceTexture(look === 'orig' ? 'eyes_dot' : EYES_TEX[look]));
  }
}
