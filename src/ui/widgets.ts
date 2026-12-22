import type { Granted } from '../core/store';
import { STAT_KEYS, type DiaryEntry, type Stats } from '../core/types';
import { clockLabel } from '../core/time';
import { ITEM_BY_ID } from '../data/items';
import { STAT_LABEL } from '../data/strings';
import { h, img, type Child } from './dom';
import { icon, type IconName } from './icons';

/** Small building blocks shared by panels and dialogs. */

export const COIN_ICON = 'assets/temp/fx/coin.svg';

/** "心情 +8" / "清潔 −10" chips. */
export function effectChips(effects: Partial<Stats> | undefined): HTMLElement[] {
  if (!effects) return [];
  const chips: HTMLElement[] = [];
  for (const key of STAT_KEYS) {
    const value = effects[key];
    if (!value) continue;
    const rounded = Math.round(value);
    if (rounded === 0) continue;
    chips.push(
      h(
        'span',
        { class: `chip ${rounded > 0 ? 'chip-up' : 'chip-down'}` },
        icon(key as IconName),
        `${STAT_LABEL[key]} ${rounded > 0 ? '+' : '−'}${Math.abs(rounded)}`,
      ),
    );
  }
  return chips;
}

export function coinChip(amount: number): HTMLElement {
  return h('span', { class: 'chip chip-coin' }, img(COIN_ICON, 'chip-img'), `金幣 +${amount}`);
}

export function xpChip(amount: number): HTMLElement {
  return h('span', { class: 'chip chip-xp' }, icon('star'), `經驗 +${amount}`);
}

export function itemChip(itemId: string): HTMLElement | null {
  const item = ITEM_BY_ID[itemId];
  if (!item) return null;
  return h('span', { class: 'chip chip-item' }, h('span', { class: 'chip-emoji' }, item.icon), `獲得「${item.name}」`);
}

/** Everything a reward gave, as a row of chips. */
export function grantedChips(granted: Granted): HTMLElement[] {
  const chips: (HTMLElement | null)[] = [];
  if (granted.coins > 0) chips.push(coinChip(granted.coins));
  if (granted.xp > 0) chips.push(xpChip(granted.xp));
  if (granted.item) chips.push(itemChip(granted.item));
  return chips.filter((c): c is HTMLElement => c !== null);
}

const KIND_ICON: Record<DiaryEntry['kind'], { icon: IconName; label: string }> = {
  life: { icon: 'home', label: '生活' },
  daily: { icon: 'mood', label: '日常' },
  surprise: { icon: 'gift', label: '驚喜' },
  health: { icon: 'tooth', label: '健康' },
  care: { icon: 'bond', label: '照護' },
  system: { icon: 'star', label: '紀念' },
};

/** One diary line, as used in the diary and in the "while you were away" list. */
export function diaryRow(entry: DiaryEntry, opts: { showTime?: boolean } = {}): HTMLElement {
  const kind = KIND_ICON[entry.kind] ?? KIND_ICON.life;
  const chips: Child[] = [...effectChips(entry.effects)];
  if (entry.coins) chips.push(coinChip(entry.coins));
  if (entry.xp) chips.push(xpChip(entry.xp));
  if (entry.item) chips.push(itemChip(entry.item));
  return h(
    'div',
    { class: `diary-row kind-${entry.kind}${entry.read ? '' : ' is-new'}` },
    h('div', { class: 'diary-badge' }, icon(kind.icon), h('span', null, kind.label)),
    h(
      'div',
      { class: 'diary-main' },
      h(
        'div',
        { class: 'diary-head' },
        h('strong', null, entry.title),
        opts.showTime === false ? null : h('time', null, clockLabel(entry.t)),
      ),
      h('p', null, entry.text),
      chips.length > 0 ? h('div', { class: 'chips' }, chips) : null,
    ),
  );
}

/** A progress bar: `value` and `max` in the same unit. */
export function progressBar(value: number, max: number, cls = ''): HTMLElement {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return h('div', { class: `pbar ${cls}`.trim() }, h('i', { style: { width: `${pct}%` } }));
}

export function stars(count: number, of = 3): HTMLElement {
  const row = h('div', { class: 'stars' });
  for (let i = 0; i < of; i++) row.appendChild(h('span', { class: i < count ? 'star on' : 'star' }, icon('star')));
  return row;
}
