import { sounds } from './sounds';
/**
 * 📻 Car radio: three cheerful stations, made live with the WebAudio synth (no music files to download).
 * Each station is a 4-bar loop (drums, bass, chords and a melody) played on 16th-note steps by a
 * small look-ahead scheduler. Off by default; it only plays while you sit in a car.
 */
export type StationId = 'pop' | 'island' | 'disco';
export const STATIONS: StationId[] = ['pop', 'island', 'disco'];

interface Station {
  bpm: number;
  /** One chord (midi notes) per bar, and its bass note. */
  chords: number[][];
  roots: number[];
  /** 16 steps per bar: 'x' = hit. */
  kick: string; snare: string; hat: string; chordHits: string;
  /** 16 steps per bar: 'r' root, 'o' root an octave up, 'f' fifth. */
  bass: string;
  /** 64 tokens: a note (C5, F#4), '-' holds the note before, '.' = rest. */
  melody: string;
  lead: 'bell' | 'steel' | 'synth';
  chord: OscillatorType;
}

const DEF: Record<StationId, Station> = {
  // Sunny pop: C - G - Am - F.
  pop: {
    bpm: 116,
    chords: [[60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65]], roots: [36, 43, 45, 41],
    kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', chordHits: 'x..x..x...x..x..',
    bass: 'r..r..r.r..r..f.',
    melody: 'E5 - G5 - E5 - D5 C5 D5 - - - G4 - - - ' +
            'D5 - G5 - D5 - C5 B4 C5 - D5 - - - . . ' +
            'C5 - E5 - C5 - B4 A4 B4 - C5 - E5 - - - ' +
            'F5 - E5 - D5 - C5 - D5 - - - . . . . ',
    lead: 'bell', chord: 'triangle',
  },
  // Island rhythm: steel drums, chords on the off-beats. C - F - C - G.
  island: {
    bpm: 104,
    chords: [[60, 64, 67], [60, 65, 69], [60, 64, 67], [59, 62, 67]], roots: [36, 41, 36, 43],
    kick: 'x.....x.x.......', snare: '........x.......', hat: '..x...x...x...x.', chordHits: '..x...x...x...x.',
    bass: 'r...f.r.r...f.o.',
    melody: 'G5 . E5 . G5 . A5 G5 . . E5 . C5 . . . ' +
            'A5 . F5 . A5 . C6 A5 . . G5 . F5 . . . ' +
            'G5 . E5 . G5 . A5 G5 . . E5 . C5 . E5 . ' +
            'D5 . D5 . E5 . D5 . B4 . G4 . . . . . ',
    lead: 'steel', chord: 'sine',
  },
  // Dance disco: four on the floor, octave bass. G - Em - C - D.
  disco: {
    bpm: 122,
    chords: [[55, 59, 62], [55, 59, 64], [55, 60, 64], [57, 62, 66]], roots: [43, 40, 36, 38],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', chordHits: '.x.x...x.x...x..',
    bass: 'r.o.r.o.r.o.r.o.',
    melody: 'B5 - - - A5 - G5 - A5 - B5 - D6 - - - ' +
            'B5 - - - A5 - G5 - E5 - - - . . . . ' +
            'C6 - - - B5 - A5 - G5 - A5 - B5 - - - ' +
            'A5 - - - F#5 - D5 - . . . . . . . . ',
    lead: 'synth', chord: 'square',
  },
};

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s: string) => NOTE[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (Number(s[s.length - 1]) + 1);
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Melody as notes per step (midi + length in steps). */
function parseMelody(src: string): ({ m: number; len: number } | null)[] {
  const tok = src.trim().split(/\s+/);
  const out: ({ m: number; len: number } | null)[] = tok.map(() => null);
  let last: { m: number; len: number } | null = null;
  tok.forEach((t, i) => {
    if (t === '-') { if (last) last.len++; return; }
    last = t === '.' ? null : { m: midi(t), len: 1 };
    out[i] = last;
  });
  return out;
}

const STEPS = 64;
const AHEAD = 0.25; // seconds scheduled ahead

export class Radio {
  /** 0 = off, 1..3 = station. */
  station = 0;
  private playing = false;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer = 0;
  private step = 0;
  private nextTime = 0;
  private melodies = new Map<StationId, ReturnType<typeof parseMelody>>();

  get id(): StationId | null { return this.station ? STATIONS[this.station - 1] : null; }

  /** Next station (off → pop → island → disco → off). Returns the new station (null = off). */
  next(): StationId | null {
    this.station = (this.station + 1) % (STATIONS.length + 1);
    this.restart();
    return this.id;
  }

  /** Every frame: may the radio play now (in a car, not paused)? */
  setOn(on: boolean) {
    const want = on && this.station > 0;
    if (want === this.playing) return;
    this.playing = want;
    this.restart();
  }

  private restart() {
    this.stopBus();
    if (!this.playing || !this.station) return;
    const out = sounds.output();
    if (!out) return;
    const { ctx, dest } = out;
    // A soft car-radio sound: a gentle lowpass and a quiet volume, faded in.
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.gain.setTargetAtTime(0.22, ctx.currentTime, 0.15);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.3;
    bus.connect(lp).connect(dest);
    this.bus = bus;
    if (!this.noise) {
      const n = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(ctx), 60);
    this.schedule(ctx);
  }

  private stopBus() {
    if (this.timer) { clearInterval(this.timer); this.timer = 0; }
    const bus = this.bus, out = sounds.output();
    this.bus = null;
    if (bus && out) {
      bus.gain.setTargetAtTime(0, out.ctx.currentTime, 0.08);
      setTimeout(() => bus.disconnect(), 600);
    }
  }

  private schedule(ctx: AudioContext) {
    const id = this.id;
    if (!id || !this.bus) return;
    const st = DEF[id];
    const dt = 60 / st.bpm / 4;
    // After a pause (hidden tab) don't try to catch up on missed steps.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + AHEAD) {
      this.playStep(ctx, st, id, this.step, this.nextTime, dt);
      this.step = (this.step + 1) % STEPS;
      this.nextTime += dt;
    }
  }

  private playStep(ctx: AudioContext, st: Station, id: StationId, step: number, t: number, dt: number) {
    const bar = Math.floor(step / 16), s = step % 16, chord = st.chords[bar];
    if (st.kick[s] === 'x') this.kick(ctx, t);
    if (st.snare[s] === 'x') this.hiss(ctx, t, 1800, 0.16, 0.14);
    if (st.hat[s] === 'x') this.hiss(ctx, t, 7000, 0.04, 0.05);
    const b = st.bass[s];
    if (b !== '.') {
      const root = st.roots[bar];
      this.tone(ctx, 'triangle', hz(b === 'o' ? root + 12 : b === 'f' ? root + 7 : root), t, dt * 1.8, 0.32);
    }
    if (st.chordHits[s] === 'x') for (const m of chord) this.tone(ctx, st.chord, hz(m), t, dt * 1.4, st.chord === 'square' ? 0.025 : 0.06);
    let mel = this.melodies.get(id);
    if (!mel) { mel = parseMelody(st.melody); this.melodies.set(id, mel); }
    const n = mel[step];
    if (n) {
      const f = hz(n.m), len = dt * n.len;
      if (st.lead === 'bell') { this.tone(ctx, 'sine', f, t, len + 0.25, 0.16); this.tone(ctx, 'sine', f * 2, t, 0.2, 0.05); }
      else if (st.lead === 'steel') { this.tone(ctx, 'sine', f, t, 0.45, 0.17); this.tone(ctx, 'sine', f * 2.01, t, 0.25, 0.07); this.tone(ctx, 'triangle', f * 3, t, 0.08, 0.03); }
      else { this.tone(ctx, 'sawtooth', f, t, len, 0.05, 2600); this.tone(ctx, 'triangle', f, t, len, 0.09); }
    }
  }

  /** One note with a quick attack and a soft decay. */
  private tone(ctx: AudioContext, type: OscillatorType, f: number, t: number, dur: number, vol: number, lowpass = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = o;
    if (lowpass) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lowpass; node = o.connect(lp); }
    node.connect(g).connect(this.bus!);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private kick(ctx: AudioContext, t: number) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(this.bus!);
    o.start(t); o.stop(t + 0.22);
  }

  /** Snare / hi-hat: a burst of filtered noise. */
  private hiss(ctx: AudioContext, t: number, cut: number, dur: number, vol: number) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise;
    f.type = 'highpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.bus!);
    src.start(t); src.stop(t + dur + 0.02);
  }

  dispose() { this.playing = false; this.station = 0; this.stopBus(); }
}
