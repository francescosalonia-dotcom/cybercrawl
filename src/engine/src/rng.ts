import type { RngState } from './types';

/**
 * Counter-based deterministic RNG: value = hash(seed, cursor).
 * The state is two integers, so it serialises trivially and a preview on a
 * copy can never disturb the real sequence.
 */
function hash32(seed: number, cursor: number): number {
  let x = (seed ^ Math.imul(cursor + 1, 0x9e3779b9)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x;
}

/** Mutates the given rng holder (callers always work on a cloned state). */
export function nextFloat(rng: RngState): number {
  const v = hash32(rng.seed, rng.cursor);
  rng.cursor += 1;
  return v / 0x100000000;
}

export function nextInt(rng: RngState, maxExclusive: number): number {
  return Math.floor(nextFloat(rng) * maxExclusive);
}

export function pick<T>(rng: RngState, items: readonly T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[nextInt(rng, items.length)];
}

export function shuffle<T>(rng: RngState, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

export function rollD6(rng: RngState): number {
  return nextInt(rng, 6) + 1;
}
