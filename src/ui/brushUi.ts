import type { App } from './app';
import { button, h } from './dom';
import { icon } from './icons';

/**
 * What sits on top of the brushing scene: progress, the hint and the two
 * buttons (as in the proposal's mock-up: 清潔進度、提示文字、完成).
 * Only the buttons take touches; everything else falls through to the canvas.
 */
export function brushScreen(app: App, onDone: () => void, onQuit: () => void): HTMLElement {
  const pct = h('b', null, '0%');
  const fill = h('i');
  const hint = h('div', { class: 'brush-hint' }, '拖曳牙刷，清除牙菌斑！');
  const done = button('完成', onDone, { kind: 'accent', class: 'btn-big', id: 'btn-brush-done' });

  const offProgress = app.bus.on('brushProgress', ({ progress }) => {
    const shown = Math.round(progress * 100);
    pct.textContent = `${shown}%`;
    fill.style.width = `${shown}%`;
    screen.dataset.progress = String(shown);
  });
  const offStroke = app.bus.on('brushStroke', () => hint.classList.add('is-faded'));

  const screen = h(
    'div',
    { class: 'screen brush-ui', 'data-progress': '0' },
    h(
      'div',
      { class: 'brush-top' },
      h('button', { type: 'button', class: 'round-btn', 'aria-label': '離開', id: 'btn-brush-quit', onClick: onQuit }, icon('close'), h('span', null, '離開')),
      h(
        'div',
        { class: 'brush-meter' },
        h('div', { class: 'brush-title' }, '清潔進度 ', pct),
        h('div', { class: 'pbar pbar-brush' }, fill),
      ),
    ),
    hint,
    h('div', { class: 'brush-bottom' }, done),
  );
  (screen as HTMLElement & { dispose?: () => void }).dispose = () => {
    offProgress();
    offStroke();
  };
  return screen;
}
