/**
 * pnpm audio:music — writes public/assets/audio/music/*.ogg and music.json (Phase 5, first attempt
 * at the score, C102). Everything is synthesised here. Dark industrial electronics: sub, detuned
 * saws, metal percussion. A fight has three stems of the same piece that start together and loop
 * without a seam: `calm` always plays, `tension` and `flatline` fade in with the state of the fight.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crush, drive, env, filter, fm, glide, make, mix, modes, noise, rng, room, shape, SR, stack, tone, type Buf } from './dsp';
import { encode, Loop, type Stereo } from './loop';

const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/audio/music');
mkdirSync(out, { recursive: true });
/** --only=march,crypt: whole pieces by key. */
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');

/** MIDI note to Hz. */
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const cache = new Map<string, Buf>();
const once = (key: string, f: () => Buf): Buf => {
  let b = cache.get(key);
  if (!b) cache.set(key, (b = f()));
  return b;
};

/* ---------- instruments ---------- */
let R = rng(2111);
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
  /** Bars of the layers shorter than the piece. */
  short?: Record<string, number>;
  /** Its own noise, whatever was rendered before it. The first three pieces share theirs and are made together. */
  seed?: number;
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

/** Lustrum II, the legions and the Hills: C minor, a march with its boots on the wrong beat. */
const MARCH = [36, 36, 44, 43, 36, 36, 41, 43];
const MARCH_CHORDS = [[48, 55, 60, 63], [48, 55, 58, 63], [44, 56, 60, 63], [43, 55, 59, 62], [48, 55, 60, 63], [48, 55, 58, 63], [41, 56, 60, 65], [43, 55, 59, 65]];
/** Lustrum III, the river and the dead: F sharp, half time, the flat second as a second home. */
const CRYPT = [30, 30, 31, 30, 38, 37, 31, 30];
const CRYPT_CHORDS = [[54, 57, 61], [54, 57, 61, 64], [55, 59, 62], [54, 57, 61], [50, 57, 62, 66], [49, 56, 61, 65], [55, 59, 62, 66], [54, 57, 61]];
/** The road: A minor, never landing for long. */
const ROAD = [33, 33, 29, 31, 33, 33, 38, 28];
const ROAD_CHORDS = [[57, 60, 64, 67], [57, 60, 64, 69], [53, 60, 64, 69], [55, 59, 62, 69], [57, 60, 64, 67], [57, 60, 64, 71], [50, 57, 60, 65], [52, 56, 59, 62]];
/** The name chiselled off: D minor going down by step, twelve bars, no drums. */
const ASHES = [[38, [57, 62, 65]], [36, [57, 60, 65]], [34, [58, 62, 65]], [33, [57, 61, 64]], [31, [58, 62, 67]], [33, [57, 61, 67]]] as const;
/** The way out: the notes of home, turned towards F major. */
const DAWN = [[34, [58, 62, 65, 69]], [36, [55, 60, 64, 67]], [38, [57, 62, 65, 69]], [29, [57, 60, 65, 69]], [34, [58, 62, 65, 72]], [36, [55, 60, 64, 72]], [41, [57, 60, 65, 72]], [36, [58, 60, 64, 67]]] as const;
const DAWN_TUNE: Array<[number, number, number]> = [[0, 74, 2], [2, 77, 1], [3, 76, 1], [4, 72, 3], [8, 69, 2], [10, 72, 1], [11, 74, 1], [12, 77, 3], [16, 74, 2], [18, 77, 1], [19, 81, 1], [20, 79, 3], [24, 77, 2], [26, 76, 1], [27, 74, 1], [28, 72, 3]];

const boots = () => once('boots', () => room(mix([env(filter(noise(0.09, R), 'low', 900), 0.002, 0.07), 1], [env(tone(0.16, glide(120, 52, 0.4)), 0.002, 0.14), 0.9], [env(filter(noise(0.05, R), 'band', 2600), 0.001, 0.02), 0.25, 0.02]), 0.3, 1, 0.2));
const low = (n: number, len: number) => once(`sub${n}/${len}`, () => shape(tone(len, hz(n), { harmonics: 3, tilt: 2 }), (t, k) => Math.min(1, t * 12) * (1 - k) ** 1.2));
/** A choir with no mouths: a pad through two vowels. */
const choir = (n: number, len: number) =>
  once(`choir${n}/${len}`, () => {
    const src = stack(len, (t) => hz(n) * (1 + 0.004 * Math.sin(t * 30)), 4, 0.01, R);
    return shape(mix([filter(src, 'band', (_t, k) => 420 + 380 * Math.sin(Math.PI * k), 3), 1], [filter(src, 'band', 1150, 5), 0.45]), (t, k) => Math.min(1, t * 1.2) * Math.min(1, (1 - k) * len));
  });
/** A siren heard through three streets. */
const siren = (len: number) => once(`siren${len}`, () => shape(filter(stack(len, (t) => 520 + 170 * Math.sin(t * 2.6), 2, 0.006, R), 'band', 900, 2), (_t, k) => Math.sin(Math.PI * k)));

const PIECES: Record<string, Piece> = {
  fight: {
    bpm: 104,
    bars: 32,
    short: { tension: 16, flatline: 8 },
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
    short: { tension: 16, flatline: 8 },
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
  march: {
    bpm: 112,
    bars: 32,
    short: { tension: 16, flatline: 8 },
    seed: 82,
    layers: {
      calm() {
        const l = new Loop(32, 112);
        const call: Array<[number, number, number]> = [[0, 0, 0.9], [1.5, 0, 0.3], [2, 3, 0.9], [4, 7, 1.8], [8, 8, 0.9], [9.5, 7, 0.3], [10, 3, 0.9], [12, 2, 1.8]];
        for (let b = 0; b < 32; b++) {
          const root = MARCH[b % 8]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, MARCH_CHORDS[b % 8]!, part % 2 ? 1900 : 1300, 0.36);
          steps(l, b, 'x...x...x...x...', (at, g, i) => l.put(boots(), at, 0.55 * g, i % 8 ? 0.25 : -0.25, 0.25));
          steps(l, b, part ? 'x.....x...x.....' : 'x.........x.....', (at, g) => l.put(kick(), at, 0.75 * g));
          // The field drum, always a hair of a roll before the bar.
          steps(l, b, b % 4 === 3 ? '..o.o.oo..o.oooo' : '..o...oo..o...o.', (at, g) => l.put(snare(), at, 0.26 * g, 0.15, 0.25));
          steps(l, b, 'x..x..x.x..x....', (at, g, i) => l.put(bass(root + (i === 11 ? 7 : 0), 0.24, 0.35 + part * 0.1), at, 0.6 * g));
          if (part === 1 || part === 3) for (let i = 0; i < 8; i++) l.put(pluck(root + 24 + [0, 7, 12, 7, 15, 7, 12, 7][i]!, 1.2), b * 4 + i / 2, 0.14, i % 2 ? 0.55 : -0.55, 0.3);
          if (part === 2 && b % 2 === 1) l.echo(glass(MARCH_CHORDS[b % 8]![3]! + 12), b * 4 + 0.5, 0.14, -0.4, 0.75);
          if (b % 8 === 5) l.put(chatter(b % 5), b * 4 + 3, 0.08, 0.5, 0.4);
        }
        for (const start of [32, 96]) for (const [at, n, len] of call) l.put(brass(48 + n, len), start + at, 0.26, -0.15, 0.6);
        rain(l, 0.04);
        return l.finish(-21, { pump: 0.16, size: 1.9 });
      },
      tension() {
        const l = new Loop(16, 112);
        for (let b = 0; b < 16; b++) {
          const root = MARCH[b % 8]!;
          steps(l, b, b % 4 === 3 ? 'x.x.x.x.x.x.xxxx' : 'x...x...x...x...', (at, g) => l.put(kick(), at, g));
          steps(l, b, b % 8 === 7 ? 'x.xxx.xxx.xxxxxx' : 'o.xoo.xoo.xoo.xx', (at, g) => l.put(snare(), at, 0.42 * g, 0.1, 0.25));
          steps(l, b, 'x.xxx.xxx.xxx.xx', (at, g, i) => l.put(bass(root + (i % 8 === 6 ? 12 : i === 15 ? 1 : 0), 0.12, 1), at, 0.62 * g));
          steps(l, b, '..x...x...x...x.', (at, g) => l.put(hat(true), at, 0.2 * g, -0.3));
          steps(l, b, b % 2 ? 'x.......x..x....' : 'x...............', (at, g, i) => l.put(metal(i + b), at, 0.3 * g, i ? 0.6 : -0.6, 0.35));
          if (b % 4 === 0) l.put(brass(root + 12, 1), b * 4, 0.3, 0.2, 0.5);
          if (b % 4 === 1) for (const at of [2, 2.5, 3]) l.put(brass(root + 19, 0.22), b * 4 + at, 0.24, 0.2, 0.5);
          if (b % 8 === 7) l.put(riser(4 * l.beat), b * 4, 0.24, 0, 0.4);
        }
        return l.finish(-20, { pump: 0.28, grit: 1.4 });
      },
      flatline: () => flatline(8, 112, MARCH, -23),
    },
  },
  crypt: {
    bpm: 92,
    bars: 24,
    short: { tension: 12, flatline: 8 },
    seed: 83,
    layers: {
      calm() {
        const l = new Loop(24, 92);
        const r = rng(83);
        for (let b = 0; b < 24; b++) {
          const root = CRYPT[b % 8]!;
          const notes = CRYPT_CHORDS[b % 8]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, notes, 950 + part * 300, 0.34);
          notes.forEach((n, i) => l.put(choir(n + (part === 2 && i === 0 ? 12 : 0), 4 * l.beat + 0.5), b * 4, 0.12, i % 2 ? 0.6 : -0.6, 0.8));
          l.put(low(root + 12, 1.9), b * 4, 0.75);
          if (b % 2) l.put(low(root + 12, 0.7), b * 4 + 2.75, 0.5);
          steps(l, b, 'x.........o.....', (at, g) => l.put(kick(), at, 0.7 * g));
          steps(l, b, '........x.......', (at) => l.put(snare(), at, 0.26, 0, 0.6));
          if (part) steps(l, b, '...x..x....x.x..', (at, g, i) => l.put(bass(root + 12 + (i === 13 ? 1 : 0), 0.16, 0.5), at, 0.42 * g));
          steps(l, b, part ? 'o.oo.o.oo.oo.ooo' : '....o.......o.o.', (at, g, i) => l.put(hat(false), at, 0.16 * g, i % 3 ? 0.5 : -0.5));
          if (b % 4 === 0) l.put(bell(root + 36), b * 4, 0.24, b % 8 ? 0.5 : -0.5, 0.9);
          // Voices on a bad line, never where they are expected.
          if (r() < 0.45) l.echo(chatter(b % 5), b * 4 + Math.floor(r() * 12) / 4, 0.07, r() - 0.5, 0.75, 2);
          if (part && r() < 0.6) l.echo(glass(notes[Math.floor(r() * notes.length)]! + 24, 1.6), b * 4 + 1.5, 0.1, 0.5, 1.25);
        }
        return l.finish(-21.5, { size: 2.6, pump: 0.12 });
      },
      tension() {
        const l = new Loop(12, 92);
        for (let b = 0; b < 12; b++) {
          const root = CRYPT[b % 8]!;
          steps(l, b, b % 4 === 3 ? 'x..x..x...x.xx.x' : 'x..x......x..x..', (at, g) => l.put(kick(), at, g));
          steps(l, b, b % 4 === 3 ? '....x.......x.xx' : '....x.......x...', (at, g) => l.put(snare(), at, 0.6 * g, 0, 0.4));
          for (let i = 0; i < 24; i++) if (i % 6 < (b % 2 ? 5 : 3)) l.put(hat(false), b * 4 + i / 6, 0.2, i % 2 ? 0.6 : -0.6);
          steps(l, b, 'xx.xx.x.xx.xx.xx', (at, g, i) => l.put(bass(root + 12 + (i > 12 ? 1 : i % 5 === 4 ? 12 : 0), 0.14, 1.1), at, 0.6 * g));
          steps(l, b, '..x..x..x....x..', (at, g, i) => l.put(metal(i + b), at, 0.26 * g, i % 2 ? 0.8 : -0.8, 0.5));
          if (b % 4 === 2) l.put(brass(root + 25, 1.4), b * 4, 0.26, 0, 0.8);
          if (b % 4 === 3) l.put(riser(4 * l.beat), b * 4, 0.24, 0, 0.5);
        }
        return l.finish(-20, { pump: 0.28, grit: 1.5, size: 2 });
      },
      flatline: () => flatline(8, 92, CRYPT.map((n) => n + 12), -23),
    },
  },
  road: {
    bpm: 84,
    bars: 24,
    short: { tension: 12 },
    seed: 84,
    layers: {
      calm() {
        const l = new Loop(24, 84);
        for (let b = 0; b < 24; b++) {
          const root = ROAD[b % 8]!;
          const notes = ROAD_CHORDS[b % 8]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, notes, 1000 + part * 300, 0.4);
          l.put(low(root + 12, 1.6), b * 4, 0.55);
          // A small motor under the walk.
          steps(l, b, 'x.o.o.x.o.o.x.o.', (at, g, i) => l.put(pluck(root + 24 + (i === 6 ? 7 : i === 12 ? 12 : 0), 1.6), at, 0.2 * g, i % 4 ? 0.35 : -0.35, 0.25));
          if (part) steps(l, b, 'x.....o...x.....', (at, g) => l.put(kick(), at, 0.45 * g));
          if (part) steps(l, b, '....o.......o...', (at) => l.put(metal(b), at, 0.2, 0.4, 0.6));
          steps(l, b, '..o...o...o...o.', (at, g) => l.put(hat(false), at, 0.16 * g, -0.45));
          if (b % 2) l.echo(glass(notes[(b >> 1) % 4]! + 12, 1.6), b * 4 + (part === 1 ? 0.5 : 2), 0.13, b % 4 === 1 ? 0.5 : -0.5, 0.75);
          if (b % 8 === 7) l.put(chatter(b % 5), b * 4 + 2, 0.05, -0.6, 0.5);
        }
        rain(l, 0.07);
        return l.finish(-23, { size: 2.1, pump: 0.08 });
      },
      tension() {
        const l = new Loop(12, 84);
        for (let b = 0; b < 12; b++) {
          const root = ROAD[b % 8]!;
          steps(l, b, 'x...x...x...x...', (at, g) => l.put(kick(), at, 0.7 * g));
          steps(l, b, 'xoooxoooxoooxoox', (at, g, i) => l.put(hat(false), at, 0.24 * g, i % 2 ? 0.5 : -0.5));
          steps(l, b, 'x.xx..x.x.xx..xx', (at, g, i) => l.put(bass(root + (i === 15 ? 13 : 12), 0.15, 0.7), at, 0.5 * g));
          if (b % 4 === 1) l.put(siren(4.5), b * 4, 0.1, b % 8 === 1 ? -0.7 : 0.7, 0.9);
          if (b % 4 === 3) steps(l, b, '........o.o.oooo', (at, g) => l.put(snare(), at, 0.4 * g, 0, 0.4));
        }
        return l.finish(-24, { pump: 0.2, size: 1.8 });
      },
    },
  },
  defeat: {
    bpm: 56,
    bars: 12,
    seed: 85,
    layers: {
      calm() {
        const l = new Loop(12, 56);
        for (let b = 0; b < 12; b++) {
          const [root, notes] = ASHES[b % 6]!;
          chord(l, b * 4, 4, [...notes], b < 6 ? 700 : 1000, 0.5);
          notes.forEach((n, i) => b >= 6 && l.put(choir(n, 4 * l.beat + 0.5), b * 4, 0.13, i - 1, 0.8));
          l.put(low(root, 3.6), b * 4, 0.7);
          // A heart that has not been told yet.
          if (b % 2 === 0) l.put(heart(), b * 4, 0.4);
          if (b % 3 === 0) l.put(bell(38 + (b % 6 ? 7 : 12)), b * 4 + 2, 0.24, b % 6 ? 0.5 : -0.4, 0.9);
          l.echo(glass(notes[2 - (b % 3)]! + 12, 2.4), b * 4 + 1, 0.12, b % 2 ? 0.4 : -0.4, 1.5, 2);
          if (b === 11) l.put(chatter(3), b * 4 + 2, 0.04, 0.5, 0.8);
        }
        rain(l, 0.14);
        return l.finish(-23, { size: 2.8 });
      },
    },
  },
  ending: {
    bpm: 76,
    bars: 24,
    seed: 86,
    layers: {
      calm() {
        const l = new Loop(24, 76);
        for (let b = 0; b < 24; b++) {
          const [root, notes] = DAWN[b % 8]!;
          const part = Math.floor(b / 8);
          chord(l, b * 4, 4, [...notes], 1300 + part * 700, 0.42);
          l.put(low(root, 2.8), b * 4, 0.6);
          if (part) {
            steps(l, b, 'x.....o.x.......', (at, g) => l.put(kick(), at, 0.55 * g));
            steps(l, b, '....x.......x..o', (at, g) => l.put(snare(), at, 0.2 * g, 0, 0.6));
            for (let i = 0; i < 8; i++) l.put(pluck(notes[[0, 2, 1, 3, 2, 1, 3, 2][i]!]! + 12), b * 4 + i / 2, 0.12, i % 2 ? 0.5 : -0.5, 0.35);
          }
          if (part === 2) notes.slice(0, 3).forEach((n, i) => l.put(brass(n - 12, 4 * l.beat * 0.9), b * 4, 0.12, i - 1, 0.6));
          if (b === 7 || b === 15) l.put(riser(4 * l.beat), b * 4, 0.16, 0, 0.6);
          if (b % 8 === 0) l.put(bell(53), b * 4, 0.2, 0.4, 0.9);
        }
        for (const part of [0, 32, 64]) for (const [at, n, len] of DAWN_TUNE) l.echo(glass(n, 1 + len * 0.6), part + at, part ? 0.2 : 0.15, 0.2, 0.75, 2);
        rain(l, 0.05);
        return l.finish(-21, { size: 2.6, pump: 0.08 });
      },
    },
  },
};

const list: Array<{ key: string; bpm: number; layers: Array<{ name: string; file: string; loop: number }> }> = [];
const wants = (key: string) => !only || only.includes(key);
for (const [key, p] of Object.entries(PIECES)) {
  const layers: (typeof list)[number]['layers'] = [];
  if (p.seed) {
    cache.clear();
    R = rng(p.seed);
  }
  const make = wants(key) || (!p.seed && Object.entries(PIECES).some(([k, q]) => !q.seed && wants(k)));
  for (const [name, render] of Object.entries(p.layers)) {
    const file = `${key}-${name}.ogg`;
    const n = Math.round(((p.short?.[name] ?? p.bars) * 240 * SR) / p.bpm);
    if (make) {
      const loop = render();
      if (loop[0].length !== n) throw new Error(`${file}: ${loop[0].length} samples, ${n} declared`);
      if (wants(key)) console.log(encode(join(out, file), loop));
    }
    layers.push({ name, file, loop: n / SR });
  }
  list.push({ key, bpm: p.bpm, layers });
}
writeFileSync(join(out, 'music.json'), `${JSON.stringify({ origin: 'synth', licence: 'own', source: 'tools/audio/music.ts', pieces: list }, null, 1)}\n`);
