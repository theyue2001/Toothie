import Phaser from 'phaser';
import { plaqueSpotCount } from '../core/petState';
import type { HeroId } from '../core/types';
import { loadQueued, queueCommon, queueHero } from './assets';
import { CTX_KEY, type GameContext } from './bridge';
import * as fx from './fx';
import { DESIGN_W, PET_HEIGHT, RENDER_SCALE, ROOM, randomWalkPoint, viewCentreY, worldToStage } from './layout';
import { PetView } from './PetView';

/** Where the pet is in its coming and going. */
type Mode = 'home' | 'leaving' | 'out' | 'returning' | 'toBed' | 'inBed' | 'fromBed';

const NIGHT_TINT = 0x6f80c4;

/**
 * The house: the client's room picture with the pet living in it.
 * The scene only shows things; what the pet "is" comes from the store.
 */
export class HomeScene extends Phaser.Scene {
  private ctx!: GameContext;
  private pet: PetView | null = null;
  private mode: Mode = 'home';
  private night!: Phaser.GameObjects.Rectangle;
  private nightOn = false;
  private zzz!: Phaser.GameObjects.Particles.ParticleEmitter;
  private nextIdleAt = 0;
  private nextChatAt = 0;
  private nextSparkleAt = 0;
  /** No idle wandering before this time (something is being acted out). */
  private busyUntil = 0;
  private heroLoading: HeroId | null = null;
  private offChange: (() => void) | null = null;
  private lastAnchor = { x: -1, y: -1, visible: false };

  constructor() {
    super('home');
  }

  preload(): void {
    queueCommon(this);
  }

  create(): void {
    this.ctx = this.registry.get(CTX_KEY) as GameContext;

    this.add.image(0, 0, 'house').setOrigin(0, 0).setDepth(-10);

    this.night = this.add
      .rectangle(DESIGN_W / 2, ROOM.centre.y, DESIGN_W + 40, 1200, NIGHT_TINT, 1)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(3000)
      .setAlpha(0);

    this.zzz = this.add.particles(0, 0, 'zzz', {
      lifespan: 2400,
      speedX: { min: -10, max: -3 },
      speedY: { min: -22, max: -14 },
      scale: { start: 0.14, end: 0.34 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -14, max: 14 },
      frequency: 1100,
      quantity: 1,
      emitting: false,
    });
    this.zzz.setDepth(3500);

    this.fitCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);

    this.offChange = this.ctx.store.bus.on('change', () => this.syncDirt());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.offChange?.();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
    });

    const hero = this.ctx.store.save.pet?.hero ?? null;
    void this.setHero(hero).then(() => this.ctx.bus.emit('ready', undefined));
  }

  // ─────────── called by the app ───────────

  /** Show this hero in the house (or nobody, before adoption). */
  async setHero(hero: HeroId | null): Promise<void> {
    this.pet?.destroy();
    this.pet = null;
    this.zzz.stop();
    this.mode = 'home';
    this.emitAnchor(true);
    if (!hero) return;

    this.heroLoading = hero;
    queueHero(this, hero, 'house');
    await loadQueued(this);
    if (this.heroLoading !== hero) return; // a newer request took over
    this.heroLoading = null;

    this.pet = new PetView(this, { hero, size: 'house', height: PET_HEIGHT });
    this.pet.setPosition(ROOM.home.x, ROOM.home.y);
    this.settleInstantly();
    this.syncDirt();
    this.nextIdleAt = this.time.now + 1500;
    this.nextChatAt = this.time.now + 9000;
  }

  /** A food flies to the mouth; crumbs fall while it chews. */
  playEat(icon: string, sweet: boolean): void {
    const pet = this.pet;
    if (!pet) return;
    this.hold(3400);
    pet.stop();
    const mouth = pet.mouthPoint();
    fx.flyEmoji(this, icon, { x: mouth.x + 70, y: mouth.y - 110 }, mouth, () => {
      this.ctx.sfx.play('chew');
      pet.squash(-1.2);
      const crumbs = (): void => {
        if (this.pet !== pet) return;
        const m = pet.mouthPoint();
        fx.scatter(this, m.x, m.y + 4, 'crumb', 3, 6);
      };
      crumbs();
      this.time.delayedCall(520, crumbs);
      this.time.delayedCall(1040, crumbs);
      this.time.delayedCall(2300, () => {
        if (this.pet !== pet) return;
        pet.jump(sweet ? 14 : 9);
        fx.hearts(this, pet.x, pet.y - pet.height - 4, sweet ? 3 : 2);
      });
    });
  }

  /** The floss pick swings past the mouth a few times. */
  playFloss(): void {
    const pet = this.pet;
    if (!pet) return;
    this.hold(2000);
    pet.stop();
    const m = pet.mouthPoint();
    const pick = this.add.image(m.x + 26, m.y - 6, 'floss_pick').setDepth(4000).setAngle(-30);
    pick.setScale(38 / pick.width).setAlpha(0);
    this.tweens.add({ targets: pick, alpha: 1, duration: 140 });
    this.tweens.add({
      targets: pick,
      x: m.x - 4,
      y: m.y + 6,
      angle: -52,
      duration: 190,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.easeInOut',
      onRepeat: () => {
        this.ctx.sfx.play('scrub');
        fx.scatter(this, m.x, m.y, 'drop', 2, 5);
      },
      onComplete: () => {
        this.tweens.add({ targets: pick, alpha: 0, duration: 160, onComplete: () => pick.destroy() });
        this.playCheer();
      },
    });
  }

  /** A happy hop with sparkles and hearts (after good care or a reward). */
  playCheer(): void {
    const pet = this.pet;
    if (!pet || this.mode !== 'home') return;
    pet.jump(16, () => pet.jump(9));
    fx.sparkles(this, pet.x, pet.y - pet.height * 0.6, 5, pet.width * 0.6);
    fx.hearts(this, pet.x, pet.y - pet.height - 6, 2);
    this.ctx.sfx.play('sparkle');
  }

  playCoins(count: number): void {
    const pet = this.pet;
    if (!pet || this.mode === 'out') return;
    fx.coins(this, pet.x, pet.y - pet.height - 8, count);
  }

  /** Current look in the house (for the tutorial and tests). */
  get shownMode(): Mode {
    return this.mode;
  }

  /** The pet's position on the stage, for pointing at it from the DOM. */
  petStagePoint(): { x: number; y: number } | null {
    if (!this.pet) return null;
    return worldToStage(this.pet.x, this.pet.y - this.pet.height / 2, this.stageHeight());
  }

  // ─────────── every frame ───────────

  override update(time: number, delta: number): void {
    const pet = this.pet;
    this.syncNight();
    if (!pet) return;
    pet.update(delta);
    this.syncState(time);
    this.idle(time);
    this.emitAnchor(false);
    if (this.mode === 'inBed') {
      const head = pet.headTop();
      this.zzz.setPosition(head.x + 4, head.y + 10);
    }
  }

  /** Follow what the store says the pet is doing. */
  private syncState(time: number): void {
    const pet = this.pet!;
    const want = this.ctx.store.petState();

    switch (this.mode) {
      case 'home':
        if (want === 'out') this.leave();
        else if (want === 'sleeping') this.goToBed();
        else if (pet.currentState !== want) {
          pet.setState(want);
          this.ctx.bus.emit('shownState', { state: want });
          if (want === 'happy' && time > this.busyUntil) pet.jump(12);
        }
        break;
      case 'out':
        if (want !== 'out') this.comeBack();
        break;
      case 'inBed':
        if (want !== 'sleeping') this.getUp();
        break;
      default:
        break; // in the middle of a move: let it finish
    }
  }

  /** Put the pet straight where it belongs, with no animation (at start-up). */
  private settleInstantly(): void {
    const pet = this.pet!;
    const want = this.ctx.store.petState();
    if (want === 'out') {
      this.mode = 'out';
      pet.setVisible(false);
      this.ctx.bus.emit('shownState', { state: 'out' });
    } else if (want === 'sleeping') {
      this.mode = 'inBed';
      pet.setPosition(ROOM.bedLie.x, ROOM.bedLie.y);
      pet.setState('sleeping', false);
      pet.setLying(true);
      this.zzz.start();
      this.ctx.bus.emit('shownState', { state: 'sleeping' });
    } else {
      this.mode = 'home';
      pet.setState(want, false);
      this.ctx.bus.emit('shownState', { state: want });
    }
  }

  private leave(): void {
    const pet = this.pet!;
    this.mode = 'leaving';
    pet.setState('normal');
    pet.walkTo(ROOM.door.x, ROOM.door.y, {
      speed: 95,
      onArrive: () => {
        this.tweens.add({
          targets: pet.root,
          alpha: 0,
          x: ROOM.door.x + 16,
          duration: 320,
          onComplete: () => {
            pet.setVisible(false);
            this.mode = 'out';
            this.ctx.bus.emit('shownState', { state: 'out' });
            this.ctx.bus.emit('petLeft', undefined);
          },
        });
      },
    });
  }

  private comeBack(): void {
    const pet = this.pet!;
    this.mode = 'returning';
    pet.setPosition(ROOM.door.x + 16, ROOM.door.y);
    pet.setVisible(true);
    pet.setAlpha(0);
    pet.setState('happy', false);
    pet.faceDirection(-1);
    this.tweens.add({
      targets: pet.root,
      alpha: 1,
      x: ROOM.door.x,
      duration: 320,
      onComplete: () => {
        pet.walkTo(ROOM.home.x, ROOM.home.y, {
          speed: 95,
          hopHeight: 10,
          onArrive: () => {
            this.mode = 'home';
            this.nextIdleAt = this.time.now + 3500;
            this.ctx.bus.emit('petReturned', undefined);
          },
        });
      },
    });
  }

  private goToBed(): void {
    const pet = this.pet!;
    this.mode = 'toBed';
    pet.setState('normal');
    pet.walkTo(ROOM.bedSide.x, ROOM.bedSide.y, {
      onArrive: () => {
        pet.faceDirection(-1);
        this.hopOnto(ROOM.bedLie.x, ROOM.bedLie.y, 26, () => {
          pet.setLying(true);
          pet.setState('sleeping', false);
          this.zzz.start();
          this.mode = 'inBed';
          this.ctx.bus.emit('shownState', { state: 'sleeping' });
        });
      },
    });
  }

  private getUp(): void {
    const pet = this.pet!;
    this.mode = 'fromBed';
    this.zzz.stop();
    pet.setLying(false);
    pet.setState('normal', false);
    this.time.delayedCall(260, () => {
      if (this.pet !== pet) return;
      this.hopOnto(ROOM.bedSide.x, ROOM.bedSide.y, 22, () => {
        this.mode = 'home';
        this.nextIdleAt = this.time.now + 2500;
      });
    });
  }

  /** One arcing hop from where the pet is to (x, y). */
  private hopOnto(x: number, y: number, height: number, done: () => void): void {
    const pet = this.pet!;
    const from = { x: pet.x, y: pet.y };
    const arc = { t: 0 };
    pet.squash(1.6);
    this.tweens.add({
      targets: arc,
      t: 1,
      duration: 420,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (this.pet !== pet) return;
        pet.setPosition(
          from.x + (x - from.x) * arc.t,
          from.y + (y - from.y) * arc.t - Math.sin(Math.PI * arc.t) * height,
        );
      },
      onComplete: () => {
        if (this.pet !== pet) return;
        pet.setPosition(x, y);
        pet.squash(-2.2);
        done();
      },
    });
  }

  /** Wander, fidget and chat when nothing else is going on. */
  private idle(time: number): void {
    const pet = this.pet!;
    if (this.mode !== 'home' || pet.moving || time < this.busyUntil) return;

    const state = pet.currentState;
    if (time >= this.nextSparkleAt) {
      this.nextSparkleAt = time + Phaser.Math.Between(2200, 4200);
      if (this.ctx.store.save.stats.clean >= 85 && state !== 'eating') {
        fx.sparkles(this, pet.x, pet.y - pet.height * 0.62, 1, pet.width * 0.55);
      }
    }
    if (time >= this.nextChatAt) {
      this.nextChatAt = time + Phaser.Math.Between(14000, 24000);
      this.ctx.bus.emit('idleChat', undefined);
    }
    if (time < this.nextIdleAt) return;

    const roll = Math.random();
    let pause = Phaser.Math.Between(2600, 6200);
    switch (state) {
      case 'happy':
        if (roll < 0.5) this.wander(pet, 92, 11);
        else if (roll < 0.85) pet.jump(14, () => pet.jump(8));
        pause = Phaser.Math.Between(1800, 4200);
        break;
      case 'normal':
        if (roll < 0.55) this.wander(pet, 70, 7);
        else if (roll < 0.72) pet.jump(9);
        break;
      case 'sad':
        if (roll < 0.25) this.wander(pet, 40, 3);
        pause = Phaser.Math.Between(4500, 9000);
        break;
      case 'angry':
        if (roll < 0.5) {
          pet.faceDirection(Math.random() < 0.5 ? -1 : 1);
          pet.jump(5);
        }
        pause = Phaser.Math.Between(2200, 4200);
        break;
      default:
        // sick, eating...: stay put
        pause = Phaser.Math.Between(5000, 9000);
        break;
    }
    this.nextIdleAt = time + pause;
  }

  private wander(pet: PetView, speed: number, hopHeight: number): void {
    const p = randomWalkPoint();
    pet.walkTo(p.x, p.y, { speed, hopHeight });
  }

  private hold(ms: number): void {
    this.busyUntil = Math.max(this.busyUntil, this.time.now + ms);
  }

  // ─────────── input ───────────

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    this.ctx.sfx.unlock();
    const pet = this.pet;
    if (!pet || (this.mode !== 'home' && this.mode !== 'inBed')) return;
    if (!pet.contains(pointer.worldX, pointer.worldY)) return;

    const result = this.ctx.store.pet();
    switch (result.kind) {
      case 'petted':
        pet.stop();
        pet.squash(-3.2);
        pet.jump(9);
        pet.lookAt(pointer.worldX, pointer.worldY, 1.2);
        fx.hearts(this, pet.x, pet.y - pet.height - 4, 2);
        this.ctx.sfx.play('pet', 120);
        this.hold(900);
        break;
      case 'poked':
        pet.stop();
        pet.squash(-4);
        this.cameras.main.shake(180, 0.004);
        this.ctx.sfx.play('grumble');
        this.hold(1500);
        break;
      case 'woke':
        this.ctx.sfx.play('tap');
        break;
      default:
        return;
    }
    this.ctx.bus.emit('petTap', result);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.pet && this.mode === 'home') this.pet.lookAt(pointer.worldX, pointer.worldY, 1.4);
  }

  // ─────────── keeping the picture in step with the data ───────────

  private syncDirt(): void {
    if (!this.pet) return;
    const { stats, conditions } = this.ctx.store.save;
    this.pet.setDirt(plaqueSpotCount(stats.clean, conditions), conditions.includes('food_stuck'));
  }

  private syncNight(): void {
    const night = this.ctx.store.isNight();
    if (night === this.nightOn) return;
    this.nightOn = night;
    this.tweens.add({ targets: this.night, alpha: night ? 0.5 : 0, duration: 1200 });
  }

  private stageHeight(): number {
    return this.scale.height / RENDER_SCALE;
  }

  private fitCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(ROOM.centre.x, viewCentreY(this.stageHeight()));
  }

  private emitAnchor(force: boolean): void {
    const pet = this.pet;
    const visible = Boolean(pet) && this.mode !== 'out';
    let x = 0;
    let y = 0;
    if (pet && visible) {
      const head = pet.headTop();
      const p = worldToStage(head.x, head.y, this.stageHeight());
      x = Math.round(p.x);
      y = Math.round(p.y);
    }
    const last = this.lastAnchor;
    if (!force && last.x === x && last.y === y && last.visible === visible) return;
    this.lastAnchor = { x, y, visible };
    this.ctx.bus.emit('anchor', this.lastAnchor);
  }
}
