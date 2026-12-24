/**
 * pnpm audio:music — writes public/assets/audio/music/*.ogg and music.json (Phase 5, first attempt
 * at the score, C102). Everything is synthesised here. Dark industrial electronics: sub, detuned
 * saws, metal percussion. A fight has three stems of the same piece that start together and loop
 * without a seam: `calm` always plays, `tension` and `flatline` fade in with the state of the fight.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crush, drive, env, filter, fm, glide, make, mix, modes, noise, rng, room, shape, SR, stack, tone, type Buf } from './dsp';

const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/audio/music');
mkdirSync(out, { recursive: true });
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);

type Stereo = [Float32Array, Float32Array];
/** MIDI note to Hz. */
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const cache = new Map<string, Buf>();
const once = (key: string, f: () => Buf): Buf => {
  let b = cache.get(key);
  if (!b) cache.set(key, (b = f()));
  return b;
};

/** A filter that has already been running when the loop starts: no step where the end meets the beginning. */
function warm(b: Buf, kind: 'low' | 'high', cutoff: number): Buf {
  const lead = SR;
  const long = new Float32Array(b.length + lead);
  long.set(b.subarray(b.length - lead), 0);
  long.set(b, lead);
  return filter(long, kind, cutoff).slice(lead);
}

/** A loop: whatever rings past the end comes back at the start. */
class Loop {
  readonly n: number;
  readonly beat: number;
  dry: Stereo;
  wet: Stereo;
  constructor(
    readonly bars: number,
    readonly bpm: number,
  ) {
    this.beat = 60 / bpm;
    this.n = Math.round(bars * 4 * this.beat * SR);
    this.dry = [new Float32Array(this.n), new Float32Array(this.n)];
    this.wet = [new Float32Array(this.n), new Float32Array(this.n)];
  }
  /** `at` in beats. `pan` −1…1, `send` = share that goes to the room. */
  put(b: Buf, at: number, g = 1, pan = 0, send = 0) {
    const o = Math.round(at * this.beat * SR);
    const gl = g * Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    const gr = g * Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    for (let i = 0; i < b.length; i++) {
      const k = (((o + i) % this.n) + this.n) % this.n;
      const v = b[i]!;
      this.dry[0][k]! += v * gl;
      this.dry[1][k]! += v * gr;
      if (send) {
        this.wet[0][k]! += v * gl * send;
        this.wet[1][k]! += v * gr * send;
      }
    }
  }
  /** Echoes in time, wandering left and right. */
  echo(b: Buf, at: number, g: number, pan: number, step: number, times = 3) {
    for (let i = 0; i <= times; i++) this.put(b, at + i * step, g * 0.5 ** i, i % 2 ? -pan : pan, 0.25 + i * 0.1);
  }
  /** The room, heard as if the loop had always been playing. */
  private hall(side: Float32Array, size: number): Float32Array {
    const twice = new Float32Array(this.n + SR * 3);
    twice.set(side.subarray(this.n - SR * 3), 0);
    twice.set(side, SR * 3);
    const wet = room(twice, 1, size, 0.01);
    return wet.slice(SR * 3, SR * 3 + this.n).map((v, i) => v - side[i]!);
  }
  /** `pump`: how far everything ducks under each beat. */
  finish(db: number, o: { size?: number; pump?: number; grit?: number } = {}): Stereo {
    const beat = this.beat * SR;
    const sides = [0, 1].map((c) => {
      const wet = this.hall(this.wet[c]!, (o.size ?? 1.6) * (c ? 1.07 : 1));
      return this.dry[c]!.map((v, i) => {
        const k = (i % beat) / beat;
        return (v + wet[i]!) * (1 - (o.pump ?? 0) * Math.max(0, 1 - k * 2.6) ** 1.5);
      });
    }).map((b) => {
      // Open the mix: less mud, more edge.
      const mud = warm(b, 'low', 140);
      const edge = warm(b, 'high', 1400);
      const air = warm(b, 'high', 6000);
      return warm(b.map((v, i) => v - mud[i]! * 0.42 + edge[i]! * 1.5 + air[i]! * 1.4), 'high', 34);
    }) as unknown as Stereo;
    // Loudness over the whole loop, then a soft ceiling. No fades: the end runs into the start.
    const rms = Math.sqrt(sides.reduce((s, b) => s + b.reduce((x, v) => x + v * v, 0), 0) / (2 * this.n));
    const g = 10 ** (db / 20) / rms;
    const grit = o.grit ?? 1;
    return sides.map((b) => b.map((v) => (0.85 * Math.tanh((v * g * grit) / 0.85)) / grit ** 0.6)) as unknown as Stereo;
  }
}

/* ---------- instruments ---------- */
const R = rng(2111);
const kick = () => once('kick', () => mix([drive(env(tone(0.34, glide(190, 42, 0.28)), 0.001, 0.36), 2.4), 1], [env(filter(noise(0.012, R), 'band', 3200), 0.0002, 0.012), 0.6]));
const heart = () => once('heart', () => mix([drive(env(tone(0.3, glide(95, 38, 0.4)), 0.004, 0.32), 1.6), 1], [drive(env(tone(0.26, glide(82, 36, 0.4)), 0.004, 0.26), 1.5), 0.7, 0.21]));
const snare = () => once('snare', () => room(mix([env(crush(filter(noise(0.22, R), 'band', glide(3400, 1500), 0.7), 2, 8), 0.0008, 0.2), 1], [env(tone(0.14, glide(260, 150, 0.4)), 0.0008, 0.13), 0.7]), 0.25, 0.8, 0.15));
const hat = (open: boolean) => once(`hat${open}`, () => env(crush(filter(noise(open ? 0.22 : 0.05, R), 'high', 7200), 2, 7), 0.0006, open ? 0.2 : 0.035));
const metal = (i: number) => once(`metal${i}`, () => room(mix([env(modes(0.26, [310, 415, 233, 540][i % 4]!, [1, 1.52, 2.32, 2.95, 3.87, 5.13], 0.2, R, { spread: 0.05 }), 0.0005, 0.22), 0.6], [env(filter(noise(0.03, R), 'band', 2400), 0.0004, 0.03), 0.8]), 0.3, 1, 0.2));
/** Sequenced bass: the filter snaps shut on every note. */
const bass = (n: number, len: number, bite: number) =>
  once(`bass${n}/${len}/${bite}`, () => {
    const f = hz(n);
    const raw = mix([stack(len, f, 2, 0.004, R), 0.8], [tone(len, f / 2), 0.6]);
    return shape(drive(filter(raw, 'low', (t) => 90 + f * 1.5 + 2600 * bite * Math.exp(-t * 16), 2.4), 1.8), (t, k) => Math.min(1, t * 400) * Math.min(1, (1 - k) * 12));
  });
const pad = (n: number, len: number, bright: number, side: number) =>
  once(`pad${n}/${len}/${bright}/${side}`, () => shape(filter(stack(len, hz(n), 5, 0.009, R), 'low', (t) => bright * (1 + 0.35 * Math.sin(t * 0.9 + side * 2 + n)), 0.9), (t, k) => Math.min(1, t * 1.6) * Math.min(1, (1 - k) * len * 1.4)));
const pluck = (n: number, tight = 1) => once(`pluck${n}/${tight}`, () => shape(filter(stack(0.3, hz(n), 2, 0.005, R), 'low', (t) => 400 + 4200 * Math.exp(-t * 22 * tight), 1.8), (t) => Math.min(1, t * 700) * Math.exp(-t * 11 * tight)));
const glass = (n: number, len = 1.6) => once(`glass${n}/${len}`, () => shape(fm(len, hz(n), 2.001, (t) => 1.9 * Math.exp(-t * 5)), (t, k) => Math.min(1, t * 300) * Math.exp(-t * 2.6) * Math.min(1, (1 - k) * 8)));
const brass = (n: number, len: number) => once(`brass${n}/${len}`, () => shape(drive(filter(mix([stack(len, hz(n), 5, 0.012, R), 1], [tone(len, hz(n) / 2), 0.6]), 'low', (t) => hz(n) * (1.4 + 9 * Math.min(1, t * 5) * Math.exp(-t * 0.9)), 1.2), 2.4), (t, k) => Math.min(1, t * 22) * Math.min(1, (1 - k) * 5)));
const bell = (n: number) => once(`bell${n}`, () => crush(modes(2.6, hz(n), [0.5, 1, 1.19, 1.5, 2, 2.74, 3.01], 2.6, R, { damp: 0.3 }), 2, 9));
const riser = (len: number) => once(`riser${len}`, () => shape(filter(noise(len, R), 'band', glide(300, 6000), 1.5), (_t, k) => k ** 2.4));
const chatter = (i: number) =>
  once(`chatter${i}`, () => {
    const r = rng(77 + i);
    const steps = Array.from({ length: 16 }, () => ({ f: 500 * 9 ** r(), on: r() > 0.45 }));
    let ph = 0;
    return crush(make(0.36, (t) => { const s = steps[Math.min(15, Math.floor(t * 44))]!; ph += s.f / SR; return s.on ? Math.sign(Math.sin(ph * 6.283)) * 0.5 : 0; }), 4, 6);
  });
/** Rain on a bad microphone: the bed under the quiet pieces. The tail is faded into the head, so the hiss has no seam. */
function rain(l: Loop, g: number) {
  for (const pan of [-0.8, 0.8]) {
    const b = filter(noise(l.n / SR + 1, R), 'band', 2600, 0.5);
    const bed = b.slice(0, l.n);
    for (let i = 0; i < SR; i++) bed[i] = b[i]! * Math.sqrt(i / SR) + (b[l.n + i] ?? 0) * Math.sqrt(1 - i / SR);
    l.put(bed, 0, g, pan);
  }
}

interface Piece {
  bpm: number;
  bars: number;
  layers: Record<string, () => Stereo>;
}

/** A pattern of sixteenths: `x` hits, `o` soft hits. */
const steps = (_l: Loop, bar: number, pat: string, f: (at: number, g: number, i: number) => void) => [...pat].forEach((c, i) => (c === 'x' || c === 'o') && f(bar * 4 + i / 4, c === 'x' ? 1 : 0.5, i));
const chord = (l: Loop, at: number, beats: number, notes: number[], bright: number, g: number) =>
  notes.forEach((n, i) => [-0.7, 0.7].forEach((p, s) => l.put(pad(n, beats * l.beat + 0.6, bright, s), at, g / Math.sqrt(notes.length), p * (i % 2 ? 0.6 : 1), 0.35)));

/* ---------- the pieces ---------- */
/** Street fight: D minor with a flat second. One root per bar, eight bars round. */
const FIGHT = [38, 38, 34, 36, 38, 38, 39, 33];
const FIGHT_CHORDS = [[50, 57, 62, 65], [50, 57, 62, 64], [46, 58, 62, 65], [48, 55, 60, 64], [50, 57, 62, 65], [50, 57, 60, 65], [51, 58, 63, 67], [45, 57, 61, 64]];
/** Boss: E, the half step above it always near. */
const BOSS = [40, 40, 41, 40, 45, 45, 41, 47];
const BOSS_CHORDS = [[52, 59, 64], [52, 59, 64], [53, 60, 65], [52, 59, 64], [57, 60, 64], [57, 60, 64], [53, 60, 65], [47, 54, 63]];
const HOME = [[38, [57, 60, 64, 65]], [34, [57, 62, 65, 69]], [31, [58, 62, 65, 69]], [33, [55, 62, 64, 67]]] as const;

function flatline(bars: number, bpm: number, roots: number[], db: number): Stereo {
  const l = new Loop(bars, bpm);
  for (let b = 0; b < bars; b++) {
    const root = roots[b % roots.length]!;
    for (const at of [0, 2]) l.put(heart(), b * 4 + at, 1.1);
    // One tone, every beat, that never resolves.
    for (let i = 0; i < 4; i++) l.put(once('mon', () => env(fm(0.16, 932, 1.002, 0.7), 0.002, 0.2)), b * 4 + i, i ? 0.13 : 0.22, 0.25, 0.5);
    chord(l, b * 4, 4, [root + 12, root + 13], 900, 0.5);
    if (b % 4 === 3) l.put(riser(4 * l.beat), b * 4, 0.35, 0, 0.4);
    if (b % 4 === 0) l.put(bell(root + 24), b * 4, 0.35, -0.2, 0.6);
    steps(l, b, b % 2 ? 'o.oo.oo.ooooxxxx' : 'o...o...o...o.oo', (at, g, i) => l.put(metal(i), at, 0.16 * g, i % 2 ? 0.6 : -0.6, 0.3));
  }
  return l.finish(db, { size: 2, grit: 1.2 });
}

const PIECES: Record<string, Piece> = {
  fight: {
    bpm: 104,
    bars: 32,
    layers: {
      calm() {
        const l = new Loop(32, 104);
        const arp = [0, 7, 12, 15, 12, 7, 14, 12];
        for (let b = 0; b < 32; b++) {
          const root = FIGHT[b % 8]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, FIGHT_CHORDS[b % 8]!, part % 2 ? 2200 : 1400, 0.42);
          // Eighths on the root, an octave jump before the bar turns.
          steps(l, b, part ? 'x.x.x.xox.x.x.xx' : 'x...x...x...x.x.', (at, g, i) => l.put(bass(root + (i >= 14 ? 12 : 0), 0.21, part === 2 ? 0.7 : 0.4), at, 0.55 * g));
          steps(l, b, part ? 'x.........x.....' : 'x...............', (at, g) => l.put(kick(), at, 0.8 * g));
          if (part) steps(l, b, '........x.......', (at) => l.put(snare(), at, 0.34, 0, 0.3));
          steps(l, b, '..o...o...o...oo', (at, g, i) => l.put(hat(i === 14), at, 0.22 * g, 0.35));
          if (part === 1 || part === 3) arp.forEach((d, i) => l.echo(pluck(root + 24 + d - (root === 33 && d === 15 ? -1 : 0)), b * 4 + i / 2, 0.15, i % 2 ? 0.5 : -0.5, 0.75, 2));
          if (part === 2 && b % 2 === 0) l.echo(glass([74, 77, 72, 73][(b / 2) % 4]!), b * 4 + 1.5, 0.16, 0.4, 0.75);
          if (b % 4 === 3) l.put(chatter(b % 5), b * 4 + 3, 0.07, -0.5, 0.4);
        }
        rain(l, 0.05);
        return l.finish(-21, { pump: 0.18 });
      },
      tension() {
        const l = new Loop(16, 104);
        for (let b = 0; b < 16; b++) {
          const root = FIGHT[b % 8]!;
          steps(l, b, b % 4 === 3 ? 'x..x..x.x..x.xx.' : 'x...x...x..xx...', (at, g) => l.put(kick(), at, g));
          steps(l, b, b % 8 === 7 ? '....x..o....xxxx' : '....x.......x..o', (at, g) => l.put(snare(), at, 0.62 * g, 0, 0.25));
          steps(l, b, 'xoxoxoxoxoxoxoxo', (at, g, i) => l.put(hat(i % 8 === 6), at, 0.27 * g, i % 4 < 2 ? 0.4 : -0.4));
          steps(l, b, 'x.xxx.xxx.xxx.xx', (at, g, i) => l.put(bass(root + (i % 8 === 7 ? 12 : i === 15 ? 13 : 0), 0.13, 1), at, 0.62 * g));
          steps(l, b, b % 2 ? '..x..x....x..x..' : '...x.....x....x.', (at, g, i) => l.put(metal(i), at, 0.24 * g, i % 2 ? 0.7 : -0.7, 0.3));
          if (b % 4 === 0) l.put(brass(root + 12, 1.3), b * 4, 0.32, 0, 0.5);
          if (b % 4 === 2) l.put(brass(root + 12, 0.5), b * 4 + 2.5, 0.26, 0, 0.5);
          if (b % 8 === 7) l.put(riser(4 * l.beat), b * 4, 0.24, 0, 0.4);
        }
        return l.finish(-20, { pump: 0.3, grit: 1.4 });
      },
      flatline: () => flatline(8, 104, FIGHT, -23),
    },
  },
  boss: {
    bpm: 126,
    bars: 32,
    layers: {
      calm() {
        const l = new Loop(32, 126);
        // The horn call: a fifth, the half step, home.
        const call: Array<[number, number, number]> = [[0, 0, 1.6], [2, 7, 0.8], [3, 8, 0.8], [4, 7, 1.9], [8, 0, 1.6], [10, 1, 1.4], [12, 0, 1.9]];
        for (let b = 0; b < 32; b++) {
          const root = BOSS[b % 8]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, BOSS_CHORDS[b % 8]!, 1700, 0.36);
          steps(l, b, 'x..x..x.x..x..x.', (at, g, i) => l.put(bass(root + (i === 14 ? 12 : 0), 0.17, 0.55 + part * 0.12), at, 0.62 * g));
          steps(l, b, b % 2 ? 'x.......x.x.....' : 'x.......x.......', (at, g) => l.put(kick(), at, 0.95 * g));
          steps(l, b, '....o.......o...', (at, g, i) => l.put(metal(i / 4), at, 0.5 * g, i > 8 ? 0.4 : -0.4, 0.45));
          if (part) steps(l, b, '..o...o...o...o.', (at, g) => l.put(hat(false), at, 0.3 * g, 0.3));
          if (part === 1 || part === 3) for (let i = 0; i < 16; i++) if ((i * 3) % 16 < 10) l.put(pluck(root + 24 + [0, 0, 12, 1, 0, 7, 0, 8][i % 8]!, 1.4), b * 4 + i / 4, 0.13, i % 2 ? 0.55 : -0.55, 0.3);
        }
        for (const start of [0, 64]) for (const [at, n, len] of call) l.put(brass(52 + n, len), start + at, 0.34, 0, 0.6);
        return l.finish(-20, { pump: 0.25, size: 2 });
      },
      tension() {
        const l = new Loop(16, 126);
        for (let b = 0; b < 16; b++) {
          const root = BOSS[b % 8]!;
          steps(l, b, b % 4 === 3 ? 'x.x.x.x.x.xxx.xx' : 'x...x...x...x.x.', (at, g) => l.put(kick(), at, g));
          steps(l, b, b % 8 === 7 ? '....x...x.x.xxxx' : '....x..o....x...', (at, g) => l.put(snare(), at, 0.62 * g, 0, 0.3));
          steps(l, b, '..x...x...x...x.', (at, g) => l.put(hat(true), at, 0.27 * g, 0.2));
          steps(l, b, 'xoxoxoxoxoxoxoxo', (at, g, i) => l.put(hat(false), at, 0.18 * g, i % 2 ? 0.5 : -0.5));
          steps(l, b, '.xxx.xxx.xxx.xxx', (at, g, i) => l.put(bass(root + (i % 4 === 3 ? 12 : 0), 0.105, 1.1), at, 0.6 * g));
          steps(l, b, 'x..x..x....x..x.', (at, g, i) => l.put(metal(i + b), at, 0.24 * g, i % 2 ? 0.7 : -0.7, 0.3));
          if (b % 2 === 1) l.put(brass(root + 12, 0.4), b * 4 + 3, 0.3, 0, 0.5);
          if (b % 4 === 1) l.put(chatter(b % 5), b * 4 + 2, 0.12, 0.5, 0.3);
          if (b % 8 === 7) l.put(riser(4 * l.beat), b * 4, 0.28, 0, 0.4);
        }
        return l.finish(-19, { pump: 0.32, grit: 1.6 });
      },
      flatline: () => flatline(8, 126, BOSS, -22),
    },
  },
  domus: {
    bpm: 70,
    bars: 24,
    layers: {
      calm() {
        const l = new Loop(24, 70);
        const r = rng(1965);
        for (let b = 0; b < 24; b++) {
          const [root, notes] = HOME[b % 4]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, [...notes], 1200 + part * 350, 0.5);
          l.put(once(`low${root}`, () => shape(tone(2.6, hz(root), { harmonics: 3, tilt: 2 }), (t, k) => Math.min(1, t * 12) * (1 - k) ** 1.2)), b * 4, 0.55);
          l.put(once(`low${root}s`, () => shape(tone(0.8, hz(root), { harmonics: 3, tilt: 2 }), (t, k) => Math.min(1, t * 12) * (1 - k) ** 1.2)), b * 4 + 2.5, 0.35);
          if (part) {
            steps(l, b, 'x.........o.....', (at, g) => l.put(kick(), at, 0.42 * g));
            steps(l, b, '........x.......', (at) => l.put(snare(), at, 0.15, 0.1, 0.5));
            steps(l, b, '..o.o...o.o...o.', (at, g) => l.put(hat(false), at, 0.13 * g, -0.4));
          }
          // A few notes of the chord, late, far away.
          for (let i = 0; i < 4; i++) if (r() < (part === 1 ? 0.75 : 0.45)) l.echo(glass(notes[Math.floor(r() * 4)]! + (r() < 0.4 ? 12 : 0), 1.8), b * 4 + i + (r() < 0.5 ? 0.5 : 0), 0.15, r() - 0.5, 0.75);
          if (b % 8 === 0) l.put(bell(50), b * 4, 0.16, 0.5, 0.8);
          if (b % 8 === 6) l.put(chatter(b % 5), b * 4 + 2, 0.035, -0.6, 0.6);
        }
        rain(l, 0.1);
        return l.finish(-22, { size: 2.4 });
      },
    },
  },
};

const list: Array<{ key: string; bpm: number; layers: Array<{ name: string; file: string; loop: number }> }> = [];
for (const [key, p] of Object.entries(PIECES)) {
  const layers: (typeof list)[number]['layers'] = [];
  for (const [name, render] of Object.entries(p.layers)) {
    const file = `${key}-${name}.ogg`;
    const [a, b] = render();
    if (!only || file.startsWith(only)) {
      const inter = new Float32Array(a.length * 2);
      let top = 0;
      let sq = 0;
      for (let i = 0; i < a.length; i++) {
        inter[i * 2] = a[i]!;
        inter[i * 2 + 1] = b[i]!;
        top = Math.max(top, Math.abs(a[i]!), Math.abs(b[i]!));
        sq += a[i]! ** 2 + b[i]! ** 2;
      }
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags', '+bitexact', '-c:a', 'libopus', '-b:a', '96k', join(out, file)], { input: Buffer.from(inter.buffer), maxBuffer: 1 << 28 });
      if (r.status !== 0) throw new Error(`ffmpeg: ${String(r.stderr)}`);
      const seam = Math.max(Math.abs(a[0]! - a[a.length - 1]!), Math.abs(b[0]! - b[b.length - 1]!));
      console.log(`${file.padEnd(20)} ${(a.length / SR).toFixed(2)}s  rms ${(10 * Math.log10(sq / inter.length)).toFixed(1)} dB  peak ${top.toFixed(2)}  seam ${seam.toFixed(3)}`);
    }
    layers.push({ name, file, loop: a.length / SR });
  }
  list.push({ key, bpm: p.bpm, layers });
}
writeFileSync(join(out, 'music.json'), `${JSON.stringify({ origin: 'synth', licence: 'own', source: 'tools/audio/music.ts', pieces: list }, null, 1)}\n`);
