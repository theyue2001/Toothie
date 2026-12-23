// Verification of the fix in commit dd430d1 (renderPanelBody in src/ui/app.ts):
// a tap on a button of an open panel is no longer lost when the game redraws that panel.
//
// The game saves every 5 seconds and brings the open panel up to date. Before the fix the
// panel was emptied and built again each time, so a button that was pressed just before the
// redraw was gone when the finger lifted, and the browser sent no click.
//
//   npm run demo:video -- --story=tools/demo-video/verify/2026-12-23-tap-across-panel-redraw.mjs --rehearse
//   npm run demo:video -- --story=tools/demo-video/verify/2026-12-23-tap-across-panel-redraw.mjs
//   npm run demo:sheets -- video/verify/2026-12-23-tap-across-panel-redraw.mp4
//
// The same story on the code before the fix, where the four checks about buying fail:
//   npm run demo:video -- --story=tools/demo-video/verify/2026-12-23-tap-across-panel-redraw.mjs --at=dd430d1~1
//
// The redraw cannot be seen (that is the point of the fix), so the story measures it inside
// the game: when the finger went down and up, when the game saved, and when the picture after
// that save had been drawn. A check fails the take unless the save and its redraw lie between
// finger down and finger up, and what was measured is kept with the check.
//
// d.tap() must not be used for the two presses that matter: it waits out a save that is
// about to happen (clearOfRedraw in record.mjs). They are done with d.page.mouse instead.

export const TITLE = 'TRI-KI 驗證：面板重畫時按下的那一下不再被吃掉';
export const BADGE = '修正驗證';

/** Runs inside the game. Notes each 5-second save, the redraw after it, and the finger. */
function watchRedraws(t) {
  const log = (window.__film = { redraws: [], downs: [], ups: [] });
  const tick = t.store.tick;
  t.store.tick = (...args) => {
    const result = tick.apply(t.store, args); // saves, and asks for a redraw in the next animation frame
    const saved = performance.now();
    // asked for after the game's own request, so this runs right after the panel was redrawn
    requestAnimationFrame(() => log.redraws.push({ saved, drawn: performance.now() }));
    return result;
  };
  addEventListener('pointerdown', () => log.downs.push(performance.now()), true);
  addEventListener('pointerup', () => log.ups.push(performance.now()), true);
}

/**
 * For the pace of the film only. Call it last in a chapter's setup, while the chapter card hides
 * the phone: it waits until the game's saves fall `offset` ms (plus any number of 5 s) after
 * the card comes off, so that the press comes a few seconds after its caption instead of up to
 * five seconds later. pressAcrossRedraw() waits for the real save whatever happens here.
 */
async function alignSaves(d, chapter, started, offset) {
  if (d.rehearsing) return; // a rehearsal runs at another pace anyway
  // the card stays up at least this long (the way record.mjs works it out)
  const card = Math.max(2300, 1000 + [...`${chapter.title}${chapter.sub}`].length * 170) * 0.75;
  const off = Math.max(Date.now(), started + card);
  const due = Date.now() + (await d.msToSave());
  const wait = (((due - offset - off) % 5000) + 5000) % 5000;
  await d.hold(off + wait - Date.now());
}

/**
 * Put the finger on `selector` and press `lead` ms before the game's next save; let go only
 * after the redraw that follows the save (and after `held()`, if given, has run).
 * The press starts at least `notBefore` ms from now, so the caption can be read first.
 * Returns the number of the redraw that the press was meant to straddle.
 */
async function pressAcrossRedraw(d, selector, { lead, notBefore = 0, held = null }) {
  const p = await d.pointOf(selector);
  const travel = 1200; // room for the finger to get there
  let left = await d.msToSave();
  while (left < Math.max(notBefore, lead + travel)) left += 5000;
  console.log(`  ${selector}: the save to straddle is ${Math.round(left)} ms after the caption`);
  await d.hold(left - lead - travel);
  await d.glide(p.x, p.y);

  const o = await d.frameOrigin();
  const under = await p.locator.evaluate(
    (el, [x, y]) => {
      const top = document.elementFromPoint(x, y);
      return !!top && (el === top || el.contains(top));
    },
    [p.x - o.x, p.y - o.y],
  );
  if (!under) throw new Error(`${selector} is not under the finger`);

  const nth = await d.game(() => window.__film.redraws.length);
  left = await d.msToSave();
  if (left < lead || left > lead + travel) throw new Error(`the finger arrived ${Math.round(left)} ms before the save, too far from the ${lead} ms that were planned`);
  await d.hold(left - lead);
  await d.page.mouse.down();
  // the save, then the animation frame in which the game redraws the panel
  await d.frame.evaluate(
    (n) =>
      new Promise((done) => {
        const look = () => (window.__film.redraws.length > n ? done() : requestAnimationFrame(look));
        look();
      }),
    nth,
  );
  if (held) await held();
  await d.page.mouse.up();
  return nth;
}

/**
 * Did redraw number `n` happen while the finger was down (the last press)? When it did, the
 * answer is what was measured, which the recorder keeps with the check.
 */
const straddled = (t, n) => {
  const f = window.__film;
  const r = f.redraws[n];
  const down = f.downs[f.downs.length - 1];
  const up = f.ups[f.ups.length - 1];
  if (!r || !(up > down && down < r.saved && r.drawn < up)) return false;
  return `按下後 ${Math.round(r.saved - down)} 毫秒存檔，再過 ${Math.round(r.drawn - r.saved)} 毫秒重畫完，重畫後 ${Math.round(up - r.drawn)} 毫秒才放開`;
};

export const CHAPTERS = [
  {
    id: 'held-tap',
    title: '按住時遇到重畫',
    sub: '確認：按住按鈕時面板重畫了，放開後照樣算數。',
    async setup(d) {
      const started = Date.now();
      await d.newGame({ coins: 20 }); // 30 + 20 = 50 枚
      await d.game(watchRedraws);
      // the caption about pressing comes about 13.1 s after the card; the save 3.8 s after that
      await alignSaves(d, this, started, 16900);
    },
    async run(d) {
      const start = await d.game((t) => t.store.save.coins);

      await d.say('點下方的**商店**。', 'tap');
      await d.tap('[data-nav="shop"]', 900);
      await d.say('遊戲每 5 秒存檔一次，同時重畫開著的面板。', 'watch');
      await d.say('修正前，手指這時剛好按著的那一下會沒反應。', 'watch');

      // ── slowly, so it can be followed: down before the redraw, up well after it ──
      await d.say('在重畫的前一刻按住**蘋果**，重畫後才放開。', 'tap', 0);
      const slow = await pressAcrossRedraw(d, '[data-food="apple"]', {
        lead: 450,
        notBefore: 3000,
        held: async () => {
          // this caption belongs to this very moment: do not wait for the one before to be read
          await d.sayNow('面板剛剛重畫了，手指還按著。現在放開。', 'watch');
          await d.wait(2300);
        },
      });
      await d.check('第一次：手指按著蘋果的期間，遊戲存檔並重畫了商店面板', straddled, slow);
      await d.check('第一次：放開後蘋果照樣買到，金幣少了 5 枚', (t, was) => t.store.save.coins === was - 5, start);
      await d.check('第一次：牙齒居民吃起蘋果', (t) => t.store.petState() === 'eating');
      await d.read();
      await d.mark('.hud-coins');
      await d.say(`蘋果照樣買到了：金幣 ${start} 變成 ${start - 5}，他也吃了。`, 'watch', 600);
      await d.read();
    },
  },

  {
    id: 'quick-tap',
    title: '輕點時遇到重畫',
    sub: '確認：很快點一下，中間夾著重畫，也照樣算數。',
    async setup(d) {
      const started = Date.now();
      await d.enterHome(3);
      await d.game(watchRedraws);
      // the caption about tapping comes about 4.8 s after the card; the save 3.8 s after that
      await alignSaves(d, this, started, 8600);
    },
    async run(d) {
      const start = await d.game((t) => t.store.save.coins);

      await d.say('這次用平常點按鈕的速度。先打開**商店**。', 'tap');
      await d.tap('[data-nav="shop"]', 900);
      await d.say('很快點一下**牛奶**，按下到放開之間夾著一次重畫。', 'tap', 0);
      const quick = await pressAcrossRedraw(d, '[data-food="milk"]', { lead: 130, notBefore: 3000 });
      await d.check('第二次：很快的一點，按下和放開之間遊戲存檔並重畫了商店面板', straddled, quick);
      await d.check('第二次：這一點從按下到放開不到 0.4 秒', () => {
        const f = window.__film;
        const ms = f.ups[f.ups.length - 1] - f.downs[f.downs.length - 1];
        return ms < 400 && `${Math.round(ms)} 毫秒`;
      });
      await d.check('第二次：牛奶照樣買到，金幣少了 5 枚', (t, was) => t.store.save.coins === was - 5, start);
      await d.check('第二次：牙齒居民喝起牛奶', (t) => t.store.petState() === 'eating');
      await d.read();
      await d.mark('.hud-coins');
      await d.say(`牛奶也買到了：金幣 ${start} 變成 ${start - 5}，沒有被吃掉。`, 'watch', 600);
      await d.read();
    },
  },

  {
    id: 'still-updates',
    title: '有變的照樣更新',
    sub: '確認：面板開著時內容變了，畫面照樣會更新。',
    async setup(d) {
      await d.enterHome(2);
    },
    async run(d) {
      // the button is hardly larger than the fingertip: lift the finger at once so the new label shows
      const tapSound = async () => {
        const p = await d.pointOf('#btn-sound');
        await d.tapAt(p.x, p.y, 500, true);
      };

      await d.say('修正後，重畫只換掉有變動的地方。', 'watch');
      await d.say('點右上角的**設定**，看有變動的地方會不會更新。', 'tap');
      await d.tap('[aria-label="設定"]', 900);

      await d.say('點**音效**旁的按鈕，它應該從「開」變成「關」。', 'tap');
      await tapSound();
      await d.check('設定開著時關掉音效，按鈕上的字馬上變成「關」', (t) => t.store.save.settings.sound === false && document.querySelector('#btn-sound')?.textContent.includes('關'));
      await d.read();
      await d.mark('#btn-sound');
      await d.say('變成「關」了。再點一次這顆新換上的按鈕。', 'tap', 1400);
      await d.mark();
      await tapSound();
      await d.check('再點一次換上去的按鈕，音效變回「開」', (t) => t.store.save.settings.sound === true && document.querySelector('#btn-sound')?.textContent.includes('開'));
      await d.read();
      await d.mark('#btn-sound');
      await d.say('又變回「開」了。有變動的地方照樣會更新。', 'watch', 600);
      await d.read();
    },
  },
];
