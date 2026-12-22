import { ALL_CHARS, CLIENT_FX } from '../data/art';
import type { App } from './app';
import { button, clear, h, img, pickOne, randInt, shuffle } from './dom';
import { icon } from './icons';
import { grantedChips, stars } from './widgets';

/**
 * 牙齒找碴王（企劃書 六-2）：兩張看似相同的圖，找出不同之處。
 *
 * 客戶尚未提供專用的找碴插畫，所以每一局都用客戶的角色圖現場排出一張圖，
 * 再讓其中幾個角色產生變化（換人、消失、歪一邊、變小、倒立、變色）。
 * 之後若有手繪的成對插畫，可以改成讀取圖片與差異座標。
 */

const DIFFERENCES = 5;
const PIC_W = 452;
/** How close a tap has to be to a difference, in picture units. */
const HIT_RADIUS = 52;

type Change = 'swap' | 'hide' | 'tilt' | 'small' | 'upside' | 'tint';
const CHANGES: Change[] = ['swap', 'hide', 'tilt', 'small', 'upside', 'tint'];

interface Piece {
  file: string;
  x: number;
  y: number;
  size: number;
  angle: number;
  change?: Change;
  swapFile?: string;
  found?: boolean;
}

const CHAR_FILES = Object.values(ALL_CHARS).map((c) => c.file);
const DECOR = [CLIENT_FX.sparkle_blue!.file, CLIENT_FX.star_orange!.file, CLIENT_FX.bubble!.file, CLIENT_FX.sparkle_orange!.file];

export function spotScreen(app: App, onExit: () => void): HTMLElement {
  const stageH = app.stageHeight();
  const picH = Math.round(Math.max(214, Math.min(404, (stageH - 232) / 2)));
  // a tall picture holds three rows of three characters, a flat one two rows of four
  const tall = picH >= 370;
  const COLS = tall ? 3 : 4;
  const ROWS = tall ? 3 : 2;
  let pieces: Piece[] = [];
  let found = 0;
  let hints = 0;
  let over = false;

  const foundEl = h('b', null, `0/${DIFFERENCES}`);
  const picA = h('div', { class: 'spot-pic', 'data-pic': 'a', style: { height: `${picH}px` } });
  const picB = h('div', { class: 'spot-pic', 'data-pic': 'b', style: { height: `${picH}px` } });

  const build = (): void => {
    found = 0;
    hints = 0;
    over = false;
    foundEl.textContent = `0/${DIFFERENCES}`;

    const files = shuffle(CHAR_FILES);
    const spare = files.slice(COLS * ROWS);
    const cellW = PIC_W / COLS;
    const cellH = picH / ROWS;
    pieces = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const size = Math.min(cellW, cellH) * (0.66 + Math.random() * 0.14);
        pieces.push({
          file: files[r * COLS + c]!,
          x: (c + 0.5) * cellW + randInt(-8, 8),
          y: (r + 0.5) * cellH + randInt(-6, 6),
          size,
          angle: randInt(-9, 9),
        });
      }
    }
    // two small decorations in the gaps between the characters can differ too
    const gaps = tall
      ? [
          [1 / 3, 1 / 3],
          [2 / 3, 2 / 3],
        ]
      : [
          [0.34, 0.5],
          [0.66, 0.5],
        ];
    for (const [i, [fx, fy]] of gaps.entries()) {
      pieces.push({
        file: DECOR[(i + randInt(0, 3)) % DECOR.length]!,
        x: PIC_W * fx! + randInt(-10, 10),
        y: picH * fy! + randInt(-6, 6),
        size: 30,
        angle: randInt(-20, 20),
      });
    }

    const kinds = shuffle(CHANGES);
    shuffle(pieces)
      .slice(0, DIFFERENCES)
      .forEach((piece, i) => {
        piece.change = kinds[i % kinds.length]!;
        if (piece.change === 'swap') {
          const isDecor = DECOR.includes(piece.file);
          piece.swapFile = isDecor ? pickOne(DECOR.filter((d) => d !== piece.file)) : pickOne(spare);
        }
      });

    draw(picA, false);
    draw(picB, true);
  };

  const draw = (pic: HTMLElement, changed: boolean): void => {
    clear(pic);
    for (const piece of pieces) {
      const change = changed ? piece.change : undefined;
      if (change === 'hide') continue;
      let scale = 1;
      let angle = piece.angle;
      if (change === 'small') scale = 0.58;
      if (change === 'upside') angle += 180;
      if (change === 'tilt') angle += piece.angle >= 0 ? 58 : -58;
      const el = img(change === 'swap' ? piece.swapFile! : piece.file, 'spot-piece');
      el.style.left = `${piece.x}px`;
      el.style.top = `${piece.y}px`;
      el.style.width = `${piece.size}px`;
      el.style.height = `${piece.size}px`;
      el.style.transform = `translate(-50%, -50%) rotate(${angle}deg) scale(${scale})`;
      if (change === 'tint') el.style.filter = 'hue-rotate(150deg) saturate(1.5)';
      pic.appendChild(el);
    }
  };

  const mark = (piece: Piece, cls = 'spot-ring'): void => {
    for (const pic of [picA, picB]) {
      pic.appendChild(h('i', { class: cls, style: { left: `${piece.x}px`, top: `${piece.y}px` } }));
    }
  };

  const tap = (pic: HTMLElement, ev: MouseEvent): void => {
    if (over) return;
    // offsetWidth is the unscaled size, so this works whatever the page zoom is
    const rect = pic.getBoundingClientRect();
    const scale = rect.width / pic.offsetWidth;
    const x = (ev.clientX - rect.left) / scale;
    const y = (ev.clientY - rect.top) / scale;

    let best: Piece | null = null;
    let bestDist = HIT_RADIUS;
    for (const piece of pieces) {
      if (!piece.change || piece.found) continue;
      const d = Math.hypot(piece.x - x, piece.y - y);
      if (d < bestDist) {
        best = piece;
        bestDist = d;
      }
    }
    if (!best) {
      const miss = h('i', { class: 'spot-miss', style: { left: `${x}px`, top: `${y}px` } }, '✕');
      pic.appendChild(miss);
      window.setTimeout(() => miss.remove(), 520);
      app.sfx.play('wrong');
      return;
    }
    best.found = true;
    found += 1;
    foundEl.textContent = `${found}/${DIFFERENCES}`;
    mark(best);
    app.sfx.play('match');
    if (found === DIFFERENCES) {
      over = true;
      window.setTimeout(win, 700);
    }
  };
  picA.addEventListener('click', (ev) => tap(picA, ev));
  picB.addEventListener('click', (ev) => tap(picB, ev));

  const hint = (): void => {
    if (over) return;
    const left = pieces.filter((p) => p.change && !p.found);
    if (left.length === 0) return;
    hints += 1;
    const piece = pickOne(left);
    for (const pic of [picA, picB]) {
      const pulse = h('i', { class: 'spot-hint', style: { left: `${piece.x}px`, top: `${piece.y}px` } });
      pic.appendChild(pulse);
      window.setTimeout(() => pulse.remove(), 1500);
    }
    app.sfx.play('sparkle');
  };

  const win = async (): Promise<void> => {
    const result = app.store.finishMiniGame('spot');
    const earned = hints === 0 ? 3 : hints <= 2 ? 2 : 1;
    const value = await app.overlay.show({
      title: '全部找到了！',
      art: stars(earned),
      sfx: 'success',
      dismissable: false,
      body: [
        h('p', null, hints === 0 ? '沒有用提示就找到全部，眼力真好！' : `你找到了全部 ${DIFFERENCES} 個不一樣的地方。`),
        result.rewarded
          ? h('div', { class: 'chips chips-center' }, grantedChips(result.granted))
          : h('p', { class: 'fine-print' }, '今天的獎勵已經拿完了，明天再來領吧！'),
      ],
      buttons: [
        { label: '再玩一次', kind: 'plain', value: 'again' },
        { label: '回小屋', kind: 'primary', value: 'home' },
      ],
    });
    if (value === 'again') build();
    else onExit();
  };

  const screen = h(
    'div',
    { class: 'screen mini spot' },
    h(
      'div',
      { class: 'mini-head' },
      h('button', { type: 'button', class: 'round-btn', 'aria-label': '離開', id: 'btn-mini-exit', onClick: onExit }, icon('close'), h('span', null, '離開')),
      h('h2', null, '牙齒找碴王'),
      h('div', { class: 'mini-score' }, h('span', null, '找到 ', foundEl)),
    ),
    h('p', { class: 'mini-hint' }, `兩張圖有 ${DIFFERENCES} 個地方不一樣，點出來！`),
    picA,
    picB,
    button([icon('bulb'), '給我提示'], hint, { kind: 'plain', id: 'btn-spot-hint' }),
  );
  build();

  // for automated tests: where the differences are, in picture units
  (screen as HTMLElement & { spotAnswers?: () => { x: number; y: number }[] }).spotAnswers = () =>
    pieces.filter((p) => p.change && !p.found).map((p) => ({ x: p.x, y: p.y }));
  return screen;
}
