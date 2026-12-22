import { cleanName } from '../core/save';
import type { HeroId } from '../core/types';
import { ALL_CHARS, CLIENT_FX, HERO_ART } from '../data/art';
import { HEROES } from '../data/characters';
import { INTRO_SLIDES, RANDOM_NAMES } from '../data/strings';
import type { App } from './app';
import { button, clear, h, img, pickOne } from './dom';
import { icon } from './icons';

/** Full-screen steps before the house: title, introduction, adoption. */

const charFile = (id: string): string => ALL_CHARS[id]?.file ?? '';
const heroFile = (hero: HeroId): string => charFile(HERO_ART[hero].source);

export function titleScreen(app: App, onStart: () => void): HTMLElement {
  const hasPet = app.store.hasPet;
  return h(
    'div',
    { class: 'screen title' },
    h(
      'div',
      { class: 'title-top' },
      img(CLIENT_FX.logo!.file, 'title-logo', 'TRI-KI'),
      h('h1', null, '牙齒居民生活日記'),
    ),
    h(
      'div',
      { class: 'title-chars' },
      (['molar', 'heart', 'bigeye'] as HeroId[]).map((hero, i) =>
        img(heroFile(hero), `title-char title-char-${i}`),
      ),
    ),
    h(
      'div',
      { class: 'title-bottom' },
      img(CLIENT_FX.slogan!.file, 'title-slogan', 'Protect our teeth'),
      button(hasPet ? '繼續遊戲' : '開始遊戲', onStart, { kind: 'primary', class: 'btn-big', id: 'btn-start' }),
      h('p', { class: 'title-foot' }, hasPet ? `${app.store.petName} 在小屋等你` : '領養一位牙齒居民，一起保護牙齒！'),
    ),
  );
}

export function introScreen(_app: App, onDone: () => void): HTMLElement {
  const art = ['c11', 'c16', 'c13'];
  let index = 0;
  const picture = img('', 'intro-art');
  const title = h('h2');
  const text = h('p');
  const dots = h('div', { class: 'dots' });
  const next = button('', () => go(index + 1), { kind: 'primary', class: 'btn-big', id: 'btn-intro-next' });

  const go = (to: number): void => {
    if (to >= INTRO_SLIDES.length) {
      onDone();
      return;
    }
    index = to;
    const slide = INTRO_SLIDES[index]!;
    picture.src = charFile(art[index % art.length]!);
    title.textContent = slide.title;
    text.textContent = slide.text;
    clear(dots);
    INTRO_SLIDES.forEach((_, i) => dots.appendChild(h('i', { class: i === index ? 'on' : '' })));
    clear(next);
    next.append(index === INTRO_SLIDES.length - 1 ? '去領養' : '下一頁');
    card.classList.remove('is-in');
    void card.offsetWidth;
    card.classList.add('is-in');
  };

  const card = h('div', { class: 'intro-card' }, picture, title, text);
  const screen = h(
    'div',
    { class: 'screen intro' },
    button('跳過', onDone, { kind: 'ghost', class: 'btn-small intro-skip' }),
    card,
    dots,
    next,
  );
  go(0);
  return screen;
}

export function adoptScreen(app: App, onAdopt: (hero: HeroId, name: string) => void): HTMLElement {
  let chosen: HeroId = 'heart';
  let nameTouched = false;

  const input = h('input', {
    type: 'text',
    class: 'name-input',
    id: 'pet-name',
    maxlength: '8',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    placeholder: '最多 8 個字',
    'aria-label': '牙齒居民的名字',
  });
  input.addEventListener('input', () => {
    nameTouched = true;
  });

  const cards = HEROES.map((hero) =>
    h(
      'button',
      { type: 'button', class: 'hero-card', 'data-hero': hero.id, onClick: () => choose(hero.id) },
      h('span', { class: 'hero-pic' }, img(heroFile(hero.id), 'hero-img')),
      h('strong', null, hero.title),
      h('span', { class: 'hero-tag' }, hero.personality),
    ),
  );
  const blurb = h('p', { class: 'hero-blurb' });

  const suggest = (hero: HeroId): string => pickOne(HEROES.find((x) => x.id === hero)!.defaultNames);
  const choose = (hero: HeroId): void => {
    chosen = hero;
    cards.forEach((c) => c.classList.toggle('is-chosen', c.dataset.hero === hero));
    blurb.textContent = HEROES.find((x) => x.id === hero)!.intro;
    if (!nameTouched) input.value = suggest(hero);
  };

  const confirm = (): void => {
    const name = cleanName(input.value);
    if (!name) {
      app.overlay.toast('先幫他取個名字吧！');
      app.sfx.play('error');
      input.focus();
      return;
    }
    onAdopt(chosen, name);
  };
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') confirm();
  });

  const screen = h(
    'div',
    { class: 'screen adopt' },
    h('h2', null, '選一位牙齒居民'),
    h('p', { class: 'adopt-sub' }, '你想照顧誰呢？'),
    h('div', { class: 'hero-row' }, cards),
    blurb,
    h(
      'label',
      { class: 'name-box' },
      h('span', null, '幫他取個名字'),
      h(
        'span',
        { class: 'name-line' },
        input,
        h(
          'button',
          {
            type: 'button',
            class: 'round-btn name-dice',
            'aria-label': '換一個名字',
            onClick: () => {
              let name = pickOne(RANDOM_NAMES);
              if (name === input.value) name = pickOne(RANDOM_NAMES);
              input.value = name;
              nameTouched = true;
            },
          },
          icon('restart'),
          h('span', null, '換一個'),
        ),
      ),
    ),
    button('領養他！', confirm, { kind: 'primary', class: 'btn-big', id: 'btn-adopt' }),
  );
  choose('heart');
  return screen;
}
