import Phaser from 'phaser';
import { PET_STATES, type HeroId } from '../core/types';
import { STATE_LABEL } from '../data/strings';
import { queueCommon, queueHero } from '../game/assets';
import { PET_HEIGHT } from '../game/layout';
import { PetView } from '../game/PetView';

/**
 * Development page (dev/gallery.html): every hero in every state, side by
 * side. It is not part of the game that ships; it exists so the numbers in
 * src/data/art.ts (how the expression parts sit on each hero) can be tuned by
 * looking at the result.
 */

const HEROES: HeroId[] = ['heart', 'molar', 'bigeye'];
const params = new URLSearchParams(location.search);
const dirt = Number(params.get('dirt') ?? 0);
const food = params.get('food') === '1';
const lying = params.get('lying') === '1';
const zoom = Number(params.get('zoom') ?? 2);
const bg = Number.parseInt(params.get('bg') ?? 'dff2fd', 16);

const CELL_W = 150;
const CELL_H = 170;
const W = CELL_W * PET_STATES.length;
const H = CELL_H * HEROES.length;

class Gallery extends Phaser.Scene {
  private pets: PetView[] = [];

  preload(): void {
    queueCommon(this);
    for (const hero of HEROES) queueHero(this, hero, 'house');
  }

  create(): void {
    this.cameras.main.setZoom(zoom).centerOn(W / 2, H / 2);
    this.add.rectangle(W / 2, H / 2, W, H, bg);
    HEROES.forEach((hero, row) => {
      PET_STATES.forEach((state, col) => {
        const x = col * CELL_W + CELL_W / 2;
        const y = row * CELL_H + CELL_H - 34;
        const pet = new PetView(this, { hero, size: 'house', height: PET_HEIGHT });
        pet.setPosition(x, y);
        pet.setState(state, false);
        pet.setDirt(dirt, food);
        if (lying && state === 'sleeping') pet.setLying(true);
        this.pets.push(pet);
        this.add
          .text(x, row * CELL_H + CELL_H - 12, `${STATE_LABEL[state]} ${state}`, { fontSize: '11px', color: '#1b5f99' })
          .setOrigin(0.5)
          .setResolution(zoom);
      });
    });
    (window as unknown as { __galleryReady: boolean }).__galleryReady = true;
  }

  override update(_time: number, delta: number): void {
    for (const pet of this.pets) pet.update(delta);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'g',
  width: W * zoom,
  height: H * zoom,
  backgroundColor: '#fffdec',
  audio: { noAudio: true },
  loader: { baseURL: '/' }, // this page lives in /dev/, the art is addressed from the site root
  scene: [Gallery],
});
