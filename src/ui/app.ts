import type Phaser from 'phaser';
import type { Sfx } from '../audio/sfx';
import type { Emitter } from '../core/emitter';
import { cleanName } from '../core/save';
import type { AdvanceResult } from '../core/sim';
import type { Granted, GameStore, PetResult } from '../core/store';
import { HOUR } from '../core/time';
import { TUNING } from '../core/tuning';
import type { ConditionId, DiaryEntry, HeroId, PetStateId } from '../core/types';
import { CONDITION_CARE } from '../core/petState';
import { ALL_CHARS, HERO_ART } from '../data/art';
import { FOOD_BY_ID } from '../data/foods';
import { ITEM_BY_ID } from '../data/items';
import { CARE_CTA, CARE_NEED, CONDITION_INFO, SPEECH, STATE_LABEL, type Line, type SpeechKey } from '../data/strings';
import type { BridgeEvents } from '../game/bridge';
import type { HomeScene } from '../game/HomeScene';
import { brushScreen } from './brushUi';
import { clear, h, img, pickOne, wait, type Child } from './dom';
import { Hud } from './hud';
import { icon } from './icons';
import { memoryScreen } from './memory';
import { Overlay } from './overlay';
import { entryList, PANEL_TITLE, renderPanel } from './panels';
import { adoptScreen, introScreen, titleScreen } from './screens';
import { spotScreen } from './spot';
import { runTutorial } from './tutorial';
import { effectChips, grantedChips, stars } from './widgets';

export type PanelId = 'diary' | 'shop' | 'games' | 'tasks' | 'album' | 'settings';
type ScreenId = 'loading' | 'title' | 'intro' | 'adopt' | 'home' | 'brush' | 'mini';

type Disposable = HTMLElement & { dispose?: () => void };

/**
 * Glue between the three parts of the game: the store (what is true), the
 * Phaser scenes (the house and the brushing close-up) and the DOM interface.
 * Every player action passes through here.
 */
export class App {
  readonly overlay: Overlay;
  readonly hud: Hud;
  currentPanel: PanelId | null = null;
  /** Keeps the demo tools open across redraws of the settings panel. */
  demoOpen = false;

  private screen: ScreenId = 'loading';
  private readonly screenLayer: HTMLElement;
  private readonly panelLayer: HTMLElement;
  private readonly coachLayer: HTMLElement;
  private panelEl: HTMLElement | null = null;
  private panelBody: HTMLElement | null = null;
  /** Things that happened and still have to be shown in the house. */
  private pending: DiaryEntry[] = [];
  private afterReturn: (() => void) | null = null;
  private renderQueued = false;
  private tickTimer = 0;
  private tutorialRunning = false;
  private storageWarned = false;

  constructor(
    readonly root: HTMLElement,
    readonly store: GameStore,
    readonly bus: Emitter<BridgeEvents>,
    readonly sfx: Sfx,
    readonly game: Phaser.Game,
    /** Current stage height in design units (it follows the window). */
    readonly stageHeight: () => number,
  ) {
    this.hud = new Hud(this);
    this.panelLayer = h('div', { class: 'layer panels' });
    this.screenLayer = h('div', { class: 'layer screens' });
    this.coachLayer = h('div', { class: 'layer coach' });
    root.append(this.hud.top, this.hud.outCard, this.hud.care, this.hud.nav);
    this.overlay = new Overlay(root, sfx);
    // stacking order: house UI < bubble < panels < screens < tutorial < dialogs < toast
    root.insertBefore(this.panelLayer, root.querySelector('.layer.dialogs'));
    root.insertBefore(this.screenLayer, root.querySelector('.layer.dialogs'));
    root.insertBefore(this.coachLayer, root.querySelector('.layer.dialogs'));
    root.dataset.screen = 'loading';

    sfx.enabled = store.save.settings.sound;
    // Browsers only start sound from a touch, click or key press, and they do not
    // agree on which event counts (on an iPhone it is the end of a touch, not the
    // start). So every one of them tries; once sound is running this does nothing.
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
      document.addEventListener(type, () => sfx.unlock(), { capture: true, passive: true });
    }
    root.addEventListener('click', (ev) => {
      const target = ev.target as Element | null;
      if (target?.closest('button')) sfx.play('tap', 40);
    });

    store.bus.on('change', () => this.queueRender());
    store.bus.on('entries', (r) => this.onEntries(r));
    store.bus.on('levelup', (e) => this.onLevelUp(e.level, e.coins));
    store.bus.on('bondstage', (e) => this.onBondStage(e.title, e.granted));

    bus.on('ready', () => this.showTitle());
    bus.on('anchor', (a) => this.overlay.setAnchor(a));
    bus.on('petTap', (r) => this.onPetTap(r));
    bus.on('petReturned', () => this.onPetReturned());
    bus.on('shownState', () => this.queueRender());
    bus.on('idleChat', () => this.idleChat());
    bus.on('brushEnd', ({ score }) => void this.finishBrush(score));

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) store.persist();
      else this.tick();
    });
    window.addEventListener('pagehide', () => store.persist());
  }

  get home(): HomeScene {
    return this.game.scene.getScene('home') as HomeScene;
  }

  petStagePoint(): { x: number; y: number } | null {
    return this.home.petStagePoint();
  }

  // ─────────── screens ───────────

  private setScreen(id: ScreenId, el?: HTMLElement): void {
    const old = this.screenLayer.firstElementChild as Disposable | null;
    old?.dispose?.();
    clear(this.screenLayer);
    if (el) this.screenLayer.appendChild(el);
    this.screen = id;
    this.root.dataset.screen = id;
    this.overlay.allowBubble(id === 'home');
  }

  private showTitle(): void {
    document.getElementById('loading')?.remove();
    this.setScreen(
      'title',
      titleScreen(this, () => {
        this.sfx.unlock();
        if (this.store.hasPet) this.enterHome();
        else if (!this.store.save.flags.introSeen) this.showIntro();
        else this.showAdopt();
      }),
    );
    if (this.store.hadBrokenSave) {
      this.store.hadBrokenSave = false;
      this.overlay.toast('之前的紀錄讀不到，已經重新開始。', 4000);
    }
  }

  private showIntro(): void {
    this.setScreen(
      'intro',
      introScreen(this, () => {
        this.store.setFlag('introSeen', true);
        this.showAdopt();
      }),
    );
  }

  private showAdopt(): void {
    this.setScreen(
      'adopt',
      adoptScreen(this, (hero, name) => void this.adopt(hero, name)),
    );
  }

  private async adopt(hero: HeroId, name: string): Promise<void> {
    this.store.adopt(hero, name);
    await this.home.setHero(hero);
    this.sfx.play('success');
    this.enterHome();
  }

  /** The house is on screen: start the clock and say hello. */
  private enterHome(): void {
    this.setScreen('home');
    this.hud.render();
    if (!this.tickTimer) this.tickTimer = window.setInterval(() => this.tick(), 5000);
    const result = this.store.tick();
    this.warnIfNotSaving();

    if (!this.store.save.flags.tutorialDone) {
      void this.tutorial();
      return;
    }
    if (result.offline && result.entries.length > 0) return; // the welcome-back dialog greets instead
    window.setTimeout(() => this.greet(), 650);
  }

  private async tutorial(): Promise<void> {
    this.tutorialRunning = true;
    await wait(500);
    await runTutorial(this, this.coachLayer);
    this.tutorialRunning = false;
    this.store.setFlag('tutorialDone', true);
    this.greet();
    this.flushPending();
  }

  private greet(): void {
    if (this.screen !== 'home') return;
    const state = this.store.petState();
    if (state === 'out') return;
    if (state === 'sleeping') {
      this.sayLine('sleeping');
      return;
    }
    const need = this.store.need();
    if (need?.condition) this.overlay.say(CONDITION_INFO[need.condition].ask, 3600);
    else this.sayLine('greet');
  }

  private tick(): void {
    if (document.hidden || this.screen === 'loading' || this.screen === 'title') return;
    if (!this.store.hasPet) return;
    this.store.tick();
    this.warnIfNotSaving();
  }

  private warnIfNotSaving(): void {
    if (this.store.storageOk || this.storageWarned) return;
    this.storageWarned = true;
    this.overlay.toast('這個瀏覽器沒辦法儲存進度，關掉之後紀錄會不見。', 5000);
  }

  // ─────────── drawing ───────────

  private queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => {
      this.renderQueued = false;
      this.hud.render();
      this.renderPanelBody();
    });
  }

  /**
   * Bring the open panel up to date. Only the parts that really changed are
   * replaced: the game saves and redraws every few seconds, and a button that
   * is swapped for an identical copy while a finger is on it loses the tap
   * (the browser sends no click when the pressed element is gone). A kept
   * element also keeps the scroll, a running scroll animation and focus.
   *
   * Two elements that are structurally equal (same tags, attributes, text) also
   * act the same, because every handler in renderPanel() is built from exactly
   * what shows on screen.
   */
  private renderPanelBody(): void {
    if (!this.currentPanel || !this.panelBody) return;
    const body = this.panelBody;
    const next: Node[] = [];
    for (const child of renderPanel(this, this.currentPanel)) {
      if (child instanceof Node) next.push(child);
    }
    const scroll = body.scrollTop;
    const old = Array.from(body.childNodes);
    let changed = old.length !== next.length;
    for (let i = 0; i < next.length; i++) {
      const was = old[i];
      if (was?.isEqualNode(next[i]!)) continue;
      changed = true;
      if (was) body.replaceChild(next[i]!, was);
      else body.appendChild(next[i]!);
    }
    for (let i = next.length; i < old.length; i++) old[i]!.remove();
    if (changed) body.scrollTop = scroll;
  }

  // ─────────── panels ───────────

  openPanel(id: PanelId): void {
    if (this.screen !== 'home' || this.tutorialRunning) return;
    if (this.currentPanel === id) return;
    this.currentPanel = id;
    const meta = PANEL_TITLE[id];
    this.panelBody = h('div', { class: 'panel-body' });
    const el = h(
      'section',
      { class: `panel panel-${id}`, 'data-panel': id },
      h(
        'header',
        { class: 'panel-head' },
        h('span', { class: 'panel-icon' }, icon(meta.icon)),
        h('h2', null, meta.title),
        h('button', { type: 'button', class: 'round-btn panel-close', 'aria-label': '關閉', onClick: () => this.closePanel() }, icon('close')),
      ),
      this.panelBody,
    );
    this.panelEl?.remove();
    this.panelEl = el;
    this.panelLayer.appendChild(el);
    this.renderPanelBody();
    this.overlay.hideBubble();
    this.sfx.play('open');
    this.hud.render();
    // New diary entries stay highlighted for a moment, then count as read.
    if (id === 'diary') window.setTimeout(() => this.currentPanel === 'diary' && this.store.markDiaryRead(), 1600);
  }

  closePanel(): void {
    if (!this.currentPanel) return;
    this.currentPanel = null;
    this.panelBody = null;
    const el = this.panelEl;
    this.panelEl = null;
    if (el) {
      el.classList.add('is-leaving');
      window.setTimeout(() => el.remove(), 180);
    }
    this.hud.render();
  }

  togglePanel(id: PanelId): void {
    if (this.currentPanel === id) this.closePanel();
    else this.openPanel(id);
  }

  // ─────────── the pet's own life ───────────

  private onEntries(result: AdvanceResult): void {
    if (result.entries.length === 0) return;
    if (result.offline) {
      this.welcomeBack(result);
      return;
    }
    this.pending.push(...result.entries);
    if (this.screen !== 'home' || this.tutorialRunning) return; // shown once the player is back in the house

    const state = this.store.petState();
    const goesOut = result.entries.some((e) => e.outing);
    if (goesOut && !this.currentPanel && !this.overlay.busy && (state === 'normal' || state === 'happy' || state === 'sad')) {
      // act the outing out: the pet leaves, comes back, then tells what happened
      this.sayLine('leaving');
      this.afterReturn = () => this.flushPending();
      window.setTimeout(() => this.store.setTransient('out', TUNING.outing.onlineMs), 1100);
    } else {
      this.flushPending();
    }
  }

  /** Show a dialog for everything that happened and has not been shown yet. */
  private flushPending(): void {
    if (this.screen !== 'home' || this.pending.length === 0) return;
    const entries = this.pending;
    this.pending = [];
    for (const entry of entries) void this.showEvent(entry);
  }

  private async showEvent(entry: DiaryEntry): Promise<void> {
    const item = entry.item ? ITEM_BY_ID[entry.item] : undefined;
    const care = entry.condition ? CONDITION_CARE[entry.condition] : undefined;
    const kindLabel = { life: '生活', daily: '日常事件', surprise: '驚喜事件', health: '健康事件', care: '照護', system: '紀念' }[entry.kind];
    const body: Child[] = [h('p', null, entry.text)];
    const chips: Child[] = [...effectChips(entry.effects)];
    if (entry.coins) chips.push(h('span', { class: 'chip chip-coin' }, `金幣 +${entry.coins}`));
    if (chips.length > 0) body.push(h('div', { class: 'chips chips-center' }, chips));
    if (item) body.push(h('p', { class: 'got-item' }, `帶回了「${item.name}」，已收進圖鑑！`));
    if (entry.condition && care) {
      body.push(
        h('p', { class: 'need-line' }, icon('tooth'), `${CONDITION_INFO[entry.condition].name}：${CARE_NEED[care]}。`),
      );
    }
    const value = await this.overlay.show({
      class: `event event-${entry.kind}`,
      title: entry.title,
      art: h('span', { class: 'event-art' }, item ? item.icon : icon(entry.kind === 'health' ? 'tooth' : entry.kind === 'surprise' ? 'gift' : 'mood')),
      sfx: 'event',
      body: [h('span', { class: 'event-kind' }, kindLabel), ...body],
      buttons: care
        ? [
            { label: '等一下', kind: 'plain', value: 'later' },
            { label: CARE_CTA[care], kind: 'accent', value: 'care' },
          ]
        : [{ label: '知道了', kind: 'primary', value: 'ok' }],
    });
    if (value === 'care' && care) {
      if (care === 'brush') this.startBrush();
      else if (care === 'floss') void this.doFloss();
      else void this.doClinic();
    } else if (item && this.screen === 'home') {
      this.home.playCheer();
    }
  }

  private welcomeBack(result: AdvanceResult): void {
    const name = this.store.petName;
    const hours = result.awayMs / HOUR;
    const awayText = hours >= 1.5 ? `你離開了大約 ${Math.round(hours)} 小時。` : '';
    const show = (): void => {
      void this.overlay
        .show({
          class: 'welcome',
          title: '歡迎回來！',
          art: img(ALL_CHARS[HERO_ART[this.store.save.pet!.hero].source]!.file, 'dialog-hero'),
          sfx: 'event',
          body: [h('p', null, `${awayText}${name} 在這段時間發生了這些事：`), entryList(result.entries)],
          buttons: [
            { label: '看日記', kind: 'plain', value: 'diary' },
            { label: '知道了', kind: 'primary', value: 'ok' },
          ],
        })
        .then((value) => {
          if (value === 'diary') this.openPanel('diary');
          else this.greet();
        });
    };

    this.closePanel();
    const last = result.entries[result.entries.length - 1]!;
    const stillOut = last.outing && this.store.now() - last.t < TUNING.outing.stillOutMs;
    if (stillOut && this.screen === 'home' && this.store.petState() !== 'sleeping') {
      // the pet is still on its way home: let it walk in first
      this.store.setTransient('out', TUNING.outing.returnAfterMs);
      this.afterReturn = show;
    } else {
      window.setTimeout(show, 600);
    }
  }

  /** "叫他回家" on the card shown while the pet is out. */
  callHome(): void {
    this.store.clearTransient('out');
  }

  private onPetReturned(): void {
    this.sayLine('backHome');
    const next = this.afterReturn;
    this.afterReturn = null;
    if (next) window.setTimeout(next, 900);
    else this.flushPending();
  }

  private onPetTap(result: PetResult): void {
    if (result.kind === 'poked') this.sayLine('poked');
    else if (result.kind === 'woke') this.sayLine('woken');
    else if (result.kind === 'petted' && Math.random() < 0.55) this.sayLine('petted', 1700);
  }

  private idleChat(): void {
    if (this.screen !== 'home' || this.currentPanel || this.overlay.busy || this.tutorialRunning) return;
    const state = this.store.petState();
    const need = this.store.need();
    if (state !== 'sleeping' && need?.condition && Math.random() < 0.7) {
      this.overlay.say(CONDITION_INFO[need.condition].ask, 3600);
      return;
    }
    const { clean, mood } = this.store.save.stats;
    const key: SpeechKey | null =
      state === 'sad'
        ? clean < mood
          ? 'sadDirty'
          : 'sadBored'
        : state === 'normal' || state === 'happy' || state === 'angry' || state === 'sick' || state === 'sleeping'
          ? state
          : null;
    if (key) this.sayLine(key);
  }

  private sayLine(key: SpeechKey, ms?: number): void {
    const bond = this.store.save.stats.bond;
    const lines = (SPEECH[key] as Line[]).filter((line) => (line.minBond ?? 0) <= bond);
    if (lines.length > 0) this.overlay.say(pickOne(lines).text, ms);
  }

  private onLevelUp(level: number, coins: number): void {
    void this.overlay.show({
      class: 'reward',
      title: `升到 Lv.${level} 了！`,
      art: stars(3),
      sfx: 'levelup',
      body: [h('p', null, '照顧得真好，繼續加油！'), h('div', { class: 'chips chips-center' }, h('span', { class: 'chip chip-coin' }, `金幣 +${coins}`))],
    });
  }

  private onBondStage(title: string, granted: Granted): void {
    void this.overlay.show({
      class: 'reward',
      title: '親密度提升！',
      art: h('span', { class: 'event-art art-heart' }, icon('bond')),
      sfx: 'levelup',
      body: [
        h('p', null, `你和 ${this.store.petName} 現在是「${title}」了！`, h('br'), '他會跟你說更多話。'),
        h('div', { class: 'chips chips-center' }, grantedChips(granted)),
      ],
    });
  }

  // ─────────── care ───────────

  /** False (with a message) while the pet is out. */
  private petIsHere(): boolean {
    if (this.store.petState() !== 'out') return true;
    this.overlay.toast(`${this.store.petName} 出門了，等他回來再說吧！`);
    this.sfx.play('error');
    return false;
  }

  startBrush(): void {
    if (this.screen !== 'home' || this.tutorialRunning || !this.petIsHere()) return;
    const hero = this.store.save.pet!.hero;
    this.closePanel();
    if (this.store.petState() === 'sleeping') this.store.wake();
    this.store.setTransient('cleaning', 20 * 60_000);
    this.game.scene.sleep('home');
    this.game.scene.start('brush', { hero });
    this.setScreen(
      'brush',
      brushScreen(
        this,
        () => this.brushScene()?.finish(),
        () => this.leaveBrush(),
      ),
    );
  }

  private brushScene(): { finish(): void } | null {
    return this.game.scene.isActive('brush') ? (this.game.scene.getScene('brush') as unknown as { finish(): void }) : null;
  }

  private leaveBrush(): void {
    this.game.scene.stop('brush');
    this.game.scene.wake('home');
    this.store.clearTransient('cleaning');
    this.setScreen('home');
    this.flushPending();
  }

  private async finishBrush(score: number): Promise<void> {
    if (this.screen !== 'brush') return;
    this.game.scene.stop('brush');
    this.game.scene.wake('home');
    this.store.clearTransient('cleaning');
    const r = this.store.finishBrush(score);
    this.setScreen('home');

    const percent = Math.round(r.score * 100);
    const praise = r.stars === 3 ? '刷得好乾淨，亮晶晶！' : r.stars === 2 ? '刷得不錯，還有一點點沒刷到。' : '還有好多地方沒刷到，下次慢慢刷喔。';
    await this.overlay.show({
      class: 'reward brush-result',
      title: '刷牙完成！',
      art: stars(r.stars),
      sfx: 'success',
      dismissable: false,
      body: [
        h('p', null, `清潔完成度 ${percent}%`, h('br'), praise),
        h('div', { class: 'chips chips-center' }, effectChips({ clean: r.cleanGain }), grantedChips(r.granted)),
        r.curedPlaque ? h('p', { class: 'got-item' }, CONDITION_INFO.plaque.cured) : null,
        r.rewarded ? null : h('p', { class: 'fine-print' }, '今天的刷牙獎勵已經拿完了，不過牙齒還是變乾淨囉！'),
        h('div', { class: 'tip-card' }, h('strong', null, icon('bulb'), `牙齒小知識：${r.tip.title}`), h('p', null, r.tip.text)),
      ],
      buttons: [{ label: '回小屋', kind: 'primary', value: 'home' }],
    });
    if (r.stars >= 2) this.home.playCheer();
    this.home.playCoins(r.granted.coins > 0 ? 3 : 0);
    this.sayLine(r.stars >= 2 ? 'happy' : 'sadDirty');
    this.flushPending();
  }

  async doFloss(): Promise<void> {
    if (this.screen !== 'home' || this.tutorialRunning || !this.petIsHere()) return;
    this.closePanel();
    if (this.store.petState() === 'sleeping') {
      this.store.wake();
      await wait(1300);
    }
    const r = this.store.floss();
    if (!r.ok) return;
    this.store.setTransient('cleaning', 1900);
    this.home.playFloss();
    const parts = [r.cured.length > 0 ? CONDITION_INFO.food_stuck.cured : '牙縫清潔完成！'];
    if (r.effects.clean) parts.push(`清潔 +${Math.round(r.effects.clean)}`);
    if (r.granted.coins) parts.push(`金幣 +${r.granted.coins}`);
    this.overlay.toast(parts.join('　'));
    window.setTimeout(() => this.sayLine('flossed'), 2100);
  }

  async doClinic(): Promise<void> {
    if (this.screen !== 'home' || this.tutorialRunning || !this.petIsHere()) return;
    this.closePanel();
    if (this.store.petState() === 'sleeping') this.store.wake();

    await this.overlay.show({
      class: 'clinic',
      title: '牙醫診所',
      art: h('span', { class: 'clinic-scan' }, icon('tooth'), h('i', null, icon('search'))),
      body: [h('p', null, '牙醫師正在仔細檢查……')],
      buttons: [],
      dismissable: false,
      onShow: (_el, close) => window.setTimeout(() => close('done'), 2300),
    });

    const r = this.store.clinic();
    if (!r.ok) return;
    const findings: Child[] =
      r.cured.length > 0
        ? r.cured.map((id) => h('li', { class: 'ok' }, icon('check'), CONDITION_INFO[id].cured))
        : [h('li', { class: 'ok' }, icon('check'), '沒有發現問題，牙齒很健康！')];
    const advice: Record<ConditionId, string> = {
      plaque: '牙齒上有牙菌斑，回家記得好好刷牙。',
      food_stuck: '牙縫裡卡了食物，記得用牙線清一清。',
      cavity_risk: '',
      crack: '',
      sensitive: '',
    };
    for (const id of r.remaining) {
      if (advice[id]) findings.push(h('li', { class: 'todo' }, icon('bulb'), advice[id]));
    }
    await this.overlay.show({
      class: 'reward clinic-result',
      title: '檢查完成',
      art: h('span', { class: 'event-art' }, icon('clinic')),
      sfx: 'success',
      body: [
        h('ul', { class: 'findings' }, findings),
        h('div', { class: 'chips chips-center' }, effectChips(r.effects), grantedChips(r.granted)),
        h('p', { class: 'fine-print' }, '牙醫師說：就算牙齒不痛，也要定期回來檢查喔。'),
      ],
      buttons: [{ label: '謝謝醫師', kind: 'primary', value: 'ok' }],
    });
    this.home.playCheer();
    this.sayLine('clinicDone');
  }

  doFeed(foodId: string): void {
    if (this.screen !== 'home') return;
    const food = FOOD_BY_ID[foodId];
    const r = this.store.feed(foodId);
    if (!r.ok || !food) {
      const name = this.store.petName;
      const why: Record<string, string> = {
        out: `${name} 出門了，等他回來再餵吧！`,
        sleeping: `${name} 睡著了。睡覺的時候不吃東西喔！`,
        full: `${name} 吃飽了，晚一點再餵吧。`,
        coins: '金幣不夠。刷牙、完成任務可以賺金幣！',
        unknown: '找不到這個食物。',
      };
      this.overlay.toast(why[r.reason ?? 'unknown']!);
      this.sfx.play('error');
      return;
    }
    this.closePanel();
    this.store.setTransient('eating', 3300);
    this.home.playEat(food.icon, food.sweet);
    window.setTimeout(() => this.sayLine('eating', 1600), 900);
    if (food.sweet) window.setTimeout(() => this.sayLine('sweetAfter', 3200), 3700);
  }

  // ─────────── tasks, news, album ───────────

  claimTask(taskId: string): void {
    const r = this.store.claimTask(taskId);
    if (!r) return;
    this.sfx.play('coin');
    const item = r.granted.item ? ITEM_BY_ID[r.granted.item] : undefined;
    void this.overlay.show({
      class: 'reward',
      title: '任務完成！',
      art: h('span', { class: 'event-art' }, item ? item.icon : icon('gift')),
      body: [h('p', null, `「${r.def.title}」的獎勵：`), h('div', { class: 'chips chips-center' }, grantedChips(r.granted))],
      buttons: [{ label: '收下', kind: 'primary', value: 'ok' }],
    });
  }

  openNews(): void {
    const tip = this.store.todayTip();
    void this.overlay
      .show({
        class: 'news',
        title: '牙齒小報',
        art: h('span', { class: 'event-art' }, icon('news')),
        body: [h('h3', null, tip.title), h('p', null, tip.text)],
        buttons: [{ label: '我讀完了', kind: 'primary', value: 'read' }],
      })
      .then((value) => {
        if (value !== 'read') return;
        if (this.store.readNews()) this.overlay.toast('讀完今天的小報了！到「任務」領獎勵吧。');
      });
  }

  showItem(itemId: string): void {
    const item = ITEM_BY_ID[itemId];
    if (!item) return;
    const count = this.store.save.items[itemId] ?? 0;
    void this.overlay.show({
      class: 'item-detail',
      title: count > 0 ? item.name : '還沒收集到',
      art: h('span', { class: `event-art${count > 0 ? '' : ' is-locked'}` }, count > 0 ? item.icon : icon('lock')),
      body: [h('p', null, count > 0 ? item.desc : `線索：${item.hint}`), count > 1 ? h('p', { class: 'fine-print' }, `一共有 ${count} 個`) : null],
      buttons: [{ label: '關閉', kind: 'primary', value: 'ok' }],
    });
  }

  // ─────────── mini-games ───────────

  startMemory(): void {
    if (this.screen !== 'home') return;
    this.closePanel();
    this.setScreen('mini', memoryScreen(this, () => this.leaveMini()));
  }

  startSpot(): void {
    if (this.screen !== 'home') return;
    this.closePanel();
    this.setScreen('mini', spotScreen(this, () => this.leaveMini()));
  }

  private leaveMini(): void {
    this.setScreen('home');
    this.flushPending();
  }

  // ─────────── settings ───────────

  toggleSound(): void {
    const on = !this.store.save.settings.sound;
    this.store.setSound(on);
    this.sfx.enabled = on;
    if (on) {
      this.sfx.unlock();
      this.sfx.play('success');
    }
  }

  renamePet(): void {
    const input = h('input', { type: 'text', class: 'name-input', maxlength: '8', autocomplete: 'off', value: this.store.petName, id: 'rename-input' });
    void this.overlay
      .show({
        title: '改名字',
        body: [h('p', null, '要叫他什麼名字呢？（最多 8 個字）'), input],
        buttons: [
          { label: '取消', kind: 'plain', value: 'no' },
          { label: '確定', kind: 'primary', value: 'yes' },
        ],
      })
      .then((value) => {
        if (value !== 'yes') return;
        if (!cleanName(input.value)) this.overlay.toast('名字不能是空的喔。');
        else this.store.rename(input.value);
      });
  }

  async resetGame(): Promise<void> {
    const sure = await this.overlay.confirm(
      '要清除紀錄嗎？',
      `${this.store.petName} 和所有的進度都會消失，而且沒辦法復原。`,
      '清除',
      '先不要',
    );
    if (!sure) return;
    this.closePanel();
    window.clearInterval(this.tickTimer);
    this.tickTimer = 0;
    this.pending = [];
    this.afterReturn = null;
    this.store.resetAll();
    await this.home.setHero(null);
    this.showTitle();
  }

  // ─────────── demo tools ───────────

  demoFastForward(hours: number): void {
    this.closePanel();
    const r = this.store.debugFastForward(hours);
    if (r.entries.length === 0) this.overlay.toast(`快轉了 ${hours} 小時，這段時間沒有特別的事。`);
  }

  demoPreviewState(state: PetStateId): void {
    this.closePanel();
    this.store.setTransient(state, 8000, true);
    this.overlay.toast(`預覽狀態：${STATE_LABEL[state]}`);
  }

  demoTriggerEvent(eventId: string): void {
    this.closePanel();
    window.setTimeout(() => this.store.debugTriggerEvent(eventId), 250);
  }
}
