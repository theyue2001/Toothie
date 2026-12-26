// Record the walkthrough video of the game ("操作介紹影片"), or with --story a short film of
// one feature or one fix (a verification clip).
//
// usage: node tools/demo-video/record.mjs [options]        (or: npm run demo:video -- [options])
//
//   --story=file      film this story instead of the walkthrough (story.mjs). A story is a file
//                     that exports CHAPTERS, like tools/demo-video/verify/_template.mjs. Its video
//                     goes to video/verify/<file name>.mp4, with <file name>.checks.txt beside it:
//                     the checks the story made (d.check) and the code the game was built from.
//   --rehearse        go through every step quickly without filming, saving a
//                     screenshot at each caption. Do this first after changing the story.
//   --at=commit       rehearse against the game as it was at that commit (HEAD, a1b2c3d, a1b2c3d~1)
//                     instead of the working folder. Nothing is filmed and a d.check that fails
//                     does not stop the run: at the end every check is listed as passed or
//                     failed. This is how to see that a story can tell the code before a fix
//                     (or without a feature) from the code with it.
//   --only=id[,id]    film only these chapters again, then rebuild the video from all the
//                     chapter files. Needs an earlier complete run (it starts from the game
//                     state that run saved for the chapter).
//   --from=id         film from this chapter to the end (same requirement)
//   --all             film the chapters too that the story leaves out of the film for now (its
//                     NOT_IN_FILM). A rehearsal always plays every chapter, so that the ones
//                     left out go on working.
//   --no-build        reuse the copy of the game built by the last run (it warns when the
//                     game's code has changed since)
//   --join            film nothing: put the video, the subtitle file and the lists together
//                     again from the chapters filmed so far
//   --pace=0.8        how long the pauses made for the viewer last (the time to read a caption,
//                     a moment to look at a result): 1 is unhurried, 0.8 a fifth shorter, 0.5 the
//                     shortest. Default: the story's PACE, or 0.8. What the
//                     game itself needs, its animations and timers, is never shortened, so the
//                     game is always filmed at its real speed. Film all chapters at the same pace.
//   --speed=2         how many times faster than it was played the film shows the game (1 to 4;
//                     default: the story's SPEED, or 1). The film says so on screen. The opening
//                     and closing cards keep their length, the game's sounds keep their pitch and
//                     the music its tempo. Film all chapters for the same speed.
//   --music=file      the music under the film: an audio file of your own (it is repeated or cut
//                     to the film's length and faded in and out), or `none` for no music.
//                     Default: the project's own tune, made by music.mjs to fit the film.
//   --headed          show the browser window while it works
//   --out=path        where the finished video goes (default: video/triki-walkthrough.mp4,
//                     or video/verify/<story>.mp4 with --story)
//   --fps=30          frames per second of the video
//
// What comes out, next to each other:
//   <out>.mp4                 the video: captions are part of the picture, the game's sounds are in it,
//                             with quiet music under them
//   <out>.chapters.txt        when each chapter starts
//   subtitles/<out>.zh-TW.srt the same captions as a subtitle file, for sites that take one.
//                             It is in a folder of its own because many players load a subtitle
//                             file that lies beside the video, and would show every caption twice.
//
// Only one recording runs at a time in this folder: a second one stops at once and says so.
//
// How it works: the game is built into .tools/work/demo-video/dist and served on a local
// port. Chrome opens studio.html (1920 x 1080), which shows the game in a phone-sized frame
// next to the captions. The chapters in story.mjs are then played with a real mouse pointer.
// Every picture Chrome paints is piped to ffmpeg, one MP4 per chapter. What the game sends to
// the loudspeakers is collected at the same time, one WAV per chapter. At the end the chapters
// are joined (and made faster, when the film has a speed), and the sound is added with the
// music under it.
//
// Needs: the Google Chrome installed on this machine, and ffmpeg. ffmpeg is looked for in
// $FFMPEG, then .tools/ffmpeg (npm install --prefix .tools/ffmpeg ffmpeg-static), then PATH.

import { chromium } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { musicWav } from './music.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const WORK = join(ROOT, '.tools/work/demo-video');

const WIDTH = 1920;
const HEIGHT = 1080;
const SAVE_KEY = 'triki.save.v1';
/** Samples per second of the sound track. */
const RATE = 48000;
/** The game's sounds are quiet next to other videos; this much louder in the video. */
const SOUND_GAIN_DB = 9;
/**
 * How loud the music is under the game's sounds (LUFS, the measure broadcasters use; a
 * finished pop song is about -14). The game's sounds have to stay in front of it: a tap is
 * heard at about -23, the loudest of them at -17. Lower the number for quieter music.
 */
const MUSIC_LUFS = -22;

const flags = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const i = a.indexOf('=');
    return i < 0 ? [a.replace(/^--/, ''), 'true'] : [a.slice(2, i), a.slice(i + 1)];
  }),
);
/** --at=commit: rehearse against the game as it was at that commit (its short name). */
const AT = flags.at ? commitOf(flags.at) : null;
const REHEARSE = flags.rehearse === 'true' || !!AT;
const FPS = Number(flags.fps ?? 30);
/** The music under the film: 'tune' (the project's own, from music.mjs), 'none', or an audio file. */
const MUSIC = !flags.music || flags.music === 'true' ? 'tune' : flags.music === 'none' ? 'none' : resolve(ROOT, flags.music);
if (MUSIC !== 'tune' && MUSIC !== 'none' && !existsSync(MUSIC)) {
  console.error(`--music: there is no file at ${MUSIC}`);
  process.exit(1);
}

function commitOf(rev) {
  const r = spawnSync('git', ['rev-parse', '--verify', '--quiet', '--short', `${rev}^{commit}`], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`--at=${rev}: git knows no such commit`);
    process.exit(1);
  }
  return r.stdout.trim();
}

/** The story that is filmed: the walkthrough, or with --story a short one of its own. */
const STORY_FILE = flags.story ? resolve(ROOT, flags.story) : join(HERE, 'story.mjs');
const WALKTHROUGH = STORY_FILE === join(HERE, 'story.mjs');
const STORY_NAME = basename(STORY_FILE).replace(/\.m?js$/, '');
if (!existsSync(STORY_FILE)) {
  console.error(`there is no story at ${STORY_FILE}`);
  process.exit(1);
}
const STORY = await import(pathToFileURL(STORY_FILE).href);
const {
  OPENING_CARD = null,
  /** The video's title, kept inside the file. */
  TITLE = 'TRI-KI 牙齒居民生活日記：遊戲功能操作介紹',
  /** The label beside the game's name on screen (the walkthrough says 功能操作介紹). */
  BADGE = null,
  /** Ids of chapters that stay in the story but are not in the film for now. */
  NOT_IN_FILM = [],
} = STORY;
for (const id of NOT_IN_FILM) {
  if (!STORY.CHAPTERS.some((c) => c.id === id)) {
    console.error(`NOT_IN_FILM names "${id}", but the story has no such chapter`);
    process.exit(1);
  }
}
/** The story's chapters that are not played now. (None in a rehearsal: it keeps all of them working.) */
const LEFT_OUT = flags.all === 'true' || REHEARSE ? [] : NOT_IN_FILM;
/**
 * The chapters of the film. Everything on screen follows this list: the numbers, 「共 9 章」,
 * the list of chapters, and after which chapter the closing card comes.
 */
const CHAPTERS = STORY.CHAPTERS.filter((c) => !LEFT_OUT.includes(c.id));
if (CHAPTERS.length === 0) {
  console.error('the story has no chapter to film');
  process.exit(1);
}
/** Which film a take belongs to. A chapter filmed for another list of chapters shows that list. */
const FILM_OF = CHAPTERS.map((c) => c.id).join(',');
/** The closing card may depend on which chapters the film has (then the story gives a function). */
const CLOSING_CARD = typeof STORY.CLOSING_CARD === 'function' ? STORY.CLOSING_CARD(CHAPTERS.map((c) => c.id)) : (STORY.CLOSING_CARD ?? null);
/**
 * How many times faster than it was played the film shows the game. The chapters are filmed
 * as they happen and made faster when they are joined; the cards at both ends are not.
 */
const SPEED = Number(flags.speed ?? STORY.SPEED ?? 1);
if (!(SPEED >= 1 && SPEED <= 4)) {
  console.error(`--speed=${flags.speed ?? STORY.SPEED}: give a number from 1 (as it was played) to 4`);
  process.exit(1);
}
/**
 * How long the pauses that are only there for the viewer last, compared with the unhurried
 * pace of the first films (which was 1): the time to read a caption, a moment to look at a
 * result. What the game needs for itself is not touched, so it is filmed at its real speed.
 */
const PACE = Number(flags.pace ?? STORY.PACE ?? 0.8);
if (!(PACE >= 0.5 && PACE <= 1.5)) {
  console.error(`--pace=${flags.pace ?? STORY.PACE}: give a number from 0.5 (hurried) to 1.5 (slow); 0.8 is the usual pace`);
  process.exit(1);
}
/**
 * The longest the finished film may be, in seconds, when the story sets a limit. The limit is
 * for the film the story describes: not for one made with --all, --speed or --pace.
 */
const MAX_SECONDS = flags.all === 'true' || flags.speed || flags.pace ? null : (STORY.MAX_SECONDS ?? null);
/** The takes that are cards: nothing moves on them, so they are never made faster. */
const CARDS = ['00-opening', '99-closing'];
const speedOf = (name) => (CARDS.includes(name) ? 1 : SPEED);

/** Each story keeps its takes, saved states and rehearsal pictures apart from the others. */
const TAKES = AT ? join(WORK, 'at', `${STORY_NAME}@${AT}`) : WALKTHROUGH ? WORK : join(WORK, 'stories', STORY_NAME);
/** The built game that is played: the working folder's, or with --at that commit's. */
const DIST = AT ? join(TAKES, 'dist') : join(WORK, 'dist');
const SEGMENTS = join(TAKES, 'segments');
const STATE = join(TAKES, 'state');
const REHEARSAL = join(TAKES, 'rehearsal');
const OUT = resolve(ROOT, flags.out ?? (WALKTHROUGH ? 'video/triki-walkthrough.mp4' : `video/verify/${STORY_NAME}.mp4`));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// ─────────── tools ───────────

function findFfmpeg() {
  const candidates = [process.env.FFMPEG, join(ROOT, '.tools/ffmpeg/node_modules/ffmpeg-static/ffmpeg'), 'ffmpeg'].filter(Boolean);
  for (const bin of candidates) {
    if (spawnSync(bin, ['-version'], { stdio: 'ignore' }).status === 0) return bin;
  }
  throw new Error(
    'ffmpeg was not found. Install it once with:\n  npm install --prefix .tools/ffmpeg ffmpeg-static\nor set FFMPEG to the path of an ffmpeg program.',
  );
}

/** What the game is made of. A change anywhere else (tests, tools, documents) does not change the film. */
const GAME_CODE = ['src', 'public', 'index.html', 'vite.config.ts'];

/**
 * Which code the game is built from: the commit, and whatever is changed on top of it.
 * `text` is for people; `code` only tells whether the game's code is still the same.
 */
function sourceState() {
  const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const head = git('rev-parse', '--short', 'HEAD');
  if (head.status !== 0) return { text: 'unknown (not a git checkout)', code: null };
  const commit = head.stdout.trim();
  const last = git('log', '-1', '--format=%h', '--', ...GAME_CODE).stdout.trim();
  const changed = git('status', '--porcelain', '--', ...GAME_CODE)
    .stdout.split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3));
  const edits = changed.length ? createHash('sha1').update(git('diff', 'HEAD', '--', ...GAME_CODE).stdout).digest('hex').slice(0, 12) : '';
  return {
    text: `commit ${commit}${last && last !== commit ? ` (the game's code last changed in ${last})` : ''}${changed.length ? ` plus uncommitted changes in ${changed.join(', ')}` : ''}`,
    code: `${last}|${changed.join(',')}|${edits}`,
  };
}

/** Build the game as it was at commit AT into DIST. (With the packages installed today.) */
function buildAt() {
  const tree = join(TAKES, 'source');
  const packages = join(tree, 'node_modules');
  const clear = () => {
    if (existsSync(packages)) unlinkSync(packages); // a link to the project's own: take the link away, never follow it
    rmSync(tree, { recursive: true, force: true });
  };
  clear();
  mkdirSync(tree, { recursive: true });
  const tar = spawnSync('git', ['archive', '--format=tar', AT], { cwd: ROOT, maxBuffer: 1 << 30 });
  if (tar.status !== 0) throw new Error(`git archive ${AT} failed`);
  if (spawnSync('tar', ['-x', '-C', tree], { input: tar.stdout }).status !== 0) throw new Error(`unpacking commit ${AT} failed`);
  symlinkSync(join(ROOT, 'node_modules'), packages, 'dir');
  const r = spawnSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: tree,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  clear();
  if (r.status !== 0) throw new Error(`building commit ${AT} failed (exit ${r.status})`);
}

/**
 * One recording at a time in this folder. Two would build the game over each other, and two
 * films made at once both stutter.
 */
function takeLock() {
  const lock = join(WORK, 'recording.lock');
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, 'utf8'));
    let alive = false;
    try {
      process.kill(pid, 0);
      alive = true;
    } catch (err) {
      alive = err.code === 'EPERM';
    }
    if (alive && pid !== process.pid) {
      throw new Error(`another recording is running in this folder (process ${pid}). Wait until it has finished, then run this again.`);
    }
  }
  writeFileSync(lock, String(process.pid));
  process.on('exit', () => {
    try {
      if (readFileSync(lock, 'utf8') === String(process.pid)) rmSync(lock);
    } catch {
      // already gone
    }
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(130));
}

function run(bin, args, what) {
  const r = spawnSync(bin, args, { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(`${what} failed (exit ${r.status})`);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** Serve the built game, plus this folder's studio page under /__studio/. */
function serve() {
  const server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let base = DIST;
    if (path.startsWith('/__studio/')) {
      base = HERE;
      path = path.slice('/__studio'.length);
    }
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(base, path));
    if (!file.startsWith(base) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, origin: `http://127.0.0.1:${server.address().port}` })));
}

// ─────────── filming ───────────

/**
 * Film the page into `file` until `stop()` is called.
 *
 * Chrome only sends a picture when something on the page changed, each with the
 * time it was painted. They are laid onto a steady grid of FPS pictures per
 * second by repeating the latest one, so pauses in the video last as long as
 * they did in the browser.
 */
async function film(page, ffmpeg, file) {
  const ff = spawn(
    ffmpeg,
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      // Chrome's JPEGs are full-range BT.601; video players expect BT.709 "TV" range.
      '-vf', 'scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-g', String(FPS * 2),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', file,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise((ok, fail) => {
    ff.on('error', fail);
    ff.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg stopped with code ${code}`))));
  });
  const put = (buf) => new Promise((ok) => (ff.stdin.write(buf) ? ok() : ff.stdin.once('drain', ok)));

  let first = null; // when the first picture was painted (ms since 1970, the same clock as Date.now())
  let latest = null;
  let written = 0;
  let received = 0;
  let queue = Promise.resolve();
  const fillTo = async (count) => {
    while (latest && written < count) {
      await put(latest);
      written += 1;
    }
  };

  await page.screencast.start({
    size: { width: WIDTH, height: HEIGHT },
    quality: 93,
    onFrame: ({ data, timestamp }) => {
      queue = queue.then(async () => {
        // Chrome gives milliseconds; an older one gave seconds
        const t = timestamp > 1e11 ? timestamp : timestamp * 1000;
        if (first === null) first = t;
        await fillTo(Math.round(((t - first) / 1000) * FPS)); // the previous picture lasts until this one
        latest = data;
        received += 1;
      });
    },
  });
  const startedWall = Date.now();

  return {
    async stop() {
      const stopWall = Date.now();
      await page.screencast.stop();
      await queue;
      const zero = first ?? startedWall;
      await fillTo(Math.max(written + 1, Math.round(((stopWall - zero) / 1000) * FPS)));
      ff.stdin.end();
      await done;
      /** zero: the Date.now() that is time 0 of this file. */
      return { frames: written, pictures: received, seconds: written / FPS, zero };
    },
  };
}

// ─────────── sound ───────────

/**
 * Runs inside the game before its own code. Everything the game connects to
 * the loudspeakers is also sent here in small pieces, each with the time it
 * would be heard. (Headless Chrome has no loudspeakers to record from.)
 */
function tapSound() {
  const PIECE = 1024;
  const connect = AudioNode.prototype.connect;
  const taps = new WeakMap();
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target instanceof AudioDestinationNode) {
      const ctx = target.context;
      let tap = taps.get(ctx);
      if (!tap) {
        tap = ctx.createScriptProcessor(PIECE, 1, 1);
        taps.set(ctx, tap);
        let zero = null; // the Date.now() at which the context's clock read 0
        tap.onaudioprocess = (e) => {
          const z = Date.now() - ctx.currentTime * 1000;
          if (zero === null || Math.abs(z - zero) > 120) zero = z; // (again after the context was paused)
          const data = e.inputBuffer.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
          if (peak < 1e-4) return;
          const pcm = new Int16Array(data.length);
          for (let i = 0; i < data.length; i++) pcm[i] = Math.max(-1, Math.min(1, data[i])) * 32767;
          // measured in Chrome: what a ScriptProcessor is handed was played two pieces before `playbackTime`
          const heard = e.playbackTime - (2 * PIECE) / ctx.sampleRate;
          window.__trikiSound({ at: zero + heard * 1000, rate: ctx.sampleRate, pcm: btoa(String.fromCharCode(...new Uint8Array(pcm.buffer))) });
        };
        connect.call(tap, target); // a ScriptProcessor only runs while it is connected; it plays silence
      }
      connect.call(this, tap);
    }
    return connect.call(this, target, ...rest);
  };
}

/** The pieces of sound heard during a take -> a WAV file as long as its video. */
function soundTrack(pieces, zero, seconds) {
  const total = Math.round(seconds * RATE);
  const mix = new Float32Array(total);
  for (const piece of pieces) {
    const bytes = Buffer.from(piece.pcm, 'base64');
    const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length >> 1);
    const start = Math.round(((piece.at - zero) / 1000) * RATE);
    const ratio = piece.rate / RATE;
    const length = Math.floor(pcm.length / ratio);
    for (let i = 0; i < length; i++) {
      const at = start + i;
      if (at < 0 || at >= total) continue;
      const pos = i * ratio;
      const a = pcm[Math.floor(pos)];
      const b = pcm[Math.min(pcm.length - 1, Math.floor(pos) + 1)];
      mix[at] += (a + (b - a) * (pos % 1)) / 32768;
    }
  }
  const wav = Buffer.alloc(44 + total * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + total * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // one channel
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(total * 2, 40);
  let peak = 0;
  for (let i = 0; i < total; i++) {
    const v = Math.max(-1, Math.min(1, mix[i]));
    peak = Math.max(peak, Math.abs(v));
    wav.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return { wav, peak };
}

// ─────────── subtitles ───────────

const srtTime = (s) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

/**
 * A caption for the subtitle file. One that has a line break in it keeps it: the story's
 * own, or the one studio.html put in so that both lines fit the card. Never an empty line,
 * which in a subtitle file ends the caption. A caption that is one line on the card but
 * long for a subtitle is broken after the punctuation mark nearest its middle.
 */
function twoLines(text) {
  if (text.includes('\n')) {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n');
  }
  const chars = [...text];
  if (chars.length <= 22) return text;
  let best = -1;
  chars.forEach((c, i) => {
    if (i < chars.length - 1 && '，。；：、！？…'.includes(c) && (best < 0 || Math.abs(i - chars.length / 2) < Math.abs(best - chars.length / 2))) best = i;
  });
  return best < 0 ? text : `${chars.slice(0, best + 1).join('')}\n${chars.slice(best + 1).join('')}`;
}

/** `marks`: [{ t: seconds into the video, text }] in order; an empty text means "no caption". */
function srt(marks, end) {
  const cues = [];
  for (const [i, m] of marks.entries()) {
    const text = m.text.replace(/\*\*/g, '').trim();
    const until = marks[i + 1]?.t ?? end;
    const last = cues[cues.length - 1];
    // the same caption going on (over the cut between two chapters, or under a card that came off)
    if (last && last.text.replace(/\n/g, '') === text.replace(/\n/g, '') && Math.abs(last.until - m.t) < 0.05) {
      last.until = until;
      if (text.includes('\n')) last.text = text;
    } else if (text && until - m.t > 0.2) cues.push({ from: m.t, until, text });
  }
  return cues.map((c, i) => `${i + 1}\n${srtTime(c.from)} --> ${srtTime(c.until - 0.04)}\n${twoLines(c.text)}\n`).join('\n');
}

/** How loud a sound file is over its whole length, in LUFS; null when it cannot be measured (silence). */
function loudness(ffmpeg, file) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const m = /Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(r.stderr ?? '');
  return m && Number(m[1]) > -69 ? Number(m[1]) : null;
}

/** Seconds of video in a file. */
function duration(ffmpeg, file) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr ?? '');
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

// ─────────── the director: what a chapter can do ───────────

/**
 * Runs inside the game, as window.__glideScroll: scroll `el` to `goal` pixels
 * with an ease, one step per picture. (The browser's own smooth scrolling used to
 * stop half-way when the game redrew the open panel, every five seconds. Since
 * commit dd430d1 the game leaves the scroll alone, but this way the film does not
 * depend on it, and the speed is ours to choose.)
 */
function glideScroll(el, goal) {
  return new Promise((done, fail) => {
    const from = el.scrollTop;
    const to = Math.max(0, Math.min(goal, el.scrollHeight - el.clientHeight));
    const time = Math.min(1100, 320 + Math.abs(to - from) * 0.9);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / time);
      el.scrollTop = from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
      if (t < 1) requestAnimationFrame(step);
      else if (Math.abs(el.scrollTop - to) > 2) fail(new Error(`the list stopped at ${el.scrollTop}px instead of ${to}px`));
      else done();
    };
    requestAnimationFrame(step);
  });
}

const readingMs = (text) => Math.max(2300, 1000 + [...text.replace(/\*\*/g, '')].length * 170);

class Director {
  constructor(page, origin) {
    this.page = page;
    this.origin = origin;
    /** Planned pauses are multiplied by this: the film's pace, and far less in a rehearsal. */
    this.pace = REHEARSE ? 0.12 : PACE;
    this.mouse = { x: 1180, y: 940 };
    this.readUntil = 0;
    this.shots = 0;
    this.chapter = null;
    this.problems = [];
    /** Sound heard during the take that is being filmed, and when the finger went down. */
    this.sound = [];
    this.downs = [];
    /** Captions of the take that is being filmed: { at: Date.now(), text }. */
    this.captions = [];
    /** What the caption card says now, and whether a full-screen card hides it. */
    this.shown = '';
    /** The same caption as the story wrote it (the studio may put a line break into a long one). */
    this.asked = '';
    this.hidden = false;
    /** What d.check() has confirmed so far, and (only with --at, where a failure does not stop the run) what it has not. */
    this.checks = [];
    this.failed = [];
    /** Captions whose line breaks are worth a look (found in a rehearsal). */
    this.layout = [];
  }

  /** True in a rehearsal: for a story that has to wait differently when nothing is being filmed. */
  get rehearsing() {
    return REHEARSE;
  }

  get frame() {
    const frame = this.page.frame({ name: 'game' });
    if (!frame) throw new Error('the game frame is missing');
    return frame;
  }

  /** A locator inside the game. */
  $(selector) {
    return this.frame.locator(selector);
  }

  studio(method, ...args) {
    return this.page.evaluate(([m, a]) => window.studio[m](...a), [method, args]);
  }

  /** A pause that is only there for the viewer. */
  wait(ms) {
    return sleep(ms * this.pace);
  }

  /** A title card stays up this long in a film, whatever the pace (in a rehearsal only a moment). */
  still(ms) {
    return sleep(REHEARSE ? ms * 0.12 : ms);
  }

  /** A pause the game itself needs (an animation, a timer): never shortened. */
  hold(ms) {
    return sleep(ms);
  }

  /** Give the viewer time to finish reading the caption that is up. */
  async read() {
    const left = this.readUntil - Date.now();
    if (left > 0) await sleep(left);
  }

  /** Put a text in the caption card, and remember when: the subtitle file is made from these. */
  async caption(text, hint = null) {
    this.asked = text;
    this.shown = (await this.studio('caption', text, hint)) ?? text;
    if (!this.hidden) this.captions.push({ at: Date.now(), text: this.shown });
  }

  /** A full-screen card goes over everything (or comes off again). */
  async card(on, html) {
    await this.studio('card', on, html);
    this.hidden = on;
    this.captions.push({ at: Date.now(), text: on ? '' : this.shown });
  }

  /** Show a caption for the step that follows. `hint` is tap, drag, type or watch. */
  async say(text, hint = null, lead = 1000) {
    await this.read();
    await this.caption(text, hint);
    this.readUntil = Date.now() + readingMs(text) * this.pace;
    if (REHEARSE) {
      this.shots += 1;
      const name = `${this.chapter}-${String(this.shots).padStart(2, '0')}.png`;
      await sleep(250);
      await this.page.screenshot({ path: join(REHEARSAL, name) });
      const over = await this.page.evaluate(() => {
        const box = document.getElementById('caption');
        const style = getComputedStyle(box);
        const room = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        const used = [...box.children].filter((el) => !el.hidden).reduce((sum, el) => sum + el.offsetHeight, 0) + (document.getElementById('hint').hidden ? 0 : parseFloat(style.rowGap) || 0);
        return Math.round(used - room);
      });
      if (over > 0) this.problems.push(`caption is ${over}px too tall for its card: ${text}`);
      // a last line of a few characters looks like a mistake
      const last = await this.page.evaluate(() => {
        const p = document.getElementById('cap-text');
        const size = parseFloat(getComputedStyle(p).fontSize);
        const range = document.createRange();
        range.selectNodeContents(p);
        const rects = [...range.getClientRects()].filter((r) => r.width > 1).sort((a, b) => a.top - b.top);
        const rows = [];
        for (const r of rects) {
          const row = rows[rows.length - 1];
          if (row && r.top - row.top < size * 0.5) {
            row.left = Math.min(row.left, r.left);
            row.right = Math.max(row.right, r.right);
          } else rows.push({ top: r.top, left: r.left, right: r.right });
        }
        return rows.length > 1 ? Math.round((rows[rows.length - 1].right - rows[rows.length - 1].left) / size) : null;
      });
      if (last !== null && last <= 4) this.layout.push(`the last line is only about ${last} characters long: ${text.replace(/\n/g, '\\n')}`);
    }
    await this.wait(lead);
  }

  /**
   * Show a caption at once, without first waiting for the one before it to be read: for
   * words that belong to one measured moment ("the panel has just been redrawn").
   */
  async sayNow(text, hint = null, lead = 0) {
    this.readUntil = 0;
    await this.say(text, hint, lead);
  }

  /** Run `fn(window.__triki, arg)` inside the game. */
  game(fn, arg) {
    return this.frame.evaluate(`(${fn.toString()})(window.__triki, ${JSON.stringify(arg ?? null)})`);
  }

  // ── pointing ──

  /** Top-left corner of the game inside the page. */
  async frameOrigin() {
    const box = await this.page.locator('#game-frame').boundingBox();
    return { x: box.x, y: box.y };
  }

  /** A point of the game's stage (design units, 500 wide) in page pixels. */
  async stagePoint(sx, sy) {
    const o = await this.frameOrigin();
    const p = await this.frame.evaluate(
      ([x, y]) => {
        const ui = document.getElementById('ui');
        const rect = ui.getBoundingClientRect();
        const scale = rect.width / ui.offsetWidth;
        return { x: rect.left + x * scale, y: rect.top + y * scale };
      },
      [sx, sy],
    );
    return { x: o.x + p.x, y: o.y + p.y };
  }

  /** Where the pet is standing, in page pixels. */
  async petPoint() {
    const p = await this.game((t) => t.app.petStagePoint());
    if (!p) throw new Error('the pet is not in the house');
    return this.stagePoint(p.x, p.y);
  }

  /** Move the pointer there the way a hand would: eased, never a jump. */
  async glide(x, y, ms) {
    const from = { ...this.mouse };
    const dist = Math.hypot(x - from.x, y - from.y);
    const total = (ms ?? Math.min(820, Math.max(280, dist * 1.05))) * (REHEARSE ? 0.15 : 1);
    const start = Date.now();
    for (;;) {
      const t = Math.min(1, (Date.now() - start) / total);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      await this.page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
      if (t >= 1) break;
      await sleep(8);
    }
    this.mouse = { x, y };
  }

  /**
   * Milliseconds until the game's next save. It saves every five seconds while the house is
   * on screen, and brings the open panel up to date as it does. null before the house was entered.
   */
  msToSave() {
    return this.frame.evaluate(() => (window.__tickAt === undefined ? null : 5000 - ((performance.now() - window.__tickAt) % 5000)));
  }

  /**
   * Keep a tap clear of the game's five-second save. Until commit dd430d1 the save rebuilt
   * the open panel, and a tap that went down just before it and came up just after was lost,
   * because the button had been replaced in between. Now only what changed is replaced, so
   * that happens only when the button under the finger is itself replaced. A film is no
   * place to find out, so wait out a save that is about to happen.
   *
   * The price: no tap made with d.tap() ever lands across a save. A story about that very
   * moment has to drive the pointer itself (msToSave, pointOf, glide, page.mouse): see
   * verify/2026-12-23-tap-across-panel-redraw.mjs.
   */
  async clearOfRedraw() {
    const left = await this.msToSave();
    if (left === null) return;
    if (left < 330) await sleep(left + 110);
    else if (left > 4900) await sleep(110);
  }

  async press(after = 900, lift = false) {
    await this.wait(140);
    await this.clearOfRedraw();
    if (lift) await this.studio('liftAfterTap');
    this.downs.push(Date.now());
    await this.page.mouse.down();
    await sleep(110);
    await this.page.mouse.up();
    await this.wait(after);
  }

  /** Tap a point of the page. With `lift` the fingertip vanishes as it lets go (see studio.liftAfterTap). */
  async tapAt(x, y, after, lift = false) {
    await this.glide(x, y);
    await this.press(after, lift);
  }

  async tapStage(sx, sy, after) {
    const p = await this.stagePoint(sx, sy);
    await this.tapAt(p.x, p.y, after);
  }

  /** Centre of an element of the game, in page pixels; it is scrolled into view first. */
  async pointOf(target, { fx = 0.5, fy = 0.5 } = {}) {
    const locator = typeof target === 'string' ? this.$(target).first() : target;
    await locator.waitFor({ state: 'visible', timeout: 8000 });
    await locator.evaluate((el) => {
      const scroller = el.closest('.panel-body');
      if (!scroller) return null;
      const r = el.getBoundingClientRect();
      const view = scroller.getBoundingClientRect();
      if (r.top >= view.top + 4 && r.bottom <= view.bottom - 4) return null;
      // bring it to the middle of the list
      return window.__glideScroll(scroller, scroller.scrollTop + (r.top + r.height / 2) - (view.top + view.height / 2));
    });
    const box = await locator.boundingBox();
    if (!box) throw new Error(`cannot find the position of ${target}`);
    return { x: box.x + box.width * fx, y: box.y + box.height * fy, locator };
  }

  /** Tap an element of the game (a selector or a locator). */
  async tap(target, after, opts) {
    let p = await this.pointOf(target, opts);
    await this.glide(p.x, p.y);
    // it may have moved while the finger was on its way (a list that was still scrolling)
    for (let i = 0; i < 4; i++) {
      const again = await this.pointOf(p.locator, opts);
      if (Math.hypot(again.x - p.x, again.y - p.y) < 2) break;
      p = again;
      await this.glide(p.x, p.y, 160);
    }
    // fail loudly when something else is under the finger: a tap that lands elsewhere ruins the take
    const o = await this.frameOrigin();
    const hit = await p.locator.evaluate(
      (el, [x, y]) => {
        const top = document.elementFromPoint(x, y);
        return top ? (el === top || el.contains(top) ? '' : `<${top.tagName.toLowerCase()} class="${top.className}">`) : 'nothing';
      },
      [p.x - o.x, p.y - o.y],
    );
    if (hit) throw new Error(`${typeof target === 'string' ? target : 'the target'} is not under the finger, ${hit} is`);
    await this.press(after);
  }

  /** Tap the pet where it stands right now, then take the finger off him so his face shows. */
  async tapPet(after = 900) {
    let p = await this.petPoint();
    await this.glide(p.x, p.y);
    p = await this.petPoint(); // it may have taken a step meanwhile
    await this.page.mouse.move(p.x, p.y);
    this.mouse = p;
    await this.press(260);
    await this.glide(p.x + 96, p.y + 84, 420);
    await this.wait(after);
  }

  /** Press at the first point (page pixels), draw through the others, release. */
  async drag(points, msPerLeg = 420) {
    await this.glide(points[0].x, points[0].y);
    await this.wait(120);
    await this.page.mouse.down();
    await sleep(90);
    for (const p of points.slice(1)) await this.glide(p.x, p.y, msPerLeg);
    await sleep(90);
    await this.page.mouse.up();
  }

  /** Type into a field of the game, one character at a time. */
  async type(selector, text) {
    const field = this.$(selector);
    await this.tap(field, 350);
    await this.studio('hidePointer'); // the finger is on the keyboard now, not over the words
    await field.press('ControlOrMeta+a');
    await field.press('Backspace');
    await this.wait(300);
    await field.pressSequentially(text, { delay: REHEARSE ? 10 : 260 });
    await this.wait(500);
  }

  /** Draw outlines around elements of the game. Call with nothing to remove them. */
  async mark(...selectors) {
    const boxes = [];
    for (const s of selectors) {
      const box = await (typeof s === 'string' ? this.$(s).first() : s).boundingBox();
      if (!box) throw new Error(`cannot outline ${s}`);
      const pad = 7;
      boxes.push({ x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 });
    }
    await this.studio('mark', boxes);
  }

  /** Scroll the open panel smoothly to `top` pixels (or to its end with Infinity). */
  async scrollPanel(top, ms = 900) {
    await this.$('.panel-body').evaluate((el, to) => window.__glideScroll(el, to), top === Infinity ? 1e6 : top);
    await this.wait(ms);
  }

  // ── waiting for the game ──

  async waitFor(selector, timeout = 12000) {
    await this.$(selector).first().waitFor({ state: 'visible', timeout });
  }

  async waitGone(selector, timeout = 12000) {
    await this.$(selector).first().waitFor({ state: 'hidden', timeout });
  }

  /** Wait until `fn(window.__triki, arg)` is true inside the game. */
  async until(fn, arg, timeout = 15000) {
    const end = Date.now() + timeout;
    for (;;) {
      if (await this.game(fn, arg)) return;
      if (Date.now() > end) throw new Error(`waited too long for: ${fn.toString().slice(0, 120)}`);
      await sleep(100);
    }
  }

  /**
   * Make sure of something the viewer is being told, by asking the game itself:
   * `fn(window.__triki, arg)` has to become true within `timeout` ms, or the take fails.
   * The pictures only show what one run looked like; the checks are what the film proves.
   * They are listed when the run ends and saved beside the video. When `fn` answers with a
   * text instead of true, the text is kept with the check: the place for what was measured
   * ("163 毫秒").
   *
   * With --at a check that fails is noted and the story goes on, so that one run shows how
   * every check comes out on the old code. It answers whether the check passed.
   */
  async check(what, fn, arg, timeout = 4000) {
    const end = Date.now() + timeout;
    let answer;
    while (!(answer = await this.game(fn, arg))) {
      if (Date.now() > end) {
        if (!AT) throw new Error(`check failed: ${what}`);
        this.failed.push(what);
        log(`  ✗ ${what}`);
        return false;
      }
      await sleep(100);
    }
    const passed = typeof answer === 'string' ? `${what}（${answer}）` : what;
    this.checks.push(passed);
    if (AT) log(`  ✓ ${passed}`);
    return true;
  }

  /** Wait for a dialog with this title. */
  async dialog(title, timeout = 12000) {
    await this.frame.locator('.dialog h2', { hasText: title }).first().waitFor({ state: 'visible', timeout });
    await this.hold(350); // its pop-in animation
  }

  /** Tap a button of the open dialog (the first one, or the one with this label) and wait for it to close. */
  async closeDialog(label, after = 700) {
    const buttons = this.$('.dialog-buttons .btn');
    const button = label ? buttons.filter({ hasText: label }).first() : buttons.first();
    // Wait for this very dialog to go. Counting the dialogs on screen is not enough:
    // the game may open the next one the moment this one is gone.
    const own = await button.evaluateHandle((el) => el.closest('.backdrop'));
    await this.tap(button, 0);
    await this.frame.waitForFunction((el) => !el || !el.isConnected, own, { timeout: 5000 });
    await own.dispose();
    await this.wait(after);
  }

  // ── preparing a scene (done while the chapter card hides the phone) ──

  /** Load the game. It stops on its title screen. */
  async boot(seed = 1) {
    await this.studio('load', `${this.origin}/index.html?seed=${seed}`);
    await this.waitFor('#btn-start', 20000);
    await this.game((t, key) => {
      // A browser keeps a page silent until its first touch, so the game would miss the sound
      // of the first tap after every reload. This Chrome is started without that rule.
      t.app.sfx.unlock();
      // The game does not take a clock that was set back: a time offset below zero is read as
      // zero when the save is loaded (src/core/save.ts). A story that says "it is 10:05" needs
      // one whenever it is played later in the day than that, so put the stored offset back
      // before the game first looks at the time. Without this, a story played two hours or
      // more after its own clock met a 歡迎回來 dialog, and one played sooner ran at the real
      // time without anyone noticing.
      const stored = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (stored && typeof stored.timeOffset === 'number' && stored.timeOffset < 0) t.store.save.timeOffset = stored.timeOffset;
      // Note when the game's five-second timer fires (see msToSave). The timer calls app.tick().
      // store.tick() alone would not do: it also runs outside the timer, when an event is
      // triggered by hand for example. But entering the house starts the timer and calls
      // store.tick() right away, so the first of those marks where the timer starts.
      const tick = t.store.tick;
      t.store.tick = function (...args) {
        if (window.__tickAt === undefined) window.__tickAt = performance.now();
        return tick.apply(this, args);
      };
      const beat = t.app.tick;
      if (typeof beat !== 'function') throw new Error('app.tick() is gone: the recorder can no longer tell when the game saves');
      t.app.tick = function (...args) {
        window.__tickAt = performance.now();
        return beat.apply(this, args);
      };
    }, SAVE_KEY);
  }

  /**
   * Put the game's clock at hh:mm:ss, `day` days after the day the recording
   * started, and make the pet's own life wait: the event of the current
   * two-hour slot is marked as used (and of `skipSlots` more slots after it),
   * so nothing unplanned walks into the take.
   */
  async setClock(hh, mm, day = 0, ss = 0, skipSlots = 0) {
    await this.game(
      (t, a) => {
        const s = t.store.save;
        const want = new Date(a.base);
        want.setDate(want.getDate() + a.day);
        want.setHours(a.hh, a.mm, a.ss, 0);
        s.timeOffset = want.getTime() - Date.now();
        const now = t.store.now();
        s.lastSeen = now;
        s.lastSlot = Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 7200000) + a.skipSlots;
        t.store.persist();
      },
      { hh, mm, ss, day, skipSlots, base: this.baseDay },
    );
  }

  /**
   * Start in the house with a pet that is already adopted and past the tutorial:
   * where most short stories begin. The clock is set to hh:mm and nothing unplanned
   * happens for a while (no welcome present, no event in this two-hour slot).
   */
  async newGame({ hero = 'heart', name = '圓圓', seed = 1, hh = 10, mm = 5, coins = 0, stats = null } = {}) {
    await this.boot(seed);
    await this.setClock(hh, mm);
    await this.game(
      (t, a) => {
        t.store.save.seed = 20261223; // a fixed one, so rewards are the same on every run
        t.store.adopt(a.hero, a.name);
        t.store.setFlag('tutorialDone', true);
        t.store.save.scripted = [];
        if (a.coins) t.store.debugAddCoins(a.coins);
        if (a.stats) t.store.debugSetStats(a.stats);
        t.store.persist();
      },
      { hero, name, coins, stats },
    );
    await this.setClock(hh, mm);
    await this.enterHome(seed);
  }

  /** Reload the game and walk in from the title screen without showing it. */
  async enterHome(seed = 1) {
    await this.boot(seed);
    await this.frame.evaluate(() => document.getElementById('btn-start').click());
    await this.frame.locator('#ui[data-screen="home"]').waitFor({ timeout: 15000 });
    await this.hold(1600);
  }

  // ── keeping the game's state between runs ──

  async snapshot(id) {
    const data = await this.frame.evaluate((key) => {
      const t = window.__triki;
      t.store.persist();
      return { save: localStorage.getItem(key), now: t.store.now() };
    }, SAVE_KEY);
    const file = join(STATE, `${id}.json`);
    // A rehearsal runs faster than a film, so the numbers it leaves behind differ a little.
    // Keep what a film saved: a chapter filmed again later then still fits its neighbours.
    if (REHEARSE && existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).filmed) return;
    writeFileSync(file, JSON.stringify({ ...data, baseDay: this.baseDay, filmed: !REHEARSE }));
  }

  /** Bring back the state saved before chapter `id`, with the game's clock where it was. */
  async restore(id) {
    const file = join(STATE, `${id}.json`);
    if (!existsSync(file)) throw new Error(`no saved state for chapter "${id}": do one complete run first`);
    const data = JSON.parse(readFileSync(file, 'utf8'));
    this.baseDay = data.baseDay;
    await this.boot();
    if (!data.save) return;
    await this.frame.evaluate(
      ([text, now]) => {
        const t = window.__triki;
        const save = JSON.parse(text);
        save.timeOffset = now - Date.now();
        t.store.save = save;
        t.store.persist();
      },
      [data.save, data.now],
    );
  }
}

// ─────────── main ───────────

async function main() {
  const ffmpeg = REHEARSE ? null : findFfmpeg();
  for (const dir of [WORK, TAKES, SEGMENTS, STATE, REHEARSAL]) mkdirSync(dir, { recursive: true });
  takeLock();
  if (REHEARSE) {
    rmSync(REHEARSAL, { recursive: true, force: true });
    mkdirSync(REHEARSAL, { recursive: true });
  }

  const ids = CHAPTERS.map((c) => c.id);
  let wanted = ids;
  if (flags.join === 'true') wanted = [];
  else if (flags.only) wanted = flags.only.split(',');
  else if (flags.from) wanted = ids.slice(ids.indexOf(flags.from));
  for (const id of wanted) {
    if (LEFT_OUT.includes(id)) throw new Error(`the story leaves "${id}" out of the film for now (NOT_IN_FILM). Add --all to film every chapter.`);
    if (!ids.includes(id)) throw new Error(`unknown chapter "${id}". Chapters: ${ids.join(', ')}`);
  }
  if (LEFT_OUT.length > 0) log(`not in this film (the story's NOT_IN_FILM; --all films them too): ${LEFT_OUT.join(', ')}`);
  const partial = wanted.length < ids.length;

  const build = (flags['no-build'] !== 'true' && flags.join !== 'true') || !existsSync(join(DIST, 'index.html'));
  let builtFrom;
  if (AT) {
    if (build) {
      log(`building the game as it was at commit ${AT}…`);
      buildAt();
    }
    builtFrom = `commit ${AT}, as it was committed (--at)`;
    log(`the game in this rehearsal is built from: ${builtFrom}`);
  } else {
    const note = join(WORK, 'built-from.json');
    const now = sourceState();
    if (build) {
      log('building the game…');
      run(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'warn'], 'the build');
      writeFileSync(note, JSON.stringify(now));
    }
    const built = existsSync(note) ? JSON.parse(readFileSync(note, 'utf8')) : { text: 'unknown (an older build)', code: null };
    builtFrom = built.text;
    log(`the game in the film is built from: ${builtFrom}`);
    if (built.code !== now.code) log(`WARNING: --no-build reuses a build of other code than the folder holds now (${now.text}).\n         Run it without --no-build to film the game as it is.`);
  }

  const { server, origin } = await serve();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: flags.headed !== 'true',
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
  });
  const page = await context.newPage();
  const d = new Director(page, origin);
  await context.exposeBinding('__trikiSound', (_source, piece) => {
    d.sound.push(piece);
  });
  await context.addInitScript(`if (window.top !== window) { (${tapSound.toString()})(); window.__glideScroll = ${glideScroll.toString()}; }`);
  // The same "random" choices on every run (which card goes where, what the pet
  // says), so a chapter that is filmed again looks like it did in the rehearsal.
  await context.addInitScript(() => {
    if (window.top === window) return;
    let a = (Number(new URLSearchParams(location.search).get('seed')) || 1) * 2654435761;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });

  page.on('console', (m) => {
    if (m.type() === 'error') d.problems.push(`console: ${m.text()} (${m.location().url})`);
  });
  page.on('pageerror', (e) => d.problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) d.problems.push(`http ${r.status()}: ${r.url()}`);
  });

  await page.goto(`${origin}/__studio/studio.html`);
  await page.evaluate(() => document.fonts.ready);
  if (BADGE) await d.studio('setBadge', BADGE);
  if (SPEED !== 1) await d.studio('setSpeed', SPEED);
  await d.studio('setToc', CHAPTERS.map((c) => c.short ?? c.title));
  d.baseDay = await page.evaluate(() => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    return day.getTime();
  });

  const coverOf = (i) => ({ num: String(i + 1), title: CHAPTERS[i].title });
  const segment = (name, ext = 'mp4') => join(SEGMENTS, `${name}.${ext}`);
  const report = [];
  let failed = null;
  /** Index of the chapter that was played last. */
  let played = partial ? -2 : -1;

  /** Film (or just play) one stretch of the video: NAME.mp4, NAME.wav and NAME.json (its length and captions). */
  const take = async (name, body) => {
    const camera = REHEARSE ? null : await film(page, ffmpeg, segment(name));
    const started = Date.now();
    const checked = d.checks.length;
    d.sound = [];
    d.downs = [];
    d.captions = d.hidden ? [] : [{ at: started, text: d.shown }];
    let ok = false;
    try {
      await body();
      ok = true;
    } finally {
      if (camera) {
        const r = await camera.stop();
        if (ok) {
          await sleep(120); // sound that was still on its way
          const { wav, peak } = soundTrack(d.sound, r.zero, r.seconds);
          writeFileSync(segment(name, 'wav'), wav);
          const captions = d.captions.map((c) => ({ t: Math.max(0, (c.at - r.zero) / 1000), text: c.text }));
          writeFileSync(segment(name, 'json'), JSON.stringify({ seconds: r.seconds, captions, checks: d.checks.slice(checked), builtFrom, filmedAt: Date.now(), pace: PACE, speed: SPEED, film: FILM_OF }));
          // a check of the timing: how long after a tap its sound begins (to within one 21 ms piece)
          const lags = d.downs
            .map((down) => d.sound.find((piece) => piece.at > down - 40 && piece.at < down + 250))
            .map((piece, i) => (piece ? piece.at - d.downs[i] : null))
            .filter((lag) => lag !== null)
            .sort((a, b) => a - b);
          const lag = lags.length ? `, ${lags.length} of ${d.downs.length} taps heard, ${Math.round(lags[lags.length >> 1])} ms after the tap` : '';
          report.push(
            `${name.padEnd(12)} ${r.seconds.toFixed(1).padStart(6)} s   ${(r.pictures / r.seconds).toFixed(1).padStart(4)} pictures/s   sound: ${d.sound.length ? `${((d.sound.length * 1024) / RATE).toFixed(1)} s, peak ${peak.toFixed(2)}${lag}` : 'none'}`,
          );
        }
      } else {
        report.push(`${name.padEnd(12)} ${((Date.now() - started) / 1000).toFixed(1).padStart(6)} s (rehearsal pace)`);
      }
    }
  };

  try {
    if (!partial) await d.boot();

    // ── opening card ──
    if (!partial && OPENING_CARD) {
      await d.studio('setChapter', 0, CHAPTERS.length, CHAPTERS[0].title);
      await d.caption(CHAPTERS[0].sub ?? '');
      await d.studio('cover', true, coverOf(0));
      await d.card(true, OPENING_CARD);
      await sleep(700);
      await take('00-opening', async () => {
        await d.still(4200);
        await d.card(false);
        await d.wait(900);
      });
    }

    for (const [i, chapter] of CHAPTERS.entries()) {
      if (!wanted.includes(chapter.id)) continue;
      log(`chapter ${i + 1}/${CHAPTERS.length}: ${chapter.id}`);
      d.chapter = `${String(i + 1).padStart(2, '0')}-${chapter.id}`;
      d.shots = 0;

      // The state this chapter starts from: what the chapter before it left behind,
      // or, when that one is not played now, what an earlier run saved.
      if (played !== i - 1) await d.restore(chapter.id);
      else if (!REHEARSE || !partial) await d.snapshot(chapter.id);
      played = i;

      await d.studio('setChapter', i, CHAPTERS.length, chapter.title);
      if (d.asked !== (chapter.sub ?? '')) await d.caption(chapter.sub ?? '');
      await d.studio('cover', true, coverOf(i));
      await d.studio('mark', []);
      await d.studio('hidePointer');
      await sleep(450);
      if (REHEARSE) await page.screenshot({ path: join(REHEARSAL, `${d.chapter}-00.png`) });

      await take(d.chapter, async () => {
        const shown = Date.now();
        await chapter.setup?.(d);
        // the card stays long enough to be read, however quick the preparation was
        const left = readingMs(`${chapter.title}${chapter.sub ?? ''}`) * 0.75 * d.pace - (Date.now() - shown);
        if (left > 0) await sleep(left);
        d.readUntil = 0;
        await d.studio('cover', false);
        await d.wait(700);

        await chapter.run(d);

        await d.read();
        await d.wait(500);
        await d.studio('mark', []);
        await d.studio('hidePointer');
        const next = CHAPTERS[i + 1];
        if (next) {
          await d.studio('setChapter', i + 1, CHAPTERS.length, next.title);
          await d.caption(next.sub ?? '');
          await d.studio('cover', true, coverOf(i + 1));
        } else if (CLOSING_CARD) {
          await d.card(true, CLOSING_CARD);
        }
        await d.wait(650);
      });
    }

    // ── closing card ── (the last chapter ends by showing it, so it is filmed whenever that chapter is)
    if (CLOSING_CARD && wanted.includes(CHAPTERS.at(-1).id)) {
      await take('99-closing', async () => {
        await d.still(5200);
      });
    }
  } catch (err) {
    failed = err;
    const shot = join(TAKES, 'failure.png');
    await page.screenshot({ path: shot }).catch(() => undefined);
    console.error(`\nFAILED in ${d.chapter ?? 'the opening'}: ${err?.stack ?? err}\nscreenshot: ${shot}`);
  }

  await browser.close();
  server.close();

  log(`\n${report.join('\n')}`);
  if (d.problems.length > 0) log(`\nPROBLEMS in the browser (${d.problems.length}):\n${[...new Set(d.problems)].slice(0, 12).join('\n')}`);
  if (d.layout.length > 0) {
    log(`\ncaptions to look at (${d.layout.length}): make them a few characters shorter or longer, or put \\n where the line should break\n${d.layout.map((c) => `  ${c}`).join('\n')}`);
  }
  if (AT) {
    // not a pass or a fail: a report of what the story's checks make of the old code
    const all = d.checks.length + d.failed.length;
    log(`\nat commit ${AT}: ${d.checks.length} of ${all} checks pass, ${d.failed.length} fail`);
    for (const c of d.failed) log(`  ✗ ${c}`);
    for (const c of d.checks) log(`  ✓ ${c}`);
    if (failed) log('\nThe story could not be played to its end on that code (see FAILED above); checks after that point were not reached.');
    else if (all === 0) log('\nThis story makes no d.check(), so it cannot tell that code from any other.');
    else if (d.failed.length === 0) log('\nEvery check passes on that code too: this story cannot tell it from the code in the folder. It does not verify the change.');
    else log('\nThe checks marked ✗ are the ones that tell that code from the code in the folder. They have to be the claims the change is about.');
    log(`screenshots of every caption: ${REHEARSAL}`);
    process.exit(failed ? 1 : 0);
  }
  if (d.checks.length > 0) log(`\nchecks passed (${d.checks.length}):\n${d.checks.map((c) => `  ✓ ${c}`).join('\n')}`);
  else if (!WALKTHROUGH && !failed && flags.join !== 'true') log('\nWARNING: this story makes no d.check(). The film shows what happened once; nothing in it was verified.');
  if (failed) process.exit(1);
  if (REHEARSE) {
    log(`\nrehearsal passed. Screenshots of every caption: ${REHEARSAL}`);
    return;
  }

  // ── join the chapters, add the sound, write the subtitle file ──
  const lead = OPENING_CARD ? 1 : 0;
  const names = [...(OPENING_CARD ? ['00-opening'] : []), ...CHAPTERS.map((c, i) => `${String(i + 1).padStart(2, '0')}-${c.id}`), ...(CLOSING_CARD ? ['99-closing'] : [])];
  const missing = names.filter((n) => !['mp4', 'wav', 'json'].every((ext) => existsSync(segment(n, ext))));
  if (missing.length > 0) throw new Error(`these chapters have not been filmed yet: ${missing.join(', ')}`);

  // A take shows on screen which film it was made for: 「共 14 章」 and the list of chapters, the
  // chapter that comes next, the speed. One made for another film would contradict this one.
  const infos = new Map(names.map((n) => [n, JSON.parse(readFileSync(segment(n, 'json'), 'utf8'))]));
  const everyChapter = STORY.CHAPTERS.map((c) => c.id).join(','); // what all takes were for before a film could leave chapters out
  const other = names.filter((n) => (infos.get(n).film ?? everyChapter) !== FILM_OF || (infos.get(n).speed ?? 1) !== SPEED);
  if (other.length > 0) {
    // the opening is only filmed with the whole film; the closing card with the last chapter
    const again = [...new Set(other.map((n) => (n === '99-closing' ? CHAPTERS.at(-1).id : n.slice(3))))];
    throw new Error(
      `these were filmed for another film (other chapters in it, or another speed) and show that on screen: ${other.join(', ')}.\n${
        other.includes('00-opening') || again.length === CHAPTERS.length ? 'Film the whole film again (no --only, --from or --join).' : `Film them again: --only=${again.join(',')}`
      }`,
    );
  }

  const marks = [];
  const starts = [];
  const checks = [];
  /** The code each chapter was filmed from: more than one when chapters were filmed again later. */
  const builds = new Map();
  /** The pace each chapter was filmed at (chapters filmed before there was a choice went at 1). */
  const paces = new Map();
  let filmedAt = 0;
  let at = 0;
  for (const name of names) {
    const info = infos.get(name);
    const speed = speedOf(name);
    paces.set(info.pace ?? 1, [...(paces.get(info.pace ?? 1) ?? []), name]);
    starts.push(at);
    checks.push(...(info.checks ?? []));
    filmedAt = Math.max(filmedAt, info.filmedAt ?? statSync(segment(name)).mtimeMs);
    const from = info.builtFrom ?? 'unknown (filmed before this was noted)';
    builds.set(from, [...(builds.get(from) ?? []), name]);
    for (const c of info.captions) marks.push({ t: at + c.t / speed, text: c.text });
    at += info.seconds / speed;
  }
  const total = at;
  const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const chapterLines = CHAPTERS.map((c, i) => `${clock(starts[i + lead])}  ${i + 1}. ${c.title}`);

  // chapter marks inside the file, for players that show them
  const meta = join(TAKES, 'chapters.ffmeta');
  writeFileSync(
    meta,
    [
      ';FFMETADATA1',
      `title=${TITLE}`,
      ...CHAPTERS.flatMap((c, i) => [
        '[CHAPTER]',
        'TIMEBASE=1/1000',
        `START=${Math.round((i === 0 ? 0 : starts[i + lead]) * 1000)}`,
        `END=${Math.round((i === CHAPTERS.length - 1 ? total : starts[i + lead + 1]) * 1000)}`,
        `title=${i + 1}. ${c.title}`,
      ]),
    ].join('\n'),
  );

  // the music: as long as the film, and as loud as MUSIC_LUFS says whatever it was recorded at
  let music = null;
  let musicNote = 'none (--music=none)';
  if (MUSIC !== 'none') {
    music = join(TAKES, 'music.wav');
    if (MUSIC === 'tune') {
      const tune = musicWav(total);
      writeFileSync(music, tune.wav);
      musicNote = `the project's own tune (tools/demo-video/music.mjs), ${tune.bars} bars at ${tune.bpm.toFixed(1)} beats per minute${tune.fitted ? ', ending with the film' : ', faded out at the end'}`;
    } else {
      const fade = Math.min(3, total / 4);
      run(
        ffmpeg,
        [
          '-hide_banner', '-loglevel', 'error', '-y',
          '-stream_loop', '-1', '-i', MUSIC, '-t', total.toFixed(3), '-vn',
          '-af', `afade=t=in:d=${(fade / 2).toFixed(2)},afade=t=out:st=${(total - fade).toFixed(3)}:d=${fade.toFixed(2)}`,
          '-ar', String(RATE), '-ac', '2', music,
        ],
        'fitting the music to the film',
      );
      musicNote = `${MUSIC}, repeated or cut to the film's length`;
    }
  }
  const heard = music ? loudness(ffmpeg, music) : null;
  if (music && heard === null) {
    log('WARNING: the music could not be measured (is it silent?), so the film has none.');
    music = null;
    musicNote = 'none (the music file could not be measured)';
  }

  mkdirSync(dirname(OUT), { recursive: true });
  /** The sound part of the filter: the game's sounds as before, in both loudspeakers; the music under them; nothing over full scale. */
  const mix = (sound, bed) => {
    const effects = `${sound}volume=${SOUND_GAIN_DB}dB,alimiter=limit=0.89:level=disabled,pan=stereo|c0=c0|c1=c0[fx]`;
    return music
      ? `${effects};${bed}volume=${(MUSIC_LUFS - heard).toFixed(2)}dB[bed];[fx][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.94:level=disabled[out]`
      : `${effects};[fx]anull[out]`;
  };
  const sound = ['-c:a', 'aac', '-b:a', '160k', '-ar', String(RATE), '-ac', '2', '-metadata:s:a:0', 'language=zho', '-movflags', '+faststart', OUT];
  if (SPEED === 1) {
    // the takes as they were filmed, one after the other: the pictures are not encoded again
    const quoted = (file) => `file '${file.replaceAll("'", "'\\''")}'`;
    const pictures = join(TAKES, 'pictures.txt');
    const sounds = join(TAKES, 'sounds.txt');
    writeFileSync(pictures, names.map((n) => quoted(segment(n))).join('\n'));
    writeFileSync(sounds, names.map((n) => quoted(segment(n, 'wav'))).join('\n'));
    run(
      ffmpeg,
      [
        '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'concat', '-safe', '0', '-i', pictures,
        '-f', 'concat', '-safe', '0', '-i', sounds,
        '-i', meta,
        ...(music ? ['-i', music] : []),
        '-filter_complex', mix('[1:a]', '[3:a]'),
        '-map', '0:v', '-map', '[out]', '-map_metadata', '2', '-map_chapters', '2',
        '-c:v', 'copy',
        ...sound,
      ],
      'joining the chapters',
    );
  } else {
    // Each chapter is made faster on its way in: its pictures follow each other more closely
    // (FPS of them per second are kept), its sound is shortened without changing its pitch.
    // Each take's picture and sound are shortened together, so they stay together to the end.
    const tempo = (speed) => {
      const steps = [];
      let left = speed;
      for (; left > 2; left /= 2) steps.push('atempo=2'); // one step of more than 2 would leave sound out
      return [...steps, `atempo=${left}`].join(',');
    };
    const takes = names.map((n, i) => {
      const speed = speedOf(n);
      return `[${2 * i}:v]setpts=(PTS-STARTPTS)/${speed}[v${i}];[${2 * i + 1}:a]${speed === 1 ? 'anull' : tempo(speed)}[a${i}]`;
    });
    const joined = `${takes.join(';')};${names.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${names.length}:v=1:a=1[long][heard];[long]fps=${FPS},format=yuv420p[v]`;
    const metaAt = names.length * 2;
    run(
      ffmpeg,
      [
        '-hide_banner', '-loglevel', 'error', '-y',
        ...names.flatMap((n) => ['-i', segment(n), '-i', segment(n, 'wav')]),
        '-i', meta,
        ...(music ? ['-i', music] : []),
        '-filter_complex', `${joined};${mix('[heard]', `[${metaAt + 1}:a]`)}`,
        '-map', '[v]', '-map', '[out]', '-map_metadata', String(metaAt), '-map_chapters', String(metaAt),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-g', String(FPS * 2),
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        ...sound,
      ],
      'joining the chapters',
    );
  }

  const base = OUT.replace(/\.mp4$/, '');
  const subtitles = join(dirname(OUT), 'subtitles', `${base.slice(dirname(OUT).length + 1)}.zh-TW.srt`);
  mkdirSync(dirname(subtitles), { recursive: true });
  writeFileSync(subtitles, srt(marks, total));
  writeFileSync(`${base}.chapters.txt`, `${chapterLines.join('\n')}\n`);
  // what this film proves, for whoever is handed the video
  if (!WALKTHROUGH) {
    const day = new Date(filmedAt);
    const stamp = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')} ${String(day.getHours()).padStart(2, '0')}:${String(day.getMinutes()).padStart(2, '0')}`;
    writeFileSync(
      `${base}.checks.txt`,
      [
        TITLE,
        `filmed: ${stamp}`,
        ...(builds.size === 1
          ? [`game built from: ${[...builds.keys()][0]}`]
          : ['game built from (the chapters were not all filmed from the same code):', ...[...builds].map(([from, chapters]) => `  ${chapters.join(', ')}: ${from}`)]),
        '',
        checks.length ? `checks passed (${checks.length}):` : 'no checks: the film shows what happened once, nothing in it was verified',
        ...checks.map((c) => `  ✓ ${c}`),
        '',
      ].join('\n'),
    );
  }

  const real = duration(ffmpeg, OUT);
  log(`\n${chapterLines.join('\n')}`);
  log(`\nvideo:     ${OUT}\n           ${Math.floor(real / 60)} min ${Math.round(real % 60)} s, ${(statSync(OUT).size / 1e6).toFixed(1)} MB`);
  if (SPEED !== 1) log(`speed:     the chapters are shown ${SPEED} times as fast as they were played (the cards at both ends are not)`);
  if (LEFT_OUT.length > 0) log(`in it:     ${CHAPTERS.length} of the story's ${STORY.CHAPTERS.length} chapters; left out: ${LEFT_OUT.join(', ')}`);
  log(`music:     ${musicNote}${music ? `, at ${MUSIC_LUFS} LUFS under the game's sounds` : ''}`);
  if (paces.size > 1) log(`NOTE: the chapters were not all filmed at the same pace: ${[...paces].map(([pace, chapters]) => `${pace}: ${chapters.join(', ')}`).join('; ')}`);
  log(`subtitles: ${subtitles}`);
  log(`chapters:  ${base}.chapters.txt`);
  if (!WALKTHROUGH) log(`checks:    ${base}.checks.txt`);
  if (MAX_SECONDS && real > MAX_SECONDS) {
    const played = names.filter((n) => !CARDS.includes(n)).reduce((sum, n) => sum + infos.get(n).seconds, 0);
    const cards = total - played / SPEED;
    console.error(
      `\nTOO LONG: the film is ${real.toFixed(1)} s, and the story allows ${MAX_SECONDS} s (its MAX_SECONDS).\nThe chapters took ${played.toFixed(0)} s to play and the cards last ${cards.toFixed(0)} s: a speed of ${(played / (MAX_SECONDS - cards)).toFixed(2)} or more would fit.\nRaise the story's SPEED or lower its PACE, and film again.`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err?.stack ?? err);
  process.exit(1);
});
