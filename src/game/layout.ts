/**
 * Layout constants, all in "design units".
 *
 * The client's house artwork (source-assets/client/house.png) is 500 x 1080 px,
 * so one design unit = one pixel of that image. Every position below was read
 * off that image. If the client supplies a new house image with a different
 * composition, re-measure the points in ROOM.
 */

/** Width of the stage in design units (fixed). */
export const DESIGN_W = 500;
/** The stage height follows the screen's aspect ratio between these two limits. */
export const DESIGN_H_MIN = 800;
export const DESIGN_H_MAX = 1080;
/** Canvas pixels per design unit: keeps the vector art sharp on phone screens. */
export const RENDER_SCALE = 2;

export interface Pt {
  x: number;
  y: number;
}

export const ROOM = {
  /** The camera always centres here, whatever the stage height is. */
  centre: { x: 250, y: 540 } as Pt,

  /** Corners of the floor diamond (for reference and debugging). */
  floor: {
    back: { x: 248, y: 495 },
    left: { x: 28, y: 603 },
    right: { x: 470, y: 603 },
    front: { x: 248, y: 712 },
  },

  /**
   * Where the pet's feet may go. The house image is one flattened picture, so
   * nothing in it can be drawn in front of the pet; this polygon keeps the pet
   * in front of and to the right of the bed, where that never matters.
   */
  walkArea: [
    { x: 130, y: 632 },
    { x: 212, y: 640 },
    { x: 285, y: 600 },
    { x: 315, y: 560 },
    { x: 420, y: 610 },
    { x: 330, y: 660 },
    { x: 250, y: 698 },
    { x: 150, y: 655 },
  ] as Pt[],

  /** Default standing spot. */
  home: { x: 300, y: 640 } as Pt,
  /** Sitting on top of the bed. */
  bed: { x: 210, y: 565 } as Pt,
  /** Standing next to the bed, just before hopping onto it. */
  bedSide: { x: 296, y: 618 } as Pt,
  /** Where the feet are when lying on the bed (the head points to the pillow). */
  bedLie: { x: 268, y: 566 } as Pt,
  /** Next to the round knob on the right wall: used when the pet goes out. */
  door: { x: 420, y: 610 } as Pt,
  doorKnob: { x: 443, y: 572 } as Pt,

  /** Window on the right wall (clockwise from top-left), for the night glow. */
  window: [
    { x: 330, y: 400 },
    { x: 402, y: 438 },
    { x: 400, y: 498 },
    { x: 332, y: 465 },
  ] as Pt[],
  picture: { x: 205, y: 424 } as Pt,
  plant: { x: 86, y: 560 } as Pt,
};

/** Height of the pet's body in the house, in design units. */
export const PET_HEIGHT = 104;

/**
 * The world y shown in the middle of the stage. On short stages (desktop
 * windows, tablets) the view moves down a little, which lifts the house clear
 * of the care buttons.
 */
export function viewCentreY(stageH: number): number {
  const lift = Math.min(1, Math.max(0, (880 - stageH) / 80));
  return ROOM.centre.y + 26 * lift;
}

/** Convert a point of the room (world) to the stage, whose height varies. */
export function worldToStage(x: number, y: number, stageH: number): Pt {
  return { x: x - (ROOM.centre.x - DESIGN_W / 2), y: y - (viewCentreY(stageH) - stageH / 2) };
}

/** Even-odd test: is the point inside the polygon? */
export function inPolygon(x: number, y: number, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** A random point the pet may stand on. */
export function randomWalkPoint(random: () => number = Math.random): Pt {
  const xs = ROOM.walkArea.map((p) => p.x);
  const ys = ROOM.walkArea.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  for (let i = 0; i < 40; i++) {
    const x = minX + random() * (maxX - minX);
    const y = minY + random() * (maxY - minY);
    if (inPolygon(x, y, ROOM.walkArea)) return { x, y };
  }
  return { ...ROOM.home };
}
