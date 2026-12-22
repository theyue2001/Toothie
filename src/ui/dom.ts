/** Tiny helpers for building the DOM by hand (no framework). */

export type Child = Node | string | number | null | undefined | false | Child[];

type Props = Record<string, unknown> & {
  class?: string;
  style?: Partial<CSSStyleDeclaration> | string;
};

/**
 * Create an element. Text children become text nodes, so anything the player
 * typed (the pet's name) can never be read as HTML.
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') el.className = String(value);
      else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
      else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      } else if (value === true) el.setAttribute(key, '');
      else el.setAttribute(key, String(value));
    }
  }
  append(el, children);
  return el;
}

export function append(parent: Node, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else if (child instanceof Node) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** A round-cornered button; `kind` picks the colour. */
export function button(
  label: Child,
  onClick: (ev: MouseEvent) => void,
  opts: { kind?: 'primary' | 'accent' | 'plain' | 'ghost'; class?: string; disabled?: boolean; id?: string } = {},
): HTMLButtonElement {
  const el = h(
    'button',
    {
      type: 'button',
      class: `btn btn-${opts.kind ?? 'plain'}${opts.class ? ` ${opts.class}` : ''}`,
      id: opts.id,
      onClick: (ev: MouseEvent) => {
        if (el.disabled) return;
        onClick(ev);
      },
    },
    label,
  );
  if (opts.disabled) el.disabled = true;
  return el;
}

/** An <img> for one of the artwork files under public/. */
export function img(src: string, cls?: string, alt = ''): HTMLImageElement {
  return h('img', { src, class: cls, alt, draggable: 'false' });
}

/** Wait this many milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Random integer in min..max (both included). */
export function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function pickOne<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}
