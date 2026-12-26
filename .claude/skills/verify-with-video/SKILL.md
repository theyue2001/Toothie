---
name: verify-with-video
description: Film a change to the TRI-KI game (this repository) as a short verification video, check the film picture by picture, and keep the walkthrough video (操作介紹影片) true to the game. Use this every time a new feature is added or a bug is fixed in the game, before reporting the work as done, even if the user never mentions a video — the project owner requires a film for every feature and every fix (錄影片驗證). Also use it when asked to confirm that a fix or feature really works, to record, re-record, update or subtitle the 操作影片 / 介紹影片 / 驗證影片 / demo video / walkthrough, or to find out what a finished video really shows.
---

# Verify a change with a film

The owner of this project builds the game for a client and has asked for one thing after
every new feature and every bug fix: a video that shows it working (「之後如果有新功能或是
修改 bug 都要錄影片驗證」, 2026-12-23). The film is something they can watch and pass on.
Tests say the code passes; the film shows what a player sees.

You cannot watch a video. So a film counts as verification only when all three are true:

1. **It checks itself.** Every claim in the captions is backed by a `d.check()` that asks the
   game and fails the take when the claim is false. The pictures show one run; the checks are
   what the film proves.
2. **The checks can fail.** The same story, played against the game without the change, fails
   on the claims the change is about.
3. **You looked at it.** After filming, cut still pictures out of the result and read them.
   Most flaws of the first films were found this way, after every step had "passed":
   highlights that came up before their caption, a caption that sat for eight seconds while
   nothing moved, a cross hidden under the fingertip, a closing card that said two games where
   there are three.

## Does this change need a film?

- **Yes**: anything that changes what ships to the player (`src/`, `public/`, `index.html`).
  A new feature, a fix, changed wording, changed numbers.
- **A rehearsal instead of a new film**: a change that should be invisible (a refactor).
  Run `npm run demo:video -- --rehearse`: it plays every step of all 14 walkthrough chapters
  against a fresh build in about four minutes and fails loudly at the first step that no
  longer works.
- **No**: documentation, CI, tests only, the recording tools themselves. Say in your report
  that no film was made because nothing a player can see changed. Do not skip silently.

## Before you start

- `node` may not be on the PATH: the project's own copy is in `.tools/node/bin`
  (`export PATH="$PWD/.tools/node/bin:$PATH"`).
- ffmpeg, once: `npm install --prefix .tools/ffmpeg ffmpeg-static`. It is free, stays on this
  machine and never ships with the game. Google Chrome must be installed.
- **Other sessions may be working in this folder at the same time.** Run `git status` and
  `git log -3` first, and again before you report.
  - The recorder builds the game from the working folder **as it is**, including uncommitted
    edits, yours or theirs. After every run it prints `the game in the film is built from: …`:
    read that line each time. A commit can arrive while you work.
  - Do not stash, switch branches or check out other commits to get a "clean" film: that pulls
    the floor out from under whoever else is working there. Film what is there and say what
    it was.
  - What you did not change is not yours. Leave it as it is, also when it gets in your way (a
    test that fails because of someone's half-finished edit): say so in the report.
  - One recording at a time. If the recorder says another one is running, wait for it.

## The steps

### 1. Write down what the film has to prove

One to three claims in plain words, each of which could be false. "買蘋果後金幣少 5 枚."
For a bug: the situation that used to go wrong, and what must happen in it now. If you cannot
state a claim the game can be asked about, you are not ready to film.

Some changes cannot be seen at all: after a fix, the thing that used to go wrong simply does
not happen. Then the claim is about what was measured (「按著的期間遊戲重畫了面板，放開後照樣
買到」), the measurement is made inside the game and becomes a check, and a caption tells the
viewer that this moment was measured, not shown.

### 2. Write the story

Copy `tools/demo-video/verify/_template.mjs` to
`tools/demo-video/verify/<yyyy-mm-dd>-<a-few-words>.mjs` and rewrite its chapter. The template
lists the steps most stories need; `references/writing-steps.md` has all of them, how to set
up a scene (clock, stats, events), what fits on a caption card, and the traps that cost
retakes. Read it before writing anything longer than the template.
`verify/2026-12-23-tap-across-panel-redraw.mjs` is a complete story for a bug fix.

- Captions are for someone who has never seen the code: Traditional Chinese as used in Taiwan,
  one plain sentence on what is being done and what to watch for. `sub` says what is being
  confirmed. `BADGE` is `功能驗證` for a feature, `修正驗證` for a fix.
- Each claim from step 1 becomes a `d.check('claim in the viewer's words', fn)`.
- Start from `d.newGame()` and set the scene with the game's own debug functions. Do not change
  the game's code to make it easier to film.

### 3. See the checks fail without the change

A check that cannot fail proves nothing. Play the story against the game as it was before
the change:

```bash
npm run demo:video -- --story=tools/demo-video/verify/<file>.mjs --at=<commit>
```

`<commit>` is the code without the change: `HEAD` while the change is not committed yet,
`<its commit>~1` once it is. The recorder builds that commit in a folder of its own (the
working folder and git are left alone), plays the story at rehearsal speed without stopping at
a failed check, and ends with every check marked ✓ or ✗.

- The claims the change is about have to be ✗. For a new feature the story usually stops at a
  step instead (`FAILED … `: the new button is not there): that is the same evidence.
- ✓ on the old code too: that check does not tell old from new. Good for a guard ("the rest
  still works"), not for the claim itself.
- Every check ✓: the story does not bring about the situation. Rework it before filming.

### 4. Rehearse, then film

```bash
npm run demo:video -- --story=tools/demo-video/verify/<file>.mjs --rehearse
npm run demo:video -- --story=tools/demo-video/verify/<file>.mjs
```

A rehearsal plays every step without filming and without waiting for captions to be read
(what the game's own timers need is still waited for). It reports a step that cannot be done
(button not found, something else under the finger), a caption that does not fit its card or
breaks badly, and saves a screenshot per caption in
`.tools/work/demo-video/stories/<file>/rehearsal/`. Look at a few of them before filming.

Filming rebuilds the game, then runs in real time: a caption stays up as long as it takes to
read. How long that is follows `--pace`: 0.8 unless you say otherwise, because the owner asked
for the films to go a little faster (「影片可以加速一點」, 2026-12-24). Only the pauses made for
the viewer change with it; the game is filmed at its real speed, and a verification clip is
shown at that speed too: it is evidence of what the game does, how long things take included,
so do not speed one up. (The walkthrough is shown faster since the owner asked for that, see
step 6.) Every film also gets quiet music under the game's sounds, asked for the same
day: the project's own tune, which `tools/demo-video/music.mjs` makes as long as the film
(`--music=none` leaves it out, `--music=<file>` uses another piece). Out come `video/verify/<file>.mp4`, `<file>.checks.txt` (the checks that passed, with
what they measured, and the code it was built from), `<file>.chapters.txt` and
`subtitles/<file>.zh-TW.srt`. The captions are part of the picture; the `.srt` is the same
text for sites that want a subtitle file.

### 5. Look at the film

```bash
npm run demo:sheets -- video/verify/<file>.mp4                        # one picture per caption
npm run demo:sheets -- video/verify/<file>.mp4 --strip=12.0,1.4       # 8 pictures from 12.0 s to 13.4 s
npm run demo:sheets -- video/verify/<file>.mp4 --full --cues=3        # the whole frame of caption 3
```

It prints the path of each sheet with the captions on it. Read every sheet. What to look for:

- The picture shows what its caption says, at that moment: the state, the numbers, the dialog.
- An orange outline comes up with its caption, not seconds earlier.
- Nothing sits on top of what the viewer should see: the fingertip, a toast, a dialog that
  nobody planned (the pet's own life can walk into a take).
- Things that are over in a moment (a toast, a cross, a number flying up) are really visible:
  use `--strip` around that second.
- No long stretch where nothing happens. Compare the times printed beside the captions: one
  that stays up far longer than its text needs means a step is waiting for something.

Fix the story and film again. With several chapters, `--only=<chapter id>` films one of them
again and rejoins the rest.

### 6. Does the walkthrough still tell the truth?

`video/triki-walkthrough.mp4` introduces the game. Its story, `tools/demo-video/story.mjs`,
has 14 chapters that cover every current feature. After your change, is anything it says or
shows no longer so? A new feature belongs in it; changed wording, flow or numbers need its
steps and captions changed.

The film is not the whole story, and it is fast, because the owner asked for that:

- 2026-12-25, 「10-14先不需要放到影片內，然後前面改成兩倍速」: the film holds the first
  nine chapters only. `NOT_IN_FILM` in `story.mjs` names the five that are left out (games,
  album, night, away, settings).
- 2026-12-26, 「我想將整部影片壓在兩分鐘 你再幫我加快」: the whole film stays within two
  minutes. `story.mjs` says how: `MAX_SECONDS` is 120, `PACE` is 0.5 (the pauses for the
  viewer are shorter while filming) and `SPEED` is 2.5 (the chapters are then shown two and
  a half times as fast as they were played).

All of it is written down in `story.mjs`, so a plain `npm run demo:video` makes that film,
and ends with an error (`TOO LONG`) when it comes out longer than `MAX_SECONDS`: a change that
adds steps to chapters 1 to 9 can do that, and then `SPEED` has to go up a little (the error
says how far) or the chapter has to say less. The film says 「2.5 倍速播放」 on screen, its
list of chapters and its closing card follow the chapters that are in it, and the cards at
both ends are not made faster. At that speed a caption is up for a second or so, and
nobody reads it without pausing: the owner was told so when the film was made. The five chapters that are left
out are still part of the story and a rehearsal still plays them: keep them true to the game
as well. `--all` films every chapter, and `--speed=1 --pace=0.8` shows the game at its real
speed and an easy pace, but the owner's film is the one described here: do not change which
chapters are in it, its speed or its length unless they ask.

```bash
npm run demo:video -- --rehearse                    # all 14 chapters, fast; fix story.mjs until it passes
npm run demo:video -- --only=shop,bond              # film these chapters again, rejoin everything
npm run demo:video -- --from=shop                   # or film from this chapter to the end of the film
npm run demo:sheets -- --chapters=5,6               # look at them
```

Use `--from` when the chapter now leaves something else behind (coins, level, an item): every
later chapter starts from what the earlier ones left. If the length changes, correct it in the
README (the sections 「影片」 and 「操作介紹影片」); if the list of features changes, also
`FEATURES` in `story.mjs`, which the closing card is made from. Filming the nine chapters
takes under ten minutes, so run it in the background. The recorder refuses to join chapters
that were filmed for another film (other chapters in it, or another speed), because each
picture shows 「共 9 章」, the list of chapters and the speed: film those again.

Even when the walkthrough needs no change, its rehearsal is a quick check that your change
broke nothing else a player can do. Know its blind spot: the recorder's taps keep clear of
the moment the game saves (every five seconds), so nothing that only goes wrong at that moment
will show up there.

### 7. The tests still count

The film does not replace `npm run typecheck`, `npm test` and `npm run test:e2e`. A fix
deserves a test that fails without it; the film is for people, the test is for next month.

## Reporting

Write to the owner in Traditional Chinese. They cannot see your tool calls, and they will
forward the video, so they need to know exactly what it proves:

- 結論先講：修好了沒有、功能做到了沒有。
- 影片在哪裡、多長（連同 `.checks.txt`、字幕檔）。
- 影片驗證了什麼：列出通過的檢查。
- 沒有這次修改時，哪些檢查會失敗（第 3 步的結果）。沒做這一步就明說。
- 拍的是哪一版程式：哪個 commit，有沒有尚未 commit 的修改。
- 你逐格看了哪些畫面，發現並修掉了什麼。
- 哪些是事先安排的（調時間、調數值、觸發事件、算準時機）。安排出來的情況不能說成自然發生的。
- 你無法判斷的：節奏快慢、音量、配樂好不好聽、真實手機上的表現。請對方播放確認。
- 導覽影片有沒有跟著更新；沒有的話為什麼不需要。
- 過程中另外發現、但沒有處理的問題（例如還有別的情況會出錯）。不要順手去修沒被要求修的東西。

## What must not happen

- **Videos and their pictures stay on this machine.** The art belongs to the client. Do not
  upload a video or a frame to any service unless the owner asks for exactly that. `video/` is
  ignored by git; keep it that way (the repository is public, and a video is too large for it).
- **Nothing paid.** Do not install paid tools or sign up for services to make a film.
- **Commit only when asked.** The story files in `tools/demo-video/verify/` are source and can
  be committed with the change they verify, when the owner asks for a commit.
