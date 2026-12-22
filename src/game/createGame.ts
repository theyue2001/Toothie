import Phaser from 'phaser';
import { BrushScene } from './BrushScene';
import { CTX_KEY, type GameContext } from './bridge';
import { HomeScene } from './HomeScene';
import { DESIGN_W, RENDER_SCALE } from './layout';

/**
 * Start Phaser inside `parent`. The canvas is `RENDER_SCALE` times larger than
 * the design size and is fitted to the parent, which the page sizes itself.
 */
export function createGame(parent: HTMLElement, ctx: GameContext, stageHeight: number): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: DESIGN_W * RENDER_SCALE,
    height: Math.round(stageHeight * RENDER_SCALE),
    backgroundColor: '#fff8a5',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
    render: { antialias: true },
    input: { activePointers: 2 },
    // Sound is made in src/audio/sfx.ts; Phaser's own audio system is not needed.
    audio: { noAudio: true },
    disableContextMenu: true,
    banner: false,
    callbacks: {
      preBoot: (g) => {
        g.registry.set(CTX_KEY, ctx);
      },
    },
  });
  game.scene.add('home', HomeScene, true);
  game.scene.add('brush', BrushScene, false);
  return game;
}

export function resizeGame(game: Phaser.Game, stageHeight: number): void {
  const w = DESIGN_W * RENDER_SCALE;
  const h = Math.round(stageHeight * RENDER_SCALE);
  if (game.scale.width !== w || game.scale.height !== h) game.scale.setGameSize(w, h);
  game.scale.refresh();
}
