/**
 * Every sound of the fight (Phase 5, second direction: C102). Cybernetic: implants, servos, power
 * supplies, bad data lines, sub bass. Rome stays in the bell, the crowd and the war horn, all of
 * them heard through a feed. `level` is the loudness of the file in dBFS; the balance between cues
 * is decided in src/app/src/audio/sounds.ts.
 */
import { comb, crush, drive, env, filter, fm, glide, make, mix, modes, noise, ring, room, shape, stack, stutter, tone, type Buf, type Rnd } from './dsp';

export interface Recipe {
  variants: number;
  level: number;
  /** What it is meant to sound like (goes in the manifest). */
  idea: string;
  make: (r: Rnd, variant: number) => Buf;
}

const j = (r: Rnd, x: number, by = 0.08) => x * (1 + (r() - 0.5) * 2 * by);
type Layer = [Buf, number, number];
const seq = (times: readonly number[], f: (i: number) => Buf, g: (i: number) => number = () => 1): Buf => mix(...times.map((d, i): Layer => [f(i), g(i), d]));

/* ---------- parts ---------- */
const STEEL = [1, 1.52, 2.32, 2.95, 3.87, 5.13, 6.61, 8.2];
const BELL = [0.5, 1, 1.19, 1.5, 2, 2.74, 3.01, 4.1];

/** The low end of a blow: a fast drop into the sub, driven until it has edges. */
const sub = (r: Rnd, s: number, from: number, to: number, grit = 2.2) => {
  const f = j(r, from);
  // The knock carries the weight where there is no subwoofer.
  const knock = env(filter(stack(Math.min(s, 0.12), glide(f * 4.5, to * 5, 0.4), 2, 0.01, r), 'band', 520, 0.8), 0.0006, Math.min(s, 0.12));
  return mix([drive(env(tone(s, glide(f, to, 0.3)), 0.001, s * 0.95), grit), 0.8], [drive(knock, 2.5), 0.5]);
};
const click = (r: Rnd, hz: number, s = 0.012) => env(filter(noise(s, r), 'band', hz, 2), 0.0002, s);
const burst = (r: Rnd, s: number, from: number, to: number, q = 0.9) => env(filter(noise(s, r), 'band', glide(from, to), q), 0.0005, s);
/** A blade that vibrates: noise pushed through a tuned tube, ringing on. */
const wire = (r: Rnd, hz: number, s: number) => env(filter(comb(noise(0.02, r), hz, 0.985, s), 'high', 500), 0.0004, s);
/** An arc of current. */
const zap = (r: Rnd, s: number, from: number, to: number) => env(crush(fm(s, glide(j(r, from), to), 1.41, (_t, k) => 9 * (1 - k), { feedback: 1.4 }), 2, 9), 0.0006, s);
const servo = (r: Rnd, s: number, from: number, to: number) => {
  const f = glide(j(r, from), to, 1.4);
  return shape(filter(mix([fm(s, f, 3.01, 2.4), 0.8], [stack(s, f, 2, 0.006, r), 0.45]), 'band', glide(1100, 2600), 1.1), (_t, k) => Math.min(1, k * 12) * Math.min(1, (1 - k) * 9));
};
const charge = (r: Rnd, s: number, from: number, to: number) => shape(filter(mix([stack(s, glide(from, to), 3, 0.012, r), 0.7], [fm(s, glide(from * 4, to * 4), 1.005, 3), 0.35]), 'low', glide(500, 6500), 1.4), (_t, k) => k ** 1.6 * Math.min(1, (1 - k) * 40));
/** Digital chatter: steps of pitch through a coarse converter. */
const data = (r: Rnd, s: number, rate: number, lo: number, hi: number) => {
  const steps = Array.from({ length: Math.ceil(s * rate) + 1 }, () => ({ f: lo * (hi / lo) ** r(), on: r() > 0.2, n: r() < 0.25 }));
  let ph = 0;
  return crush(
    make(s, (t) => {
      const st = steps[Math.floor(t * rate)]!;
      ph += st.f / 48000;
      return st.on ? (st.n ? r() * 1.4 - 0.7 : Math.sign(Math.sin(ph * Math.PI * 2)) * 0.6 + Math.sin(ph * Math.PI * 4) * 0.4) : 0;
    }),
    4,
    6,
  );
};
const hydraulic = (r: Rnd, s: number) => env(filter(noise(s, r), 'high', glide(2400, 6800)), 0.003, s);
/** Heavy doors: metal hit, no ring. */
const plate = (r: Rnd, hz: number, s = 0.12) => mix([env(modes(s, j(r, hz), STEEL, s * 0.8, r, { spread: 0.06 }), 0.0004, s), 0.7], [click(r, hz * 5), 1], [sub(r, s, 160, 70, 1.5), 0.7]);
/** An interface blip that means something: clean, short, a little glassy. */
const blip = (hz: number, s = 0.09, index = 1.6) => env(fm(s, hz, 2, (_t, k) => index * (1 - k)), 0.001, s);
/** The crowd, through a spectacast feed: many throats, narrow band, dropping frames. */
const crowd = (r: Rnd, s: number, pitch: number, rise: number, open: number, wreck = 0.25) => {
  let sum: Buf = new Float32Array(Math.round(s * 48000));
  for (let v = 0; v < 22; v++) {
    const f0 = pitch * 2 ** ((r() - 0.5) * 1.5);
    const wob = 3 + r() * 5;
    const off = r() * 6;
    const start = r() * 0.12;
    const voice = shape(tone(s, (t, k) => f0 * (1 + rise * k) * (1 + 0.018 * Math.sin(t * wob * 6 + off)), { harmonics: 18, tilt: 0.9, phase: r() }), (t) => Math.min(1, Math.max(0, (t - start) * 9)));
    sum = mix([sum, 1], [voice, 0.06 + r() * 0.05]);
  }
  const body = mix([sum, 1], [noise(s, r), 0.35]);
  const mouth = mix([filter(body, 'band', 650 * open, 2.2), 1], [filter(body, 'band', 1150 * open, 2.6), 0.8], [filter(body, 'band', 2600, 2), 0.35]);
  return mix([mouth, 1 - wreck], [stutter(crush(ring(mouth, 90 * open, 0.6), 6, 7), 0.045, r, 0.35), wreck * 1.6]);
};
/** War horn rebuilt as a power supply: detuned saws, the filter opening with the breath. */
const horn = (r: Rnd, s: number, f: number, o: { attack?: number; grit?: number; bend?: number; open?: number } = {}) => {
  const a = o.attack ?? 0.03;
  const raw = mix([stack(s, (_t, k) => f * (1 + (o.bend ?? 0) * k), 5, 0.011, r), 1], [tone(s, f / 2), 0.7]);
  return shape(drive(filter(raw, 'low', (t, k) => f * (1.5 + (o.open ?? 9) * Math.min(1, t / (a * 3)) * (1 - k * 0.7)), 1.3), o.grit ?? 2.4), (t, k) => Math.min(1, t / a) * Math.min(1, (1 - k) * 4));
};
const grains = (r: Rnd, n: number, over: number, one: (r: Rnd, i: number) => Buf) => mix(...Array.from({ length: n }, (_, i): Layer => [one(r, i), 0.4 + r() * 0.6, over * r() ** 1.4]));

/* ---------- the list ---------- */
export const RECIPES: Record<string, Recipe> = {
  /* What an actor does: heard first, always softer than what it causes. */
  'cast.blade': { variants: 3, level: -20, idea: 'A powered blade wakes: arc, whine', make: (r) => mix([charge(r, 0.16, 180, 900), 0.8], [wire(r, j(r, 1900), 0.14), 0.35], [click(r, 5200), 0.7]) },
  'cast.blunt': { variants: 3, level: -19, idea: 'Hydraulics load an arm', make: (r) => mix([servo(r, 0.2, 60, 150), 1], [hydraulic(r, 0.14), 0.3, 0.05], [plate(r, 240, 0.06), 0.5, 0.16]) },
  'cast.net': { variants: 3, level: -20, idea: 'A line opens: handshake, carrier', make: (r) => mix([env(filter(data(r, 0.2, 52, 500, 4200), 'band', 2000, 0.7), 0.003, 0.28), 1], [shape(fm(0.2, glide(220, 880), 1.5, 3), (_t, k) => k * (1 - k) * 3), 0.35]) },
  'cast.med': { variants: 3, level: -21, idea: 'An auto-injector arms: two ticks, pressure', make: (r) => mix([blip(1480, 0.04), 0.7], [blip(1980, 0.05), 0.7, 0.055], [hydraulic(r, 0.13), 0.45, 0.07], [click(r, 2600), 1, 0.14]) },
  'cast.crowd': { variants: 3, level: -20, idea: 'A feed goes live: feedback, gate', make: (r) => mix([shape(fm(0.2, glide(j(r, 700), 1500), 1.01, 5), (_t, k) => k ** 2), 0.5], [stutter(filter(noise(0.2, r), 'band', 1700, 1.5), 0.02, r, 0.6), 0.7]) },
  'cast.forge': { variants: 3, level: -19, idea: 'A tool spins up', make: (r) => mix([servo(r, 0.22, 110, 520), 1], [charge(r, 0.2, 60, 160), 0.6]) },
  'cast.shadow': { variants: 3, level: -22, idea: 'Optical camo: the sound is sucked in', make: (r) => mix([shape(filter(noise(0.18, r), 'band', glide(4200, 380), 1.8), (_t, k) => k ** 2.2 * Math.min(1, (1 - k) * 30)), 1], [shape(tone(0.18, glide(300, 60)), (_t, k) => k ** 2 * Math.min(1, (1 - k) * 20)), 0.6]) },
  'cast.shot': { variants: 3, level: -19, idea: 'Coils charge', make: (r) => mix([charge(r, 0.17, 240, 2100), 1], [click(r, 3400), 0.9, 0.16]) },
  'cast.plain': { variants: 2, level: -22, idea: 'An actuator moves', make: (r) => servo(r, 0.14, 130, 210) },

  /* What it leaves on the target, by material. */
  'hit.blade': { variants: 4, level: -13, idea: 'A mono-edge through plating: crack, ringing wire, sub', make: (r) => room(mix([burst(r, 0.07, 9000, 2200), 1.1], [wire(r, j(r, 780, 0.15), 0.3), 0.55], [zap(r, 0.12, 3200, 240), 0.35], [sub(r, 0.2, 210, 44), 0.95]), 0.14, 0.5, 0.12) },
  'hit.blunt': { variants: 4, level: -12, idea: 'A pneumatic ram: slab of sub, plate buckling', make: (r) => room(mix([sub(r, 0.34, 170, 34, 3), 1.35], [plate(r, j(r, 210), 0.2), 0.9], [crush(burst(r, 0.12, 2600, 300), 3, 8), 0.7]), 0.16, 0.7, 0.18) },
  'hit.net': { variants: 4, level: -14, idea: 'A black packet lands: data tearing, voltage', make: (r) => mix([stutter(env(data(r, 0.28, 85, 120, 6000), 0.0005, 0.32), 0.022, r, 0.45), 0.8], [zap(r, 0.22, 1800, 70), 0.7], [sub(r, 0.16, 120, 40), 0.7]) },
  'hit.med': { variants: 4, level: -15, idea: 'A needle gun: servo punch, coolant', make: (r) => mix([env(fm(0.06, glide(2600, 900), 2.7, 4), 0.0003, 0.06), 0.7], [sub(r, 0.12, 190, 62, 1.6), 0.9], [hydraulic(r, 0.22), 0.4, 0.03], [blip(2640, 0.05), 0.2, 0.09]) },
  'hit.crowd': { variants: 4, level: -14, idea: 'A sonic weapon: a shout turned into a wall', make: (r) => mix([env(drive(ring(crowd(r, 0.26, 180, -0.4, 1.1, 0.7), 140, 0.5), 5), 0.0015, 0.28), 1], [sub(r, 0.26, 140, 38, 3), 1.1], [env(fm(0.16, j(r, 1900), 1.003, 6), 0.002, 0.14), 0.18]) },
  'hit.forge': { variants: 4, level: -13, idea: 'A plasma rivet', make: (r) => room(mix([zap(r, 0.16, 5200, 160), 0.7], [plate(r, j(r, 460), 0.22), 1], [sub(r, 0.22, 230, 46), 1], [grains(r, 9, 0.2, (q) => click(q, 6400, 0.008)), 0.5, 0.03]), 0.16, 0.7, 0.16) },
  'hit.shadow': { variants: 4, level: -16, idea: 'Suppressed: a cut in the signal, a thump', make: (r) => mix([burst(r, 0.035, 5200, 1200, 1.4), 1], [sub(r, 0.13, 150, 48, 1.5), 1], [shape(filter(noise(0.14, r), 'band', glide(600, 3600), 2), (_t, k) => k ** 2 * Math.min(1, (1 - k) * 20)), 0.3, 0.03]) },
  'hit.shot': { variants: 4, level: -13, idea: 'A rail slug: crack, then the air closes', make: (r) => room(mix([click(r, 3800, 0.02), 1.5], [zap(r, 0.14, 7000, 120), 0.8], [burst(r, 0.2, 7000, 420), 0.7], [sub(r, 0.2, 260, 42, 2.6), 1.1]), 0.24, 1, 0.24) },
  'hit.plain': { variants: 3, level: -16, idea: 'A dull blow on a padded chassis', make: (r) => mix([sub(r, 0.16, 180, 55, 1.6), 1.1], [burst(r, 0.08, 1500, 320), 0.8]) },

  /* Weight, added under the material. */
  'impact.light': { variants: 3, level: -20, idea: 'A chassis takes it', make: (r) => mix([sub(r, 0.12, 150, 60, 1.5), 1], [plate(r, j(r, 380), 0.05), 0.35]) },
  'impact.heavy': { variants: 3, level: -10, idea: 'A sub drop: the street lights dim', make: (r) => room(mix([sub(r, 0.75, 130, 26, 3.2), 1.5], [crush(burst(r, 0.28, 2400, 120), 4, 7), 0.6], [shape(stack(0.4, glide(82, 41), 3, 0.02, r), (_t, k) => (1 - k) ** 2), 0.4]), 0.22, 1.2, 0.3) },
  'block.hit': { variants: 4, level: -14, idea: 'A deflector plate: hard stop, field discharge', make: (r) => mix([plate(r, j(r, 620), 0.1), 1.3], [env(fm(0.12, j(r, 1250), 1.5, (_t, k) => 5 * (1 - k)), 0.0004, 0.1), 0.5], [stutter(burst(r, 0.16, 6000, 3000), 0.012, r, 0.7), 0.35, 0.02]) },
  'block.gain': { variants: 3, level: -18, idea: 'Armour locks: servo, two latches', make: (r) => mix([servo(r, 0.13, 180, 340), 0.8], [plate(r, 520, 0.05), 0.9, 0.11], [plate(r, 700, 0.06), 1, 0.17]) },
  drip: { variants: 3, level: -20, idea: 'A leak shorts out', make: (r) => grains(r, 5, 0.16, (q) => zap(q, 0.03, j(q, 2600, 0.4), 500)) },

  /* States. */
  heal: { variants: 2, level: -18, idea: 'A monitor finds the rhythm again', make: (r) => mix([sub(r, 0.14, 88, 50, 1.2), 0.9], [sub(r, 0.14, 76, 46, 1.2), 0.7, 0.16], [blip(880, 0.12, 0.8), 0.4, 0.05], [blip(1320, 0.2, 0.8), 0.45, 0.2], [hydraulic(r, 0.18), 0.12, 0.04]) },
  buff: { variants: 2, level: -20, idea: 'A module boots: three rising ticks', make: () => seq([0, 0.055, 0.11], (i) => blip([740, 1110, 1480][i]!, i === 2 ? 0.2 : 0.07), (i) => 0.6 + i * 0.2) },
  debuff: { variants: 2, level: -19, idea: 'Voltage sags, pitch with it', make: (r) => shape(crush(filter(stack(0.34, glide(j(r, 310), 95), 3, 0.02, r), 'low', glide(2600, 500), 2), 3, 8), (_t, k) => Math.min(1, k * 20) * (1 - k) ** 1.1) },
  marked: { variants: 2, level: -19, idea: 'Target lock', make: (r) => mix([servo(r, 0.08, 900, 1900), 0.3], [blip(1865, 0.04), 0.7, 0.07], [blip(1865, 0.04), 0.7, 0.13], [blip(2489, 0.13), 0.9, 0.19]) },
  stress: { variants: 3, level: -20, idea: 'Neural feedback: a whine that tears', make: (r) => stutter(shape(mix([fm(0.42, (t) => 2700 + 220 * Math.sin(t * 70), 1.007, 2.5), 0.5], [filter(noise(0.42, r), 'band', 3600, 6), 0.6], [stack(0.42, j(r, 58), 2, 0.03, r), 0.35]), (t, k) => Math.min(1, t * 30) * (1 - k) ** 1.4), 0.03, r, 0.4) },
  calm: { variants: 2, level: -23, idea: 'The noise floor drops away', make: (r) => mix([shape(filter(noise(0.55, r), 'low', glide(3800, 180), 1.2), (_t, k) => Math.min(1, k * 8) * (1 - k) ** 1.2), 1], [env(tone(0.5, 220, { harmonics: 2, tilt: 2 }), 0.12, 0.6), 0.25]) },
  delay: { variants: 2, level: -17, idea: 'The clock is dragged back: tape stop in steps', make: (r) => mix([shape(filter(stack(0.4, glide(420, 45, 1.6), 3, 0.01, r), 'low', glide(3400, 300), 1.5), (_t, k) => Math.min(1, k * 40) * (1 - k) ** 0.8), 0.7], [seq([0, 0.07, 0.16, 0.29], (i) => click(r, 2600 - i * 480, 0.016), (i) => 1.3 - i * 0.15), 1]) },
  accelerate: { variants: 2, level: -18, idea: 'The clock overruns', make: (r) => mix([shape(filter(stack(0.3, glide(90, 720, 1.5), 3, 0.01, r), 'low', glide(700, 5200), 1.5), (_t, k) => k ** 0.8 * Math.min(1, (1 - k) * 16)), 0.6], [seq([0, 0.09, 0.16, 0.21, 0.245, 0.27], (i) => click(r, 1900 + i * 420, 0.012), (i) => 0.7 + i * 0.1), 1]) },
  interrupt: { variants: 2, level: -12, idea: 'Hard disconnect: the signal is cut, the capacitor blows', make: (r) => room(mix([stutter(env(data(r, 0.1, 120, 600, 7000), 0.0005, 0.2), 0.012, r, 0.6), 0.8], [zap(r, 0.2, 6000, 50), 1, 0.07], [sub(r, 0.34, 200, 30, 3), 1.2, 0.08], [burst(r, 0.2, 8000, 900), 0.5, 0.08]), 0.2, 0.9, 0.2) },
  resist: { variants: 2, level: -17, idea: 'Access denied', make: (r) => mix([env(crush(stack(0.09, 185, 2, 0.01, r), 5, 6), 0.001, 0.12), 0.8], [env(crush(stack(0.14, 139, 2, 0.01, r), 5, 6), 0.001, 0.16), 0.9, 0.1], [plate(r, 420, 0.05), 0.5]) },
  sync: { variants: 2, level: -16, idea: 'Two implants lock phase', make: (r) => room(mix([shape(fm(0.55, 293.7, 1.5, (_t, k) => 3.5 * (1 - k)), (_t, k) => Math.min(1, k * 40) * (1 - k) ** 1.6), 0.7], [shape(fm(0.5, 440, 1.5, (_t, k) => 3.5 * (1 - k)), (_t, k) => Math.min(1, k * 40) * (1 - k) ** 1.6), 0.7, 0.06], [sub(r, 0.16, 146, 73, 1.4), 0.6]), 0.3, 1, 0.3) },
  combo: { variants: 2, level: -15, idea: 'The chain closes: three locked tones and a drop', make: (r) => room(mix([seq([0, 0.055, 0.11], (i) => shape(fm(0.4, [293.7, 440, 587.3][i]!, 1.5, (_t, k) => 4 * (1 - k)), (_t, k) => Math.min(1, k * 40) * (1 - k) ** 1.8), (i) => 0.55 + i * 0.12), 1], [sub(r, 0.3, 147, 36.7, 2.4), 1, 0.11]), 0.28, 1, 0.3) },
  program: { variants: 2, level: -17, idea: 'A numen boots: carrier, checksum, a held fifth', make: (r) => mix([env(filter(data(r, 0.18, 60, 600, 4800), 'band', 2600), 0.002, 0.2), 0.45], [shape(filter(mix([stack(0.7, 98, 3, 0.008, r), 0.7], [stack(0.7, 146.8, 3, 0.008, r), 0.6]), 'low', glide(300, 2800), 2), (_t, k) => Math.min(1, k * 6) * (1 - k)), 0.8, 0.08], [blip(1174.7, 0.18), 0.3, 0.32]) },
  'program-end': { variants: 1, level: -20, idea: 'The process is killed: spin-down', make: (r) => shape(filter(stack(0.45, glide(147, 32, 1.3), 3, 0.012, r), 'low', glide(2200, 160), 1.6), (_t, k) => (1 - k) ** 1.2 * Math.min(1, k * 40)) },
  glitch: { variants: 3, level: -18, idea: 'Corrupt frames', make: (r) => stutter(filter(data(r, 0.2, 110, 90, 7000), 'high', 250), 0.018, r, 0.6) },

  /* Turning points. */
  flatline: { variants: 1, level: -13, idea: 'Everything drops out but one tone', make: (r) => room(mix([sub(r, 0.9, 120, 24, 3), 1.5], [shape(crush(fm(1.3, 932, 1.002, 0.6), 2, 9), (t, k) => Math.min(1, t * 80) * (k > 0.75 ? (1 - k) / 0.25 : 1)), 0.3, 0.12], [stutter(burst(r, 0.12, 7000, 400), 0.015, r, 0.6), 0.6]), 0.3, 1.4, 0.5) },
  toll: { variants: 1, level: -13, idea: 'A bronze bell sampled by a dying machine', make: (r) => room(mix([crush(ring(modes(1.9, 185, BELL, 1.9, r, { damp: 0.3, spread: 0.012 }), 61, 0.35), 2, 8), 0.8], [sub(r, 0.4, 92, 46, 1.6), 0.7], [click(r, 1200, 0.02), 0.8]), 0.35, 1.5, 0.6) },
  stabilize: { variants: 1, level: -13, idea: 'Defibrillator: charge, discharge, the heart catches', make: (r) => mix([charge(r, 0.34, 160, 2400), 0.5], [zap(r, 0.18, 4200, 60), 0.9, 0.34], [sub(r, 0.3, 170, 38, 3), 1.3, 0.34], [sub(r, 0.16, 90, 50, 1.4), 0.8, 0.72], [sub(r, 0.16, 80, 48, 1.4), 0.6, 0.88], [blip(880, 0.1), 0.35, 0.74], [blip(1320, 0.3), 0.4, 0.9]) },
  death: { variants: 1, level: -12, idea: 'The implant shuts down for good', make: (r) => room(mix([shape(filter(stack(2.1, glide(110, 27.5, 1.2), 5, 0.02, r), 'low', glide(2600, 90), 1.4), (_t, k) => Math.min(1, k * 60) * (1 - k) ** 1.1), 0.9], [crush(modes(2.4, 92.5, BELL, 2.4, r, { damp: 0.28, spread: 0.014 }), 3, 8), 0.7], [sub(r, 0.8, 110, 24, 3), 1.2]), 0.4, 1.6, 0.7) },
  kill: { variants: 3, level: -12, idea: 'Core breach: the body derezzes', make: (r) => room(mix([sub(r, 0.42, 160, 30, 3), 1.3], [zap(r, 0.28, 5200, 45), 0.7], [stutter(env(data(r, 0.42, 70, 80, 3600), 0.001, 0.45), 0.03, r, 0.5), 0.45, 0.05], [grains(r, 6, 0.26, (q) => plate(q, j(q, 600, 0.5), 0.07)), 0.35, 0.08]), 0.26, 1, 0.3) },
  furor: { variants: 1, level: -12, idea: 'Cyberpsychosis: every channel clips', make: (r) => room(stutter(drive(mix([crowd(r, 1, 105, 0.6, 0.9, 0.6), 1.2], [stack(1, glide(49, 116), 5, 0.03, r), 0.8], [shape(fm(1, glide(400, 2600), 1.01, 8), (_t, k) => k ** 2), 0.4]), 4), 0.06, r, 0.3), 0.2, 1, 0.3) },
  virtue: { variants: 1, level: -17, idea: 'The signal comes back clean', make: (r) => room(mix([horn(r, 0.45, 146.8, { grit: 1.2, open: 12 }), 0.5], [horn(r, 0.8, 220, { grit: 1.2, open: 12 }), 0.55, 0.16], [blip(880, 0.5, 0.7), 0.25, 0.18]), 0.35, 1.3, 0.4) },
  affliction: { variants: 1, level: -15, idea: 'A bad patch takes hold', make: (r) => stutter(shape(drive(filter(mix([stack(0.8, glide(155, 73), 3, 0.03, r), 1], [fm(0.8, glide(311, 139), 1.06, 5), 0.6]), 'low', glide(3600, 700), 2), 2.5), (_t, k) => Math.min(1, k * 20) * (1 - k)), 0.05, r, 0.35) },

  /* The other side. */
  summon: { variants: 2, level: -14, idea: 'A squad channel opens, boots on grating', make: (r) => room(mix([env(ring(filter(noise(0.1, r), 'band', 1800, 2), 80, 0.7), 0.002, 0.12), 0.6], [blip(1244, 0.06), 0.4, 0.06], ...[0.16, 0.3, 0.44].map((d): Layer => [mix([plate(r, 260, 0.09), 1], [sub(r, 0.12, 120, 50), 0.8]), 1, d])), 0.32, 1.2, 0.3) },
  phase: { variants: 1, level: -10, idea: 'The boss goes over its limits: horn, drop, alarms', make: (r) => room(mix([horn(r, 1.5, 73.4, { attack: 0.05, grit: 4, open: 22 }), 0.9], [horn(r, 1.5, 77.8, { attack: 0.2, grit: 3, open: 18 }), 0.45, 0.05], [sub(r, 0.9, 150, 24, 3.5), 1.5], [sub(r, 0.5, 120, 32, 3), 1, 0.46], [charge(r, 0.4, 90, 1400), 0.35, 0.9]), 0.36, 1.6, 0.6) },
  /* Bosses (E6): a long call when they walk in, a short one on the moves that are theirs alone. */
  'enter.brutus': { variants: 1, level: -11, idea: 'The gate chain runs, two war horns, the stands get up', make: (r) => room(mix([grains(r, 16, 0.55, (q) => plate(q, j(q, 700, 0.4), 0.06)), 0.45], [sub(r, 0.8, 140, 28, 3), 1.4, 0.5], [plate(r, 130, 0.4), 1, 0.5], [horn(r, 0.45, 98, { grit: 3.4 }), 0.6, 0.55], [horn(r, 1.1, 146.8, { grit: 3.4, open: 16 }), 0.7, 0.9], [shape(crowd(r, 1.4, 150, 0.2, 1, 0.35), (_t, k) => Math.sin(Math.PI * k ** 0.5)), 0.7, 0.6]), 0.42, 1.7, 0.5) },
  'sign.brutus': { variants: 2, level: -15, idea: 'The weighted net in the air: rope, chain, three prongs', make: (r) => mix([shape(filter(noise(0.4, r), 'band', glide(500, 2600), 1.4), (_t, k) => Math.sin(Math.PI * k)), 0.9], [grains(r, 12, 0.36, (q) => plate(q, j(q, 1300, 0.4), 0.04)), 0.6, 0.06], [seq([0, 0.035, 0.07], (i) => wire(r, 1100 + i * 260, 0.3)), 0.45, 0.34]) },
  'enter.lucan': { variants: 1, level: -12, idea: 'Three knocks of an iron rod in an empty hall, then every door locks', make: (r) => room(mix([seq([0, 0.38, 0.76], (i) => mix([plate(r, 190 - i * 12, 0.3), 1], [modes(0.9, 310, STEEL, 0.8, r, { damp: 0.3, spread: 0.01 }), 0.3], [sub(r, 0.35, 130, 34, 2.4), 1.1]), (i) => 0.75 + i * 0.15), 1], [filter(crush(stack(0.9, 110, 3, 0.004, r), 3, 7), 'low', glide(1800, 300), 1.3), 0.22, 0.8], [grains(r, 7, 0.35, (q) => plate(q, j(q, 330, 0.2), 0.08)), 0.6, 1.05]), 0.5, 2, 0.7) },
  'sign.lucan': { variants: 2, level: -15, idea: 'The rod, once; the ledger takes the line', make: (r) => room(mix([plate(r, 200, 0.24), 1], [modes(0.5, 310, STEEL, 0.5, r, { damp: 0.35, spread: 0.01 }), 0.3], [sub(r, 0.25, 130, 40, 2), 0.9], [seq([0, 0.03, 0.06, 0.09, 0.12], (i) => click(r, 2600 + i * 120, 0.01)), 0.8, 0.14], [blip(622, 0.1), 0.3, 0.3]), 0.3, 1.2, 0.3) },
  'enter.ahala': { variants: 1, level: -13, idea: 'The house falls silent: paper, a dry cough of static, one great seal', make: (r) => room(mix([grains(r, 18, 0.8, (q) => env(filter(noise(0.07, q), 'band', j(q, 3400, 0.4), 1.2), 0.012, 0.07)), 0.7], [shape(filter(crowd(r, 0.9, 120, -0.2, 0.8, 0.15), 'low', 900), (_t, k) => (1 - k) ** 1.5 * Math.min(1, k * 9)), 0.55], [sub(r, 0.6, 120, 30, 2.8), 1.3, 0.86], [plate(r, 150, 0.3), 1, 0.86], [stack(1, glide(73.4, 69.3), 4, 0.01, r), 0.22, 0.9]), 0.5, 1.9, 0.7) },
  'sign.ahala': { variants: 2, level: -16, idea: 'A sheet, a stamp', make: (r) => room(mix([env(filter(noise(0.16, r), 'band', glide(2200, 5200), 1.1), 0.02, 0.15), 0.7], [plate(r, j(r, 170), 0.16), 1, 0.15], [sub(r, 0.24, 150, 44, 2.2), 1, 0.15], [hydraulic(r, 0.12), 0.25, 0.24]), 0.28, 1.1, 0.25) },
  'enter.galerian': { variants: 1, level: -11, idea: 'The guard comes to attention: a low drum, a rank of shields, an old tuba', make: (r) => room(mix([seq([0, 0.3, 0.6, 0.75, 0.9], () => mix([sub(r, 0.32, 105, 36, 2.6), 1], [plate(r, 240, 0.1), 0.6]), (i) => 0.7 + i * 0.08), 1.1], [horn(r, 1.6, 55, { attack: 0.12, grit: 3.2, open: 18 }), 0.8, 0.5], [horn(r, 1.2, 82.4, { attack: 0.1, grit: 2.6, open: 14 }), 0.55, 0.9]), 0.45, 1.9, 0.6) },
  'sign.galerian': { variants: 2, level: -15, idea: 'Spears grounded down the line', make: (r) => room(mix([seq([0, 0.06, 0.12, 0.18, 0.24], (i) => mix([plate(r, 250 + i * 14, 0.09), 1], [sub(r, 0.12, 120, 50, 1.8), 0.8]), (i) => 1 - i * 0.12), 1], [horn(r, 0.45, 82.4, { grit: 2.8, open: 14 }), 0.5]), 0.3, 1.2, 0.3) },
  'enter.vettius': { variants: 1, level: -12, idea: 'A family says grace through a dying line: many throats, one chord, a carrier under it', make: (r) => room(mix([shape(mix([crowd(r, 2, 98, -0.03, 0.7, 0.2), 0.8], [crowd(r, 2, 146.8, -0.03, 0.85, 0.3), 0.6]), (_t, k) => Math.sin(Math.PI * k ** 1.6)), 1.1], [shape(stack(2, 49, 4, 0.012, r), (_t, k) => Math.sin(Math.PI * k)), 0.6], [shape(fm(2, (t) => 587.3 + 5 * Math.sin(t * 21), 1.003, 1.2), (_t, k) => k ** 2 * (1 - k) * 3), 0.25], [stutter(env(data(r, 0.7, 24, 200, 1800), 0.01, 0.8), 0.05, r, 0.5), 0.2, 1]), 0.5, 2, 0.8) },
  'sign.vettius': { variants: 3, level: -16, idea: 'A voice that was somebody, played backwards', make: (r) => room(shape(stutter(filter(crowd(r, 0.6, j(r, 175, 0.2), 0.12, 0.95, 0.45), 'high', 200), 0.045, r, 0.3), (_t, k) => k ** 2 * Math.min(1, (1 - k) * 9)), 0.4, 1.4, 0.45) },
  deploy: { variants: 2, level: -16, idea: 'A drone unfolds: servos, latch, ready tone', make: (r) => mix([servo(r, 0.24, 140, 480), 0.8], [plate(r, 700, 0.05), 0.7, 0.12], [plate(r, 520, 0.08), 1, 0.25], [blip(1568, 0.12), 0.35, 0.33]) },
  destroy: { variants: 2, level: -13, idea: 'A machine shorts and falls apart', make: (r) => room(mix([zap(r, 0.22, 4200, 60), 0.8], [sub(r, 0.3, 170, 36), 1.1], [grains(r, 12, 0.4, (q) => plate(q, j(q, 900, 0.6), 0.06)), 0.5, 0.04], [shape(servo(r, 0.4, 420, 60), (_t, k) => 1 - k), 0.4, 0.05]), 0.22, 0.9, 0.25) },
  alarm: { variants: 1, level: -16, idea: 'Vigiles net: two dead tones', make: (r) => room(filter(crush(mix([env(stack(0.17, 622, 2, 0.006, r), 0.002, 0.6), 1], [env(stack(0.24, 440, 2, 0.006, r), 0.002, 0.6), 1, 0.19]), 4, 7), 'band', 1300, 0.8), 0.3, 1.3, 0.3) },
  rule: { variants: 1, level: -14, idea: 'An order is pushed to every device', make: (r) => room(mix([sub(r, 0.4, 120, 36, 2.6), 1.2], [plate(r, 300, 0.12), 0.8], [horn(r, 0.55, 110, { grit: 2.6 }), 0.5, 0.05], [blip(622, 0.08), 0.35, 0.12], [blip(622, 0.08), 0.35, 0.22]), 0.32, 1.2, 0.3) },
  loot: { variants: 2, level: -19, idea: 'A transfer clears', make: (r) => mix([seq([0, 0.045, 0.09, 0.135], (i) => blip(1760 * 2 ** ([0, 3, 7, 12][i]! / 12), i === 3 ? 0.18 : 0.05, 1.2), (i) => 0.5 + i * 0.13), 1], [click(r, 4200), 0.5]) },
  item: { variants: 1, level: -19, idea: 'A cartridge seats and vents', make: (r) => mix([plate(r, 900, 0.04), 1], [hydraulic(r, 0.2), 0.4, 0.05], [blip(988, 0.1), 0.35, 0.1]) },

  /* The crowd. */
  'crowd.up': { variants: 3, level: -21, idea: 'A few feeds catch on', make: (r) => room(shape(crowd(r, 0.75, 165, 0.12, 1), (_t, k) => Math.sin(Math.PI * k ** 0.6) ** 1.2), 0.35, 1.5, 0.35) },
  'crowd.roar': { variants: 2, level: -13, idea: 'The stands get up and the feed clips', make: (r) => room(mix([shape(drive(mix([crowd(r, 1.5, 175, 0.2, 1.08, 0.35), 1], [crowd(r, 1.5, 120, 0.1, 0.95, 0.2), 0.8]), 2), (_t, k) => Math.sin(Math.PI * k ** 0.45) ** 1.1), 1], [sub(r, 0.6, 90, 34, 2), 0.35]), 0.45, 1.7, 0.6) },
  'crowd.down': { variants: 2, level: -18, idea: 'They change channel', make: (r) => room(shape(stutter(crowd(r, 0.9, 130, -0.35, 0.72, 0.4), 0.07, r, 0.35), (_t, k) => Math.min(1, k * 8) * (1 - k) ** 0.9), 0.35, 1.5, 0.35) },

  /* The turn. */
  turn: { variants: 1, level: -20, idea: 'The prompt is yours', make: (r) => mix([sub(r, 0.18, 110, 55, 1.4), 0.9], [blip(587.3, 0.05), 0.45], [blip(880, 0.14), 0.5, 0.06]) },
  draw: { variants: 3, level: -25, idea: 'Cards load', make: (r) => seq([0, 0.045, 0.09, 0.135], (i) => mix([click(r, 3000 + i * 500, 0.014), 1], [blip(j(r, 1500, 0.05) + i * 120, 0.025), 0.3])) },
  shuffle: { variants: 1, level: -23, idea: 'The deck is re-indexed', make: (r) => mix([grains(r, 18, 0.3, (q) => click(q, j(q, 3400, 0.4), 0.012)), 1], [env(filter(data(r, 0.32, 60, 700, 3000), 'band', 1800), 0.02, 0.4), 0.2]) },
  victory: { variants: 1, level: -13, idea: 'The contract closes: horns, a drop, a clean fifth', make: (r) => room(mix([sub(r, 0.5, 130, 36.7, 2.6), 1.2], [horn(r, 0.4, 146.8), 0.6], [horn(r, 0.4, 174.6), 0.6, 0.34], [sub(r, 0.8, 147, 36.7, 2.6), 1.3, 0.68], [horn(r, 1.8, 220, { open: 14 }), 0.6, 0.68], [horn(r, 1.8, 146.8, { open: 12 }), 0.6, 0.68], [blip(1760, 0.8, 0.8), 0.18, 0.7]), 0.36, 1.6, 0.7) },
  defeat: { variants: 1, level: -13, idea: 'The house loses the line', make: (r) => room(mix([horn(r, 1, 146.8, { grit: 3 }), 0.6], [horn(r, 2.2, 116.5, { grit: 3.4, bend: -0.5, open: 7 }), 0.8, 0.8], [sub(r, 1.2, 100, 22, 3), 1.4, 0.8], [stutter(env(data(r, 0.9, 30, 80, 1400), 0.01, 1), 0.06, r, 0.6), 0.2, 1.4]), 0.4, 1.7, 0.8) },
};

/** CC0 recordings used as they are (tools/audio/cc0, by Kenney). */
export const CC0: Record<string, { file: string; level: number; idea: string }> = {
  'ui.select': { file: 'select_001.wav', level: -23, idea: 'A card is picked up' },
  'ui.target': { file: 'tick_002.wav', level: -26, idea: 'A target or a value changes' },
  'ui.cancel': { file: 'back_002.wav', level: -24, idea: 'A choice is taken back' },
  'ui.deny': { file: 'error_004.wav', level: -22, idea: 'Not possible' },
  'ui.press': { file: 'click_003.wav', level: -24, idea: 'A button is pressed' },
};
