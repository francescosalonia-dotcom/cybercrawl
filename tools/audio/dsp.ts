/** Small offline synthesis kit for the game's sounds. Mono, 48 kHz, same seed = same samples. */
export const SR = 48000;
export type Buf = Float32Array;
export type Rnd = () => number;

export function rng(seed: number): Rnd {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
export const len = (s: number) => Math.max(1, Math.round(s * SR));
export const silence = (s: number): Buf => new Float32Array(len(s));
/** A value that may move along the sound: `t` in seconds, `k` 0–1. */
export type Curve = number | ((t: number, k: number) => number);
const at = (c: Curve, t: number, k: number) => (typeof c === 'number' ? c : c(t, k));
export const glide = (from: number, to: number, bend = 1) => (_t: number, k: number) => from * (to / from) ** (k ** bend);

export function make(s: number, f: (t: number, k: number, i: number) => number): Buf {
  const out = silence(s);
  for (let i = 0; i < out.length; i++) out[i] = f(i / SR, i / out.length, i);
  return out;
}

export const noise = (s: number, r: Rnd): Buf => make(s, () => r() * 2 - 1);

/** Band-limited enough for effects: sine, or a sum of harmonics with `tilt` (1 = saw, 2 = triangle-like). */
export function tone(s: number, freq: Curve, o: { harmonics?: number; tilt?: number; odd?: boolean; phase?: number } = {}): Buf {
  let ph = o.phase ?? 0;
  const n = o.harmonics ?? 1;
  return make(s, (t, k) => {
    const f = at(freq, t, k);
    ph += f / SR;
    let v = 0;
    for (let h = 1; h <= n; h += o.odd ? 2 : 1) {
      if (f * h > SR * 0.45) break;
      v += Math.sin(TAU * ph * h) / h ** (o.tilt ?? 1);
    }
    return v;
  });
}

/** Attack, then exponential fall: `decay` = seconds to −60 dB. */
export function env(b: Buf, attack: number, decay: number, hold = 0): Buf {
  const a = Math.max(1, attack * SR);
  return b.map((v, i) => {
    const t = i / SR - attack - hold;
    return v * Math.min(1, i / a) * (t > 0 ? 10 ** ((-3 * t) / decay) : 1);
  });
}

export const shape = (b: Buf, f: (t: number, k: number) => number): Buf => b.map((v, i) => v * f(i / SR, i / b.length));
export const gain = (b: Buf, g: number): Buf => b.map((v) => v * g);
export const drive = (b: Buf, amount: number): Buf => b.map((v) => Math.tanh(v * amount) / Math.tanh(amount));

/** State-variable filter whose cutoff may move. */
export function filter(b: Buf, kind: 'low' | 'high' | 'band', cutoff: Curve, q = 0.7): Buf {
  let ic1 = 0;
  let ic2 = 0;
  return b.map((x, i) => {
    const g = Math.tan((Math.PI * Math.min(SR * 0.45, Math.max(20, at(cutoff, i / SR, i / b.length)))) / SR);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    const v3 = x - ic2;
    const v1 = a1 * ic1 + g * a1 * v3;
    const v2 = ic2 + g * v1;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    return kind === 'low' ? v2 : kind === 'band' ? v1 * k : x - k * v1 - v2;
  });
}

/** Struck solid: each mode rings and dies on its own. */
export function modes(s: number, base: number, ratios: number[], decay: number, r: Rnd, o: { damp?: number; spread?: number } = {}): Buf {
  const parts = ratios.map((x, i) => ({
    f: base * x * (1 + (r() - 0.5) * (o.spread ?? 0.02)),
    a: (0.6 + r() * 0.4) / (1 + i * 0.35),
    d: decay / (1 + i * (o.damp ?? 0.45)),
    p: r() * TAU,
  }));
  return make(s, (t) => {
    let v = 0;
    for (const m of parts) if (m.f < SR * 0.45) v += Math.sin(TAU * m.f * t + m.p) * m.a * 10 ** ((-3 * t) / m.d);
    return v;
  });
}

export function mix(...layers: Array<[Buf, number, number?]>): Buf {
  const n = Math.max(...layers.map(([b, , d]) => b.length + len(d ?? 0) - 1));
  const out = new Float32Array(n);
  for (const [b, g, d] of layers) {
    const o = d ? len(d) : 0;
    for (let i = 0; i < b.length && i + o < n; i++) out[i + o]! += b[i]! * g;
  }
  return out;
}

/** Lower resolution: broken speakers, old converters. */
export function crush(b: Buf, hold: number, bits: number): Buf {
  const q = 2 ** (bits - 1);
  let held = 0;
  return b.map((v, i) => {
    if (i % hold === 0) held = Math.round(v * q) / q;
    return held;
  });
}

/** A wet, hard street: four combs and two all-passes, tail added after the sound. */
export function room(b: Buf, wet: number, size = 1, tail = 0.5): Buf {
  const n = b.length + len(tail);
  const dry = new Float32Array(n);
  dry.set(b);
  const sum = new Float32Array(n);
  for (const [d, fb] of [[1557, 0.76], [1777, 0.74], [2011, 0.72], [2293, 0.7]] as const) {
    const L = Math.round(d * size);
    const line = new Float32Array(L);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const y = line[i % L]!;
      low = y * 0.6 + low * 0.4;
      line[i % L] = dry[i]! + low * fb;
      sum[i]! += y * 0.25;
    }
  }
  for (const d of [347, 113]) {
    const line = new Float32Array(d);
    for (let i = 0; i < n; i++) {
      const z = line[i % d]!;
      const x = sum[i]!;
      const y = z - 0.6 * x;
      line[i % d] = x + 0.6 * y;
      sum[i] = y;
    }
  }
  const out = dry.map((v, i) => v + sum[i]! * wet);
  return shape(out, (_t, k) => Math.min(1, (1 - k) * 6));
}

/** Loudest 40 ms, in dBFS. The deep end counts less, as it does to the ear and to a laptop's speakers. */
export function loudness(raw: Buf): number {
  const b = filter(raw, 'high', 130);
  const w = Math.min(b.length, len(0.04));
  let sum = 0;
  let best = 0;
  for (let i = 0; i < b.length; i++) {
    sum += b[i]! ** 2 - (i >= w ? b[i - w]! ** 2 : 0);
    best = Math.max(best, sum);
  }
  return 10 * Math.log10(best / w + 1e-12);
}
export const peak = (b: Buf): number => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Same perceived level for every file: loudness to `db`, rounded peaks, clean edges, no DC. */
export function master(b: Buf, db: number): Buf {
  let x = filter(b, 'high', 28);
  // Trim trailing silence.
  const top = peak(x);
  let end = x.length;
  while (end > 1 && Math.abs(x[end - 1]!) < top * 0.0015) end--;
  x = x.slice(0, end);
  const g = 10 ** ((db - loudness(x)) / 20);
  const ceil = 0.89;
  x = x.map((v) => {
    const y = v * g;
    const a = Math.abs(y);
    return a < 0.6 ? y : Math.sign(y) * (0.6 + (ceil - 0.6) * Math.tanh((a - 0.6) / (ceil - 0.6)));
  });
  const edge = len(0.0015);
  const fade = Math.min(x.length >> 1, len(0.02));
  return x.map((v, i) => v * Math.min(1, i / edge) * Math.min(1, (x.length - 1 - i) / fade));
}

/* ---------- machines ---------- */

/** Two-operator FM: `index` is how hard the modulator bends the carrier (glass, wire, servo, scream). */
export function fm(s: number, freq: Curve, ratio: number, index: Curve, o: { feedback?: number } = {}): Buf {
  let pc = 0;
  let pm = 0;
  let last = 0;
  return make(s, (t, k) => {
    const f = at(freq, t, k);
    pc += f / SR;
    pm += (f * ratio) / SR;
    last = Math.sin(TAU * pm + last * (o.feedback ?? 0));
    return Math.sin(TAU * pc + at(index, t, k) * last);
  });
}

/** Saw without the harsh fold-over (PolyBLEP). */
export function saw(s: number, freq: Curve, phase = 0): Buf {
  let ph = phase % 1;
  return make(s, (t, k) => {
    const dt = at(freq, t, k) / SR;
    ph += dt;
    if (ph >= 1) ph -= 1;
    let v = 2 * ph - 1;
    if (ph < dt) {
      const x = ph / dt;
      v -= x + x - x * x - 1;
    } else if (ph > 1 - dt) {
      const x = (ph - 1) / dt;
      v -= x * x + x + x + 1;
    }
    return v;
  });
}

/** Several saws slightly apart: the wide, heavy sound of a cheap power supply. */
export function stack(s: number, freq: Curve, voices: number, detune: number, r: Rnd): Buf {
  const layers = Array.from({ length: voices }, (_, i): [Buf, number] => {
    const off = 1 + (voices > 1 ? (i / (voices - 1)) * 2 - 1 : 0) * detune;
    return [saw(s, (t, k) => at(freq, t, k) * off, r()), 1 / Math.sqrt(voices)];
  });
  return mix(...layers);
}

/** Multiplied by a tone: voices turn to metal. */
export const ring = (b: Buf, freq: number, amount = 1): Buf => b.map((v, i) => v * (1 - amount + amount * Math.sin((TAU * freq * i) / SR)));

/** Resonant tube: short impulses take a pitch. */
export function comb(b: Buf, freq: number, feedback: number, tail = 0): Buf {
  const L = Math.max(2, Math.round(SR / freq));
  const out = new Float32Array(b.length + len(tail));
  for (let i = 0; i < out.length; i++) out[i] = (b[i] ?? 0) + (i >= L ? out[i - L]! * feedback : 0);
  return out;
}

/** The signal drops out and repeats: a slice of it plays again and again. */
export function stutter(b: Buf, slice: number, r: Rnd, chance = 0.5): Buf {
  const L = len(slice);
  const out = new Float32Array(b.length);
  let src = 0;
  for (let i = 0; i < b.length; i += L) {
    const x = r();
    if (x > chance || i === 0) src = i;
    if (i && x < chance * 0.25) continue;
    for (let j = 0; j < L && i + j < b.length; j++) out[i + j] = b[src + j]! * Math.min(1, j / 40, (L - j) / 40);
  }
  return out;
}
