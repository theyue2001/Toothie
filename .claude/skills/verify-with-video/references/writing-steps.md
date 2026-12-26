# Writing the steps of a story

A story is a `.mjs` file that exports `CHAPTERS` (and optionally `TITLE`, `BADGE`,
`OPENING_CARD`, `CLOSING_CARD`; the walkthrough also `NOT_IN_FILM`, the chapters its film
leaves out for now, `PACE` and `SPEED`, how short its pauses are and how many times faster
than played its film is shown, and `MAX_SECONDS`, how long the film may be: a verification
story sets none of these). `tools/demo-video/record.mjs` plays it in a real Chrome with
a real mouse pointer; `d` is its director. Worked examples:

- `tools/demo-video/story.mjs`, the walkthrough: every ordinary kind of step is in it somewhere.
- `tools/demo-video/verify/2026-12-23-tap-across-panel-redraw.mjs`: a bug fix, with a press
  timed against the game's save, a measurement made inside the game, and a guard chapter.

Contents: [a chapter](#a-chapter) · [the steps](#the-steps) · [what fits on screen](#what-fits-on-screen) ·
[setting the scene](#setting-the-scene) · [timing](#timing-what-the-viewer-sees-when) ·
[the old code](#the-story-on-the-old-code) · [traps](#traps-each-one-cost-a-retake) ·
[when a run fails](#when-a-run-fails)

## A chapter

```js
{
  id: 'buy-food',          // for --only= and --from=, and the names of the work files
  title: '在商店買食物',     // large on the right, and on the card between chapters
  short: '買食物',          // optional: the name in the chapter list when the title is long
  sub: '確認：…',           // one sentence, on screen while the chapter card is up
  async setup(d) { … },    // prepares the scene; the chapter card hides the phone meanwhile
  async run(d) { … },      // what the viewer sees
}
```

Inside `setup` and `run`, `this` is the chapter itself. One chapter per situation: a second
press, a second route to the same result, a guard ("the rest still works") each get their own.

## The steps

| Step | What it does |
| --- | --- |
| `d.say(text, hint, lead)` | Shows a caption. `**words**` are highlighted. `hint` is `'tap'`, `'drag'`, `'type'` or `'watch'` (the small label above the text). It first waits until the caption before it has been read, and after showing the new one pauses `lead` ms (1000) before the next step. |
| `d.sayNow(text, hint)` | Shows a caption at once, without waiting for the one before: for words that belong to one measured moment. |
| `d.read()` | Waits until the caption on screen has been read (1 s + 0.17 s per character). |
| `d.tap(selector, after, { fx, fy })` | Moves the fingertip to an element of the game and taps it, then pauses `after` ms (900). Fails if something else is under the finger. Takes a CSS selector or a Playwright locator such as `d.frame.getByRole('button', { name: '改名' })`. `fx`, `fy` (0 to 1) choose another spot than the middle. |
| `d.tapPet(after)` | Taps the pet where it stands, then moves the finger aside so the reaction can be seen. |
| `d.tapStage(x, y, after)` | Taps a point of the game's stage (design units, 500 wide). |
| `d.tapAt(x, y, after, lift)` | Taps a point of the page (pixels). With `lift` true the fingertip vanishes as it lets go: for when the game draws something small right under the finger. |
| `d.drag(points)` | Presses at the first point (page pixels), draws through the others, releases. `d.stagePoint(x, y)` turns stage units into page pixels. |
| `d.type(selector, text)` | Taps a field, clears it and types, one character at a time. |
| `d.scrollPanel(top)` | Scrolls the open panel smoothly to `top` pixels (`Infinity` for its end). |
| `d.mark(sel, …)` / `d.mark()` | Draws an orange outline around elements / removes all outlines. |
| `d.dialog(title)` | Waits for a dialog with this title. |
| `d.closeDialog(label)` | Taps a button of the open dialog (the first one without a label) and waits for that dialog to be gone. |
| `d.waitFor(sel)` / `d.waitGone(sel)` | Waits for an element to appear / disappear. |
| `d.until(fn, arg, timeout)` | Waits until `fn(window.__triki, arg)` is true inside the game (to keep in step with it). |
| `d.check(what, fn, arg, timeout)` | The same, but it is a claim of the film: it is listed as passed, and the take fails with `check failed: what` if it does not come true within `timeout` ms (4000). When `fn` answers with a text instead of `true`, the text is kept with the check: return what was measured (`` ms < 400 && `${ms} 毫秒` ``). |
| `d.game(fn, arg)` | Runs `fn(window.__triki, arg)` inside the game and returns the result. `fn` is sent as text, so it cannot use variables from your file: pass what it needs as `arg`. |
| `d.wait(ms)` | A pause for the viewer's sake. It follows the film's pace (`--pace`, 0.8 unless given: 1000 lasts 0.8 s), and is far shorter in a rehearsal. |
| `d.hold(ms)` | A pause the game needs (an animation, a timer). Never shortened. |

For the rare story that has to move the pointer itself (a press of a chosen length, at a
chosen moment):

| | |
| --- | --- |
| `d.pointOf(selector, { fx, fy })` | Where an element is, in page pixels: `{ x, y, locator }`. Scrolls it into view first. |
| `d.glide(x, y, ms)` | Moves the fingertip there the way a hand would. |
| `d.page.mouse.down()` / `.up()` | Finger down / up, where the fingertip is. |
| `d.frameOrigin()` | The game's top-left corner in the page, to turn page pixels into the game's own (`document.elementFromPoint`). |
| `d.msToSave()` | Milliseconds until the game's next five-second save. |
| `d.rehearsing` | True in a rehearsal, for a wait that only matters to the film's pace. |

`window.__triki` is the game's debugging handle: `{ store, app, game, bus }`. `d.check` and
`d.until` may also look at the page (`document.querySelector(…)`): they run inside the game's
frame.

Write a check on what the player would notice, in the viewer's words, and prefer asking the
game's state over reading pixels: `t.store.save.coins`, `t.store.petState()`,
`t.store.level().level`, `t.store.save.items`, `t.store.tasks()`, or what is in the page
(`document.querySelector('.toast')?.textContent`).

## What fits on screen

- **A caption**: two lines of 23 full-width characters. One that needs two lines is broken
  after the punctuation mark nearest its middle, when both halves then fit on a line; the
  subtitle file breaks at the same place. So write a long caption as two clauses with a comma
  or a full stop between them, or put `\n` in the text to choose the break yourself. The
  rehearsal lists `captions to look at` when a last line still comes out four characters or
  shorter, and a caption that is too tall for the card under `PROBLEMS`.
- **A chapter title**: 7 characters fit on one line of the card between chapters. A longer
  one is cut into two lines of equal length, wherever that falls (「平常的一點剛／好遇到重畫」).
  The rehearsal's first screenshot of each chapter (`…-00.png`) shows the card.
- **`sub`**: it is a caption too, so the same two lines.

## Setting the scene

Do this in `setup`, where the chapter card hides it, or say on screen that it is arranged.

| To get | Use |
| --- | --- |
| An adopted pet at home, tutorial done | `await d.newGame({ hero, name, coins, stats, hh, mm, seed })`. `coins` are added to the 30 of a new game; `stats` is e.g. `{ clean: 24, mood: 60 }`; heroes are `heart`, `molar`, `bigeye`. |
| A time of day | `await d.setClock(hh, mm, day, ss, skipSlots)`. The game follows the real clock plus an offset kept in the save, so nothing needs to be waited for, and the real time of day does not matter. It also marks the current two-hour slot as used, so the pet's own life does not start an event in the middle of the take. |
| An event now | `d.game((t) => t.app.demoTriggerEvent('picnic'))`. Ids are in `src/data/events.ts` (`gift`, `picnic`, `food_stuck`, `ice_chew`, …). |
| Stats, coins | `t.store.debugSetStats({ clean: 20 })`, `t.store.debugAddCoins(100)` |
| A tooth condition | `t.store.debugToggleCondition('plaque')` (`plaque`, `food_stuck`, `cavity_risk`, `crack`, `sensitive`) |
| Hours passing | `t.app.demoFastForward(8)` |
| A state held for a while | `t.store.setTransient('out', 120_000)` |
| The game reloaded | `await d.enterHome(seed)` (title screen, then in, unseen) |

Everything the settings panel's 展示工具 can do is available this way. After changing
`t.store.save` by hand, call `t.store.persist()`.

Things worth knowing about the game's own timing: it saves and takes stock every 5 seconds;
the pet's life rolls one event per two-hour slot; sleep and the night look begin at 22:00 (the
house is still bright at 21:59) and end at 06:30; a welcome present arrives 70 seconds after
adoption unless `save.scripted` is emptied (`newGame` does that).

## Timing: what the viewer sees when

- A caption announces the step; the step happens about a second later; its result stays in
  view while the rest of the caption is read. So put the `d.say` **before** the action it
  describes, and say the result in the next caption.
- An outline that belongs to the next caption must not come up while the old caption is still
  being read. Finish reading first:
  ```js
  await d.read();
  await d.mark('.hud-stats');
  await d.say('右上角是四項數值…', 'watch', 600);
  ```
  An outline that belongs to the caption already on screen needs no `d.read()` before it.
- Remove outlines (`d.mark()`) before tapping what they surround.
- A caption that describes a state ("手指還按著") must go away before the state does.
- When a step has to wait for something of the game's (its save, an animation), do the
  waiting where it is not seen, in `setup` under the chapter card, not with a caption on
  screen and nothing moving.

## The story on the old code

`--at=<commit>` rehearses the story against the game as that commit had it, built in
`.tools/work/demo-video/at/` with the packages installed today. A check that fails is noted
and the story goes on; the run ends with each check marked ✓ or ✗ and exits without an error.

- The story may also stop at a step the old code cannot do (`FAILED in …`). Checks after
  that point were not reached; the list says so.
- After a failed check the story plays on from a state it did not expect (the apple was not
  bought, the shop is still open). If that makes later steps stop, give each claim a chapter
  of its own that starts from `d.newGame()` or `d.enterHome()`.
- Commits whose `package.json` asks for other packages than are installed may not build.
- Nothing is filmed with `--at`: the captions would claim what the old code does not do.

## Traps (each one cost a retake)

- **The fingertip hides small things.** A cross or a +1 drawn where the finger pressed is
  under the fingertip ring. Use `d.tapAt(x, y, after, true)`, or move away as `tapPet` does.
- **Two dialogs in a row.** The game may open the next dialog the instant one closes.
  `d.closeDialog` waits for the one it tapped; follow it with `d.dialog('next title')`.
- **Every 5 seconds the game saves and brings the open panel up to date.** `d.tap` waits out
  a save that is about to happen, because a press across it could be lost: always, before
  commit dd430d1; since then, when the button under the finger is itself replaced. So an
  ordinary story never meets that moment, and neither does the walkthrough. To film it on
  purpose, time the press yourself with `d.msToSave()`, `d.pointOf`, `d.glide` and
  `d.page.mouse` (see the redraw story).
- **Mini-games are dealt differently every run.** Never tap fixed positions. Ask the game:
  `d.$('.screen.spot').evaluate((el) => el.spotAnswers())`, or read the cards during the peek
  (see the `games` chapter of `story.mjs`).
- **`locator.evaluate` wants a real function.** A string is evaluated as an expression, and a
  function it yields is not called: nothing happens and nothing fails.
- **The pet walks.** Ask where it is right before tapping (`d.tapPet` does).
- **A step that silently did nothing.** Follow an action with something that waits for its
  effect (`d.waitFor`, `d.dialog`, `d.until`, `d.check`), not with a fixed pause. Then a step
  that failed stops the take instead of filming the wrong thing.
- **Changing an early chapter changes the later ones.** Each chapter of a multi-chapter story
  starts from the state the one before left (saved in `.tools/work/demo-video/…/state/`).
  Film again from the changed chapter on (`--from=`) when it now leaves something else behind.
- **`--no-build` films the previous build.** The recorder warns when the game's code has
  changed since that build; the line `built from:` tells which code is in the film.
- **A rehearsal is not eight times faster when the story waits for the game.** Pauses for the
  viewer shrink; `d.hold`, `d.until` and the game's own five seconds do not.

## When a run fails

The run stops with the step that failed and saves a screenshot of that moment:
`.tools/work/demo-video/failure.png` for the walkthrough,
`.tools/work/demo-video/stories/<file>/failure.png` for another story. Look at it first.

- `… is not under the finger, <div class="…"> is`: something covers the target, usually a
  dialog or toast nobody planned, or an outline's target scrolled away.
- `check failed: …`: the claim was not true. Either the game is wrong (that is a finding:
  report it) or the story is (wrong moment, wrong expectation). Do not loosen a check until it
  passes without knowing which.
- `waited too long for: …`: the game never reached the state. Often an earlier step did
  nothing.
- `another recording is running in this folder`: someone else is filming. Wait; do not remove
  the lock.
- `PROBLEMS in the browser` at the end lists console errors and failed requests during the
  run. They do not stop the film, but they are findings too.

`--headed` shows the browser window while it works, which helps when a still picture does not
explain a failure.
