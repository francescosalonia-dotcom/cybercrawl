/** Loops without a seam, and their files: shared by the score (music.ts) and the places (ambience.ts). */
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';
import { filter, room, SR, type Buf } from './dsp';

export type Stereo = [Float32Array, Float32Array];

/** A filter that has already been running when the loop starts: no step where the end meets the beginning. */
export function warm(b: Buf, kind: 'low' | 'high', cutoff: number): Buf {
  const lead = SR;
  const long = new Float32Array(b.length + lead);
  long.set(b.subarray(b.length - lead), 0);
  long.set(b, lead);
  return filter(long, kind, cutoff).slice(lead);
}

/** A loop: whatever rings past the end comes back at the start. */
export class Loop {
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

/** Writes a loop as Opus and tells how it came out. */
export function encode(path: string, [a, b]: Stereo, rate = '96k'): string {
  const inter = new Float32Array(a.length * 2);
  let top = 0;
  let sq = 0;
  for (let i = 0; i < a.length; i++) {
    inter[i * 2] = a[i]!;
    inter[i * 2 + 1] = b[i]!;
    top = Math.max(top, Math.abs(a[i]!), Math.abs(b[i]!));
    sq += a[i]! ** 2 + b[i]! ** 2;
  }
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags', '+bitexact', '-c:a', 'libopus', '-b:a', rate, path], { input: Buffer.from(inter.buffer), maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${String(r.stderr)}`);
  const seam = Math.max(Math.abs(a[0]! - a[a.length - 1]!), Math.abs(b[0]! - b[b.length - 1]!));
  return `${basename(path).padEnd(20)} ${(a.length / SR).toFixed(2)}s  rms ${(10 * Math.log10(sq / inter.length)).toFixed(1)} dB  peak ${top.toFixed(2)}  seam ${seam.toFixed(3)}`;
}
