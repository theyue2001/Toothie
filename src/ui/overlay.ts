import type { Sfx, SfxName } from '../audio/sfx';
import { append, button, clear, h, type Child } from './dom';

/** Dialogs (one at a time, queued), short toasts and the pet's speech bubble. */

export interface DialogButton {
  label: string;
  kind?: 'primary' | 'accent' | 'plain';
  /** What `show` resolves with when this button is pressed. */
  value?: string;
}

export interface DialogOptions {
  title?: string;
  /** A picture or large emoji above the title. */
  art?: Child;
  body?: Child[];
  buttons?: DialogButton[];
  /** Tapping outside closes it (resolves with ''). Default true. */
  dismissable?: boolean;
  sfx?: SfxName;
  class?: string;
  /** Called with the dialog element once it is on screen. */
  onShow?: (el: HTMLElement, close: (value: string) => void) => void;
}

export class Overlay {
  private readonly dialogLayer: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly bubbleEl: HTMLElement;
  private queue: Promise<unknown> = Promise.resolve();
  private toastTimer = 0;
  private bubbleTimer = 0;
  private bubbleAllowed = true;
  private anchor = { x: 250, y: 300, visible: false };
  private open = 0;

  constructor(
    root: HTMLElement,
    private readonly sfx: Sfx,
  ) {
    this.bubbleEl = h('div', { class: 'bubble', hidden: true });
    this.dialogLayer = h('div', { class: 'layer dialogs' });
    this.toastEl = h('div', { class: 'toast', hidden: true, role: 'status' });
    root.append(this.bubbleEl, this.dialogLayer, this.toastEl);
  }

  /** True while a dialog is showing or waiting. */
  get busy(): boolean {
    return this.open > 0;
  }

  /** Show a dialog after any that are already open. Resolves with the pressed button's value. */
  show(opts: DialogOptions): Promise<string> {
    this.open += 1;
    const result = this.queue.then(() => this.present(opts));
    this.queue = result.catch(() => undefined);
    return result.finally(() => {
      this.open -= 1;
    });
  }

  /** A simple yes / no question. */
  async confirm(title: string, text: string, yes = '確定', no = '取消'): Promise<boolean> {
    const value = await this.show({
      title,
      body: [h('p', null, text)],
      buttons: [
        { label: no, kind: 'plain', value: 'no' },
        { label: yes, kind: 'accent', value: 'yes' },
      ],
    });
    return value === 'yes';
  }

  private present(opts: DialogOptions): Promise<string> {
    return new Promise((resolve) => {
      let done = false;
      const close = (value: string): void => {
        if (done) return;
        done = true;
        backdrop.classList.add('is-leaving');
        window.setTimeout(() => {
          backdrop.remove();
          resolve(value);
        }, 170);
      };

      const buttons = opts.buttons ?? [{ label: '好的', kind: 'primary', value: 'ok' }];
      const box = h(
        'div',
        { class: `dialog ${opts.class ?? ''}`.trim(), role: 'dialog', 'aria-modal': 'true' },
        opts.art ? h('div', { class: 'dialog-art' }, opts.art) : null,
        opts.title ? h('h2', null, opts.title) : null,
        opts.body ? h('div', { class: 'dialog-body' }, opts.body) : null,
        buttons.length > 0
          ? h(
              'div',
              { class: 'dialog-buttons' },
              buttons.map((b) => button(b.label, () => close(b.value ?? b.label), { kind: b.kind ?? 'primary' })),
            )
          : null,
      );
      const backdrop = h(
        'div',
        {
          class: 'backdrop',
          onClick: (ev: MouseEvent) => {
            if (ev.target === backdrop && opts.dismissable !== false) close('');
          },
        },
        box,
      );
      this.dialogLayer.appendChild(backdrop);
      if (opts.sfx) this.sfx.play(opts.sfx);
      opts.onShow?.(box, close);
    });
  }

  toast(text: string, ms = 2400): void {
    window.clearTimeout(this.toastTimer);
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastEl.classList.remove('is-in');
    void this.toastEl.offsetWidth; // restart the animation
    this.toastEl.classList.add('is-in');
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.hidden = true;
    }, ms);
  }

  // ─────────── speech bubble ───────────

  /** Where the bubble points (stage units), from the house scene. */
  setAnchor(anchor: { x: number; y: number; visible: boolean }): void {
    this.anchor = anchor;
    this.placeBubble();
    if (!anchor.visible) this.hideBubble();
  }

  /** Bubbles only show while the house is on screen. */
  allowBubble(allowed: boolean): void {
    this.bubbleAllowed = allowed;
    if (!allowed) this.hideBubble();
  }

  say(text: string | Child[], ms = 2600): void {
    if (!this.bubbleAllowed || !this.anchor.visible) return;
    window.clearTimeout(this.bubbleTimer);
    clear(this.bubbleEl);
    append(this.bubbleEl, typeof text === 'string' ? [text] : text);
    this.bubbleEl.hidden = false;
    this.bubbleEl.classList.remove('is-in');
    void this.bubbleEl.offsetWidth;
    this.bubbleEl.classList.add('is-in');
    this.placeBubble();
    this.bubbleTimer = window.setTimeout(() => this.hideBubble(), ms);
  }

  hideBubble(): void {
    window.clearTimeout(this.bubbleTimer);
    this.bubbleEl.hidden = true;
  }

  private placeBubble(): void {
    if (this.bubbleEl.hidden) return;
    // keep the bubble on the stage; its tail follows the pet
    const half = this.bubbleEl.offsetWidth / 2;
    const x = Math.max(half + 8, Math.min(500 - half - 8, this.anchor.x));
    this.bubbleEl.style.left = `${x}px`;
    this.bubbleEl.style.top = `${this.anchor.y}px`;
    this.bubbleEl.style.setProperty('--tail', `${this.anchor.x - x}px`);
  }
}
