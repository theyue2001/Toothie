import Phaser from 'phaser';
import { TUNING } from '../core/tuning';
import type { HeroId } from '../core/types';
import { HERO_ART } from '../data/art';
import { HERO_TEX_SCALE, heroKey, queueBrushGame } from './assets';
import { CTX_KEY, type GameContext } from './bridge';
import * as fx from './fx';
import { DESIGN_W, RENDER_SCALE } from './layout';
import { PetView } from './PetView';

const PLAQUE_KEY = 'brush-plaque';
/** Size of one cell of the "how clean is it" grid, in texture pixels. */
const CELL = 14;
/** Radius of the brush head, in design units. */
const BRUSH_RADIUS = 24;
/** How much one dab of the brush removes (1 = everything). */
const SCRUB_STRENGTH = 0.21;
const BLOBS = 11;

/**
 * The brushing mini-game (企劃書 六-1).
 *
 * The plaque is painted into a 2D canvas that sits on the pet's body, clipped
 * to the body's own shape. Dragging the brush rubs holes into that canvas.
 * Progress is counted on a coarse grid kept in memory, so it never has to read
 * pixels back while playing and scrubbing a clean spot twice earns nothing.
 */
export class BrushScene extends Phaser.Scene {
  private ctx!: GameContext;
  private hero: HeroId = 'heart';
  private pet!: PetView;
  private plaque!: Phaser.Textures.CanvasTexture;
  private plaqueImage!: Phaser.GameObjects.Image;
  private brush!: Phaser.GameObjects.Image;
  private foam!: Phaser.GameObjects.Particles.ParticleEmitter;
  private glow!: Phaser.GameObjects.Ellipse;
  private bubbles: Phaser.GameObjects.Image[] = [];

  private cols = 0;
  private rows = 0;
  private dirt = new Float32Array(0);
  private dirtTotal = 1;
  private dirtLeft = 1;
  private texW = 0;
  private texH = 0;
  /** Brush radius in texture pixels. */
  private radius = 48;

  private lastPoint: { x: number; y: number } | null = null;
  private textureDirty = false;
  private finished = false;
  private started = false;
  private scrubbingUntil = 0;
  private foamCarry = 0;
  private lastStep = 0;
  private lastSent = -1;
  private brushRest = { x: 0, y: 0 };
  private brushTarget = { x: 0, y: 0 };

  constructor() {
    super('brush');
  }

  init(data: { hero?: HeroId }): void {
    this.hero = data.hero ?? 'heart';
    this.lastPoint = null;
    this.textureDirty = false;
    this.finished = false;
    this.started = false;
    this.scrubbingUntil = 0;
    this.foamCarry = 0;
    this.lastStep = 0;
    this.lastSent = -1;
    this.bubbles = [];
  }

  preload(): void {
    queueBrushGame(this, this.hero);
  }

  create(): void {
    this.ctx = this.registry.get(CTX_KEY) as GameContext;
    const cam = this.cameras.main;
    cam.setBackgroundColor('#d3effb');

    // soft floating bubbles from the client's artwork
    const spots = [
      [60, 0.2, 30],
      [430, 0.28, 44],
      [100, 0.74, 38],
      [420, 0.8, 26],
      [250, 0.1, 22],
      [30, 0.5, 20],
      [470, 0.55, 18],
    ] as const;
    spots.forEach(([x, fy, size], i) => {
      const b = this.add.image(x, 0, i % 2 ? 'bubble_small' : 'bubble').setAlpha(0.55);
      b.setScale(size / b.width);
      b.setData('fy', fy);
      this.bubbles.push(b);
      this.tweens.add({
        targets: b,
        x: x + (i % 2 ? 10 : -10),
        duration: 2600 + i * 310,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    this.glow = this.add.ellipse(DESIGN_W / 2, 0, 420, 420, 0xffffff, 0.55);

    const stageH = this.stageHeight();
    const petHeight = Phaser.Math.Clamp(stageH * 0.42, 320, 400);
    this.pet = new PetView(this, { hero: this.hero, size: 'big', height: petHeight });
    this.buildPlaque();

    this.foam = this.add.particles(0, 0, 'foam', {
      lifespan: { min: 500, max: 1000 },
      speed: { min: 12, max: 46 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.26, end: 0.05 },
      alpha: { start: 0.95, end: 0 },
      gravityY: -18,
      emitting: false,
    });
    this.foam.setDepth(3000);

    // the temporary toothbrush: its origin is the middle of the bristles
    this.brush = this.add.image(0, 0, 'toothbrush').setOrigin(62 / 248, 62 / 88).setDepth(3100);
    this.brush.setScale(176 / this.brush.width).setAngle(-24);

    this.layoutStage();
    this.brush.setPosition(this.brushRest.x, this.brushRest.y);
    this.brushTarget = { ...this.brushRest };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layoutStage, this);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layoutStage, this);
      this.pet.destroy();
      if (this.textures.exists(PLAQUE_KEY)) this.textures.remove(PLAQUE_KEY);
    });

    this.sendProgress(true);
  }

  // ─────────── called by the app ───────────

  /** Cleaned fraction, 0..1. */
  get progress(): number {
    return Phaser.Math.Clamp(1 - this.dirtLeft / this.dirtTotal, 0, 1);
  }

  /** End the game now (the "完成" button), or because everything is clean. */
  finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.lastPoint = null;
    const perfect = this.progress >= TUNING.care.brush.autoFinishAt;
    const score = perfect ? 1 : this.progress;
    this.tweens.add({ targets: this.brush, alpha: 0, duration: 250 });

    if (perfect) {
      this.tweens.add({ targets: this.plaqueImage, alpha: 0, duration: 450 });
      this.pet.setState('happy');
      this.pet.jump(26, () => this.pet.jump(14));
      const cx = this.pet.x;
      const cy = this.pet.y - this.pet.height * 0.55;
      fx.burst(this, cx, cy, this.pet.height * 1.5);
      fx.sparkles(this, cx, cy, 9, this.pet.width * 0.7);
      this.time.delayedCall(350, () => fx.sparkles(this, cx, cy, 7, this.pet.width * 0.8));
      this.ctx.sfx.play('sparkle');
    } else {
      this.pet.setState('normal');
    }
    this.sendProgress(true);
    this.time.delayedCall(perfect ? 1250 : 350, () => this.ctx.bus.emit('brushEnd', { score }));
  }

  // ─────────── set-up ───────────

  private stageHeight(): number {
    return this.scale.height / RENDER_SCALE;
  }

  private layoutStage(): void {
    const stageH = this.stageHeight();
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(DESIGN_W / 2, stageH / 2);

    const feetY = stageH * 0.5 + this.pet.height * 0.56;
    this.pet.setPosition(DESIGN_W / 2, feetY);
    this.glow.setPosition(DESIGN_W / 2, feetY - this.pet.height * 0.52);
    this.glow.setSize(this.pet.height * 1.35, this.pet.height * 1.35);
    for (const b of this.bubbles) b.y = stageH * (b.getData('fy') as number);
    this.brushRest = { x: DESIGN_W / 2 + this.pet.width * 0.42, y: feetY + 34 };
    if (!this.started) this.brushTarget = { ...this.brushRest };
  }

  /** Paint the plaque onto a canvas shaped like the body and set up the grid. */
  private buildPlaque(): void {
    const art = HERO_ART[this.hero];
    const texScale = HERO_TEX_SCALE.big;
    const body = this.textures.get(heroKey(this.hero, 'body', 'big')).getSourceImage() as HTMLImageElement;
    const W = (this.texW = body.width);
    const H = (this.texH = body.height);
    this.radius = (BRUSH_RADIUS * texScale) / (this.pet.height / 200);

    if (this.textures.exists(PLAQUE_KEY)) this.textures.remove(PLAQUE_KEY);
    this.plaque = this.textures.createCanvas(PLAQUE_KEY, W, H)!;
    const ctx = this.plaque.context;

    // The body's shape at grid resolution.
    const cols = (this.cols = Math.ceil(W / CELL));
    const rows = (this.rows = Math.ceil(H / CELL));
    const inside = this.readAlpha(body, cols, rows, 200);

    // Blob centres: well inside the body, away from the eyes, spread out.
    const eyeX = ((art.eyeL[0] + art.eyeR[0]) / 2) * texScale + art.ox * W;
    const eyeY = ((art.eyeL[1] + art.eyeR[1]) / 2) * texScale + art.oy * H;
    const candidates: { x: number; y: number }[] = [];
    for (let r = 3; r < rows - 3; r++) {
      for (let c = 3; c < cols - 3; c++) {
        const deep =
          inside[r * cols + c] &&
          inside[(r - 3) * cols + c] &&
          inside[(r + 3) * cols + c] &&
          inside[r * cols + c - 3] &&
          inside[r * cols + c + 3];
        if (!deep) continue;
        const x = (c + 0.5) * CELL;
        const y = (r + 0.5) * CELL;
        if (Math.hypot(x - eyeX, y - eyeY) < 26 * texScale) continue;
        candidates.push({ x, y });
      }
    }
    const centres: { x: number; y: number }[] = [];
    let minGap = 34 * texScale;
    for (let tries = 0; tries < 900 && centres.length < BLOBS && candidates.length > 0; tries++) {
      const p = candidates[Math.floor(Math.random() * candidates.length)]!;
      if (centres.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= minGap)) centres.push(p);
      else if (tries % 80 === 79) minGap *= 0.85;
    }

    for (const [i, p] of centres.entries()) {
      const blob = this.textures.get(`plaque_big_${(i % 4) + 1}`).getSourceImage() as HTMLImageElement;
      const size = blob.width * Phaser.Math.FloatBetween(0.62, 0.98);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.random() * Math.PI * 2);
      ctx.drawImage(blob, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // Keep the plaque inside the body's outline: cut with the body shape moved a
    // little in eight directions, which shaves a rim as wide as the outline.
    const rim = this.outlineWidth(body) + 2;
    ctx.globalCompositeOperation = 'destination-in';
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      ctx.drawImage(body, Math.round(Math.cos(a) * rim), Math.round(Math.sin(a) * rim));
    }
    ctx.globalCompositeOperation = 'source-over';
    this.plaque.refresh();

    // What is left is the dirt to remove.
    const dirty = this.readAlpha(this.plaque.canvas, cols, rows, 70);
    this.dirt = new Float32Array(cols * rows);
    let total = 0;
    for (let i = 0; i < dirty.length; i++) {
      if (dirty[i]) {
        this.dirt[i] = 1;
        total += 1;
      }
    }
    this.dirtTotal = Math.max(1, total);
    this.dirtLeft = total;

    this.plaqueImage = this.add.image(0, 0, PLAQUE_KEY).setOrigin(art.ox, art.oy).setScale(1 / texScale);
    this.pet.addBodyOverlay(this.plaqueImage);
  }

  /** Shrink a picture to cols x rows and report which cells are mostly opaque. */
  private readAlpha(source: CanvasImageSource, cols: number, rows: number, threshold: number): Uint8Array {
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0, cols, rows);
    const data = ctx.getImageData(0, 0, cols, rows).data;
    const out = new Uint8Array(cols * rows);
    for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3]! > threshold ? 1 : 0;
    return out;
  }

  /** Thickness of the drawing's outline in texture pixels, measured on one row. */
  private outlineWidth(body: HTMLImageElement): number {
    const canvas = document.createElement('canvas');
    canvas.width = body.width;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(body, 0, Math.round(body.height * 0.45), body.width, 1, 0, 0, body.width, 1);
    const data = ctx.getImageData(0, 0, body.width, 1).data;
    let start = -1;
    for (let x = 0; x < body.width; x++) {
      const a = data[x * 4 + 3]!;
      if (start < 0) {
        if (a > 128) start = x;
      } else if (data[x * 4]! > 200 && data[x * 4 + 1]! > 200 && data[x * 4 + 2]! > 200) {
        return Phaser.Math.Clamp(x - start, 6, 40);
      }
    }
    return 14;
  }

  // ─────────── brushing ───────────

  private brushPoint(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    // On a touch screen the finger would hide the brush head, so it rides a bit above.
    return { x: pointer.worldX, y: pointer.worldY - (pointer.wasTouch ? 34 : 0) };
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    this.ctx.sfx.unlock();
    if (this.finished) return;
    const p = this.brushPoint(pointer);
    this.brushTarget = p;
    this.brush.setPosition(p.x, p.y);
    this.lastPoint = this.toTexture(p.x, p.y);
    this.scrubAt(this.lastPoint.x, this.lastPoint.y);
    if (!this.started) {
      this.started = true;
      this.ctx.bus.emit('brushStroke', undefined);
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (this.finished) return;
    const p = this.brushPoint(pointer);
    if (!pointer.isDown) {
      // a mouse hovering: the brush follows without scrubbing
      if (!pointer.wasTouch) this.brushTarget = p;
      return;
    }
    this.brushTarget = p;
    this.brush.setPosition(p.x, p.y);
    const to = this.toTexture(p.x, p.y);
    const from = this.lastPoint ?? to;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const spacing = this.radius * 0.3;
    const dabs = Math.max(1, Math.ceil(dist / spacing));
    let hit = false;
    for (let i = 1; i <= dabs; i++) {
      const t = i / dabs;
      hit = this.scrubAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t) || hit;
    }
    this.lastPoint = to;
    this.pet.lookAt(p.x, p.y, 0.8);

    if (hit) {
      this.scrubbingUntil = this.time.now + 260;
      this.ctx.sfx.play('scrub', 75);
      this.foamCarry += dist;
      while (this.foamCarry > 30) {
        this.foamCarry -= 30;
        this.foam.emitParticleAt(p.x + Phaser.Math.Between(-10, 10), p.y + Phaser.Math.Between(-6, 6), 1);
      }
    }
  }

  private onUp(): void {
    this.lastPoint = null;
    if (!this.finished) this.brushTarget = { ...this.brushRest };
  }

  /** World point → pixel of the plaque canvas (follows the body's breathing). */
  private toTexture(worldX: number, worldY: number): { x: number; y: number } {
    const art = HERO_ART[this.hero];
    const p = this.pet.worldToArt(worldX, worldY);
    const texScale = HERO_TEX_SCALE.big;
    return { x: p.x * texScale + art.ox * this.texW, y: p.y * texScale + art.oy * this.texH };
  }

  /** One dab of the brush. Returns true when it removed some plaque. */
  private scrubAt(tx: number, ty: number): boolean {
    const R = this.radius;
    const core = R * 0.4;
    const ctx = this.plaque.context;
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(tx, ty, core, tx, ty, R);
    g.addColorStop(0, `rgba(0,0,0,${SCRUB_STRENGTH})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tx, ty, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    this.textureDirty = true;

    const c0 = Math.max(0, Math.floor((tx - R) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((tx + R) / CELL));
    const r0 = Math.max(0, Math.floor((ty - R) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((ty + R) / CELL));
    let removed = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * this.cols + c;
        const d = this.dirt[i]!;
        if (d <= 0) continue;
        const dist = Math.hypot((c + 0.5) * CELL - tx, (r + 0.5) * CELL - ty);
        if (dist > R) continue;
        const k = dist <= core ? 1 : 1 - (dist - core) / (R - core);
        let next = d - SCRUB_STRENGTH * 1.15 * k;
        if (next < 0.22) next = 0;
        removed += d - next;
        this.dirt[i] = next;
      }
    }
    this.dirtLeft = Math.max(0, this.dirtLeft - removed);
    return removed > 0;
  }

  override update(time: number, delta: number): void {
    this.pet.update(delta);

    if (this.textureDirty) {
      this.plaque.refresh();
      this.textureDirty = false;
    }

    // the brush eases to where it should be and wiggles while scrubbing
    const scrubbing = time < this.scrubbingUntil;
    if (!this.finished) {
      const ease = Math.min(1, delta / 90);
      this.brush.x += (this.brushTarget.x - this.brush.x) * ease;
      this.brush.y += (this.brushTarget.y - this.brush.y) * ease;
      const idleBob = this.started ? 0 : Math.sin(time / 260) * 5;
      this.brush.setAngle(-24 + (scrubbing ? Math.sin(time / 28) * 7 : idleBob));
    }
    if (!this.finished) this.pet.setState(scrubbing ? 'cleaning' : 'normal', false);

    const progress = this.progress;
    const step = Math.floor(progress * 5);
    if (step > this.lastStep && !this.finished) {
      this.lastStep = step;
      fx.sparkles(this, this.brush.x, this.brush.y, 3, 34);
      this.ctx.sfx.play('sparkle', 300);
    }
    this.sendProgress(false);
    if (!this.finished && progress >= TUNING.care.brush.autoFinishAt) this.finish();
  }

  private sendProgress(force: boolean): void {
    const shown = Math.round(this.progress * 100);
    if (!force && shown === this.lastSent) return;
    this.lastSent = shown;
    this.ctx.bus.emit('brushProgress', { progress: this.progress });
  }
}
