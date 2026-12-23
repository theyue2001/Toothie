import './styles/main.css';
import { Sfx } from './audio/sfx';
import { MemoryStorage, type StorageLike } from './core/save';
import { GameStore } from './core/store';
import { createBridge } from './game/bridge';
import { createGame, resizeGame } from './game/createGame';
import { DESIGN_H_MAX, DESIGN_H_MIN, DESIGN_W } from './game/layout';
import { App } from './ui/app';

/**
 * The stage is a portrait rectangle 500 units wide. Its height follows the
 * window (800 to 1080 units) and the whole thing is scaled to fit, so every
 * size in the game and in the CSS can be written in the same "design pixels".
 */

const stageEl = document.getElementById('stage') as HTMLElement;
const gameEl = document.getElementById('game') as HTMLElement;
const uiEl = document.getElementById('ui') as HTMLElement;

let stageH = DESIGN_H_MAX;

function fitStage(): void {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  stageH = Math.round(Math.min(DESIGN_H_MAX, Math.max(DESIGN_H_MIN, (DESIGN_W * vh) / vw)));
  const scale = Math.min(vw / DESIGN_W, vh / stageH);
  const w = DESIGN_W * scale;
  const h = stageH * scale;
  stageEl.style.width = `${w}px`;
  stageEl.style.height = `${h}px`;
  stageEl.style.left = `${(vw - w) / 2}px`;
  stageEl.style.top = `${(vh - h) / 2}px`;
  stageEl.classList.toggle('is-framed', vw - w > 24);
  uiEl.style.width = `${DESIGN_W}px`;
  uiEl.style.height = `${stageH}px`;
  uiEl.style.transform = `scale(${scale})`;
  uiEl.style.setProperty('--stage-h', String(stageH));
}

/** localStorage when the browser allows it, otherwise memory (progress is then lost on close). */
function pickStorage(): StorageLike {
  try {
    const probe = '__triki_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return new MemoryStorage();
  }
}

fitStage();

const store = new GameStore(pickStorage());
const sfx = new Sfx();
const bus = createBridge();
const game = createGame(gameEl, { store, sfx, bus }, stageH);
const app = new App(uiEl, store, bus, sfx, game, () => stageH);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  fitStage();
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => resizeGame(game, stageH), 60);
});

// On an iPhone or iPad the on-screen keyboard pushes the page up to show the
// name field, and can leave it pushed up after the keyboard closes. The game
// never scrolls, so putting the page back at the top is always right.
document.addEventListener('focusout', () => window.scrollTo(0, 0));

// A handle for the automated browser tests and for debugging in the console.
(window as unknown as { __triki: unknown }).__triki = { store, app, game, bus };
