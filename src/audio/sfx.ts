/**
 * Sound effects made with the Web Audio API: a few short tones each, so the
 * game ships no audio files (nothing to license, nothing to download).
 * They are placeholders that can be swapped for recorded sounds later by
 * changing `play`.
 */

export type SfxName =
  | 'tap'
  | 'open'
  | 'close'
  | 'pet'
  | 'grumble'
  | 'coin'
  | 'success'
  | 'levelup'
  | 'error'
  | 'chew'
  | 'scrub'
  | 'sparkle'
  | 'flip'
  | 'match'
  | 'wrong'
  | 'event'
  | 'hop';

type Wave = OscillatorType;

interface Note {
  /** Start, seconds after the sound begins. */
  at: number;
  /** Frequency in Hz, and optionally where it slides to. */
  f: number;
  to?: number;
  dur: number;
  vol: number;
  wave?: Wave;
}

const SOUNDS: Record<SfxName, Note[]> = {
  tap: [{ at: 0, f: 620, to: 780, dur: 0.07, vol: 0.18, wave: 'sine' }],
  open: [
    { at: 0, f: 520, dur: 0.07, vol: 0.14, wave: 'sine' },
    { at: 0.06, f: 780, dur: 0.1, vol: 0.14, wave: 'sine' },
  ],
  close: [
    { at: 0, f: 700, dur: 0.06, vol: 0.12, wave: 'sine' },
    { at: 0.05, f: 480, dur: 0.1, vol: 0.12, wave: 'sine' },
  ],
  pet: [
    { at: 0, f: 880, to: 1320, dur: 0.12, vol: 0.16, wave: 'sine' },
    { at: 0.1, f: 1320, to: 1760, dur: 0.14, vol: 0.12, wave: 'sine' },
  ],
  grumble: [
    { at: 0, f: 190, to: 140, dur: 0.16, vol: 0.2, wave: 'square' },
    { at: 0.17, f: 170, to: 120, dur: 0.2, vol: 0.2, wave: 'square' },
  ],
  coin: [
    { at: 0, f: 1180, dur: 0.07, vol: 0.14, wave: 'triangle' },
    { at: 0.07, f: 1570, dur: 0.18, vol: 0.14, wave: 'triangle' },
  ],
  success: [
    { at: 0, f: 660, dur: 0.11, vol: 0.16, wave: 'triangle' },
    { at: 0.11, f: 830, dur: 0.11, vol: 0.16, wave: 'triangle' },
    { at: 0.22, f: 990, dur: 0.11, vol: 0.16, wave: 'triangle' },
    { at: 0.33, f: 1320, dur: 0.3, vol: 0.16, wave: 'triangle' },
  ],
  levelup: [
    { at: 0, f: 523, dur: 0.1, vol: 0.16, wave: 'triangle' },
    { at: 0.1, f: 659, dur: 0.1, vol: 0.16, wave: 'triangle' },
    { at: 0.2, f: 784, dur: 0.1, vol: 0.16, wave: 'triangle' },
    { at: 0.3, f: 1047, dur: 0.14, vol: 0.16, wave: 'triangle' },
    { at: 0.46, f: 1319, dur: 0.36, vol: 0.16, wave: 'triangle' },
  ],
  error: [
    { at: 0, f: 300, dur: 0.1, vol: 0.14, wave: 'triangle' },
    { at: 0.11, f: 240, dur: 0.16, vol: 0.14, wave: 'triangle' },
  ],
  chew: [
    { at: 0, f: 260, to: 180, dur: 0.07, vol: 0.2, wave: 'triangle' },
    { at: 0.17, f: 280, to: 190, dur: 0.07, vol: 0.2, wave: 'triangle' },
    { at: 0.34, f: 250, to: 170, dur: 0.07, vol: 0.2, wave: 'triangle' },
  ],
  scrub: [{ at: 0, f: 1900, to: 2600, dur: 0.06, vol: 0.035, wave: 'sawtooth' }],
  sparkle: [
    { at: 0, f: 1760, dur: 0.06, vol: 0.09, wave: 'sine' },
    { at: 0.06, f: 2350, dur: 0.06, vol: 0.09, wave: 'sine' },
    { at: 0.12, f: 2800, dur: 0.14, vol: 0.09, wave: 'sine' },
  ],
  flip: [{ at: 0, f: 440, to: 660, dur: 0.07, vol: 0.14, wave: 'triangle' }],
  match: [
    { at: 0, f: 784, dur: 0.09, vol: 0.15, wave: 'triangle' },
    { at: 0.09, f: 1175, dur: 0.2, vol: 0.15, wave: 'triangle' },
  ],
  wrong: [{ at: 0, f: 330, to: 250, dur: 0.16, vol: 0.12, wave: 'sine' }],
  event: [
    { at: 0, f: 988, dur: 0.12, vol: 0.14, wave: 'sine' },
    { at: 0.14, f: 1319, dur: 0.26, vol: 0.14, wave: 'sine' },
  ],
  hop: [{ at: 0, f: 300, to: 420, dur: 0.05, vol: 0.05, wave: 'sine' }],
};

export class Sfx {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastPlayed: Partial<Record<SfxName, number>> = {};

  /** Browsers only allow sound after a touch or click: call this from one. */
  unlock(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
      }
      // 'suspended' until the first touch. An iPhone also stops the sound (and
      // reports 'interrupted') after a phone call or a visit to another app.
      const state: string = this.ctx.state;
      if (state !== 'running' && state !== 'closed') void this.ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  play(name: SfxName, minGapMs = 0): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (minGapMs > 0 && nowMs - (this.lastPlayed[name] ?? -1e9) < minGapMs) return;
    this.lastPlayed[name] = nowMs;

    const t0 = this.ctx.currentTime + 0.005;
    for (const note of SOUNDS[name]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = note.wave ?? 'sine';
      const start = t0 + note.at;
      const end = start + note.dur;
      osc.frequency.setValueAtTime(note.f, start);
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, end);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.vol, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(end + 0.03);
    }
  }
}
