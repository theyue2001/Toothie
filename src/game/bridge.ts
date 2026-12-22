import type { Sfx } from '../audio/sfx';
import { Emitter } from '../core/emitter';
import type { GameStore, PetResult } from '../core/store';
import type { PetStateId } from '../core/types';

/** What the Phaser scenes tell the rest of the app. */
export interface BridgeEvents extends Record<string, unknown> {
  /** Common assets are loaded and the house is on screen. */
  ready: undefined;
  /** The player tapped the pet. */
  petTap: PetResult;
  /** Where the speech bubble should point, in stage units. */
  anchor: { x: number; y: number; visible: boolean };
  /** The look shown in the house changed. */
  shownState: { state: PetStateId };
  /** The pet walked out of / back into the house. */
  petLeft: undefined;
  petReturned: undefined;
  /** A quiet moment: the pet may say something. */
  idleChat: undefined;
  brushProgress: { progress: number };
  /** The player started scrubbing (used to hide the hint). */
  brushStroke: undefined;
  brushEnd: { score: number };
}

/** Everything a scene needs from outside Phaser. */
export interface GameContext {
  store: GameStore;
  sfx: Sfx;
  bus: Emitter<BridgeEvents>;
}

export const CTX_KEY = 'ctx';

export function createBridge(): Emitter<BridgeEvents> {
  return new Emitter<BridgeEvents>();
}
