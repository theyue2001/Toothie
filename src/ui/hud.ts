import type { CareAction, StatKey } from '../core/types';
import { STAT_KEYS } from '../core/types';
import { HERO_ART, ALL_CHARS, CLIENT_FX } from '../data/art';
import { CARE_LABEL, STAT_LABEL, STATE_LABEL } from '../data/strings';
import type { App, PanelId } from './app';
import { button, h, img } from './dom';
import { icon, type IconName } from './icons';
import { COIN_ICON } from './widgets';

const NAV: { id: PanelId | 'home'; label: string; icon: IconName }[] = [
  { id: 'home', label: '小屋', icon: 'home' },
  { id: 'diary', label: '日記', icon: 'diary' },
  { id: 'shop', label: '商店', icon: 'shop' },
  { id: 'games', label: '遊戲', icon: 'games' },
  { id: 'tasks', label: '任務', icon: 'tasks' },
];

/**
 * Everything that stays on screen in the house: who the pet is and how it is
 * doing (top), the three kinds of care (above the bottom bar) and the bottom
 * navigation.
 */
export class Hud {
  readonly top: HTMLElement;
  readonly care: HTMLElement;
  readonly nav: HTMLElement;
  readonly outCard: HTMLElement;
  readonly statsBox: HTMLElement;

  private readonly avatar: HTMLImageElement;
  private readonly nameEl: HTMLElement;
  private readonly stateEl: HTMLElement;
  private readonly levelEl: HTMLElement;
  private readonly xpFill: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly statFill = {} as Record<StatKey, HTMLElement>;
  private readonly statNum = {} as Record<StatKey, HTMLElement>;
  private readonly statRow = {} as Record<StatKey, HTMLElement>;
  private readonly careBtn = {} as Record<CareAction, HTMLButtonElement>;
  private readonly navBtn = {} as Record<string, HTMLButtonElement>;
  private readonly outText: HTMLElement;
  private readonly albumBtn: HTMLButtonElement;
  private shownCoins = -1;

  constructor(private readonly app: App) {
    // ── top-left: who ──
    this.avatar = img('', 'avatar-img');
    this.nameEl = h('span', { class: 'who-name' });
    this.stateEl = h('span', { class: 'state-chip' });
    this.levelEl = h('span', { class: 'who-level' });
    this.xpFill = h('i');
    this.coinsEl = h('span', { class: 'coins-num' });
    const who = h(
      'div',
      { class: 'hud-who' },
      h('div', { class: 'avatar' }, this.avatar),
      h(
        'div',
        { class: 'who-text' },
        this.nameEl,
        h('div', { class: 'who-line' }, this.levelEl, h('div', { class: 'xpbar' }, this.xpFill)),
      ),
    );
    const coins = h('div', { class: 'hud-coins' }, img(COIN_ICON, 'coin-img'), this.coinsEl);

    // ── top-right: the four values ──
    this.statsBox = h('div', { class: 'hud-stats' });
    for (const key of STAT_KEYS) {
      const fill = h('i');
      const num = h('span', { class: 'stat-num' });
      const row = h(
        'div',
        { class: `stat stat-${key}`, title: STAT_LABEL[key] },
        h('span', { class: 'stat-icon' }, icon(key as IconName)),
        h('span', { class: 'stat-label' }, STAT_LABEL[key]),
        h('div', { class: 'stat-bar' }, fill),
        num,
      );
      this.statFill[key] = fill;
      this.statNum[key] = num;
      this.statRow[key] = row;
      this.statsBox.appendChild(row);
    }

    this.albumBtn = h(
      'button',
      { type: 'button', class: 'round-btn', 'aria-label': '收藏圖鑑', onClick: () => app.openPanel('album') },
      icon('album'),
      h('span', null, '圖鑑'),
    );
    const settingsBtn = h(
      'button',
      { type: 'button', class: 'round-btn', 'aria-label': '設定', onClick: () => app.openPanel('settings') },
      icon('gear'),
      h('span', null, '設定'),
    );

    this.top = h(
      'div',
      { class: 'hud' },
      h('div', { class: 'hud-left' }, who, h('div', { class: 'hud-row' }, coins, this.stateEl)),
      this.statsBox,
      h('div', { class: 'hud-side' }, this.albumBtn, settingsBtn),
    );

    // ── care buttons ──
    const careArt: Record<CareAction, HTMLElement | SVGElement> = {
      brush: img('assets/temp/props/toothbrush.svg', 'care-art care-art-brush'),
      floss: img(CLIENT_FX.floss_pick!.file, 'care-art care-art-floss'),
      clinic: icon('clinic', 'care-art care-art-clinic'),
    };
    const actions: Record<CareAction, () => void> = {
      brush: () => app.startBrush(),
      floss: () => app.doFloss(),
      clinic: () => app.doClinic(),
    };
    this.care = h('div', { class: 'care' });
    for (const care of ['brush', 'floss', 'clinic'] as CareAction[]) {
      const btn = h(
        'button',
        { type: 'button', class: `care-btn care-${care}`, 'data-care': care, onClick: actions[care] },
        h('span', { class: 'care-circle' }, careArt[care], h('i', { class: 'care-alert' }, '!')),
        h('span', { class: 'care-label' }, CARE_LABEL[care]),
      );
      this.careBtn[care] = btn;
      this.care.appendChild(btn);
    }

    // ── "the pet is out" card, shown instead of the care buttons ──
    this.outText = h('p');
    this.outCard = h(
      'div',
      { class: 'outcard', hidden: true },
      h('span', { class: 'outcard-icon' }, icon('door')),
      this.outText,
      button('叫他回家', () => app.callHome(), { kind: 'primary' }),
    );

    // ── bottom navigation ──
    this.nav = h('nav', { class: 'nav' });
    for (const item of NAV) {
      const btn = h(
        'button',
        {
          type: 'button',
          class: 'nav-btn',
          'data-nav': item.id,
          onClick: () => (item.id === 'home' ? app.closePanel() : app.togglePanel(item.id)),
        },
        icon(item.icon),
        h('span', null, item.label),
        h('i', { class: 'dot', hidden: true }),
      );
      this.navBtn[item.id] = btn;
      this.nav.appendChild(btn);
    }
  }

  /** Bring every number and badge up to date. */
  render(): void {
    const { store } = this.app;
    const save = store.save;
    if (!save.pet) return;

    const charId = HERO_ART[save.pet.hero].source;
    const src = ALL_CHARS[charId]?.file ?? '';
    if (this.avatar.getAttribute('src') !== src) this.avatar.setAttribute('src', src);
    this.nameEl.textContent = save.pet.name;

    const state = store.petState();
    this.stateEl.textContent = STATE_LABEL[state];
    this.stateEl.dataset.state = state;

    const level = store.level();
    this.levelEl.textContent = `Lv.${level.level}`;
    this.xpFill.style.width = `${Math.round((level.into / level.need) * 100)}%`;

    if (save.coins !== this.shownCoins) {
      if (this.shownCoins >= 0 && save.coins > this.shownCoins) {
        this.coinsEl.classList.remove('bump');
        void this.coinsEl.offsetWidth;
        this.coinsEl.classList.add('bump');
      }
      this.shownCoins = save.coins;
      this.coinsEl.textContent = String(save.coins);
    }

    for (const key of STAT_KEYS) {
      const value = Math.round(save.stats[key]);
      this.statFill[key].style.width = `${value}%`;
      this.statNum[key].textContent = String(value);
      this.statRow[key].classList.toggle('is-low', key !== 'bond' && value < 40);
    }

    const out = state === 'out';
    this.outCard.hidden = !out;
    this.care.hidden = out;
    if (out) this.outText.textContent = `${save.pet.name} 出門了，等一下就回來。`;

    const need = store.need();
    for (const care of ['brush', 'floss', 'clinic'] as CareAction[]) {
      this.careBtn[care].classList.toggle('is-urgent', need?.care === care);
    }

    this.setDot('diary', store.unreadDiary() > 0);
    this.setDot('tasks', store.claimableTasks() > 0);
    const panel = this.app.currentPanel;
    for (const [id, btn] of Object.entries(this.navBtn)) {
      btn.classList.toggle('is-active', id === (panel ?? 'home') || (id === 'home' && (panel === 'album' || panel === 'settings')));
    }
  }

  private setDot(id: string, on: boolean): void {
    const dot = this.navBtn[id]?.querySelector('.dot');
    if (dot instanceof HTMLElement) dot.hidden = !on;
  }
}
