// Contact sheets of a finished video: still pictures to look at, because a film
// cannot be checked by reading its file name.
//
// usage: node tools/demo-video/sheets.mjs [video] [options]     (or: npm run demo:sheets -- [video] [options])
//
//   video               default: video/triki-walkthrough.mp4. Its subtitle file is expected at
//                       subtitles/<name>.zh-TW.srt beside it, where record.mjs puts it.
//   (no option)         one picture per caption, taken just before the caption goes away (the
//                       result of the step), plus one from the middle of captions over 7 seconds.
//   --chapters=2,4      only the captions of these chapters (numbers as in <video>.chapters.txt)
//   --cues=12-20        only these captions (numbers as in the subtitle file)
//   --strip=START,SECS[,COUNT]
//                       instead: COUNT pictures (default 8) in a row, the first at START seconds,
//                       the last at START + SECS, evenly spaced. For things that are over in a
//                       moment: a toast, a cross, a hand-over between two dialogs.
//   --full              the whole 1920 x 1080 picture, not only the phone: to check the caption
//                       card, the chapter list, or when a highlight appears compared to its caption.
//
// The pictures go to .tools/work/demo-video/sheets/<video name>/ and their paths are printed,
// each with the captions it shows. Six phones (or two whole pictures) fit on one sheet.
// Pictures left there from an earlier version of the video are removed first.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const flags = Object.fromEntries(
  args
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const i = a.indexOf('=');
      return i < 0 ? [a.slice(2), 'true'] : [a.slice(2, i), a.slice(i + 1)];
    }),
);
const video = resolve(ROOT, args.find((a) => !a.startsWith('--')) ?? 'video/triki-walkthrough.mp4');
if (!existsSync(video)) {
  console.error(`there is no video at ${video}`);
  process.exit(1);
}
const name = basename(video).replace(/\.mp4$/, '');
const out = join(ROOT, '.tools/work/demo-video/sheets', name);
mkdirSync(out, { recursive: true });
// pictures of a take that has been filmed over would be read as if they showed this one
const filmed = statSync(video).mtimeMs;
const stale = readdirSync(out).filter((f) => f.endsWith('.png') && statSync(join(out, f)).mtimeMs < filmed);
for (const f of stale) rmSync(join(out, f));
if (stale.length > 0) console.log(`(removed ${stale.length} pictures of an earlier version of this video)\n`);

const ffmpeg = [process.env.FFMPEG, join(ROOT, '.tools/ffmpeg/node_modules/ffmpeg-static/ffmpeg'), 'ffmpeg']
  .filter(Boolean)
  .find((bin) => spawnSync(bin, ['-version'], { stdio: 'ignore' }).status === 0);
if (!ffmpeg) {
  console.error('ffmpeg was not found. Install it once with:\n  npm install --prefix .tools/ffmpeg ffmpeg-static');
  process.exit(1);
}
const run = (list) => {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...list], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
};

const FULL = flags.full === 'true';
/** The phone stands at the left of the picture (see studio.html). */
const PHONE = 'crop=540:1080:60:0';
const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`;
/** The picture that is on screen `t` seconds into the video. */
const grab = (t, look, file) => run(['-ss', t.toFixed(3), '-i', video, '-frames:v', '1', '-vf', look, file]);
/** Several pictures side by side. */
const row = (files, file) => run([...files.flatMap((f) => ['-i', f]), ...(files.length > 1 ? ['-filter_complex', `hstack=inputs=${files.length}`] : []), file]);

// ── a strip: pictures in quick succession ──
if (flags.strip) {
  const [start, seconds, count = 8] = flags.strip.split(',').map(Number);
  if (!(seconds > 0)) {
    console.error('--strip=START,SECONDS[,COUNT], for example --strip=508.4,2.4');
    process.exit(1);
  }
  const width = Math.floor(1920 / count / 2) * 2;
  const file = join(out, `strip-${start.toFixed(1)}.png`);
  const look = FULL ? `scale=${width}:-2` : `${PHONE},scale=${width}:-2`;
  const step = count > 1 ? seconds / (count - 1) : 0;
  const times = Array.from({ length: count }, (_, i) => start + i * step);
  const parts = times.map((t, i) => {
    const part = join(out, `.strip-${i}.png`);
    grab(t, look, part);
    return part;
  });
  row(parts, file);
  for (const part of parts) rmSync(part);
  console.log(`${file}\n   ${count} pictures, left to right, at ${times.map((t) => t.toFixed(2)).join('  ')} s (${step.toFixed(2)} s apart)`);
  process.exit(0);
}

// ── one picture per caption ──
const srt = join(dirname(video), 'subtitles', `${name}.zh-TW.srt`);
if (!existsSync(srt)) {
  console.error(`there is no subtitle file at ${srt}`);
  process.exit(1);
}
const seconds = (s) => {
  const [h, m, r] = s.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(r.replace(',', '.'));
};
// a caption: its number, a line with two times, then its text up to the next number-and-times
const STAMP = '\\d\\d:\\d\\d:\\d\\d,\\d{3}';
let cues = [...`${readFileSync(srt, 'utf8').trim()}\n`.matchAll(new RegExp(`(\\d+)\\n(${STAMP}) --> (${STAMP})\\n([\\s\\S]*?)(?=\\n+\\d+\\n${STAMP} --> |\\n*$)`, 'g'))].map((m) => ({
  n: Number(m[1]),
  a: seconds(m[2]),
  b: seconds(m[3]),
  text: m[4].split('\n').join(''),
}));

if (flags.cues) {
  const [from, to = from] = flags.cues.split('-').map(Number);
  cues = cues.filter((c) => c.n >= from && c.n <= to);
}
if (flags.chapters) {
  // the chapter marks inside the file are exact; a chapter's first caption comes up a moment before it starts
  const info = spawnSync(ffmpeg, ['-hide_banner', '-i', video], { encoding: 'utf8' }).stderr ?? '';
  const marks = [...info.matchAll(/Chapter #\d+:(\d+): start ([\d.]+), end ([\d.]+)/g)].map((m) => ({ n: Number(m[1]) + 1, a: Number(m[2]), b: Number(m[3]) }));
  const wanted = flags.chapters.split(',').map(Number);
  const ranges = marks.filter((m) => wanted.includes(m.n));
  if (ranges.length !== wanted.length) {
    console.error(`the video has chapters 1 to ${marks.length}`);
    process.exit(1);
  }
  cues = cues.filter((c) => ranges.some((r) => c.a + 1 >= r.a && c.a + 1 < r.b));
}
if (cues.length === 0) {
  console.error('no captions match');
  process.exit(1);
}

const shots = [];
for (const c of cues) {
  if (c.b - c.a > 7) shots.push({ label: `${c.n}m`, t: (c.a + c.b) / 2, text: c.text });
  shots.push({ label: String(c.n), t: Math.max(c.a, c.b - 0.3), text: c.text });
}
const look = FULL ? 'scale=960:540' : `${PHONE},scale=320:640`;
const per = FULL ? 2 : 6;
shots.forEach((s, i) => {
  s.file = join(out, `.shot-${i}.png`);
  grab(s.t, look, s.file);
});
for (let i = 0; i < shots.length; i += per) {
  const group = shots.slice(i, i + per);
  const file = join(out, `${FULL ? 'full' : 'sheet'}-${group[0].label.padStart(4, '0')}.png`);
  row(
    group.map((s) => s.file),
    file,
  );
  console.log(file);
  for (const s of group) console.log(`   ${s.label.padEnd(5)} ${clock(s.t)}  ${s.text}`);
}
for (const s of shots) rmSync(s.file);
console.log(`\n${shots.length} pictures of ${cues.length} captions (a label ending in m is the middle of a long caption)`);
