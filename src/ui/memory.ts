import { ALL_CHARS, CLIENT_FX } from '../data/art';
import type { App } from './app';
import { button, clear, h, img, shuffle } from './dom';
import { icon } from './icons';
import { grantedChips, stars } from './widgets';

/**
 * 牙齒記憶大考驗（企劃書 六-3）：12 張蓋住的卡片，每次翻兩張，找出相同的圖案。
 * 卡面全部使用客戶的角色與插圖。
 */

const PAIRS = 6;

/** Pictures that are easy to tell apart at card size. */
const FACES: string[] = [
  ...['c02', 'c05', 'c07', 'c08', 'c11', 'c13', 'c14', 'c16', 'c19'].map((id) => ALL_CHARS[id]!.file),
  CLIENT_FX.floss_pick!.file,
  CLIENT_FX.toothpaste!.file,
];

interface Card {
  face: string;
  el: HTMLButtonElement;
  open: boolean;
  matched: boolean;
}

export function memoryScreen(app: App, onExit: () => void): HTMLElement {
  let cards: Card[] = [];
  let picked: Card[] = [];
  let moves = 0;
  let found = 0;
  let locked = true;
  let timers: number[] = [];

  const movesEl = h('b', null, '0');
  const foundEl = h('b', null, `0/${PAIRS}`);
  const grid = h('div', { class: 'memory-grid' });

  const later = (fn: () => void, ms: number): void => {
    timers.push(window.setTimeout(fn, ms));
  };

  const setOpen = (card: Card, open: boolean): void => {
    card.open = open;
    card.el.classList.toggle('is-open', open);
  };

  const deal = (): void => {
    timers.forEach((t) => window.clearTimeout(t));
    timers = [];
    picked = [];
    moves = 0;
    found = 0;
    locked = true;
    movesEl.textContent = '0';
    foundEl.textContent = `0/${PAIRS}`;
    clear(grid);

    const faces = shuffle(FACES).slice(0, PAIRS);
    cards = shuffle([...faces, ...faces]).map((face, index) => {
      const el = h(
        'button',
        { type: 'button', class: 'memory-card', 'data-index': String(index), 'aria-label': '卡片' },
        h(
          'span',
          { class: 'memory-inner' },
          h('span', { class: 'memory-back' }, icon('tooth')),
          h('span', { class: 'memory-front' }, img(face, 'memory-img')),
        ),
      );
      const card: Card = { face, el, open: false, matched: false };
      el.addEventListener('click', () => flip(card));
      grid.appendChild(el);
      return card;
    });

    // a short look at every card before they turn over
    later(() => cards.forEach((c) => setOpen(c, true)), 250);
    later(() => {
      cards.forEach((c) => setOpen(c, false));
      locked = false;
    }, 2100);
  };

  const flip = (card: Card): void => {
    if (locked || card.open || card.matched) return;
    setOpen(card, true);
    app.sfx.play('flip');
    picked.push(card);
    if (picked.length < 2) return;

    moves += 1;
    movesEl.textContent = String(moves);
    const [a, b] = picked as [Card, Card];
    picked = [];
    if (a.face === b.face) {
      a.matched = b.matched = true;
      found += 1;
      foundEl.textContent = `${found}/${PAIRS}`;
      later(() => {
        a.el.classList.add('is-matched');
        b.el.classList.add('is-matched');
        app.sfx.play('match');
      }, 260);
      if (found === PAIRS) later(win, 900);
    } else {
      locked = true;
      later(() => app.sfx.play('wrong'), 350);
      later(() => {
        setOpen(a, false);
        setOpen(b, false);
        locked = false;
      }, 950);
    }
  };

  const win = async (): Promise<void> => {
    const result = app.store.finishMiniGame('memory');
    const earned = moves <= 9 ? 3 : moves <= 13 ? 2 : 1;
    const value = await app.overlay.show({
      title: '全部找到了！',
      art: stars(earned),
      sfx: 'success',
      dismissable: false,
      body: [
        h('p', null, `你用了 ${moves} 步找到全部 ${PAIRS} 組。`),
        result.rewarded
          ? h('div', { class: 'chips chips-center' }, grantedChips(result.granted))
          : h('p', { class: 'fine-print' }, '今天的獎勵已經拿完了，明天再來領吧！'),
      ],
      buttons: [
        { label: '再玩一次', kind: 'plain', value: 'again' },
        { label: '回小屋', kind: 'primary', value: 'home' },
      ],
    });
    if (value === 'again') deal();
    else exit();
  };

  const exit = (): void => {
    timers.forEach((t) => window.clearTimeout(t));
    onExit();
  };

  const screen = h(
    'div',
    { class: 'screen mini memory' },
    h(
      'div',
      { class: 'mini-head' },
      h('button', { type: 'button', class: 'round-btn', 'aria-label': '離開', id: 'btn-mini-exit', onClick: exit }, icon('close'), h('span', null, '離開')),
      h('h2', null, '牙齒記憶大考驗'),
      h('div', { class: 'mini-score' }, h('span', null, '找到 ', foundEl), h('span', null, '步數 ', movesEl)),
    ),
    h('p', { class: 'mini-hint' }, '翻開兩張卡片，找出一樣的圖案！'),
    grid,
    button([icon('restart'), '重新開始'], deal, { kind: 'plain', id: 'btn-memory-restart' }),
  );
  deal();
  return screen;
}
