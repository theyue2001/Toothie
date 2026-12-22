import { PET_STATES, type ConditionId, type DiaryEntry, type PetStateId } from '../core/types';
import { dateLabel, dayKey } from '../core/time';
import { TUNING } from '../core/tuning';
import { countToday } from '../core/progress';
import { EVENTS } from '../data/events';
import { FOODS } from '../data/foods';
import { ITEM_CATEGORIES, ITEMS } from '../data/items';
import { CONDITION_INFO, STATE_LABEL } from '../data/strings';
import { TIPS_NEED_REVIEW } from '../data/tips';
import type { App, PanelId } from './app';
import { button, h, img, type Child } from './dom';
import { icon, type IconName } from './icons';
import { COIN_ICON, diaryRow, effectChips, progressBar } from './widgets';

export const PANEL_TITLE: Record<PanelId, { title: string; icon: IconName }> = {
  diary: { title: '生活日記', icon: 'diary' },
  shop: { title: '商店', icon: 'shop' },
  games: { title: '小遊戲', icon: 'games' },
  tasks: { title: '任務', icon: 'tasks' },
  album: { title: '收藏圖鑑', icon: 'album' },
  settings: { title: '設定', icon: 'gear' },
};

/** Build the inside of a panel. Called again whenever the save changes. */
export function renderPanel(app: App, id: PanelId): Child[] {
  switch (id) {
    case 'diary':
      return diaryPanel(app);
    case 'shop':
      return shopPanel(app);
    case 'games':
      return gamesPanel(app);
    case 'tasks':
      return tasksPanel(app);
    case 'album':
      return albumPanel(app);
    case 'settings':
      return settingsPanel(app);
  }
}

// ─────────── 生活日記 ───────────

function diaryPanel(app: App): Child[] {
  const { store } = app;
  const tip = store.todayTip();
  const read = store.newsReadToday();
  const news = h(
    'button',
    { type: 'button', class: `news-card${read ? ' is-read' : ''}`, onClick: () => app.openNews() },
    h('span', { class: 'news-icon' }, icon('news')),
    h(
      'span',
      { class: 'news-text' },
      h('strong', null, '今天的牙齒小報'),
      h('span', null, read ? `已閱讀：${tip.title}` : '還沒讀喔，點我看看！'),
    ),
    icon('next'),
  );

  const entries = [...store.save.diary].reverse();
  if (entries.length === 0) {
    return [news, h('p', { class: 'empty' }, '還沒有日記。過一陣子再回來看看吧！')];
  }
  const out: Child[] = [news];
  let lastDay = '';
  const today = dayKey(store.now());
  for (const entry of entries) {
    const day = dayKey(entry.t);
    if (day !== lastDay) {
      lastDay = day;
      out.push(h('h3', { class: 'day-head' }, day === today ? `今天 ${dateLabel(entry.t)}` : dateLabel(entry.t)));
    }
    out.push(diaryRow(entry));
  }
  return out;
}

// ─────────── 商店（餵食） ───────────

function shopPanel(app: App): Child[] {
  const { store } = app;
  const left = store.feedsLeft();
  const name = store.petName;
  const cards = FOODS.map((food) => {
    const cannotPay = store.save.coins < food.price;
    return h(
      'button',
      {
        type: 'button',
        class: `food-card${food.sweet ? ' is-sweet' : ''}${cannotPay ? ' is-poor' : ''}`,
        'data-food': food.id,
        onClick: () => app.doFeed(food.id),
      },
      food.sweet ? h('span', { class: 'food-tag' }, '甜食') : null,
      h('span', { class: 'food-emoji' }, food.icon),
      h('strong', null, food.name),
      h('span', { class: 'food-chips' }, effectChips(food.effects)),
      h(
        'span',
        { class: 'food-price' },
        food.price > 0 ? [img(COIN_ICON, 'chip-img'), String(food.price)] : '免費',
      ),
    );
  });
  return [
    h(
      'div',
      { class: 'panel-note' },
      h('span', { class: 'note-coins' }, img(COIN_ICON, 'chip-img'), String(store.save.coins)),
      h('span', null, left > 0 ? `買了就餵給 ${name}（還吃得下 ${left} 次）` : `${name} 吃飽了，晚一點再餵吧。`),
    ),
    h('div', { class: 'food-grid' }, cards),
    h('p', { class: 'fine-print' }, '甜食會讓心情變好，但牙齒會變髒，吃完記得刷牙。'),
  ];
}

// ─────────── 小遊戲 ───────────

function gamesPanel(app: App): Child[] {
  const { store } = app;
  const leftOf = (counter: string, perDay: number): string => {
    const left = Math.max(0, perDay - countToday(store.save, counter));
    return left > 0 ? `今天還可以拿 ${left} 次獎勵` : '今天的獎勵拿完了，還是可以玩';
  };
  const card = (title: string, desc: string, note: string, art: Child, onClick: () => void, id: string): HTMLElement =>
    h(
      'button',
      { type: 'button', class: 'game-card', 'data-game': id, onClick },
      h('span', { class: 'game-art' }, art),
      h('span', { class: 'game-text' }, h('strong', null, title), h('span', null, desc), h('em', null, note)),
      icon('next'),
    );
  return [
    card(
      '刷牙小遊戲',
      '拖曳牙刷，把牙菌斑刷乾淨。',
      leftOf('brush', TUNING.care.brush.rewardedPerDay),
      img('assets/temp/props/toothbrush.svg', 'game-img'),
      () => app.startBrush(),
      'brush',
    ),
    card(
      '牙齒找碴王',
      '兩張圖哪裡不一樣？把它們找出來。',
      leftOf('spot', TUNING.miniGames.spot.rewardedPerDay),
      icon('search'),
      () => app.startSpot(),
      'spot',
    ),
    card(
      '牙齒記憶大考驗',
      '翻開卡片，找出一樣的圖案。',
      leftOf('memory', TUNING.miniGames.memory.rewardedPerDay),
      icon('cards'),
      () => app.startMemory(),
      'memory',
    ),
  ];
}

// ─────────── 任務 ───────────

function tasksPanel(app: App): Child[] {
  const { store } = app;
  const go: Record<string, { label: string; run: () => void }> = {
    daily_brush: { label: '去刷牙', run: () => app.startBrush() },
    daily_news: { label: '去閱讀', run: () => app.openNews() },
    weekly_checkup: { label: '去診所', run: () => app.doClinic() },
    weekly_collect: { label: '看圖鑑', run: () => app.openPanel('album') },
  };
  const section = (period: 'daily' | 'weekly', title: string, note: string): Child[] => {
    const rows = store
      .tasks()
      .filter((t) => t.def.period === period)
      .map((t) => {
        let action: HTMLElement;
        if (t.claimed) action = h('span', { class: 'task-done' }, icon('check'), '已領取');
        else if (t.done) action = button('領取', () => app.claimTask(t.def.id), { kind: 'accent', class: 'btn-small' });
        else {
          const g = go[t.def.id];
          action = g
            ? button(g.label, g.run, { kind: 'plain', class: 'btn-small' })
            : h('span', { class: 'task-done' }, '進行中');
        }
        return h(
          'div',
          { class: `task-card${t.done && !t.claimed ? ' is-ready' : ''}${t.claimed ? ' is-claimed' : ''}`, 'data-task': t.def.id },
          h(
            'div',
            { class: 'task-main' },
            h('strong', null, t.def.title),
            h('span', null, t.def.desc),
            h('div', { class: 'task-progress' }, progressBar(t.count, t.def.goal), h('span', null, `${t.count}/${t.def.goal}`)),
            h('span', { class: 'task-reward' }, icon('gift'), `獎勵：${t.def.rewardLabel}`),
          ),
          action,
        );
      });
    return [h('h3', { class: 'day-head' }, title, h('small', null, note)), ...rows];
  };
  return [...section('daily', '每日任務', '每天凌晨重新開始'), ...section('weekly', '每週任務', '每週一重新開始')];
}

// ─────────── 收藏圖鑑 ───────────

function albumPanel(app: App): Child[] {
  const { store } = app;
  const owned = ITEMS.filter((item) => store.save.items[item.id]).length;
  const out: Child[] = [
    h(
      'div',
      { class: 'panel-note' },
      h('span', null, `已收集 ${owned} / ${ITEMS.length}`),
      progressBar(owned, ITEMS.length, 'pbar-wide'),
    ),
  ];
  for (const category of ITEM_CATEGORIES) {
    const items = ITEMS.filter((item) => item.category === category.id);
    out.push(h('h3', { class: 'day-head' }, category.name));
    out.push(
      h(
        'div',
        { class: 'item-grid' },
        items.map((item) => {
          const count = store.save.items[item.id] ?? 0;
          return h(
            'button',
            {
              type: 'button',
              class: `item-tile${count > 0 ? '' : ' is-locked'}`,
              'data-item': item.id,
              onClick: () => app.showItem(item.id),
            },
            h('span', { class: 'item-emoji' }, count > 0 ? item.icon : '？'),
            h('span', { class: 'item-name' }, count > 0 ? item.name : '？？？'),
            count > 1 ? h('i', { class: 'item-count' }, `×${count}`) : null,
          );
        }),
      ),
    );
  }
  return out;
}

// ─────────── 設定 ───────────

function settingsPanel(app: App): Child[] {
  const { store } = app;
  const sound = store.save.settings.sound;

  const row = (label: string, control: Child, note?: string): HTMLElement =>
    h('div', { class: 'set-row' }, h('div', { class: 'set-label' }, h('strong', null, label), note ? h('span', null, note) : null), control);

  const general: Child[] = [
    row(
      '音效',
      button([icon(sound ? 'soundOn' : 'soundOff'), sound ? '開' : '關'], () => app.toggleSound(), {
        kind: sound ? 'primary' : 'plain',
        class: 'btn-small',
        id: 'btn-sound',
      }),
    ),
    row('名字', button([icon('pen'), '改名'], () => app.renamePet(), { kind: 'plain', class: 'btn-small' }), store.petName),
    row(
      '重新開始',
      button('清除紀錄', () => app.resetGame(), { kind: 'plain', class: 'btn-small btn-danger', id: 'btn-reset' }),
      '刪除目前的牙齒居民和所有進度',
    ),
  ];

  // Demo tools: for showing the game to the client without waiting hours.
  const demo = h('details', { class: 'demo', id: 'demo-tools' }, h('summary', null, '展示工具（給大人用）'));
  const group = (title: string, ...children: Child[]): HTMLElement =>
    h('div', { class: 'demo-group' }, h('h4', null, title), h('div', { class: 'demo-buttons' }, children));
  const small = (label: string, run: () => void, attrs: Record<string, string> = {}): HTMLButtonElement => {
    const b = button(label, run, { kind: 'plain', class: 'btn-tiny' });
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    return b;
  };

  demo.append(
    group(
      '快轉時間（看離線時發生的事）',
      ...[2, 8, 24].map((hours) => small(`+${hours} 小時`, () => app.demoFastForward(hours), { 'data-ff': String(hours) })),
    ),
    group(
      '預覽九種狀態（8 秒）',
      ...PET_STATES.map((state: PetStateId) =>
        small(STATE_LABEL[state], () => app.demoPreviewState(state), { 'data-state': state }),
      ),
    ),
    group(
      '調整數值',
      small('全部補滿', () => store.debugSetStats({ health: 100, clean: 100, mood: 100 })),
      small('牙齒髒髒', () => store.debugSetStats({ clean: 22 })),
      small('心情低落', () => store.debugSetStats({ mood: 30 })),
      small('健康偏低', () => store.debugSetStats({ health: 30 })),
      small('親密 +25', () => store.debugSetStats({ bond: Math.min(100, store.save.stats.bond + 25) })),
      small('金幣 +100', () => store.debugAddCoins(100)),
    ),
    group(
      '健康狀況（點一下加上／移除）',
      ...(Object.keys(CONDITION_INFO) as ConditionId[]).map((id) => {
        const b = small(CONDITION_INFO[id].name, () => store.debugToggleCondition(id), { 'data-condition': id });
        if (store.save.conditions.includes(id)) b.classList.add('is-on');
        return b;
      }),
    ),
    group(
      '立刻觸發事件',
      ...EVENTS.filter((e) => e.kind !== 'life').map((e) =>
        small(e.title, () => app.demoTriggerEvent(e.id), { 'data-event': e.id }),
      ),
    ),
  );
  if (app.demoOpen) demo.open = true;
  demo.addEventListener('toggle', () => {
    app.demoOpen = demo.open;
  });

  const about = h(
    'div',
    { class: 'about' },
    h('p', null, 'TRI-KI｜牙齒居民生活日記　基礎版 v0.1'),
    h('p', null, '進度只存在這台裝置的瀏覽器裡，不會上傳，也不需要帳號。'),
    TIPS_NEED_REVIEW ? h('p', null, '衛教小知識為開發階段的暫定內容，尚待專業人員審閱。') : null,
    h('p', null, '字型：jf open 粉圓（SIL Open Font License 1.1）。遊戲引擎：Phaser（MIT License）。'),
  );

  return [...general, demo, about];
}

/** A short list of diary rows for the "while you were away" dialog. */
export function entryList(entries: DiaryEntry[], max = 6): HTMLElement {
  return h(
    'div',
    { class: 'entry-list' },
    entries.slice(-max).map((e) => diaryRow({ ...e, read: true })),
  );
}
