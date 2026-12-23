// A verification clip: a short film that shows one feature or one fix working, and checks it.
//
// Copy this file to tools/demo-video/verify/<yyyy-mm-dd>-<what>.mjs and rewrite the chapter.
//
//   npm run demo:video -- --story=tools/demo-video/verify/<file>.mjs --at=HEAD     the story on the code without the change:
//                                                                                  the checks it is about have to fail there
//   npm run demo:video -- --story=tools/demo-video/verify/<file>.mjs --rehearse    try the steps, fast
//   npm run demo:video -- --story=tools/demo-video/verify/<file>.mjs               film
//   npm run demo:sheets -- video/verify/<file>.mp4                                 look at the result
//
// The film goes to video/verify/<file>.mp4, with <file>.checks.txt beside it.
//
// `d` is the director from record.mjs. The steps most stories need:
//   d.newGame({ coins, stats, hh, mm })  start in the house with a pet already adopted
//   d.say(text, hint)                    show a caption; hint is tap, drag, type or watch
//   d.tap(selector) / d.tapPet()         move the fingertip there and tap
//   d.check(what, fn, arg)               ask the game whether it is true; the take fails if not.
//                                        fn may answer with a text (what was measured) instead of true
//   d.game(fn, arg)                      run fn(window.__triki, arg) inside the game
//   d.mark(selector...) / d.mark()       outline something / remove the outlines
//   d.read()                             wait until the caption on screen has been read
// story.mjs (the walkthrough) has an example of every other step, and
// .claude/skills/verify-with-video/references/writing-steps.md lists them all.
// A caption holds two lines of 23 characters (it is broken at a punctuation mark near the
// middle); a chapter title 7 characters.

/** The title kept inside the video file. */
export const TITLE = 'TRI-KI 驗證：在商店買食物';
/** The label beside the game's name: 功能驗證 for a new feature, 修正驗證 for a fix. */
export const BADGE = '功能驗證';

export const CHAPTERS = [
  {
    id: 'buy-food',
    title: '在商店買食物',
    // Say what is being verified: this line is on screen while the chapter card is up.
    sub: '確認：買了食物，金幣會扣掉，牙齒居民會吃起來。',
    async setup(d) {
      // Runs while the chapter card hides the phone. `coins` are added to the 30 of a new game.
      await d.newGame({ coins: 20 });
    },
    async run(d) {
      const before = await d.game((t) => t.store.save.coins);
      await d.say('點下方的**商店**。', 'tap');
      await d.tap('[data-nav="shop"]', 900);

      await d.say(`現在有 ${before} 枚金幣。買一顆 5 枚金幣的**蘋果**。`, 'tap');
      await d.tap('[data-food="apple"]', 300);
      // A check is what makes this a verification: it fails the take when the claim is not true.
      await d.check('買蘋果後金幣少了 5 枚', (t, was) => t.store.save.coins === was - 5, before);
      await d.check('牙齒居民的狀態變成「吃東西」', (t) => t.store.petState() === 'eating');

      await d.say(`金幣剩下 ${before - 5} 枚，他也吃起來了。`, 'watch');
      await d.read();
    },
  },
];
