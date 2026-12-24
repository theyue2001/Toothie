// The background music of the films: a light tune for ukulele, marimba, glockenspiel, bass and
// a little percussion. It was written for this project and is played by this file: every sound
// is calculated here, no recording and no sample is used. So there is nothing to license, and
// the tune can be made exactly as long as the film it goes under: it ends on its last chord
// when the film ends.
//
// usage, to listen to it on its own:
//   node tools/demo-video/music.mjs [--seconds=90] [--out=video/music-preview.wav]
//
// record.mjs calls renderMusic(seconds) when it joins a film (see --music there).
//
// How the tune is built: an introduction of four bars, then sections of eight bars in the
// order of FORM, again and again, then an ending of four bars. Every time FORM starts over,
// the key goes up a tone or comes back down, and other instruments take the melody, so that
// ten minutes of it do not sound like the same two minutes five times. The tempo is bent a
// little (a few percent at most) so that a whole number of bars fills the film.
//
// To change the tune: the notes are in TUNE (written in C major, eight eighth notes to the
// bar), the order of the sections in FORM, who plays what in arrange(), the loudness of each
// instrument in LEVEL.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Samples per second. */
export const RATE = 48000;
/** Beats per minute the tune is written for. */
const TEMPO = 116;
/** Where the second eighth note of a beat falls: 0.5 is straight, more is a bounce. */
const SWING = 0.57;
/** Seconds of silence before the first note. */
const LEAD = 0.3;

// ─────────── the tune ───────────

/** Ukulele chords: the notes of the four strings (G C E A, low G string tuned high), and the bass note. */
const CHORDS = {
  C: { uke: ['G4', 'C4', 'E4', 'C5'], bass: 'C3' },
  G: { uke: ['G4', 'D4', 'G4', 'B4'], bass: 'G2' },
  Am: { uke: ['A4', 'C4', 'E4', 'A4'], bass: 'A2' },
  F: { uke: ['A4', 'C4', 'F4', 'A4'], bass: 'F2' },
  Em: { uke: ['G4', 'E4', 'G4', 'B4'], bass: 'E2' },
  G7: { uke: ['G4', 'D4', 'F4', 'B4'], bass: 'G2' },
  // the two chords that lead into the other key (a tone up, a tone down)
  A7: { uke: ['G4', 'C#4', 'E4', 'A4'], bass: 'A2' },
  F7: { uke: ['A4', 'Eb4', 'F4', 'A4'], bass: 'F2' },
};

/**
 * Each section: its chords bar by bar ("F G" is two chords in one bar), and the notes of the
 * melody (`lead`) and of the glockenspiel (`bells`): eight eighth notes to the bar, a dot
 * where nothing new is struck.
 */
const TUNE = {
  intro: { chords: 'C | G | Am | F G' },
  A1: {
    chords: 'C | G | Am | F | C | G | Am | F G',
    lead: [
      'E5 G5 . E5 G5 . C6 .',
      'B5 . G5 . D5 . . .',
      'C5 E5 . C5 E5 . A5 .',
      'A5 . F5 . C5 . . .',
      'E5 G5 . E5 G5 . C6 .',
      'D6 . B5 . G5 . . .',
      'A5 . G5 E5 . C5 D5 .',
      'F5 . E5 . D5 . . .',
    ],
  },
  A2: {
    chords: 'C | G | Am | F | C | G | F G | C',
    lead: [
      'G5 . E5 . C5 . E5 .',
      'D5 . . D5 E5 D5 B4 .',
      'C5 . E5 . A5 . G5 .',
      'F5 . . G5 A5 . . .',
      'G5 . E5 . C5 . E5 .',
      'D5 . . D5 E5 D5 G5 .',
      'A5 . F5 . D5 . B4 .',
      'C5 . . . . . . .',
    ],
    bells: ['', '', '', '', '', '', '', '. . E6 . G6 . C7 .'],
  },
  B: {
    chords: 'F | G | Em | Am | F | G | C | C G',
    lead: [
      'A5 . . G5 F5 . A5 .',
      'B5 . . A5 G5 . . .',
      'G5 . . E5 G5 . B5 .',
      'A5 . . . E5 . . .',
      'A5 . . G5 F5 . A5 .',
      'B5 . . A5 G5 . D6 .',
      'C6 . . G5 E5 . G5 .',
      'C6 . . . . . . .',
    ],
  },
  // the ukulele on its own, with a few bells: a rest from the melody
  Av: {
    chords: 'C | G | Am | F | C | G | Am | F G',
    bells: ['', '', '', '. . . . A5 C6 F6 .', '', '', '', '. . . . B5 D6 G6 .'],
  },
  // the quiet part: picked strings and bells, no drums
  C: {
    chords: 'Am | F | C | G | Am | F | G | G7',
    picked: true,
    lead: ['', '', '', '', '', '', '', '. . . . . D5 E5 G5'],
    bells: ['E6 . . . C6 . . .', 'F6 . . . A6 . . .', 'G6 . . . E6 . . .', 'D6 . . . . . . .', 'E6 . . . C6 . . .', 'F6 . . . A6 . . .', 'G6 . . . . . . .', ''],
  },
  outro: {
    chords: 'F | G | C | C',
    lead: ['A5 . G5 . F5 . A5 .', 'G5 . A5 . B5 . D6 .', 'C6 . . . . . . .', ''],
    bells: ['', '', 'C6 E6 G6 C7 . . . .', ''],
  },
};

/** The order of the sections; it starts over when it has been played through. */
const FORM = ['A1', 'A2', 'B', 'Av', 'C', 'B', 'A2'];

/** How loud each instrument is in the mix. */
const LEVEL = { uke: 0.54, lead: 0.26, bells: 0.16, bass: 0.2, kick: 0.36, snap: 0.6, shaker: 0.08 };

// ─────────── small tools ───────────

/** Numbers between 0 and 1 that are the same on every run. */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'A4' -> 69 (the number of the key on a piano keyboard, as MIDI counts them). */
function key(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`"${name}" is not a note`);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hertz = (k) => 440 * 2 ** ((k - 69) / 12);

/** A filter with two poles and two zeros, run over `buf` in place. `kind`: peak, band, high or low. */
function filter(buf, kind, freq, q, gainDb = 0) {
  const w = (2 * Math.PI * freq) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  let b0, b1, b2, a0, a1, a2;
  if (kind === 'peak') {
    const A = 10 ** (gainDb / 40);
    [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
  } else if (kind === 'band') {
    [b0, b1, b2, a0, a1, a2] = [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha];
  } else if (kind === 'high') {
    [b0, b1, b2, a0, a1, a2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  } else {
    [b0, b1, b2, a0, a1, a2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  }
  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

// ─────────── the instruments: each gives the sound of one note ───────────

/**
 * A plucked nylon string (Karplus and Strong's method): one period of noise goes round a
 * delay line as long as the note's period and loses a little of its brightness on every
 * round, the way a string does. `seconds` is how long the string is left to ring.
 */
function pluck(freq, seconds, vel, rand) {
  const damp = 0.3; // how fast the high partials die: nylon, not steel
  const period = RATE / freq;
  // the round trip has to take exactly one period: the delay line, a fraction of a sample in
  // an all-pass filter, and what the damping filter itself delays
  const target = period - damp / (1 - damp);
  const size = Math.floor(target - 0.1);
  const part = target - size;
  const c = (1 - part) / (1 + part);
  const ring = 2.4 * (262 / freq) ** 0.4; // seconds until the note has faded; high strings are shorter
  const gain = 10 ** (-3 / (freq * ring));

  // the pluck: softened noise, without what a finger a fifth of the way along the string cannot excite
  const noise = new Float32Array(size);
  const soft = 0.78 - 0.34 * vel; // a harder stroke is brighter
  let low = 0;
  for (let i = 0; i < size; i++) {
    low = (1 - soft) * (rand() * 2 - 1) + soft * low;
    noise[i] = low;
  }
  const line = new Float32Array(size);
  const finger = Math.max(1, Math.round(size * 0.21));
  let power = 0;
  for (let i = 0; i < size; i++) {
    line[i] = noise[i] - noise[(i - finger + size) % size];
    power += line[i] * line[i];
  }
  const scale = (0.3 * vel) / Math.sqrt(power / size || 1);
  for (let i = 0; i < size; i++) line[i] *= scale;

  const n = Math.floor(seconds * RATE);
  const out = new Float32Array(n);
  let at = 0;
  let x1 = 0;
  let y1 = 0;
  low = 0;
  for (let i = 0; i < n; i++) {
    const x = line[at];
    const y = c * x + x1 - c * y1;
    x1 = x;
    y1 = y;
    low = (1 - damp) * y + damp * low;
    line[at] = gain * low;
    at = at + 1 === size ? 0 : at + 1;
    out[i] = x;
  }
  // the small wooden body
  filter(out, 'peak', 390, 1.3, 4);
  filter(out, 'peak', 1150, 1.6, 2.5);
  // the finger that stops the string
  const stop = Math.min(n, Math.round(0.008 * RATE));
  for (let i = 0; i < stop; i++) out[n - 1 - i] *= i / stop;
  return out;
}

/** Sine waves that die away: `partials` is a list of [times the note's frequency, loudness, seconds to fade to a third]. */
function struck(freq, partials, attack, rand, thump = 0) {
  const longest = Math.max(...partials.map((p) => p[2]));
  const n = Math.floor(Math.min(3.2, longest * 7) * RATE);
  const out = new Float32Array(n);
  for (const [ratio, amp, tau] of partials) {
    const f = freq * ratio;
    if (f > RATE * 0.45) continue;
    const w = (2 * Math.PI * f) / RATE;
    const fall = Math.exp(-1 / (tau * RATE));
    let level = amp;
    for (let i = 0; i < n; i++) {
      out[i] += Math.sin(w * i) * level;
      level *= fall;
    }
  }
  const rise = Math.round(attack * RATE);
  for (let i = 0; i < rise && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
  // the mallet touching the bar
  if (thump > 0) {
    let low = 0;
    const len = Math.round(0.012 * RATE);
    for (let i = 0; i < len && i < n; i++) {
      low = 0.25 * (rand() * 2 - 1) + 0.75 * low;
      out[i] += low * thump * (1 - i / len) ** 2;
    }
  }
  return out;
}

/** A marimba bar under a soft mallet: the note, a quiet one two octaves above it, and a click of wood. */
function marimba(freq, vel, rand) {
  const tau = 0.36 * (523 / freq) ** 0.55;
  return struck(
    freq,
    [
      [1, vel, tau],
      [4, 0.26 * vel * vel, tau * 0.2],
      [9.6, 0.06 * vel * vel, tau * 0.07],
    ],
    0.003,
    rand,
    0.12 * vel,
  );
}

/** A glockenspiel bar: the partials of a free metal bar, which are not whole multiples of the note. */
function glockenspiel(freq, vel, rand) {
  const tau = 0.62 * (1568 / freq) ** 0.4;
  return struck(
    freq,
    [
      [1, vel, tau],
      [2.756, 0.32 * vel, tau * 0.42],
      [5.404, 0.15 * vel, tau * 0.2],
      [8.933, 0.05 * vel, tau * 0.09],
    ],
    0.0012,
    rand,
  );
}

/** A soft plucked bass. Small loudspeakers cannot play the note itself, so its overtones are in it too. */
function bassNote(freq, seconds, vel) {
  const n = Math.floor((seconds + 0.06) * RATE);
  const out = new Float32Array(n);
  const w = (2 * Math.PI * freq) / RATE;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    out[i] = vel * (Math.sin(w * i) * Math.exp(-t / 0.6) + 0.5 * Math.sin(2 * w * i) * Math.exp(-t / 0.38) + 0.22 * Math.sin(3 * w * i) * Math.exp(-t / 0.22) + 0.08 * Math.sin(4 * w * i) * Math.exp(-t / 0.12));
  }
  const rise = Math.round(0.007 * RATE);
  for (let i = 0; i < rise && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
  const fall = Math.round(0.06 * RATE);
  for (let i = 0; i < fall && i < n; i++) out[n - 1 - i] *= i / fall;
  return out;
}

/** A soft bass drum: a low tone that drops as it fades. */
function kick(vel) {
  const n = Math.floor(0.4 * RATE);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    phase += (2 * Math.PI * (47 + 78 * Math.exp(-t / 0.028))) / RATE;
    out[i] = vel * Math.sin(phase) * Math.exp(-t / 0.12) * Math.min(1, t / 0.002);
  }
  return out;
}

/** A finger snap: two short bursts of noise, narrowed to where a snap sounds. */
function snap(vel, rand) {
  const n = Math.floor(0.18 * RATE);
  const out = new Float32Array(n);
  const second = Math.round(0.011 * RATE);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const first = 0.45 * Math.exp(-t / 0.004);
    const main = i >= second ? Math.exp(-(t - 0.011) / 0.024) : 0;
    out[i] = vel * (rand() * 2 - 1) * (first + main);
  }
  filter(out, 'band', 2300, 1.8);
  filter(out, 'high', 900, 0.7);
  return out;
}

/** One stroke of a shaker: hiss that swells and falls. */
function shaker(vel, rand) {
  const n = Math.floor(0.15 * RATE);
  const out = new Float32Array(n);
  const rise = 0.011 * RATE;
  for (let i = 0; i < n; i++) {
    const env = i < rise ? 0.5 - 0.5 * Math.cos((Math.PI * i) / rise) : Math.exp(-(i - rise) / (0.03 * RATE));
    out[i] = vel * (rand() * 2 - 1) * env;
  }
  filter(out, 'high', 6200, 0.8);
  return out;
}

// ─────────── the mix ───────────

class Mix {
  constructor(seconds) {
    this.n = Math.ceil(seconds * RATE);
    this.left = new Float32Array(this.n);
    this.right = new Float32Array(this.n);
    /** What goes into the room (the reverberation). */
    this.room = new Float32Array(this.n);
    /** How much each instrument put in, to compare their loudness. */
    this.energy = {};
  }

  /** Add one note. `pan`: -1 left … 1 right. `wet`: how much of it is also heard from the room. */
  add(name, buf, at, pan = 0, wet = 0) {
    const gain = LEVEL[name];
    const angle = ((pan + 1) * Math.PI) / 4;
    const l = gain * Math.cos(angle) * Math.SQRT2;
    const r = gain * Math.sin(angle) * Math.SQRT2;
    const start = Math.round(at * RATE);
    const from = Math.max(0, -start);
    const to = Math.min(buf.length, this.n - start);
    let sum = 0;
    for (let i = from; i < to; i++) {
      const v = buf[i];
      this.left[start + i] += v * l;
      this.right[start + i] += v * r;
      this.room[start + i] += v * gain * wet;
      sum += v * v;
    }
    this.energy[name] = (this.energy[name] ?? 0) + sum * gain * gain;
  }

  /**
   * A small room around the instruments (the "Freeverb" layout: eight echoes side by side
   * that feed themselves, then four that smear them). Left and right get slightly different
   * rooms, which is what makes it sound wide.
   */
  reverberate() {
    const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
    const passes = [556, 441, 341, 225];
    const feedback = 0.8;
    const damp = 0.32;
    const wet = new Float32Array(this.n);
    for (const [channel, spread] of [
      [this.left, 0],
      [this.right, 23],
    ]) {
      wet.fill(0);
      for (const length of combs) {
        const size = Math.round(((length + spread) * RATE) / 44100);
        const line = new Float32Array(size);
        let at = 0;
        let low = 0;
        for (let i = 0; i < this.n; i++) {
          const out = line[at];
          low = out * (1 - damp) + low * damp;
          line[at] = this.room[i] * 0.2 + low * feedback;
          at = at + 1 === size ? 0 : at + 1;
          wet[i] += out;
        }
      }
      for (const length of passes) {
        const size = Math.round(((length + spread) * RATE) / 44100);
        const line = new Float32Array(size);
        let at = 0;
        for (let i = 0; i < this.n; i++) {
          const held = line[at];
          const out = held - wet[i];
          line[at] = wet[i] + held * 0.5;
          at = at + 1 === size ? 0 : at + 1;
          wet[i] = out;
        }
      }
      for (let i = 0; i < this.n; i++) channel[i] += wet[i];
    }
  }
}

// ─────────── the arrangement ───────────

const tokens = (bar) => (bar ? bar.trim().split(/\s+/) : []);

/**
 * Write the tune out as notes, each with the moment it is played.
 * Returns what to play and when; nothing is sounded yet.
 */
function arrange(seconds) {
  const rand = random(20261224);
  const space = seconds - LEAD;
  const written = 240 / TEMPO; // seconds a bar takes at the written tempo

  // how many bars: the introduction, the ending, sections of eight bars, and perhaps four bars more
  let plan = null;
  for (let sections = 0; sections * 8 * written < space + 60; sections++) {
    for (const extra of [0, 1]) {
      const bars = 8 + sections * 8 + extra * 4;
      const bpm = (240 * bars) / space;
      if (!plan || Math.abs(bpm - TEMPO) < Math.abs(plan.bpm - TEMPO)) plan = { bars, sections, extra, bpm };
    }
  }
  // a film too short for that: play at the written tempo and fade out where the film ends
  const fitted = plan.bpm > TEMPO * 0.93 && plan.bpm < TEMPO * 1.08;
  if (!fitted) plan = { bars: Math.ceil(space / written) + 1, sections: Math.ceil(space / written / 8) + 1, extra: 0, bpm: TEMPO };
  const bar = 240 / plan.bpm;

  /** [section name, the key it is played in (half tones above C), how full it sounds, who plays the melody, the chord that ends it] */
  const order = [{ name: 'intro', up: 0, bars: 4 }];
  for (let i = 0; i < plan.sections; i++) {
    const round = Math.floor(i / FORM.length);
    const place = i % FORM.length;
    const up = round % 2 ? 2 : 0;
    // the last section of a round leads into the key of the next one
    const turn = place === FORM.length - 1 && i + 1 < plan.sections ? (up === 0 ? 'A7' : 'F7') : null;
    order.push({ name: FORM[place], up, bars: 8, round, place, turn });
  }
  const last = order[order.length - 1];
  if (plan.extra) order.push({ name: 'Av', up: last.up, bars: 4, round: last.round ?? 0, place: 3 });
  if (fitted) order.push({ name: 'outro', up: last.up, bars: 4 });

  /** Notes per ukulele string (a string sounds one note at a time), and all other notes. */
  const strings = [[], [], [], []];
  const notes = [];
  const when = (barNo, slot) => LEAD + (barNo + (Math.floor(slot / 2) + (slot % 2 ? SWING : 0)) / 4) * bar;
  const loose = (ms) => (rand() - 0.5) * 2 * ms * 0.001;

  const strum = (time, chord, up, down, vel, spread) => {
    const hit = down ? [0, 1, 2, 3] : [3, 2, 1];
    hit.forEach((s, i) => {
      strings[s].push({ t: time + (i - (hit.length - 1) / 2) * spread + loose(2), k: key(chord.uke[s]) + up, vel: vel * (0.88 + 0.24 * rand()) });
    });
  };

  let barNo = 0;
  for (const part of order) {
    const tune = TUNE[part.name];
    const chords = tune.chords.split('|').map((c) => c.trim().split(/\s+/));
    const first = part.round === 0;
    // how full the section sounds: 0 shaker only, 1 with the bass drum, 2 with finger snaps too
    const drums = part.name === 'intro' || part.name === 'outro' ? 0 : tune.picked ? 0 : part.name === 'Av' ? 1 : part.name === 'A1' ? (first ? 0 : 1) : 2;
    // who plays the melody: the marimba, or the marimba with the glockenspiel an octave above
    const doubled = part.name === 'B' ? part.place === 2 || part.round % 2 === 1 : part.name === 'A1' ? part.round % 2 === 1 : part.name === 'A2' ? part.place === 6 : false;

    for (let b = 0; b < part.bars; b++, barNo++) {
      const names = b === part.bars - 1 && part.turn ? [chords[b][0], part.turn] : chords[b];
      const pair = names.map((name) => CHORDS[name]);
      const chordAt = (slot) => pair[pair.length > 1 && slot >= 4 ? 1 : 0];
      const ending = part.name === 'outro' && b >= 2;
      const opening = part.name === 'intro';

      // ── ukulele ──
      if (ending) {
        if (b === 2) strum(when(barNo, 0), pair[0], part.up, true, 1, 0.03);
      } else if (tune.picked) {
        [1, 2, 3, 2, 0, 2, 3, 2].forEach((s, slot) => {
          strings[s].push({ t: when(barNo, slot) + loose(4), k: key(chordAt(slot).uke[s]) + part.up, vel: (slot % 4 === 0 ? 1 : 0.8) * (0.9 + 0.2 * rand()) });
        });
      } else {
        // down, down-up, up-down-up; a bar with two chords, or the last bar of a phrase, is strummed through
        const busy = pair.length > 1 || (b % 4 === 3 && !opening);
        const pattern = busy
          ? [[0, 1, 1], [2, 1, 0.78], [3, 0, 0.5], [4, 1, 0.86], [5, 0, 0.46], [6, 1, 0.78], [7, 0, 0.52]]
          : [[0, 1, 1], [2, 1, 0.78], [3, 0, 0.5], [5, 0, 0.56], [6, 1, 0.8], [7, 0, 0.5]];
        for (const [slot, down, vel] of pattern) strum(when(barNo, slot) + loose(3), chordAt(slot), part.up, !!down, vel, down ? (slot === 0 ? 0.013 : 0.01) : 0.008);
      }

      // ── bass ──
      if (!(ending && b === 3)) {
        const root = (slot) => key(chordAt(slot).bass) + part.up;
        const fifth = (k) => (k <= key('A2') + 2 ? k + 7 : k - 5);
        if (ending || tune.picked) notes.push({ what: 'bass', t: when(barNo, 0), k: root(0), len: bar * 0.9, vel: 0.9 });
        else if (pair.length > 1) {
          notes.push({ what: 'bass', t: when(barNo, 0), k: root(0), len: bar * 0.42, vel: 1 });
          notes.push({ what: 'bass', t: when(barNo, 4), k: root(4), len: bar * 0.42, vel: 0.95 });
        } else {
          notes.push({ what: 'bass', t: when(barNo, 0), k: root(0), len: bar * 0.34, vel: 1 });
          notes.push({ what: 'bass', t: when(barNo, 3) + loose(3), k: root(0), len: bar * 0.1, vel: 0.5 });
          notes.push({ what: 'bass', t: when(barNo, 4), k: fifth(root(0)), len: bar * 0.3, vel: 0.85 });
          if (b % 2 === 1) notes.push({ what: 'bass', t: when(barNo, 7) + loose(3), k: root(0), len: bar * 0.1, vel: 0.55 });
        }
      }

      // ── melody and bells ──
      tokens(tune.lead?.[b]).forEach((name, slot) => {
        if (name === '.') return;
        const vel = (slot % 4 === 0 ? 1 : slot % 2 === 0 ? 0.86 : 0.74) * (0.92 + 0.16 * rand());
        const t = when(barNo, slot) + loose(4);
        notes.push({ what: 'lead', t, k: key(name) + part.up, vel });
        if (doubled) notes.push({ what: 'bells', t: t + 0.004, k: key(name) + part.up + 12, vel: vel * 0.6 });
      });
      tokens(tune.bells?.[b]).forEach((name, slot) => {
        if (name === '.') return;
        notes.push({ what: 'bells', t: when(barNo, slot) + loose(4), k: key(name) + part.up, vel: (slot % 4 === 0 ? 1 : 0.8) * (0.9 + 0.2 * rand()) });
      });

      // ── percussion ──
      if (ending) {
        if (b === 2) notes.push({ what: 'kick', t: when(barNo, 0), vel: 0.8 });
        continue;
      }
      const hush = drums === 0 ? 0.7 : 1;
      for (let slot = 0; slot < 8; slot++) notes.push({ what: 'shaker', t: when(barNo, slot) + loose(5), vel: (slot % 2 ? 1 : 0.58) * hush * (0.85 + 0.3 * rand()) });
      if (drums >= 1) {
        notes.push({ what: 'kick', t: when(barNo, 0), vel: 1 });
        notes.push({ what: 'kick', t: when(barNo, 4), vel: 0.82 });
      }
      if (drums >= 2) {
        notes.push({ what: 'snap', t: when(barNo, 2) + loose(4), vel: 0.9 + 0.2 * rand() });
        notes.push({ what: 'snap', t: when(barNo, 6) + loose(4), vel: 0.9 + 0.2 * rand() });
      }
    }
  }

  return { strings, notes, bpm: plan.bpm, bars: barNo, fitted, order: order.map((p) => `${p.name}${p.up ? '↑' : ''}`) };
}

// ─────────── playing it ───────────

/**
 * The tune, `seconds` long.
 * Returns { left, right } (samples between -1 and 1, RATE of them per second) and a few facts about it.
 */
export function renderMusic(seconds) {
  const score = arrange(seconds);
  const rand = random(7);
  const mix = new Mix(seconds);

  // ukulele: a string rings until it is plucked again
  score.strings.forEach((list, s) => {
    list.sort((a, b) => a.t - b.t);
    list.forEach((note, i) => {
      const next = list[i + 1]?.t ?? Infinity;
      const ring = Math.min(next - note.t + 0.004, i === list.length - 1 ? 4.5 : 2.6);
      if (ring < 0.02) return;
      mix.add('uke', pluck(hertz(note.k), ring, Math.min(1, note.vel), rand), note.t, -0.32 + s * 0.08, 0.16);
    });
  });

  for (const note of score.notes) {
    if (note.what === 'lead') mix.add('lead', marimba(hertz(note.k), Math.min(1, note.vel), rand), note.t, 0.22, 0.3);
    else if (note.what === 'bells') mix.add('bells', glockenspiel(hertz(note.k), Math.min(1, note.vel), rand), note.t, note.k % 2 ? 0.42 : -0.1, 0.42);
    else if (note.what === 'bass') mix.add('bass', bassNote(hertz(note.k), note.len, note.vel), note.t, 0, 0);
    else if (note.what === 'kick') mix.add('kick', kick(note.vel), note.t, 0, 0);
    else if (note.what === 'snap') mix.add('snap', snap(note.vel, rand), note.t, -0.25, 0.3);
    else if (note.what === 'shaker') mix.add('shaker', shaker(note.vel, rand), note.t, 0.38, 0.1);
  }
  mix.reverberate();

  // the same loudness whatever the length, peaks rounded off, and a clean end
  const { left, right, n } = mix;
  for (const channel of [left, right]) filter(channel, 'high', 38, 0.7);
  let power = 0;
  for (let i = 0; i < n; i++) power += left[i] * left[i] + right[i] * right[i];
  const level = 0.1 / Math.sqrt(power / (2 * n) || 1);
  const round = (v) => {
    const a = Math.abs(v);
    return a <= 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  };
  const out = Math.round((score.fitted ? 0.5 : 2.8) * RATE);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const fade = Math.min(1, i / (0.02 * RATE), (n - 1 - i) / out);
    left[i] = round(left[i] * level) * fade;
    right[i] = round(right[i] * level) * fade;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }

  const total = Object.values(mix.energy).reduce((a, b) => a + b, 0);
  const balance = Object.fromEntries(Object.entries(mix.energy).map(([name, e]) => [name, Math.round(10 * Math.log10(e / total) * 10) / 10]));
  return { left, right, seconds: n / RATE, bpm: score.bpm, bars: score.bars, fitted: score.fitted, order: score.order, peak, balance };
}

/** The tune as a WAV file (16 bits, two channels). */
export function musicWav(seconds) {
  const music = renderMusic(seconds);
  const n = music.left.length;
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 4, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(2, 22); // two channels
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, music.left[i])) * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, music.right[i])) * 32767), 46 + i * 4);
  }
  return { wav, ...music, left: undefined, right: undefined };
}

// ─────────── on its own: write the tune to a file to listen to ───────────

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const flags = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const i = a.indexOf('=');
      return i < 0 ? [a.replace(/^--/, ''), 'true'] : [a.slice(2, i), a.slice(i + 1)];
    }),
  );
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const file = resolve(root, flags.out ?? 'video/music-preview.wav');
  const started = Date.now();
  const music = musicWav(Number(flags.seconds ?? 90));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, music.wav);
  console.log(`${file}\n  ${music.seconds.toFixed(1)} s, ${music.bars} bars at ${music.bpm.toFixed(1)} beats per minute${music.fitted ? ', ends on its last chord' : ', fades out (too short to fit an ending)'}`);
  console.log(`  sections: ${music.order.join(' ')}`);
  console.log(`  peak ${music.peak.toFixed(2)}; share of each instrument in dB: ${JSON.stringify(music.balance)}`);
  console.log(`  made in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
