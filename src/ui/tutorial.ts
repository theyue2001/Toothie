import { TUTORIAL_STEPS } from '../data/strings';
import type { App } from './app';
import { button, h } from './dom';

/**
 * First-visit walkthrough (企劃書 三：新手操作教學): a spotlight moves over
 * the pet, the status bars, the care buttons and the bottom bar.
 */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where an element is inside the interface root, in design units (the root is scaled to fit the window). */
function boxOf(root: HTMLElement, el: HTMLElement, pad = 8): Box {
  const base = root.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  const scale = base.width / root.offsetWidth || 1;
  return {
    x: (rect.left - base.left) / scale - pad,
    y: (rect.top - base.top) / scale - pad,
    w: rect.width / scale + pad * 2,
    h: rect.height / scale + pad * 2,
  };
}

export function runTutorial(app: App, layer: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    let index = 0;
    const spot = h('div', { class: 'tut-spot' });
    const title = h('h3');
    const text = h('p');
    const count = h('span', { class: 'tut-count' });
    const next = button('', () => step(index + 1), { kind: 'primary', id: 'btn-tut-next' });
    const card = h(
      'div',
      { class: 'tut-card' },
      title,
      text,
      h('div', { class: 'tut-foot' }, count, button('跳過', () => finish(), { kind: 'ghost', class: 'btn-small', id: 'btn-tut-skip' }), next),
    );
    const root = h('div', { class: 'tutorial' }, spot, card);

    const target = (name: string): Box => {
      const stageH = app.stageHeight();
      if (name === 'stats') return boxOf(app.root, app.hud.statsBox);
      if (name === 'care') return boxOf(app.root, app.hud.care);
      if (name === 'nav') return boxOf(app.root, app.hud.nav, 0);
      const p = app.petStagePoint() ?? { x: 250, y: stageH / 2 + 40 };
      return { x: p.x - 78, y: p.y - 84, w: 156, h: 168 };
    };

    const step = (to: number): void => {
      if (to >= TUTORIAL_STEPS.length) {
        finish();
        return;
      }
      index = to;
      const s = TUTORIAL_STEPS[index]!;
      const b = target(s.target);
      spot.style.left = `${b.x}px`;
      spot.style.top = `${b.y}px`;
      spot.style.width = `${b.w}px`;
      spot.style.height = `${b.h}px`;
      title.textContent = s.title;
      text.textContent = s.text;
      count.textContent = `${index + 1} / ${TUTORIAL_STEPS.length}`;
      next.textContent = index === TUTORIAL_STEPS.length - 1 ? '開始照顧他！' : '下一步';
      // the card sits on whichever side of the spotlight has more room
      const stageH = app.stageHeight();
      const below = b.y + b.h / 2 < stageH / 2;
      card.style.top = below ? `${Math.min(stageH - 250, b.y + b.h + 18)}px` : '';
      card.style.bottom = below ? '' : `${Math.min(stageH - 250, stageH - b.y + 18)}px`;
      app.sfx.play('open');
    };

    const finish = (): void => {
      root.remove();
      resolve();
    };

    layer.appendChild(root);
    step(0);
  });
}
