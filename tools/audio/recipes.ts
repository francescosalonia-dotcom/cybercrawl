/**
 * Every sound of the fight (Phase 5, E2). Direction: Roman instruments and tools played through
 * broken machines, rain and cheap speakers; no synthwave. `level` is the loudness of the file in
 * dBFS; the balance between cues is decided in src/app/src/audio/sounds.ts.
 */
import { crush, drive, env, filter, gain, glide, make, mix, modes, noise, room, shape, tone, type Buf, type Rnd } from './dsp';

export interface Recipe {
  variants: number;
  level: number;
  /** What it is meant to sound like (goes in the manifest). */
  idea: string;
  make: (r: Rnd, variant: number) => Buf;
}

const j = (r: Rnd, x: number, by = 0.08) => x * (1 + (r() - 0.5) * 2 * by);

/* ---------- materials ---------- */
const IRON = [1, 1.52, 2.32, 2.95, 3.87, 5.13, 6.61, 8.2];
const BLADE = [1, 1.98, 2.74, 3.61, 4.97, 6.43, 7.9];
const BELL = [0.5, 1, 1.19, 1.5, 2, 2.74, 3.01, 4.1];

const whoosh = (r: Rnd, s: number, lo: number, hi: number, q = 1.4) =>
  shape(filter(noise(s, r), 'band', (_t, k) => lo + (hi - lo) * Math.sin(Math.PI * k ** 0.8), q), (_t, k) => Math.sin(Math.PI * k ** 0.7) ** 2);
const thud = (r: Rnd, s: number, from: number, to: number) =>
  mix([env(tone(s, glide(j(r, from), to, 0.35)), 0.001, s * 0.9), 1], [env(filter(noise(0.05, r), 'low', 900), 0.0005, 0.05), 0.9]);
const click = (r: Rnd, hz: number, s = 0.02) => env(filter(noise(s, r), 'band', hz, 2), 0.0003, s);
const clang = (r: Rnd, base: number, decay: number, set = IRON) => mix([modes(decay * 1.1, base, set, decay, r, { spread: 0.05 }), 0.5], [click(r, base * 4), 1.2]);
const flesh = (r: Rnd) => mix([env(filter(noise(0.14, r), 'band', glide(1500, 300), 1.1), 0.001, 0.11), 1], [thud(r, 0.18, 170, 52), 1.1]);
const hiss = (r: Rnd, s: number) => env(filter(noise(s, r), 'high', glide(3800, 6500)), 0.004, s);
const servo = (r: Rnd, s: number, from: number, to: number) =>
  shape(filter(drive(tone(s, glide(j(r, from), to), { harmonics: 14 }), 2), 'band', glide(700, 1500), 1.5), (t, k) => Math.sin(Math.PI * k) * (0.75 + 0.25 * Math.sin(t * 380)));
/** A modem's stutter: steps of pitch, coarse converter. */
const data = (r: Rnd, s: number, rate: number, lo: number, hi: number) => {
  const steps = Array.from({ length: Math.ceil(s * rate) + 1 }, () => ({ f: lo * (hi / lo) ** r(), on: r() > 0.22 }));
  let ph = 0;
  return crush(
    make(s, (t) => {
      const st = steps[Math.floor(t * rate)]!;
      ph += st.f / 48000;
      return st.on ? Math.sign(Math.sin(ph * Math.PI * 2)) * 0.5 + Math.sin(ph * Math.PI * 4) * 0.4 : 0;
    }),
    5,
    6,
  );
};
/** Many throats on the same vowel, each a little out of tune. */
const crowd = (r: Rnd, s: number, pitch: number, rise: number, open: number) => {
  let sum = new Float32Array(Math.round(s * 48000));
  for (let v = 0; v < 26; v++) {
    const f0 = pitch * 2 ** ((r() - 0.5) * 1.5);
    const wob = 3 + r() * 5;
    const off = r() * 6;
    const start = r() * 0.12;
    const voice = shape(tone(s, (t, k) => f0 * (1 + rise * k) * (1 + 0.018 * Math.sin(t * wob * 6 + off)), { harmonics: 18, tilt: 0.9, phase: r() }), (t) => Math.min(1, Math.max(0, (t - start) * 9)) * (0.6 + r() * 0.02));
    sum = mix([sum, 1], [voice, 0.06 + r() * 0.05]) as typeof sum;
  }
  const breath = noise(s, r);
  const body = mix([sum, 1], [breath, 0.35]);
  return mix([filter(body, 'band', 650 * open, 2.2), 1], [filter(body, 'band', 1150 * open, 2.6), 0.8], [filter(body, 'band', 2600, 2), 0.35]);
};
/** Cornu: a long brass horn, its edge opening with the breath, through a torn speaker cone. */
const cornu = (s: number, f: number, o: { attack?: number; grit?: number; bend?: number } = {}) => {
  const a = o.attack ?? 0.06;
  const raw = tone(s, (t, k) => f * (1 - 0.035 * Math.exp(-t * 22)) * (1 + (o.bend ?? 0) * k) * (1 + 0.004 * Math.sin(t * 31)), { harmonics: 24, tilt: 0.85 });
  const bright = filter(raw, 'low', (t, k) => f * (2 + 7 * Math.min(1, t / (a * 2)) * (1 - k * 0.6)), 0.9);
  return shape(drive(bright, o.grit ?? 1.8), (t, k) => Math.min(1, t / a) * Math.min(1, (1 - k) * 5));
};
const grains = (r: Rnd, n: number, over: number, make1: (r: Rnd, i: number) => Buf) => mix(...Array.from({ length: n }, (_, i): [Buf, number, number] => [make1(r, i), 0.4 + r() * 0.6, over * r() ** 1.4]));
const stone = (r: Rnd, hz: number) => mix([env(filter(noise(0.05, r), 'band', j(r, hz, 0.3), 3), 0.0005, 0.05), 1], [modes(0.06, j(r, hz * 0.7, 0.3), [1, 1.7, 2.6], 0.05, r), 0.5]);
const paper = (r: Rnd, s: number) => shape(filter(noise(s, r), 'band', glide(j(r, 2600), 5200), 0.8), (_t, k) => Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 1.5 * (0.7 + r() * 0.3));

/* ---------- the list ---------- */
export const RECIPES: Record<string, Recipe> = {
  /* What an actor does: heard first, always softer than what it causes. */
  'cast.blade': { variants: 3, level: -20, idea: 'A short sword leaves its rest', make: (r) => mix([whoosh(r, 0.2, 700, 3600), 1], [modes(0.22, j(r, 2100), BLADE, 0.18, r), 0.05]) },
  'cast.blunt': { variants: 3, level: -19, idea: 'Something heavy is raised', make: (r) => mix([whoosh(r, 0.24, 200, 1100, 1), 1], [servo(r, 0.2, 70, 120), 0.35]) },
  'cast.net': { variants: 3, level: -21, idea: 'A line opens, modem chatter', make: (r) => env(filter(data(r, 0.2, 46, 420, 2600), 'band', 1500, 0.8), 0.004, 0.28) },
  'cast.med': { variants: 3, level: -21, idea: 'An injector loads: valve, hiss', make: (r) => mix([click(r, 2300), 1], [hiss(r, 0.16), 0.5, 0.03], [click(r, 1500), 0.8, 0.13]) },
  'cast.crowd': { variants: 3, level: -21, idea: 'A breath into a cracked megaphone', make: (r) => mix([env(filter(drive(tone(0.2, glide(j(r, 480), 760), { harmonics: 9 }), 3), 'band', 1400, 2.5), 0.02, 0.2), 0.6], [whoosh(r, 0.2, 900, 2200), 0.6]) },
  'cast.forge': { variants: 3, level: -20, idea: 'Servos wind up', make: (r) => mix([servo(r, 0.22, 95, 260), 1], [click(r, 1900), 0.6]) },
  'cast.shadow': { variants: 3, level: -23, idea: 'Cloth, then nothing', make: (r) => whoosh(r, 0.18, 350, 1500, 0.8) },
  'cast.shot': { variants: 3, level: -20, idea: 'A string is wound, a latch drops', make: (r) => mix([servo(r, 0.15, 160, 420), 0.7], [click(r, 2600), 1, 0.13]) },
  'cast.plain': { variants: 2, level: -22, idea: 'A plain gesture', make: (r) => whoosh(r, 0.18, 500, 2000) },

  /* What it leaves on the target, by material. */
  'hit.blade': { variants: 4, level: -14, idea: 'Iron bites, a piston lands behind it', make: (r) => room(mix([clang(r, j(r, 1150), 0.24, BLADE), 0.7], [env(filter(noise(0.12, r), 'band', glide(5200, 1500), 1.2), 0.0005, 0.1), 1], [thud(r, 0.16, 190, 62), 0.7]), 0.2, 0.6, 0.15) },
  'hit.blunt': { variants: 4, level: -13, idea: 'A baton on armour', make: (r) => room(mix([thud(r, 0.28, 180, 42), 1.3], [clang(r, j(r, 310), 0.3), 0.55], [env(filter(noise(0.08, r), 'low', 2200), 0.0005, 0.07), 0.8]), 0.22, 0.8, 0.2) },
  'hit.net': { variants: 4, level: -15, idea: 'A current through a bad line', make: (r) => mix([env(filter(data(r, 0.26, 70, 160, 3800), 'band', glide(2600, 700), 0.8), 0.0005, 0.26), 1], [env(drive(tone(0.2, j(r, 58), { harmonics: 30 }), 4), 0.001, 0.2), 0.35], [click(r, 3600), 0.8]) },
  'hit.med': { variants: 4, level: -16, idea: 'A needle, a valve, pressure let go', make: (r) => mix([env(modes(0.09, j(r, 3300), [1, 1.6, 2.3], 0.07, r), 0.0003, 0.08), 0.5], [thud(r, 0.12, 150, 70), 0.7], [hiss(r, 0.24), 0.45, 0.035]) },
  'hit.crowd': { variants: 4, level: -15, idea: 'A shout through a horn, feedback', make: (r) => mix([env(filter(drive(crowd(r, 0.24, 190, -0.25, 1.1), 5), 'band', 1300, 1), 0.002, 0.26), 1], [thud(r, 0.2, 130, 48), 0.9], [env(tone(0.2, j(r, 2450)), 0.03, 0.18), 0.1]) },
  'hit.forge': { variants: 4, level: -13, idea: 'A hammer on hot iron', make: (r) => room(mix([clang(r, j(r, 540), 0.4), 0.9], [thud(r, 0.2, 210, 55), 1], [grains(r, 5, 0.16, (q) => click(q, 5200)), 0.35, 0.02]), 0.2, 0.7, 0.2) },
  'hit.shadow': { variants: 4, level: -16, idea: 'A short blade through cloth, no ring', make: (r) => mix([env(filter(noise(0.1, r), 'band', glide(4200, 900), 1.6), 0.0008, 0.08), 1], [thud(r, 0.11, 130, 60), 0.9]) },
  'hit.shot': { variants: 4, level: -14, idea: 'A bolt: string snap, then the impact', make: (r) => room(mix([click(r, 1800, 0.03), 1.2], [env(filter(noise(0.16, r), 'band', glide(6200, 700), 1), 0.0005, 0.13), 0.9], [thud(r, 0.16, 240, 60), 1]), 0.25, 0.9, 0.2) },
  'hit.plain': { variants: 3, level: -16, idea: 'A dull blow', make: (r) => flesh(r) },

  /* Weight, added under the material. */
  'impact.light': { variants: 3, level: -20, idea: 'Skin and cloth', make: (r) => flesh(r) },
  'impact.heavy': { variants: 3, level: -11, idea: 'The ground answers', make: (r) => room(mix([drive(thud(r, 0.5, 120, 30), 2.2), 1.3], [env(filter(noise(0.35, r), 'low', glide(1800, 160)), 0.001, 0.32), 0.7]), 0.3, 1.2, 0.35) },
  'block.hit': { variants: 4, level: -15, idea: 'Travertine takes it: a dry stop, chips falling', make: (r) => mix([stone(r, 900), 1.4], [thud(r, 0.09, 230, 110), 0.8], [grains(r, 9, 0.24, (q) => stone(q, 2600)), 0.35, 0.03]) },
  'block.gain': { variants: 3, level: -18, idea: 'Slabs slide shut', make: (r) => mix([shape(filter(noise(0.18, r), 'band', glide(500, 900), 1.4), (_t, k) => k ** 0.7 * (0.6 + r() * 0.4)), 0.9], [stone(r, 620), 1.6, 0.17], [thud(r, 0.1, 160, 90), 0.8, 0.17]) },
  drip: { variants: 3, level: -20, idea: 'Drops on wet stone', make: (r) => grains(r, 4, 0.16, (q) => env(tone(0.06, glide(j(q, 900, 0.3), 1700)), 0.001, 0.05)) },

  /* States. */
  heal: { variants: 2, level: -18, idea: 'Two heartbeats and a suture pulled tight', make: (r) => mix([thud(r, 0.16, 90, 50), 1], [thud(r, 0.16, 76, 46), 0.8, 0.17], [shape(filter(noise(0.2, r), 'band', glide(1800, 3600), 5), (_t, k) => k * (1 - k) * 4), 0.35, 0.08], [env(tone(0.4, 392, { harmonics: 3, tilt: 2 }), 0.05, 0.45), 0.16, 0.1]) },
  buff: { variants: 2, level: -20, idea: 'A sistrum shaken once', make: (r) => grains(r, 14, 0.2, (q) => env(modes(0.09, j(q, 5200, 0.25), [1, 1.41, 1.93], 0.08, q), 0.0005, 0.08)) },
  debuff: { variants: 2, level: -19, idea: 'A tibia sags out of tune', make: (r) => shape(filter(drive(mix([tone(0.32, glide(j(r, 330), 262), { harmonics: 9, odd: true }), 1], [tone(0.32, glide(j(r, 338), 255), { harmonics: 9, odd: true }), 0.8]), 1.6), 'low', 1900), (_t, k) => Math.min(1, k * 14) * (1 - k) ** 1.2) },
  marked: { variants: 2, level: -20, idea: 'A lens finds its focus', make: (r) => mix([servo(r, 0.1, 900, 1900), 0.4], [env(tone(0.09, 1760, { harmonics: 2 }), 0.001, 0.08), 0.6, 0.1], [env(tone(0.12, 2349, { harmonics: 2 }), 0.001, 0.1), 0.5, 0.17]) },
  stress: { variants: 3, level: -20, idea: 'A thin whine behind the eyes', make: (r) => shape(mix([tone(0.4, (t) => 2900 + 160 * Math.sin(t * 60)), 0.3], [filter(noise(0.4, r), 'band', 3300, 7), 0.8], [tone(0.4, j(r, 61), { harmonics: 6 }), 0.35]), (t, k) => Math.min(1, t * 30) * (1 - k) ** 1.5 * (r() < 0.004 ? 0.2 : 1)) },
  calm: { variants: 2, level: -23, idea: 'A breath let out', make: (r) => shape(filter(noise(0.5, r), 'band', glide(1100, 420), 1), (_t, k) => Math.sin(Math.PI * k ** 0.5) ** 1.4) },
  delay: { variants: 2, level: -17, idea: 'A gear slips back, tooth by tooth', make: (r) => mix(...[0, 0.07, 0.155, 0.26].map((d, i): [Buf, number, number] => [mix([modes(0.09, 760 - i * 120, IRON, 0.07, r), 0.7], [click(r, 1700 - i * 200), 1]), 1 - i * 0.12, d])) },
  accelerate: { variants: 2, level: -18, idea: 'The same gear, wound forward', make: (r) => mix(...[0, 0.09, 0.155, 0.2].map((d, i): [Buf, number, number] => [mix([modes(0.08, 520 + i * 170, IRON, 0.06, r), 0.7], [click(r, 1500 + i * 350), 1]), 0.7 + i * 0.12, d])) },
  interrupt: { variants: 2, level: -13, idea: 'A cable torn out mid-sentence', make: (r) => room(mix([env(drive(tone(0.12, glide(1500, 90), { harmonics: 12 }), 4), 0.001, 0.13), 0.8], [env(filter(noise(0.22, r), 'high', 2600), 0.0005, 0.12), 0.9], [thud(r, 0.24, 160, 38), 1.2, 0.05]), 0.25, 0.8, 0.2) },
  resist: { variants: 2, level: -17, idea: 'It glances off', make: (r) => mix([clang(r, j(r, 420), 0.18), 0.8], [thud(r, 0.1, 140, 90), 0.8]) },
  sync: { variants: 2, level: -16, idea: 'Two strings struck as one', make: (r) => room(mix([modes(0.7, 294, [1, 2, 3.01, 4.03, 5.06], 0.7, r, { spread: 0.004 }), 0.6], [modes(0.7, 440, [1, 2, 3.01, 4.03, 5.06], 0.7, r, { spread: 0.004 }), 0.6, 0.055], [click(r, 2800), 0.8]), 0.3, 1, 0.3) },
  combo: { variants: 2, level: -16, idea: 'The answer: three strings, rising', make: (r) => room(mix(...[294, 440, 587].map((f, i): [Buf, number, number] => [modes(0.5, f, [1, 2, 3.01, 4.03], 0.5, r, { spread: 0.004 }), 0.6 + i * 0.12, i * 0.06])), 0.3, 1, 0.3) },
  program: { variants: 2, level: -18, idea: 'A numen boots: hydraulis pipe and data', make: (r) => mix([shape(tone(0.6, 196, { harmonics: 8, odd: true, tilt: 1.4 }), (_t, k) => Math.min(1, k * 8) * (1 - k)), 0.7], [shape(tone(0.6, 294.6, { harmonics: 6, odd: true, tilt: 1.4 }), (_t, k) => Math.min(1, k * 4) * (1 - k)), 0.5], [env(filter(data(r, 0.3, 40, 800, 3200), 'band', 2200), 0.01, 0.3), 0.25]) },
  'program-end': { variants: 1, level: -20, idea: 'The pipe loses its air', make: (r) => shape(mix([tone(0.4, glide(196, 120), { harmonics: 7, odd: true, tilt: 1.4 }), 0.8], [filter(noise(0.4, r), 'band', 900), 0.2]), (_t, k) => (1 - k) ** 1.6 * Math.min(1, k * 20)) },
  glitch: { variants: 3, level: -18, idea: 'A frame drops', make: (r) => filter(data(r, 0.16, 90, 90, 5200), 'high', 300) },

  /* Turning points. */
  flatline: { variants: 1, level: -14, idea: 'The monitor holds one note as the floor drops', make: (r) => room(mix([thud(r, 0.7, 95, 28), 1.4], [shape(drive(tone(1.15, 932, { harmonics: 3, tilt: 2 }), 1.5), (t, k) => Math.min(1, t * 60) * (k > 0.7 ? (1 - k) / 0.3 : 1)), 0.3, 0.1]), 0.35, 1.4, 0.5) },
  toll: { variants: 1, level: -14, idea: 'A bronze bell, cracked', make: (r) => room(mix([modes(1.9, 196, BELL, 1.9, r, { damp: 0.3, spread: 0.012 }), 0.8], [click(r, 900, 0.03), 0.9]), 0.35, 1.5, 0.6) },
  stabilize: { variants: 1, level: -14, idea: 'A charge, then the heart catches', make: (r) => mix([shape(tone(0.28, glide(300, 1900), { harmonics: 4 }), (_t, k) => k ** 2), 0.3], [drive(thud(r, 0.26, 130, 40), 2), 1.3, 0.28], [thud(r, 0.18, 90, 50), 0.9, 0.62], [thud(r, 0.18, 80, 48), 0.7, 0.8], [env(tone(0.7, 440, { harmonics: 3, tilt: 2 }), 0.08, 0.7), 0.2, 0.55]) },
  death: { variants: 1, level: -13, idea: 'The bell again, an octave down, and rain', make: (r) => room(mix([modes(2.4, 98, BELL, 2.4, r, { damp: 0.28, spread: 0.014 }), 0.9], [drive(thud(r, 0.6, 90, 26), 2), 1], [shape(filter(noise(2, r), 'high', 2500), (_t, k) => k * (1 - k) * 3), 0.12]), 0.4, 1.6, 0.7) },
  kill: { variants: 3, level: -13, idea: 'A body and its iron hit the wet floor', make: (r) => room(mix([thud(r, 0.34, 130, 36), 1.3], [grains(r, 7, 0.22, (q) => clang(q, j(q, 700, 0.5), 0.12)), 0.35, 0.05], [env(filter(noise(0.4, r), 'band', glide(2600, 700)), 0.004, 0.3), 0.5, 0.05]), 0.3, 1, 0.3) },
  furor: { variants: 1, level: -13, idea: 'Everything overdriven at once', make: (r) => room(drive(mix([crowd(r, 0.9, 110, 0.5, 0.9), 1.3], [tone(0.9, glide(55, 110), { harmonics: 20 }), 0.35], [shape(noise(0.9, r), (_t, k) => k), 0.2]), 3.5), 0.25, 1, 0.3) },
  virtue: { variants: 1, level: -17, idea: 'A cornu, far off, in tune for once', make: () => mix([cornu(0.5, 294, { grit: 1.2 }), 0.7], [cornu(0.7, 440, { grit: 1.2 }), 0.6, 0.2]) },
  affliction: { variants: 1, level: -16, idea: 'A tibia bent past breaking', make: (r) => shape(filter(drive(mix([tone(0.7, glide(311, 196), { harmonics: 11, odd: true }), 1], [tone(0.7, glide(330, 185), { harmonics: 11, odd: true }), 1]), 2.4), 'low', 2400), (_t, k) => Math.min(1, k * 12) * (1 - k) * (0.85 + 0.15 * r())) },

  /* The other side. */
  summon: { variants: 2, level: -15, idea: 'Boots, a whistle through a speaker', make: (r) => room(mix([env(filter(drive(tone(0.28, (t) => 2200 + 260 * Math.sign(Math.sin(t * 150))), 2), 'band', 2400, 2), 0.004, 0.3), 0.35], [thud(r, 0.14, 120, 60), 1, 0.12], [thud(r, 0.14, 110, 56), 1, 0.27], [thud(r, 0.14, 125, 60), 1, 0.4]), 0.35, 1.2, 0.3) },
  phase: { variants: 1, level: -11, idea: 'War horn over a drum: the boss changes', make: (r) => room(mix([cornu(1.3, 98, { attack: 0.12, grit: 3 }), 0.9], [cornu(1.3, 147.5, { attack: 0.16, grit: 2.6 }), 0.6, 0.03], [drive(thud(r, 0.6, 100, 30), 2.4), 1.3], [drive(thud(r, 0.6, 100, 30), 2.4), 1, 0.42]), 0.4, 1.6, 0.6) },
  deploy: { variants: 2, level: -16, idea: 'A tripod unfolds and locks', make: (r) => mix([servo(r, 0.26, 130, 330), 0.7], [clang(r, 820, 0.1), 0.6, 0.12], [clang(r, 620, 0.14), 0.9, 0.27]) },
  destroy: { variants: 2, level: -14, idea: 'A machine comes apart', make: (r) => room(mix([thud(r, 0.26, 160, 40), 1.1], [grains(r, 12, 0.36, (q) => clang(q, j(q, 1100, 0.6), 0.1)), 0.45], [env(filter(data(r, 0.3, 50, 200, 2400), 'low', 2600), 0.002, 0.3), 0.3]), 0.25, 0.9, 0.25) },
  alarm: { variants: 1, level: -17, idea: 'The Vigiles: two dead notes', make: () => filter(drive(mix([tone(0.2, 622, { harmonics: 9, odd: true }), 1], [tone(0.24, 466, { harmonics: 9, odd: true }), 1, 0.21]), 2), 'band', 1100, 1) },
  rule: { variants: 1, level: -15, idea: 'A seal pressed on a decree', make: (r) => room(mix([thud(r, 0.3, 110, 40), 1.2], [stone(r, 500), 0.9], [cornu(0.5, 147, { grit: 2.2 }), 0.35, 0.06]), 0.35, 1.2, 0.3) },
  loot: { variants: 2, level: -19, idea: 'Denarii in a palm', make: (r) => grains(r, 6, 0.2, (q) => env(modes(0.14, j(q, 4300, 0.2), [1, 1.35, 2.1, 2.9], 0.12, q), 0.0004, 0.12)) },
  item: { variants: 1, level: -19, idea: 'A buckle, a vial uncorked', make: (r) => mix([click(r, 2100), 1], [env(tone(0.07, glide(420, 900)), 0.001, 0.06), 0.9, 0.1], [hiss(r, 0.18), 0.3, 0.12]) },

  /* The crowd. */
  'crowd.up': { variants: 3, level: -21, idea: 'A few voices catch on', make: (r) => room(shape(crowd(r, 0.75, 165, 0.12, 1), (_t, k) => Math.sin(Math.PI * k ** 0.6) ** 1.2), 0.4, 1.5, 0.35) },
  'crowd.roar': { variants: 2, level: -14, idea: 'The stands get up', make: (r) => room(shape(mix([crowd(r, 1.5, 175, 0.2, 1.08), 1], [crowd(r, 1.5, 120, 0.1, 0.95), 0.8]), (_t, k) => Math.sin(Math.PI * k ** 0.45) ** 1.1), 0.5, 1.7, 0.6) },
  'crowd.down': { variants: 2, level: -18, idea: 'They turn away', make: (r) => room(shape(crowd(r, 0.9, 130, -0.3, 0.72), (_t, k) => Math.min(1, k * 8) * (1 - k) ** 0.9), 0.4, 1.5, 0.35) },

  /* The turn. */
  turn: { variants: 1, level: -21, idea: 'One frame-drum tap: your move', make: (r) => mix([thud(r, 0.2, 150, 88), 1], [env(filter(noise(0.05, r), 'band', 1100, 1.5), 0.0005, 0.04), 0.5]) },
  draw: { variants: 3, level: -25, idea: 'Cards slide off the deck', make: (r) => mix([paper(r, 0.09), 0.9], [paper(r, 0.09), 0.8, 0.06], [paper(r, 0.1), 0.7, 0.12]) },
  shuffle: { variants: 1, level: -24, idea: 'The deck goes round again', make: (r) => grains(r, 16, 0.34, (q) => paper(q, 0.045)) },
  victory: { variants: 1, level: -14, idea: 'Two cornua over a drum, a little flat', make: (r) => room(mix([thud(r, 0.4, 110, 40), 1.2], [cornu(0.55, 220), 0.7], [cornu(0.55, 293.7), 0.7, 0.42], [cornu(1.5, 440, { bend: -0.012 }), 0.6, 0.84], [cornu(1.5, 293.7), 0.55, 0.84], [thud(r, 0.5, 110, 36), 1.3, 0.84]), 0.4, 1.6, 0.7) },
  defeat: { variants: 1, level: -14, idea: 'One horn runs out of breath', make: (r) => room(mix([cornu(1.1, 146.8, { grit: 2.2 }), 0.7], [cornu(1.9, 110, { grit: 2.4, bend: -0.11 }), 0.8, 0.9], [thud(r, 0.8, 80, 28), 1.2, 0.9]), 0.45, 1.7, 0.8) },
};

/** CC0 recordings used as they are (tools/audio/cc0, by Kenney). */
export const CC0: Record<string, { file: string; level: number; idea: string }> = {
  'ui.select': { file: 'select_001.wav', level: -23, idea: 'A card is picked up' },
  'ui.target': { file: 'tick_002.wav', level: -26, idea: 'A target or a value changes' },
  'ui.cancel': { file: 'back_002.wav', level: -24, idea: 'A choice is taken back' },
  'ui.deny': { file: 'error_004.wav', level: -22, idea: 'Not possible' },
  'ui.press': { file: 'click_003.wav', level: -24, idea: 'A button is pressed' },
};
