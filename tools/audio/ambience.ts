/**
 * pnpm audio:ambience — writes public/assets/audio/ambience/*.ogg and ambience.json (Phase 5, E4,
 * C104). Loops of what a place is made of, all synthesised here: a place mixes two to four of them
 * (`sound` in src/app/src/fx/places.ts). Their lengths differ, so the mix never repeats the same way.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crush, drive, env, filter, fm, glide, make, mix, modes, noise, ring, rng, room, saw, shape, SR, stack, tone, type Buf, type Rnd } from './dsp';
import { encode, warm, type Stereo } from './loop';

const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/audio/ambience');
mkdirSync(out, { recursive: true });
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const TAU = Math.PI * 2;

/** Seconds of stereo that end where they begin. */
class Air {
  readonly n: number;
  readonly dry: Stereo;
  readonly far: Stereo;
  constructor(
    readonly s: number,
    readonly r: Rnd,
  ) {
    this.n = Math.round(s * SR);
    this.dry = [new Float32Array(this.n), new Float32Array(this.n)];
    this.far = [new Float32Array(this.n), new Float32Array(this.n)];
  }
  /** `send`: the share heard through the room. */
  put(b: Buf, at: number, g = 1, pan = 0, send = 0) {
    const o = Math.round(at * SR);
    const side = [Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2 * g, Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2 * g];
    for (let i = 0; i < b.length; i++) {
      const k = (o + i) % this.n;
      for (const c of [0, 1] as const) {
        this.dry[c][k]! += b[i]! * side[c]! * (1 - send * 0.6);
        if (send) this.far[c][k]! += b[i]! * side[c]! * send;
      }
    }
  }
  /** A steady texture on both sides, different on each; its tail is folded into its head. */
  bed(f: (r: Rnd, side: number, s: number) => Buf, g: number, swell?: (k: number, side: number) => number) {
    const fold = SR * 1.5;
    for (const c of [0, 1] as const) {
      const b = f(this.r, c, this.s + 1.6);
      for (let i = 0; i < this.n; i++) {
        const k = i / fold;
        const v = k < 1 ? b[i]! * Math.sqrt(k) + b[this.n + i]! * Math.sqrt(1 - k) : b[i]!;
        this.dry[c][i]! += v * g * (swell ? swell(i / this.n, c) : 1);
      }
    }
  }
  /** Things that happen now and then. */
  now(count: number, f: (r: Rnd, i: number) => Buf, g: number, send = 0.3, width = 0.9) {
    for (let i = 0; i < count; i++) this.put(f(this.r, i), ((i + this.r() * 0.9) / count) * this.s, g * (0.4 + this.r() * 0.6), (this.r() * 2 - 1) * width, send);
  }
  finish(db: number, size = 1.6): Stereo {
    const lead = Math.min(this.n, SR * 3);
    const sides = ([0, 1] as const).map((c) => {
      const twice = new Float32Array(this.n + lead);
      twice.set(this.far[c].subarray(this.n - lead), 0);
      twice.set(this.far[c], lead);
      const wet = room(twice, 1, size * (c ? 1.07 : 1), 0.01);
      return warm(this.dry[c].map((v, i) => v + wet[lead + i]! - twice[lead + i]!), 'high', 38);
    });
    const rms = Math.sqrt(sides.reduce((s, b) => s + b.reduce((x, v) => x + v * v, 0), 0) / (2 * this.n));
    const g = 10 ** (db / 20) / rms;
    return sides.map((b) => b.map((v) => 0.8 * Math.tanh((v * g) / 0.8))) as unknown as Stereo;
  }
}

/** Slow movement that closes on itself: whole turns within the loop. */
const swell = (turns: number, depth: number, phase = 0) => (k: number, side: number) => 1 - depth + depth * (0.5 + 0.5 * Math.sin(TAU * turns * k + phase + side * 1.3));
const j = (r: Rnd, v: number, by = 0.2) => v * (1 + (r() * 2 - 1) * by);
const soft = (b: Buf, up: number, down: number) => shape(b, (_t, k) => Math.min(1, k / up) * Math.min(1, (1 - k) / down));

/** One drop: a bubble that closes, its pitch running up. */
const drop = (r: Rnd, f: number, s = 0.05) => env(tone(s, glide(f, f * 1.5)), 0.0008, s * 0.8);
const patter = (a: Air, perSecond: number, low: number, high: number, g: number) =>
  a.now(Math.round(perSecond * a.s), (r) => (r() < 0.7 ? env(filter(noise(0.012, r), 'band', low + r() * (high - low), 1.6), 0.0003, 0.007) : drop(r, 700 + r() * 1500, 0.03)), g, 0.05, 1);
const metalFar = (r: Rnd, base: number, s: number) => env(modes(s, base, [1, 1.47, 2.09, 2.56, 3.4], s * 0.7, r, { spread: 0.04 }), 0.004, s * 0.7);

const BEDS: Record<string, { idea: string; make: () => Stereo }> = {
  rain: {
    idea: 'Steady rain on stone, a gutter somewhere',
    make() {
      const a = new Air(23, rng(41));
      a.bed((r, _c, s) => filter(filter(noise(s, r), 'high', 900), 'low', 6500), 0.16, swell(2, 0.25));
      a.bed((r, _c, s) => filter(noise(s, r), 'band', 420, 0.8), 0.14, swell(3, 0.4, 2));
      patter(a, 60, 1800, 5200, 0.42);
      a.now(46, (r) => drop(r, 420 + r() * 380, 0.07), 0.2, 0.4, 0.3);
      return a.finish(-27);
    },
  },
  downpour: {
    idea: 'Heavy rain on sheet metal and flooded ground, thunder far off',
    make() {
      const a = new Air(37, rng(42));
      a.bed((r, _c, s) => filter(filter(noise(s, r), 'high', 500), 'low', 7500), 0.24, swell(3, 0.3));
      a.bed((r, _c, s) => filter(noise(s, r), 'low', 260), 0.5, swell(2, 0.35, 1));
      patter(a, 90, 1200, 4600, 0.5);
      // Water beating on a container.
      a.now(170, (r) => env(modes(0.09, j(r, 520, 0.3), [1, 1.6, 2.3], 0.06, r), 0.0006, 0.05), 0.1, 0.3, 0.6);
      for (const [at, pan] of [[8, -0.5], [27, 0.6]] as const)
        a.put(shape(filter(noise(6.5, a.r), 'low', (t) => 60 + 150 * Math.exp(-t * 0.7)), (t, k) => Math.min(1, t * 2.4) * (0.6 + 0.4 * Math.sin(t * 5 + Math.sin(t * 2.3) * 3)) * (1 - k) ** 1.6), at, 2.4, pan, 0.4);
      return a.finish(-26);
    },
  },
  wind: {
    idea: 'Wind through columns and antennas, a cable singing',
    make() {
      const a = new Air(41, rng(43));
      for (const [f, turns, g] of [[240, 3, 0.7], [520, 4, 0.4], [1100, 5, 0.13]] as const)
        a.bed((r, c, s) => filter(noise(s, r), 'band', (t) => f * (1 + 0.35 * Math.sin((TAU * turns * t) / a.s + c)), 3), g, swell(turns, 0.75, f));
      for (const [at, f] of [[5, 311], [19, 277], [31, 370]] as const) a.put(soft(ring(filter(saw(5.5, (t) => f * (1 + 0.004 * Math.sin(t * 9))), 'band', f * 3, 4), 31, 0.4), 0.4, 0.5), at, 0.07, 0.5 - at / 40, 0.8);
      return a.finish(-28, 2.2);
    },
  },
  river: {
    idea: 'Black water against stone, a moored hull',
    make() {
      const a = new Air(31, rng(44));
      a.bed((r, _c, s) => filter(noise(s, r), 'low', 380), 0.6, swell(5, 0.5));
      a.bed((r, _c, s) => filter(noise(s, r), 'band', 900, 0.9), 0.1, swell(7, 0.7, 1));
      a.now(150, (r) => shape(tone(0.09 + r() * 0.1, glide(j(r, 260, 0.35), j(r, 480, 0.3))), (_t, k) => Math.sin(Math.PI * k) ** 2), 0.2, 0.25);
      for (let i = 0; i < 9; i++) a.put(shape(filter(noise(1.5, a.r), 'band', glide(500, 1300), 0.8), (_t, k) => Math.sin(Math.PI * k ** 0.6) ** 2), i * 3.4 + a.r() * 2.6, 0.2 + a.r() * 0.2, a.r() * 1.4 - 0.7, 0.2);
      for (const at of [4, 17, 25]) a.put(soft(filter(saw(1.5, (t) => 62 + 9 * Math.sin(t * 5)), 'band', 420, 5), 0.3, 0.4), at, 0.35, 0.6, 0.6);
      return a.finish(-28);
    },
  },
  machines: {
    idea: 'Server blades behind the travertine: transformer, fans, a relay',
    make() {
      const a = new Air(29, rng(45));
      // Whole turns in the loop, so the hum has no seam.
      const pure = (f: number, side: number) => make(a.s, (t) => Math.sin((TAU * Math.round(f * a.s) * t) / a.s + side));
      for (const [f, g] of [[50, 0.35], [100, 0.5], [150, 0.22], [300, 0.16], [450, 0.07], [617, 0.04]] as const) {
        // The slow beat stays small: on one speaker the hum must not vanish.
        a.put(pure(f, 0), 0, g * 0.4);
        for (const c of [0, 1]) a.put(pure(f + 0.14 + c * 0.1, c), 0, g * 0.06, c ? 0.9 : -0.9);
      }
      a.bed((r, c, s) => ring(filter(noise(s, r), 'band', 700 + c * 90, 1.2), 23, 0.35), 0.7, swell(2, 0.2));
      a.now(20, (r) => env(filter(noise(0.02, r), 'band', j(r, 2600), 2), 0.0004, 0.012), 0.5, 0.4);
      a.now(7, (r) => crush(make(0.3, (t) => (at44(r, t) ? Math.sign(Math.sin(t * TAU * 1240)) * 0.3 : 0)), 3, 6), 0.09, 0.5);
      return a.finish(-30);
    },
  },
  crowd: {
    idea: 'The stands of the Ludus: thousands of throats, a chant, a horn',
    make() {
      const a = new Air(33, rng(46));
      for (const [f, q, g] of [[320, 1.6, 0.6], [640, 2, 0.5], [1050, 2.4, 0.26], [2400, 1.6, 0.08]] as const) a.bed((r, _c, s) => filter(noise(s, r), 'band', (t) => f * (1 + 0.05 * Math.sin(t * 2.1 + f)), q), g, swell(4, 0.35, f));
      const voice = (r: Rnd, f: number, s: number, vowel: number) => {
        const src = stack(s, (t, k) => f * (1 + 0.12 * Math.sin(Math.PI * k) + 0.01 * Math.sin(t * 31)), 3, 0.012, r);
        return soft(mix([filter(src, 'band', vowel, 4), 1], [filter(src, 'band', vowel * 2.1, 5), 0.5]), 0.2, 0.45);
      };
      a.now(130, (r) => voice(r, 110 + r() * 190, 0.35 + r() * 0.6, 480 + r() * 420), 0.17, 0.6, 1);
      // A chant of two beats, far on one side, then on the other.
      for (const [from, pan] of [[3, -0.6], [18, 0.6]] as const)
        for (let i = 0; i < 8; i++) for (let v = 0; v < 7; v++) a.put(voice(a.r, 98 * (i % 2 ? 1.12 : 1) * j(a.r, 1, 0.03), 0.42, 560), from + i * 0.72 + a.r() * 0.05, 0.1, pan + a.r() * 0.3 - 0.15, 0.7);
      for (const at of [12.5, 29]) a.put(soft(drive(filter(stack(1.9, 146, 4, 0.01, a.r), 'low', 900, 1.4), 2), 0.08, 0.4), at, 0.13, -0.3, 0.9);
      return a.finish(-26, 2);
    },
  },
  fire: {
    idea: 'Shelves burning: roar, crackle, a beam that gives',
    make() {
      const a = new Air(27, rng(47));
      a.bed((r, _c, s) => filter(noise(s, r), 'low', (t) => 190 + 60 * Math.sin(t * 3.1)), 1, swell(6, 0.4));
      a.bed((r, _c, s) => filter(noise(s, r), 'band', 1100, 0.7), 0.09, swell(9, 0.6, 1));
      a.now(620, (r) => env(filter(noise(0.02, r), 'band', 1400 + r() ** 2 * 5200, 1.4), 0.0002, 0.003 + r() * 0.01), 0.7, 0.12, 1);
      a.now(34, (r) => env(filter(noise(0.09, r), 'low', 1500), 0.0004, 0.05), 1.1, 0.25);
      for (const at of [9, 21.5]) a.put(mix([env(drive(filter(noise(0.8, a.r), 'low', 420), 2.5), 0.003, 0.6), 1], [env(tone(0.7, glide(110, 38)), 0.003, 0.6), 1]), at, 0.8, at > 10 ? 0.6 : -0.5, 0.6);
      return a.finish(-26);
    },
  },
  drips: {
    idea: 'Water falling one drop at a time in a tunnel',
    make() {
      const a = new Air(35, rng(48));
      a.bed((r, _c, s) => filter(noise(s, r), 'low', 170), 0.05, swell(2, 0.4));
      a.now(44, (r) => mix([drop(r, 620 + r() * 1100, 0.06), 1], [drop(r, 900 + r() * 1200, 0.05), 0.4, 0.09 + r() * 0.06]), 0.4, 0.9);
      // One leak that keeps time.
      for (let i = 0; i < 20; i++) a.put(drop(a.r, i % 3 ? 980 : 870, 0.06), i * 1.75 + 0.2, 0.3, 0.4, 0.8);
      a.now(4, (r) => metalFar(r, 170 + r() * 90, 1.6), 0.05, 1);
      return a.finish(-31, 2.6);
    },
  },
  hall: {
    idea: 'The air of a great empty room: a low breath, a door, a creak',
    make() {
      const a = new Air(43, rng(49));
      for (const f of [92, 139, 208]) a.bed((r, _c, s) => filter(noise(s, r), 'band', f, 9), 1.1, swell(3, 0.5, f));
      a.bed((r, _c, s) => filter(noise(s, r), 'band', 1500, 0.6), 0.025);
      for (const [at, pan] of [[7, -0.7], [30, 0.6]] as const) a.put(mix([env(tone(0.8, glide(95, 44)), 0.004, 0.7), 1], [env(filter(noise(0.3, a.r), 'low', 600), 0.002, 0.2), 0.8]), at, 0.55, pan, 1);
      for (const at of [15, 38]) a.put(soft(filter(saw(1.7, (t) => 88 + 26 * Math.sin(t * 3.7) + 6 * Math.sin(t * 23)), 'band', 760, 7), 0.3, 0.3), at, 0.2, 0.2, 1);
      return a.finish(-31, 2.8);
    },
  },
  net: {
    idea: 'The Numinet: carriers beating against each other, words with no mouth',
    make() {
      const a = new Air(39, rng(50));
      const pure = (f: number) => make(a.s, (t) => Math.sin((TAU * Math.round(f * a.s) * t) / a.s) * (0.6 + 0.4 * Math.sin((TAU * 3 * t) / a.s + f)));
      for (const [f, pan, g] of [[55, 0, 1], [55.4, 0.5, 0.7], [82.5, -0.6, 0.4], [164, 0.7, 0.16], [247, -0.8, 0.09]] as const) a.put(pure(f), 0, g * 0.16, pan, 0.2);
      a.bed((r, _c, s) => crush(filter(noise(s, r), 'band', 3000, 3), 9, 5), 0.02, swell(5, 0.9));
      // Whispers: noise through a mouth, gated in syllables, played backwards.
      a.now(13, (r) => {
        const beats = Array.from({ length: 9 }, () => [r() > 0.25 ? 1 : 0, 500 + r() * 1700] as const);
        const w = shape(filter(noise(1.5, r), 'band', (_t, k) => beats[Math.min(8, Math.floor(k * 9))]![1], 5), (_t, k) => beats[Math.min(8, Math.floor(k * 9))]![0] * Math.sin(Math.PI * ((k * 9) % 1)) * Math.sin(Math.PI * k));
        return w.reverse();
      }, 0.55, 0.8);
      a.now(9, (r) => soft(fm(1.4, 330 * 2 ** (Math.floor(r() * 4) / 4), 1.41, (t) => 2.5 * Math.exp(-t * 3)), 0.02, 0.8), 0.07, 0.9);
      return a.finish(-28, 2.6);
    },
  },
  market: {
    idea: 'A night market behind its shutters: pans, voices, a radio, a scooter',
    make() {
      const a = new Air(34, rng(51));
      const murmur = (r: Rnd) => {
        const f = 95 + r() * 130;
        const src = stack(0.9, (t) => f * (1 + 0.08 * Math.sin(t * 7 + f)), 2, 0.006, r);
        const n = 4 + Math.floor(r() * 3);
        return shape(filter(src, 'band', (_t, k) => 450 + 500 * Math.abs(Math.sin(k * n * 2 + f)), 4), (_t, k) => Math.abs(Math.sin(Math.PI * k * n)) ** 0.7 * Math.sin(Math.PI * k));
      };
      a.now(80, murmur, 0.2, 0.45);
      a.bed((r, _c, s) => filter(filter(noise(s, r), 'high', 3200), 'low', 8000), 0.03, swell(6, 0.8));
      a.now(16, (r) => env(modes(0.4, j(r, 1150, 0.35), [1, 1.72, 2.6, 3.9], 0.25, r), 0.0006, 0.22), 0.12, 0.4);
      // A radio with a bad speaker, three stalls away.
      const notes = [57, 60, 64, 62, 57, 55, 57, 60, 65, 64, 60, 57];
      for (let i = 0; i < 24; i++) a.put(crush(filter(shape(saw(0.4, 440 * 2 ** ((notes[i % 12]! - 69) / 12)), (_t, k) => (1 - k) ** 1.5), 'band', 1500, 1.4), 5, 6), 2 + i * 0.44, 0.07, 0.6, 0.4);
      a.put(shape(drive(filter(saw(6, (_t, k) => 68 + 50 * Math.sin(Math.PI * k)), 'low', 700, 1.5), 2.5), (_t, k) => Math.sin(Math.PI * k) ** 2.5), 23, 0.055, -0.4, 0.3);
      return a.finish(-28);
    },
  },
};

/** On or off, forty-four times a second. */
function at44(r: Rnd, t: number): boolean {
  const slot = Math.floor(t * 44);
  if (slot !== last) (last = slot), (on = r() > 0.5);
  return on;
}
let last = -1;
let on = false;

const beds: Array<{ key: string; file: string; loop: number; idea: string }> = [];
for (const [key, b] of Object.entries(BEDS)) {
  const file = `${key}.ogg`;
  const loop = b.make();
  if (!only || key.startsWith(only)) console.log(encode(join(out, file), loop, '64k'));
  beds.push({ key, file, loop: loop[0].length / SR, idea: b.idea });
}
writeFileSync(join(out, 'ambience.json'), `${JSON.stringify({ origin: 'synth', licence: 'own', source: 'tools/audio/ambience.ts', beds }, null, 1)}\n`);
