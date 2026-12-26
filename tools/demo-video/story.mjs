// The story of the walkthrough video: what every chapter says and does.
//
// record.mjs plays the chapters in order. Each one has
//   id      short name, used by --only= and --from=
//   title   shown large on the right and on the card that hides the phone between chapters
//   short   the name in the list of chapters (when the title is too long for it)
//   sub     one sentence about the chapter, shown while its card is up
//   setup   prepares the scene while the card hides the phone
//   run     what the viewer sees
//
// `d` is the director from record.mjs. The ones used most:
//   d.say(text, hint)     show a caption (**words** are highlighted); hint: tap, drag, type, watch
//   d.tap(selector)       move the fingertip to an element of the game and tap it
//   d.tapPet()            tap the pet where it stands
//   d.mark(selector...)   outline elements; d.mark() removes the outlines
//   d.dialog(title)       wait for a dialog;  d.closeDialog(label) taps one of its buttons
//   d.game(fn, arg)       run fn(window.__triki, arg) inside the game
//   d.wait(ms)            a pause for the viewer;  d.hold(ms) a pause the game needs
//
// Captions are the only explanation the viewer gets, so each one says what is
// on screen and what to do. After changing anything here, run
//   npm run demo:video -- --rehearse
// and look at the screenshots before filming.

const NAME = '圓圓';
const NEW_NAME = '小圓圓';

const petState = (d, want, timeout) => d.until((t, w) => t.store.petState() === w, want, timeout);
const petStateNot = (d, not, timeout) => d.until((t, w) => t.store.petState() !== w, not, timeout);
const houseMode = (d, want, timeout) => d.until((t, w) => t.app.home.shownMode === w, want, timeout);

/** Rub the brush over the whole pet, in zigzags, until the game says it is clean. */
async function scrub(d) {
  const pet = await d.game((t) => {
    const s = t.game.scene.getScene('brush');
    return { x: s.pet.x, y: s.pet.y, w: s.pet.width, h: s.pet.height };
  });
  const progress = () => d.game((t) => t.game.scene.getScene('brush').progress);
  const left = pet.x - pet.w / 2 - 4;
  const right = pet.x + pet.w / 2 + 4;
  const top = pet.y - pet.h - 2;
  const bottom = pet.y + 6;
  let leg = 0;
  for (let pass = 0; pass < 6; pass++) {
    const first = await d.stagePoint(leg % 2 ? right : left, top + pass * 8);
    await d.glide(first.x, first.y);
    await d.page.mouse.down();
    let clean = false;
    for (let y = top + pass * 8 + 12; y <= bottom && !clean; y += 24) {
      leg += 1;
      const p = await d.stagePoint(leg % 2 ? right : left, y);
      await d.glide(p.x, p.y, 310);
      clean = (await progress()) >= 0.94;
    }
    await d.page.mouse.up();
    if (clean) return;
    await d.hold(250);
  }
  throw new Error(`the brush only removed ${Math.round((await progress()) * 100)}% of the plaque`);
}

/** Claim one task and close what pops up. Returns the titles of the dialogs that appeared. */
async function claim(d, taskId) {
  await d.tap(`.task-card[data-task="${taskId}"] .btn`, 300);
  await d.dialog('任務完成！');
  await d.wait(1900);
  await d.closeDialog('收下', 800);
}

export const OPENING_CARD = `
  <img class="logo" src="/assets/client/fx/logo.svg" alt="TRI-KI" />
  <h1>牙齒居民生活日記</h1>
  <div class="tag">遊戲功能操作介紹</div>
  <div class="chars">
    <img src="/assets/client/chars/c08.svg" alt="" />
    <img src="/assets/client/chars/c02.svg" alt="" />
    <img src="/assets/client/chars/c07.svg" alt="" />
  </div>
  <div class="note">基礎可玩版本 v0.1 ・ 手機、平板、電腦的瀏覽器都能玩</div>`;

/**
 * Chapters that are not in the film for now. The owner asked on 2026-12-25 for a film of
 * chapters 1 to 9 only (「10-14先不需要放到影片內」). They stay in the story and a rehearsal
 * still plays them, so they go on working. To film them as well: --all, or empty this list.
 */
export const NOT_IN_FILM = ['games', 'album', 'night', 'away', 'settings'];

/**
 * The whole film has to stay within two minutes (the owner, 2026-12-26: 「我想將整部影片壓在
 * 兩分鐘 你再幫我加快」). The recorder ends with an error when the film comes out longer.
 * PACE and SPEED below are what brings it there; change them together and film again.
 */
export const MAX_SECONDS = 120;

/**
 * How long the pauses made for the viewer last while filming (see --pace): the time a caption
 * stays up, the moment to look at a result. 0.5 is the shortest the recorder takes. Shorter
 * pauses are the kinder half of getting under two minutes: what the game does is still
 * filmed at its real speed.
 */
export const PACE = 0.5;

/**
 * How many times faster than it was played the film shows the chapters. The owner first
 * asked for 2 (2026-12-25: 「前面改成兩倍速」); 2.5 is what the two minutes take on top of
 * the shorter pauses. Speed alone would have needed about 3.4, at which the game's own
 * animations can hardly be followed. The film says the speed on screen, and the opening and
 * closing cards keep their length. --speed=1 films the game at its real speed.
 */
export const SPEED = 2.5;

/** What the closing card lists, each line with the chapters that show it. */
const FEATURES = [
  ['領養、取名與新手教學', 'start'],
  ['小屋互動與九種狀態', 'home'],
  ['刷牙、牙線、診所三種照護', 'brush', 'care'],
  ['商店餵食，甜食有代價', 'shop'],
  ['等級與親密度階段', 'bond'],
  ['自主生活與隨機事件', 'life'],
  ['生活日記與牙齒小報', 'diary'],
  ['每日、每週任務', 'tasks'],
  ['三個小遊戲與收藏圖鑑', 'games', 'album'],
  ['睡覺、離線與歡迎回來', 'night', 'away'],
];

/**
 * The closing card of a film of these chapters (their ids). It lists only what that film
 * showed, and calls it everything only when every chapter is in the film.
 */
export const CLOSING_CARD = (ids) => `
  <img class="logo" src="/assets/client/fx/logo.svg" alt="TRI-KI" />
  <div class="tag">${CHAPTERS.every((c) => ids.includes(c.id)) ? '以上是目前版本的全部功能' : '以上是這支影片介紹的功能'}</div>
  <ul>
    ${FEATURES.filter(([, ...shownIn]) => shownIn.every((id) => ids.includes(id)))
      .map(([feature]) => `<li>${feature}</li>`)
      .join('\n    ')}
  </ul>
  <div class="note">進度存在玩家自己的瀏覽器裡，不需要帳號。<br />畫面中的部分圖示、文字與音效為暫用內容。</div>`;

export const CHAPTERS = [
  // ─────────────────────────────────────────────────────────────
  {
    id: 'start',
    title: '開始遊戲與領養',
    short: '開始與領養',
    sub: '第一次打開遊戲：看介紹、選一位牙齒居民、幫他取名字。',
    async setup(d) {
      await d.boot(11);
      await d.setClock(10, 5);
      // The save's own seed normally comes from the clock. A fixed one makes every run give the
      // same reward for the "collect" task, so the album looks the same when a chapter is filmed again.
      await d.game((t) => {
        t.store.save.seed = 20261223;
        t.store.persist();
      });
    },
    async run(d) {
      await d.say('打開遊戲會先看到標題畫面。點**開始遊戲**。', 'tap');
      await d.tap('#btn-start', 900);
      await d.waitFor('.intro-card');

      await d.say('第一次玩會有三頁世界觀介紹。點**下一頁**繼續，也可以按右上角的「跳過」。', 'tap');
      await d.wait(1200);
      await d.tap('#btn-intro-next', 2300);
      await d.tap('#btn-intro-next', 2300);
      await d.tap('#btn-intro-next', 800);
      await d.waitFor('.screen.adopt');

      await d.say('接著從三位牙齒居民裡選一位來照顧。點一下可以看他的個性介紹。', 'tap');
      await d.tap('.hero-card[data-hero="molar"]', 1700);
      await d.tap('.hero-card[data-hero="bigeye"]', 1700);
      await d.tap('.hero-card[data-hero="heart"]', 1300);

      await d.say('幫他取個名字，最多八個字。按**換一個**會隨機取名，也可以自己輸入。', 'type');
      await d.tap('.name-dice', 1100);
      await d.type('#pet-name', NAME);

      await d.say('決定好了，就點**領養他！**', 'tap');
      await d.tap('#btn-adopt', 500);
      await d.waitFor('.tut-card');
      // the welcome present normally arrives 70 seconds later; the next chapter brings it on cue
      await d.game((t) => {
        t.store.save.scripted = [];
        t.store.persist();
      });

      await d.say('進到小屋後是四個步驟的新手教學：依序介紹牙齒居民、狀態、照護和下方選單。', 'tap');
      await d.wait(1600);
      for (let step = 0; step < 4; step++) await d.tap('#btn-tut-next', step < 3 ? 3000 : 1500);
      await d.waitGone('.tut-card');
      await d.say('教學結束，開始照顧他了。', 'watch');
      await d.wait(1500);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'home',
    title: '認識小屋',
    sub: '小屋是遊戲的主畫面：看得到他的狀態，也能直接跟他互動。',
    async setup(d) {
      await d.enterHome(12);
    },
    async run(d) {
      await d.say('這裡是牙齒小屋。他會自己走動、眨眼，偶爾跟你說幾句話。', 'watch');
      await d.wait(2600);

      await d.read();
      await d.mark('.hud-left');
      await d.say('左上角是他的名字、等級和經驗值，下面是**金幣**和**目前的狀態**。', 'watch', 600);
      await d.read();
      await d.mark('.hud-stats');
      await d.say('右上角是四項數值：**健康、清潔、心情、親密**。清潔和心情會隨時間慢慢下降。', 'watch', 600);
      await d.read();
      await d.mark('.care');
      await d.say('中間三顆按鈕是照護：**刷牙、牙線、診所**。', 'watch', 600);
      await d.read();
      await d.mark('.nav', '.hud-side');
      await d.say('最下面是選單：小屋、日記、商店、遊戲、任務。右上角還有**圖鑑**和**設定**。', 'watch', 600);
      await d.read();
      await d.mark();

      await d.say('點一下牙齒居民可以摸摸他，心情和親密度都會增加。', 'tap');
      await d.tapPet(1700);
      await d.tapPet(1700);

      await d.say('不過連續一直戳，他會**生氣**。', 'tap');
      const p = await d.petPoint();
      await d.glide(p.x, p.y);
      for (let i = 0; i < 7; i++) {
        if (await d.game((t) => t.store.petState() === 'angry')) break;
        await d.page.mouse.down();
        await d.hold(70);
        await d.page.mouse.up();
        await d.hold(230);
      }
      await petState(d, 'angry', 4000);
      await d.mark('.state-chip');
      await d.say('狀態變成「生氣」了。這時候再點他也沒有用，要等幾秒他才會消氣。', 'watch', 600);
      await petStateNot(d, 'angry', 9000);
      await d.read();
      await d.mark();

      await d.say('領養後不久，朋友會寄來一份歡迎禮物。這類**事件**會自己發生。', 'watch');
      await d.game((t) => t.app.demoTriggerEvent('gift'));
      await d.dialog('收到朋友寄來的禮物');
      await d.wait(2200);
      await d.say('事件會說明發生了什麼、數值怎麼變，以及帶回了什麼收藏品。點**知道了**關閉。', 'tap');
      await d.wait(1800);
      await d.closeDialog('知道了', 1800);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'brush',
    title: '照護：刷牙',
    short: '刷牙',
    sub: '牙齒髒了就幫他刷牙。這是遊戲裡最主要的照護。',
    async setup(d) {
      await d.game((t) => {
        t.store.debugSetStats({ clean: 24 });
        if (!t.store.save.conditions.includes('plaque')) t.store.debugToggleCondition('plaque');
      });
      await d.enterHome(13);
    },
    async run(d) {
      await d.mark('.stat-clean', '.state-chip');
      await d.say('清潔值太低時，他身上會長出**牙菌斑**，看起來很難過，數值也會變成紅色。', 'watch', 600);
      await d.read();
      await d.mark('[data-care="brush"]');
      await d.say('這時**刷牙**按鈕會跳出驚嘆號提醒你。點它開始刷牙。', 'tap', 900);
      await d.mark();
      await d.tap('[data-care="brush"]', 300);
      await d.frame.locator('#ui[data-screen="brush"]').waitFor();
      await d.hold(1500);

      await d.say('按住牙刷來回拖曳，把牙菌斑一塊一塊刷掉。上方會顯示清潔進度。', 'drag', 1500);
      await scrub(d);
      await d.dialog('刷牙完成！', 15000);

      await d.say('全部刷乾淨就自動完成。依完成度給一到三顆星，並得到清潔值、金幣和經驗值。', 'watch');
      await d.read();
      await d.mark('.dialog .tip-card');
      await d.say('每次刷完還會附上一則**牙齒小知識**。每天前三次刷牙有獎勵。', 'watch', 600);
      await d.read();
      await d.mark();
      await d.say('點**回小屋**。他變乾淨了，心情也好了起來。', 'tap', 700);
      await d.closeDialog('回小屋', 3200);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'care',
    title: '照護：牙線與診所',
    short: '牙線與診所',
    sub: '遇到健康事件時，要用對的方式照顧他。',
    async setup(d) {
      await d.enterHome(14);
    },
    async run(d) {
      await d.say('牙齒居民有時會遇到**健康事件**，例如吃東西時，食物卡在牙縫裡。', 'watch');
      await d.game((t) => t.app.demoTriggerEvent('food_stuck'));
      await d.dialog('食物卡在牙縫中');
      await d.wait(1400);
      await d.read();
      await d.mark('.dialog .need-line');
      await d.say('事件會告訴你需要哪一種照護。這次要用牙線，點**用牙線**。', 'tap', 2200);
      await d.mark();
      await d.closeDialog('用牙線', 300);
      await d.waitFor('.toast');
      await d.say('牙線點一下就完成。卡住的食物清掉了，也拿到一點獎勵。', 'watch');
      await d.hold(2600);

      await d.say('有些問題牙線和牙刷都處理不了，例如把牙齒咬出小裂痕。', 'watch');
      await d.game((t) => t.app.demoTriggerEvent('ice_chew'));
      await d.dialog('偷偷啃咬冰塊');
      await d.wait(2400);
      await d.say('這次先點**等一下**，看看沒有馬上處理會怎麼樣。', 'tap', 1400);
      await d.closeDialog('等一下', 900);
      await petState(d, 'sick', 5000);
      await d.read();
      await d.mark('.state-chip', '[data-care="clinic"]');
      await d.say('他變成**生病**狀態，診所按鈕跳出驚嘆號。裂痕、敏感、快要蛀牙，都要去診所。', 'watch', 600);
      await d.read();
      await d.mark();
      await d.say('點**診所**，牙醫師會幫他檢查。', 'tap', 800);
      await d.tap('[data-care="clinic"]', 300);
      await d.dialog('牙醫診所');
      await d.dialog('檢查完成');
      await d.say('裂痕修補好了，健康值也回升。就算沒有不舒服，也可以定期來檢查。', 'watch');
      await d.read();
      await d.closeDialog('謝謝醫師', 2600);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'shop',
    title: '商店與餵食',
    sub: '用金幣買食物餵他。吃什麼，會影響他的數值。',
    async setup(d) {
      await d.enterHome(15);
    },
    async run(d) {
      await d.say('點下方的**商店**，可以買食物餵他。', 'tap');
      await d.tap('[data-nav="shop"]', 900);
      await d.say('一共九種食物，每種都標了價格和對數值的影響。買了就直接餵，沒有背包。', 'watch', 1400);
      await d.scrollPanel(Infinity, 1900);
      await d.scrollPanel(0, 1200);
      await d.read();

      await d.say('先買一顆**蘋果**。', 'tap', 700);
      await d.tap('[data-food="apple"]', 300);
      await petState(d, 'eating', 4000);
      await d.say('金幣扣掉了，他開心地吃起來，心情和健康都增加了。', 'watch', 600);
      await petStateNot(d, 'eating', 8000);
      await d.read();

      await d.tap('[data-nav="shop"]', 900);
      await d.mark('[data-food="bubble_tea"]');
      await d.say('標著**甜食**的食物會讓心情大幅提升，但清潔值會下降。試試珍珠奶茶。', 'tap', 2600);
      await d.mark();
      await d.tap('[data-food="bubble_tea"]', 300);
      await petState(d, 'eating', 4000);
      await petStateNot(d, 'eating', 8000);
      await d.mark('.stat-clean');
      await d.say('清潔值掉了一截。他還會提醒你：吃完甜食要記得刷牙。', 'watch', 600);
      await d.read();
      await d.mark();

      await d.say('他一次最多吃三樣。再餵一杯免費的**白開水**。', 'tap', 700);
      await d.tap('[data-nav="shop"]', 900);
      await d.tap('[data-food="water"]', 300);
      await petState(d, 'eating', 4000);
      await petStateNot(d, 'eating', 8000);
      await d.wait(600);
      await d.tap('[data-nav="shop"]', 900);
      await d.say('吃飽之後再買，他就吃不下了，要過一陣子才能再餵。', 'tap', 900);
      await d.tap('[data-food="apple"]', 300);
      await d.waitFor('.toast');
      await d.read();
      await d.tap('.panel-close', 900);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'bond',
    title: '等級與親密度',
    sub: '照顧得越多，等級越高，你們的感情也越好。',
    async setup(d) {
      // The story so far leaves him one care away from both milestones. If an earlier
      // chapter was changed, put the numbers where this chapter needs them.
      const fixed = await d.game((t) => {
        const s = t.store.save;
        const before = { bond: Math.round(s.stats.bond), xp: s.xp, level: t.store.level().level };
        const level = t.store.level();
        const want = { bond: 24, left: 16 };
        let changed = false;
        if (before.bond !== want.bond || s.bondStage !== 0) {
          s.bondStage = 0;
          t.store.debugSetStats({ bond: want.bond });
          changed = true;
        }
        if (level.need - level.into !== want.left) {
          s.xp += level.need - level.into - want.left;
          changed = true;
        }
        s.daily.counts.floss = Math.min(s.daily.counts.floss ?? 0, 1);
        t.store.persist();
        return changed ? before : null;
      });
      if (fixed) console.log(`  (bond chapter: adjusted the numbers, they were ${JSON.stringify(fixed)})`);
      await d.enterHome(16);
    },
    async run(d) {
      await d.mark('.hud-who');
      await d.say('照護、小遊戲和任務都會給**經驗值**。名字下面的橫條集滿，就會升級。', 'watch', 600);
      await d.read();
      await d.mark('.stat-bond');
      await d.say('陪他、照顧他，則會累積**親密度**。', 'watch', 600);
      await d.read();
      await d.mark();

      await d.say('現在再照顧他一次：用**牙線**幫他清一清牙縫。', 'tap', 800);
      await d.tap('[data-care="floss"]', 300);
      await d.dialog('升到 Lv.2 了！', 15000);
      await d.say('經驗值滿了，升到 2 級，還送了金幣。', 'watch');
      await d.read();
      await d.closeDialog(undefined, 500);

      await d.dialog('親密度提升！');
      await d.say('親密度到 25，關係從「剛認識」變成**朋友**，也有獎勵。到 50、75 還會再升級。', 'watch');
      await d.read();
      await d.closeDialog(undefined, 1200);
      await d.say('感情越好，他跟你說的話也會越多。', 'watch');
      await d.wait(1800);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'life',
    title: '他自己的生活',
    sub: '就算你沒有操作，牙齒居民也會過自己的日子。',
    async setup(d) {
      await d.enterHome(17);
    },
    async run(d) {
      await d.say('牙齒居民有自己的生活。大約每兩個小時，就可能發生一件事。', 'watch');
      await d.read();
      await d.say('例如，他會跟朋友出門野餐。', 'watch', 700);
      await d.game((t) => t.app.demoTriggerEvent('picnic'));
      await d.waitFor('.outcard', 20000);
      // he comes home by himself after 14 seconds; keep him out until the caption is done
      await d.game((t) => t.store.setTransient('out', 120_000));
      await houseMode(d, 'out', 20000);
      await d.wait(500);
      await d.mark('.state-chip', '.outcard');
      await d.say('他出門後狀態變成**外出**，照護按鈕換成一張卡片。這段時間不能刷牙，也不能餵食。', 'watch', 600);
      await d.read();
      await d.mark();
      await d.say('可以等他自己回來，也可以點**叫他回家**。', 'tap', 900);
      await d.tap('.outcard .btn', 300);
      await d.dialog('與朋友外出野餐', 20000);
      await d.say('回到家，他會告訴你發生了什麼事。這次還帶回一張**野餐照片**，自動收進圖鑑。', 'watch');
      await d.read();
      await d.closeDialog('知道了', 1600);
      await d.say('事件分成日常、驚喜、健康三類，目前有 15 個；另外還有吃飯、散步等 14 種日常行為。', 'watch');
      await d.read();
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'diary',
    title: '生活日記與牙齒小報',
    short: '日記與小報',
    sub: '發生過的事都會留在日記裡，每天還有一則小報可以讀。',
    async setup(d) {
      await d.enterHome(18);
    },
    async run(d) {
      await d.say('點下方的**日記**，可以回頭看他生活裡發生過的每一件事。', 'tap');
      await d.tap('[data-nav="diary"]', 1100);
      await d.say('照護、事件和紀念時刻都依時間記下來，數值的變化也一併標出。', 'watch', 1200);
      await d.scrollPanel(Infinity, 2400);
      await d.scrollPanel(0, 1300);
      await d.read();

      await d.mark('.news-card');
      await d.say('最上面是每天一則的**牙齒小報**。點進去讀一讀。', 'tap', 1300);
      await d.mark();
      await d.tap('.news-card', 300);
      await d.dialog('牙齒小報');
      await d.say('小報是一則口腔保健小知識，每天不一樣。讀完點**我讀完了**。', 'tap', 3200);
      await d.closeDialog('我讀完了', 300);
      await d.waitFor('.toast');
      await d.say('讀完就達成今天的閱讀任務，可以到「任務」領獎勵。', 'watch');
      await d.read();
      await d.tap('.panel-close', 800);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'tasks',
    title: '任務',
    sub: '每天、每週都有小目標，完成了就能領獎勵。',
    async setup(d) {
      await d.enterHome(19);
    },
    async run(d) {
      await d.mark('[data-nav="tasks"]');
      await d.say('有獎勵可以領的時候，**任務**上會出現小紅點。', 'tap', 1300);
      await d.mark();
      await d.tap('[data-nav="tasks"]', 1000);
      await d.say('任務分成**每日**和**每週**兩種，各有兩個。完成的會出現「領取」。', 'watch');
      await d.read();

      await d.say('今天已經刷過牙、讀過小報，兩個每日任務都可以領了。', 'tap', 800);
      await claim(d, 'daily_brush');
      await claim(d, 'daily_news');

      await d.say('每週任務「完成健康檢查」剛才去診所時也達成了，獎勵是金幣和一枚**健檢徽章**。', 'tap', 1500);
      await claim(d, 'weekly_checkup');

      await d.say('徽章也算一件收藏品，所以「收集生活物品」剛好湊滿三件，再送一件新的收藏品。', 'tap', 1500);
      await claim(d, 'weekly_collect');
      await d.say('每日任務每天凌晨重新開始，每週任務則是每週一。', 'watch');
      await d.read();
      await d.tap('.panel-close', 800);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'games',
    title: '小遊戲',
    sub: '陪他玩遊戲，可以賺金幣和經驗值，他的心情也會變好。',
    async setup(d) {
      await d.enterHome(20);
    },
    async run(d) {
      await d.say('點下方的**遊戲**。', 'tap', 700);
      await d.tap('[data-nav="games"]', 1000);
      await d.say('這裡有三個小遊戲，每個每天有三次獎勵。刷牙就是前面玩過的那一個。', 'watch');
      await d.read();

      // ── memory ──
      await d.say('先玩**牙齒記憶大考驗**。一開始會讓你看一眼所有卡片，接著全部蓋起來。', 'tap');
      await d.read();
      await d.tap('[data-game="memory"]', 300);
      await d.waitFor('.memory-card');
      await d.hold(2600);
      await d.until(() => document.querySelectorAll('.memory-card.is-open').length === 0);
      const faces = await d.$('.memory-card .memory-img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')));
      const byFace = new Map();
      faces.forEach((face, i) => byFace.set(face, [...(byFace.get(face) ?? []), i]));
      const pairs = [...byFace.values()];
      const card = (i) => `.memory-card[data-index="${i}"]`;

      await d.say('一次翻兩張。翻到不一樣的，兩張都會蓋回去。', 'tap', 900);
      await d.tap(card(pairs[0][0]), 500);
      await d.tap(card(pairs[1][0]), 300);
      await d.hold(1500);
      await d.say('翻到一樣的就留著。用的步數越少，星星越多。', 'tap', 600);
      for (const [a, b] of pairs) {
        await d.tap(card(a), 260);
        await d.tap(card(b), 620);
      }
      await d.dialog('全部找到了！');
      await d.say('六組都找到就過關，得到金幣、經驗值，他的心情也會變好。', 'watch');
      await d.read();
      await d.closeDialog('回小屋', 1300);

      // ── spot the difference ──
      await d.tap('[data-nav="games"]', 900);
      await d.say('再來是**牙齒找碴王**。', 'tap', 600);
      await d.tap('[data-game="spot"]', 300);
      await d.waitFor('.spot-pic[data-pic="b"]');
      await d.hold(700);
      await d.say('上下兩張圖有五個地方不一樣，在任何一張圖上把它們點出來。', 'tap', 2400);

      const picPoint = async (pic, x, y) => {
        const el = d.$(`.spot-pic[data-pic="${pic}"]`);
        const box = await el.boundingBox();
        const unit = box.width / (await el.evaluate((e) => e.offsetWidth));
        return { x: box.x + x * unit, y: box.y + y * unit };
      };
      const answers = () => d.$('.screen.spot').evaluate((el) => el.spotAnswers());
      const size = await d.$('.spot-pic[data-pic="b"]').evaluate((e) => ({ w: e.offsetWidth, h: e.offsetHeight }));
      const tapAnswer = async (pic, a, after) => {
        const p = await picPoint(pic, a.x, a.y);
        await d.tapAt(p.x, p.y, after);
      };

      let left = await answers();
      await tapAnswer('b', left[0], 1100);
      await tapAnswer('a', left[1], 1100);

      // a spot that is far from every difference
      left = await answers();
      let far = { x: 30, y: 30 };
      let best = -1;
      for (let x = 24; x <= size.w - 24; x += 20) {
        for (let y = 24; y <= size.h - 24; y += 20) {
          const near = Math.min(...left.map((a) => Math.hypot(a.x - x, a.y - y)));
          if (near > best) {
            best = near;
            far = { x, y };
          }
        }
      }
      await d.say('點錯了會出現叉叉，不會扣分。', 'tap', 700);
      const miss = await picPoint('b', far.x, far.y);
      // the cross is drawn where the finger was and fades in half a second: lift the finger off it at once
      await d.tapAt(miss.x, miss.y, 1300, true);

      await d.say('找不到的時候可以按**給我提示**，會圈出其中一個。不過用了提示，星星會變少。', 'tap', 1600);
      await d.tap('#btn-spot-hint', 200);
      const hinted = await d.$('.spot-pic[data-pic="b"] .spot-hint').evaluate((el) => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
      await d.wait(1300);
      await tapAnswer('b', hinted, 1100);

      left = await answers();
      for (const [i, a] of left.entries()) await tapAnswer(i % 2 ? 'b' : 'a', a, 1000);
      await d.dialog('全部找到了！');
      await d.say('五個都找到就過關。題目每一局都是隨機排出來的，可以一直玩。', 'watch');
      await d.read();
      await d.closeDialog('回小屋', 1300);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'album',
    title: '收藏圖鑑',
    sub: '他從事件和任務帶回來的東西，都收在圖鑑裡。',
    async setup(d) {
      await d.enterHome(21);
    },
    async run(d) {
      await d.mark('[aria-label="收藏圖鑑"]');
      await d.say('點右上角的**圖鑑**。', 'tap', 1100);
      await d.mark();
      await d.tap('[aria-label="收藏圖鑑"]', 1000);
      await d.say('一共 14 件收藏品，分成生活照片、紀念品、卡片、徽章四類。還沒拿到的是問號。', 'watch', 1400);
      await d.scrollPanel(Infinity, 2000);
      await d.scrollPanel(0, 1200);
      await d.read();

      await d.say('點已經拿到的收藏品，可以看它的小故事。', 'tap', 800);
      await d.tap('.item-tile:not(.is-locked)', 300);
      await d.waitFor('.dialog.item-detail');
      await d.wait(2600);
      await d.closeDialog('關閉', 600);

      await d.say('點還沒拿到的，會給一個**線索**，告訴你要怎麼得到它。', 'tap', 800);
      await d.tap('.item-tile.is-locked', 300);
      await d.dialog('還沒收集到');
      await d.read();
      await d.closeDialog('關閉', 600);
      await d.tap('.panel-close', 800);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'night',
    title: '晚上睡覺',
    sub: '遊戲裡的時間跟真實時間一樣，到了晚上他也要睡覺。',
    async setup(d) {
      await d.enterHome(22);
      // a few seconds before bedtime; the next slot is skipped too, so nothing happens at 22:00 but sleep
      await d.setClock(21, 59, 0, 51, 1);
    },
    async run(d) {
      await d.say('遊戲的時間跟著真實時間走。現在是晚上，快要十點了……', 'watch', 600);
      await houseMode(d, 'toBed', 30000);
      await d.say('十點一到，小屋變暗，他會自己走到床邊，跳上床睡覺。一直睡到早上六點半。', 'watch', 600);
      await houseMode(d, 'inBed', 30000);
      await d.read();
      await d.mark('.state-chip');
      await d.wait(1500);
      await d.mark();

      await d.say('睡覺的時候不能餵食。到商店買東西，他不會吃，金幣也不會扣。', 'tap', 800);
      await d.tap('[data-nav="shop"]', 900);
      await d.tap('[data-food="apple"]', 300);
      await d.waitFor('.toast');
      await d.read();
      await d.tap('.panel-close', 800);

      await d.say('點他一下可以把他叫醒。醒來大約三分鐘後，他又會回去睡。', 'tap', 800);
      await d.tapPet(600);
      await houseMode(d, 'home', 15000);
      await d.wait(2600);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'away',
    title: '離線與歡迎回來',
    short: '歡迎回來',
    sub: '把遊戲關掉之後，他的生活還是會繼續。',
    async setup(d) {
      // The game is "closed" until 08:12 the next morning. Which things happen
      // meanwhile depends on the save's seed, so pick one that tells a good story:
      // three things, no new health problem, and the pet at home when we return.
      const plan = await d.game((t, a) => {
        const Store = t.store.constructor;
        const base = JSON.stringify(t.store.save);
        const want = new Date(a.base);
        want.setDate(want.getDate() + 1);
        want.setHours(8, 12, 0, 0);
        const shift = want.getTime() - t.store.now();
        const happens = (seed, extra) => {
          const save = JSON.parse(base);
          save.seed = seed;
          const box = {
            text: JSON.stringify(save),
            getItem() {
              return this.text;
            },
            setItem(_key, value) {
              this.text = value;
            },
            removeItem() {
              this.text = null;
            },
          };
          const real = Date.now() + shift + extra;
          const store = new Store(box, () => real);
          return { entries: store.tick().entries, now: store.now() };
        };
        for (let seed = 1; seed < 6000; seed++) {
          const { entries, now } = happens(seed, 20_000);
          if (entries.length !== 3) continue;
          if (entries.some((e) => e.condition)) continue;
          if (!entries.some((e) => e.item) || !entries.some((e) => e.outing)) continue;
          const last = entries[entries.length - 1];
          if (now - last.t < 45 * 60_000) continue;
          // the same story whether we walk in a little earlier or later
          const later = happens(seed, 200_000).entries.map((e) => e.eventId).join();
          if (later !== entries.map((e) => e.eventId).join()) continue;
          return { seed, shift, titles: entries.map((e) => e.title) };
        }
        return null;
      }, { base: d.baseDay });
      if (!plan) throw new Error('found no seed with a good night for the "away" chapter');
      console.log(`  (away chapter: seed ${plan.seed} → ${plan.titles.join('、')})`);
      await d.game((t, p) => {
        const s = t.store.save;
        s.seed = p.seed;
        s.timeOffset += p.shift;
        t.store.persist();
      }, plan);
      await d.boot(23);
    },
    async run(d) {
      await d.say('把遊戲關掉之後，他的生活還是會繼續。隔天早上再打開遊戲，點**繼續遊戲**……', 'tap', 1900);
      await d.tap('#btn-start', 300);
      await d.dialog('歡迎回來！', 20000);
      await d.say('離開的這段時間他做了什麼、遇到什麼事，會整理成**歡迎回來**一次告訴你。', 'watch');
      await d.read();
      await d.mark('.hud-stats');
      await d.say('清潔和心情也隨時間下降了。不過離開再久，最多只算 24 小時，數值不會掉到底。', 'watch', 600);
      await d.read();
      await d.mark();
      await d.say('點**看日記**，可以看到完整的紀錄。', 'tap', 800);
      await d.closeDialog('看日記', 900);
      await d.waitFor('.panel .diary-row');
      await d.wait(2800);
      await d.tap('.panel-close', 800);
    },
  },

  // ─────────────────────────────────────────────────────────────
  {
    id: 'settings',
    title: '設定與展示工具',
    short: '設定',
    sub: '最後是設定，以及給大人示範遊戲用的展示工具。',
    async setup(d) {
      await d.enterHome(24);
    },
    async run(d) {
      await d.mark('[aria-label="設定"]');
      await d.say('點右上角的**設定**。', 'tap', 1100);
      await d.mark();
      await d.tap('[aria-label="設定"]', 1000);

      await d.say('**音效**可以關掉，再點一次就打開。', 'tap', 800);
      await d.tap('#btn-sound', 1200);
      await d.tap('#btn-sound', 1200);

      await d.say('**改名**可以幫他換一個名字。', 'type', 800);
      await d.tap(d.frame.getByRole('button', { name: '改名' }), 300);
      await d.dialog('改名字');
      await d.type('#rename-input', NEW_NAME);
      await d.closeDialog('確定', 900);
      await d.tap('.panel-close', 700);
      await d.mark('.who-name');
      await d.wait(1600);
      await d.mark();

      await d.tap('[aria-label="設定"]', 900);
      await d.say('**清除紀錄**會刪掉所有進度、重新開始，所以會先再問一次。這裡選「先不要」。', 'tap', 1500);
      await d.tap('#btn-reset', 300);
      await d.dialog('要清除紀錄嗎？');
      await d.wait(2400);
      await d.closeDialog('先不要', 800);

      await d.say('最下面的**展示工具**是給大人用的：向別人示範遊戲時，不必真的等上好幾個小時。', 'tap', 1500);
      await d.tap('#demo-tools summary', 900);
      await d.scrollPanel(Infinity, 1800);
      await d.say('可以快轉時間、預覽九種狀態、調整數值、加上健康狀況，或立刻觸發任何一個事件。', 'watch', 600);
      await d.scrollPanel(360, 2200);
      await d.read();
      await d.say('例如按**全部補滿**，四項數值馬上回到最好的狀態。', 'tap', 800);
      await d.tap(d.frame.getByRole('button', { name: '全部補滿' }), 1400);
      await d.mark('.hud-stats');
      await d.read();
      await d.mark();
      await d.say('再按「吃東西」，就能預覽這個狀態八秒鐘。', 'tap', 800);
      await d.tap('#demo-tools [data-state="eating"]', 300);
      await d.waitFor('.toast');
      await d.read();
      await petStateNot(d, 'eating', 12000);
      await d.say('進度只存在這台裝置的瀏覽器裡，不需要帳號，也不會上傳到任何地方。', 'watch');
      await d.read();
    },
  },
];
