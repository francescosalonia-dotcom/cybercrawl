/**
 * What a blow leaves on the battlefield (Phase 5, C102): signal, voltage, armour plates. Each cue
 * leaves marks drawn from their age alone, so a frame can be skipped, repeated or tested. These are
 * code stand-ins: as soon as the art delivers the sheet of a key (REQ-083–085), `sheetFor` finds it
 * and the drawing steps aside. ART.md: one sulfur accent, no violet, no cyan; wounds are never red.
 */
import type { Cue } from './cues';
import type { BossId, Family } from './styles';

export interface Anchor {
  /** Ground point on the stage. */
  x: number;
  /** Height of the figure. */
  h: number;
  /** Hovering units float this much above the ground. */
  lift: number;
  side: 'ally' | 'enemy';
}

export interface Mark {
  draw: (g: CanvasRenderingContext2D, p: number, rnd: () => number) => void;
  born: number;
  life: number;
  seed: number;
  /** Only one mark at a time holds a slot: a new one takes the place of the old. */
  slot?: string;
}

/** Marks refresh 24 times a second: quick, still a little mechanical. */
export const FRAME_MS = 1000 / 24;
export const GROUND_Y = 444;
const INK = '#0b1018';
const PAPER = '#f3f2ec';
const STEEL = '#697c8d';
const SULFUR = '#d5eb19';

/** Same seed, same mark, on every frame. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const chest = (a: Anchor) => ({ x: a.x, y: GROUND_Y - a.lift - a.h * 0.62 });
const out = (p: number) => 1 - (1 - p) ** 3;
const TAU = Math.PI * 2;

function poly(g: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, fill: string, edge?: string) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (edge) {
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = edge;
    g.stroke();
  }
  g.fillStyle = fill;
  g.fill();
}

/** Straight bar with cut ends: the basic stroke of every mark. `from`–`to` is the part drawn. */
function bar(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, from: number, to: number, fill: string) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const ax = x0 + (x1 - x0) * from;
  const ay = y0 + (y1 - y0) * from;
  const bx = x0 + (x1 - x0) * to;
  const by = y0 + (y1 - y0) * to;
  const w = width / 2;
  // Both ends cut on the same slant.
  poly(g, [[ax - uy * w + ux * w * 1.6, ay + ux * w + uy * w * 1.6], [bx - uy * w, by + ux * w], [bx + uy * w - ux * w * 1.6, by - ux * w - uy * w * 1.6], [ax + uy * w, ay - ux * w]], fill);
}

/** Square debris: what a body is made of when the picture breaks. Sits on a coarse grid. */
function pixels(g: CanvasRenderingContext2D, x: number, y: number, p: number, rnd: () => number, o: { n: number; angle: number; spread: number; reach: number; size: number; colors: string[]; drop?: number }) {
  const k = out(p);
  const grid = 6;
  for (let i = 0; i < o.n; i++) {
    const ang = o.angle + (rnd() - 0.5) * 2 * o.spread;
    const d = o.reach * (0.15 + rnd() * 0.85) * k;
    const s = Math.max(grid / 2, Math.round((o.size * (0.35 + rnd() * 0.9) * (1 - p * 0.7)) / 3) * 3);
    const wide = rnd() < 0.35 ? 2.6 : 1;
    const c = o.colors[Math.floor(rnd() * o.colors.length)] ?? INK;
    const gone = rnd();
    if (gone < p * p) continue;
    const cx = Math.round((x + Math.cos(ang) * d) / grid) * grid;
    const cy = Math.round((y + Math.sin(ang) * d + (o.drop ?? 70) * p * p) / grid) * grid;
    if (c !== INK) {
      g.fillStyle = INK;
      g.fillRect(cx - (s * wide) / 2 - 2, cy - s / 2 - 2, s * wide + 4, s + 4);
    }
    g.fillStyle = c;
    g.fillRect(cx - (s * wide) / 2, cy - s / 2, s * wide, s);
  }
}

/** Sparks from a cut cable: thin streaks that shorten as they fly. */
function streaks(g: CanvasRenderingContext2D, x: number, y: number, p: number, rnd: () => number, o: { n: number; angle: number; spread: number; reach: number; width?: number; drop?: number }) {
  const k = out(p);
  for (let i = 0; i < o.n; i++) {
    const ang = o.angle + (rnd() - 0.5) * 2 * o.spread;
    const d = o.reach * (0.35 + rnd() * 0.65);
    const a = d * k;
    const b = d * Math.max(0, k - 0.28 * (1 - p) - 0.05);
    const fall = (o.drop ?? 40) * p * p;
    const w = (o.width ?? 4) * (1 - p) * (0.6 + rnd() * 0.8);
    const c = rnd() < 0.55 ? SULFUR : PAPER;
    const px = [x + Math.cos(ang) * b, y + Math.sin(ang) * b + fall * 0.6, x + Math.cos(ang) * a, y + Math.sin(ang) * a + fall] as const;
    bar(g, ...px, w + 4, 0, 1, INK);
    bar(g, ...px, Math.max(1.5, w), 0, 1, c);
  }
}

/** A bolt of current with right-angle turns, like a trace on a board. */
function trace(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, rnd: () => number, from: number, to: number, width: number, sway: number) {
  const n = 7;
  const pts: Array<[number, number]> = [[x0, y0]];
  let level = y0;
  for (let i = 1; i < n; i++) {
    const px = x0 + ((x1 - x0) * i) / n;
    pts.push([px, level]);
    level = y0 + ((y1 - y0) * i) / n + (rnd() - 0.5) * sway;
    pts.push([px, level]);
  }
  pts.push([x1, level], [x1, y1]);
  const a = Math.floor(from * (pts.length - 1));
  const b = Math.ceil(to * (pts.length - 1));
  if (b <= a) return;
  g.lineJoin = 'miter';
  for (const [w, c] of [[width + 5, INK], [width, SULFUR]] as const) {
    g.beginPath();
    for (let i = a; i <= b; i++) {
      const [px, py] = pts[i]!;
      if (i === a) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
}

/** Rows of the picture slip sideways and lose their colour. */
function tear(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: number, rnd: () => number, rows: number) {
  const step = Math.floor(p * 7);
  for (let i = 0; i < rows; i++) {
    const r = rng(Math.floor(rnd() * 1e9) + step * 977);
    if (r() < p * 0.95) continue;
    const ww = w * (0.35 + r() * 0.9);
    const hh = 3 + Math.floor(r() * 4) * 4;
    const yy = y - h / 2 + ((i + r() * 0.6) / rows) * h;
    const xx = x - ww / 2 + (r() - 0.5) * w * 0.5;
    const c = r();
    g.fillStyle = INK;
    g.fillRect(xx, yy, ww, hh);
    g.fillStyle = c < 0.28 ? SULFUR : c < 0.6 ? PAPER : STEEL;
    g.fillRect(xx + ww * 0.12, yy + 1, ww * (0.2 + r() * 0.5), Math.max(2, hh * 0.45));
  }
}

/** Corner brackets close on a point: a machine has found it. */
function brackets(g: CanvasRenderingContext2D, x: number, y: number, r: number, arm: number, color: string, width = 4) {
  for (const [w, c] of [[width + 4, INK], [width, color]] as const) {
    g.lineWidth = w;
    g.strokeStyle = c;
    g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      g.moveTo(x + sx * r, y + sy * (r - arm));
      g.lineTo(x + sx * r, y + sy * r);
      g.lineTo(x + sx * (r - arm), y + sy * r);
    }
    g.stroke();
  }
}

function hexPath(g: CanvasRenderingContext2D, x: number, y: number, r: number, turn = 0) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * TAU;
    if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
}

/** Armour cell: steel plate, dark edge, a lit rim when `lit`. */
function cell(g: CanvasRenderingContext2D, x: number, y: number, r: number, lit: boolean, fill = STEEL) {
  hexPath(g, x, y, r);
  g.fillStyle = INK;
  g.fill();
  hexPath(g, x, y, r - 4);
  g.fillStyle = lit ? SULFUR : fill;
  g.fill();
  hexPath(g, x, y, r - (lit ? 8 : 11));
  g.fillStyle = lit ? INK : '#8c9cab';
  g.fill();
}

type Point = { x: number; y: number };
const lengths = (way: readonly Point[]) => way.slice(1).map((q, i) => Math.hypot(q.x - way[i]!.x, q.y - way[i]!.y));
/** The point at share `k` of a path. */
function along(way: readonly Point[], k: number): Point {
  const parts = lengths(way);
  let d = k * parts.reduce((x, y) => x + y, 0);
  for (let i = 0; i < parts.length; i++) {
    const len = parts[i]!;
    if (d <= len || i === parts.length - 1) {
      const f = len ? Math.min(1, d / len) : 0;
      return { x: way[i]!.x + (way[i + 1]!.x - way[i]!.x) * f, y: way[i]!.y + (way[i + 1]!.y - way[i]!.y) * f };
    }
    d -= len;
  }
  return way[0]!;
}
/** A data line along a path, drawn from share `from` to share `to`. */
function route(g: CanvasRenderingContext2D, way: readonly Point[], from: number, to: number, width: number) {
  if (to <= from) return;
  const parts = lengths(way);
  const total = parts.reduce((x, y) => x + y, 0) || 1;
  const pts = [along(way, from)];
  let d = 0;
  parts.forEach((len, i) => {
    d += len / total;
    if (d > from && d < to) pts.push(way[i + 1]!);
  });
  pts.push(along(way, to));
  g.lineJoin = 'miter';
  for (const [w, col] of [[width + 6, INK], [width, SULFUR]] as const) {
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  }
}

type Draw = Mark['draw'];

/** What each family leaves on whoever it strikes. */
function strikeMark(family: Family, x: number, y: number, dir: number, power: number, from?: { x: number; y: number }): { draw: Draw; life: number } {
  const size = 90 + 110 * power;
  const push = dir > 0 ? 0 : Math.PI;
  switch (family) {
    case 'blade':
      // A mono-edge: one clean cut, then the cut slips out of register.
      return {
        life: 400,
        draw(g, p, rnd) {
          const tilt = 0.5 + rnd() * 0.45;
          const dx = dir * size * 1.15;
          const dy = size * tilt * 1.15;
          const head = Math.min(1, p * 5);
          const tail = Math.max(0, p * 1.6 - 0.6);
          const parts = 5;
          for (let i = 0; i < parts; i++) {
            const a = Math.max(tail, i / parts);
            const b = Math.min(head, (i + 1) / parts);
            const slip = p > 0.22 ? (rnd() - 0.5) * 46 * Math.min(1, (p - 0.22) * 3) : rnd() * 0;
            if (b <= a) continue;
            const w = (1 - Math.abs((i + 0.5) / parts - 0.5) * 1.2) * (15 + 20 * power);
            bar(g, x - dx + slip, y - dy, x + dx + slip, y + dy, w + 9, a, b, INK);
            bar(g, x - dx + slip, y - dy, x + dx + slip, y + dy, w, a, b, i % 2 ? PAPER : SULFUR);
          }
          if (p > 0.1) streaks(g, x, y, (p - 0.1) / 0.9, rnd, { n: 6 + Math.round(9 * power), angle: push - 0.3 * dir, spread: 0.75, reach: size * 1.6, width: 5 });
        },
      };
    case 'net':
      // The line reaches the target, then the target's picture tears.
      return {
        life: 520,
        draw(g, p, rnd) {
          if (from && p < 0.45) trace(g, from.x, from.y, x, y, rnd, Math.max(0, p * 3 - 0.6), Math.min(1, p * 6), 4, 90);
          if (p > 0.1) tear(g, x, y, size * 1.7, size * 2.2, (p - 0.1) / 0.9, rnd, 8 + Math.round(8 * power));
          if (p < 0.6) brackets(g, x, y, size * (0.95 - 0.35 * out(p / 0.6)), size * 0.22, SULFUR);
        },
      };
    case 'med':
      // Injector: a needle line, a readout spike, coolant in square drops.
      return {
        life: 460,
        draw(g, p, rnd) {
          const head = Math.min(1, p * 5);
          const x0 = x - dir * size * 1.5;
          const y0 = y - size * 0.2;
          bar(g, x0, y0, x, y, 12, Math.max(0, p * 2.2 - 1), head, INK);
          bar(g, x0, y0, x, y, 4, Math.max(0, p * 2.2 - 1), head, PAPER);
          if (p > 0.16) {
            const q = (p - 0.16) / 0.84;
            pulse(g, x - size * 0.8, x + size * 0.8, y, size * 0.6 * (1 - q * 0.5), Math.max(0, q * 1.8 - 0.8), Math.min(1, q * 2.4), 5);
            pixels(g, x, y, q, rnd, { n: 9 + Math.round(8 * power), angle: push, spread: 1.1, reach: size * 0.95, size: 10, colors: [SULFUR, PAPER, INK], drop: 120 });
          }
        },
      };
    case 'crowd':
      // A wall of sound: square wavefronts and a level meter that clips.
      return {
        life: 480,
        draw(g, p, rnd) {
          for (let f = 0; f < 4; f++) {
            const q = p * 1.6 - f * 0.17;
            if (q <= 0 || q >= 1) continue;
            const d = -size * 0.9 + size * 1.9 * out(q);
            const hh = size * (0.45 + 0.55 * q);
            const cx = x + dir * d;
            for (const [w, c] of [[16 * (1 - q) + 6, INK], [9 * (1 - q) + 2, f === 1 ? SULFUR : PAPER]] as const) {
              g.beginPath();
              g.moveTo(cx - dir * hh * 0.35, y - hh);
              g.lineTo(cx, y - hh * 0.45);
              g.lineTo(cx, y + hh * 0.45);
              g.lineTo(cx - dir * hh * 0.35, y + hh);
              g.lineWidth = w;
              g.strokeStyle = c;
              g.stroke();
            }
          }
          if (p < 0.8) {
            const n = 11;
            const r = rng(Math.floor(rnd() * 1e9) + Math.floor(p * 9) * 31);
            for (let i = 0; i < n; i++) {
              const v = (0.25 + r() * 0.75) * (1 - p) * size * 0.9;
              const bx = x - size * 0.7 + (i / (n - 1)) * size * 1.4;
              g.fillStyle = INK;
              g.fillRect(bx - 6, y - v / 2 - 3, 12, v + 6);
              g.fillStyle = v > size * 0.5 ? SULFUR : PAPER;
              g.fillRect(bx - 3, y - v / 2, 6, v);
            }
          }
        },
      };
    case 'forge':
      // A plasma rivet: hot core, hex shock, falling slag.
      return {
        life: 480,
        draw(g, p, rnd) {
          if (p < 0.55) {
            const q = p / 0.55;
            for (const [w, c] of [[14 * (1 - q) + 5, INK], [7 * (1 - q) + 1, SULFUR]] as const) {
              hexPath(g, x, y, size * (0.3 + 0.75 * out(q)), 0.26);
              g.lineWidth = w;
              g.strokeStyle = c;
              g.stroke();
            }
          }
          if (p < 0.3) {
            hexPath(g, x, y, size * 0.42 * (1 - p), 0.26);
            g.fillStyle = INK;
            g.fill();
            hexPath(g, x, y, size * 0.32 * (1 - p * 2), 0.26);
            g.fillStyle = PAPER;
            g.fill();
          }
          streaks(g, x, y, p, rnd, { n: 12 + Math.round(12 * power), angle: push - 0.7 * dir, spread: 1.2, reach: size * 1.5, width: 6, drop: 200 });
        },
      };
    case 'shadow':
      // Signal loss: shutters close on the target, one cut opens them.
      return {
        life: 460,
        draw(g, p, rnd) {
          const n = 7;
          const shut = p < 0.35 ? out(p / 0.35) : Math.max(0, 1 - (p - 0.45) / 0.55);
          for (let i = 0; i < n; i++) {
            const h = size * 2;
            const w = (size * 1.25) / n;
            const bx = x - size * 0.62 + i * w;
            const len = h * shut * (0.65 + rnd() * 0.35);
            const top = i % 2 ? y - h / 2 : y + h / 2 - len;
            g.fillStyle = INK;
            g.fillRect(bx, top, w * 0.86, len);
          }
          if (p > 0.35) {
            const a = Math.max(0, (p - 0.62) / 0.38);
            const b = Math.min(1, (p - 0.35) / 0.12);
            bar(g, x - dir * size * 0.95, y + size * 0.4, x + dir * size * 0.95, y - size * 0.4, 15, a, b, INK);
            bar(g, x - dir * size * 0.95, y + size * 0.4, x + dir * size * 0.95, y - size * 0.4, 6, a, b, SULFUR);
          }
        },
      };
    case 'shot':
      // Rail shot: tracer, lock, exit debris.
      return {
        life: 380,
        draw(g, p, rnd) {
          if (from && p < 0.5) {
            const q = p / 0.5;
            bar(g, from.x, from.y, x, y, 18 * (1 - q) + 5, q * 0.9, 1, INK);
            bar(g, from.x, from.y, x, y, 9 * (1 - q) + 2, q * 0.9, 1, q < 0.4 ? PAPER : SULFUR);
          }
          if (p < 0.55) brackets(g, x, y, size * (0.75 - 0.35 * out(p / 0.55)), size * 0.18, PAPER, 3);
          streaks(g, x, y, p, rnd, { n: 7 + Math.round(8 * power), angle: push, spread: 0.4, reach: size * 1.8, width: 6 });
          pixels(g, x, y, p, rnd, { n: 6, angle: push, spread: 0.6, reach: size * 1.2, size: 11, colors: [INK, STEEL] });
        },
      };
    case 'blunt':
      // A ram: the shock travels in plates.
      return {
        life: 460,
        draw(g, p, rnd) {
          for (let f = 0; f < 3; f++) {
            const q = p * 1.6 - f * 0.18;
            if (q <= 0 || q >= 1) continue;
            const r = size * (0.2 + 0.85 * out(q));
            const t = (26 - f * 6) * (1 - q) + 4;
            for (let i = -2; i <= 2; i++) {
              if (rnd() < q * 0.45) continue;
              const m = push + i * 0.36 + (f % 2) * 0.18;
              const w = 0.15;
              poly(g, [[x + Math.cos(m - w) * r, y + Math.sin(m - w) * r], [x + Math.cos(m + w) * r, y + Math.sin(m + w) * r], [x + Math.cos(m + w * 0.8) * (r + t), y + Math.sin(m + w * 0.8) * (r + t)], [x + Math.cos(m - w * 0.8) * (r + t), y + Math.sin(m - w * 0.8) * (r + t)]], f === 1 ? SULFUR : f ? STEEL : PAPER, INK);
            }
          }
          if (p < 0.3) {
            // The point of contact: a flat bar, as wide as the ram.
            const hh = size * 0.55 * (1 - p * 1.5);
            poly(g, [[x - dir * 16, y - hh], [x + dir * 12, y - hh * 0.8], [x + dir * 12, y + hh * 0.8], [x - dir * 16, y + hh]], PAPER, INK);
          }
          pixels(g, x, y, p, rnd, { n: 10 + Math.round(12 * power), angle: push, spread: 1.2, reach: size * 1.4, size: 17, colors: [INK, STEEL, PAPER], drop: 150 });
        },
      };
    default:
      return {
        life: 360,
        draw(g, p, rnd) {
          pixels(g, x, y, p, rnd, { n: 9 + Math.round(9 * power), angle: push, spread: 1, reach: size * 1.1, size: 13, colors: [INK, PAPER, SULFUR] });
        },
      };
  }
}

/** One heartbeat on a monitor, drawn from `from` to `to`. */
function pulse(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number, from: number, to: number, width: number, color = SULFUR) {
  const shape: ReadonlyArray<readonly [number, number]> = [[0, 0], [0.3, 0], [0.36, -0.18], [0.42, 0], [0.46, 0.22], [0.53, -1], [0.6, 0.62], [0.65, 0], [0.76, -0.22], [0.84, 0], [1, 0]];
  const at = (k: number): [number, number] => {
    const i = Math.max(1, shape.findIndex(([a]) => a >= k));
    const [ax, ay] = shape[i - 1]!;
    const [bx, by] = shape[i]!;
    return [x0 + (x1 - x0) * k, y + (ay + ((by - ay) * (k - ax)) / (bx - ax || 1)) * h];
  };
  if (to <= from) return;
  const pts = [at(from), ...shape.filter(([a]) => a > from && a < to).map(([a]) => at(a)), at(to)];
  g.lineJoin = 'miter';
  for (const [w, c] of [[width + 5, INK], [width, color]] as const) {
    g.beginPath();
    pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
}

type Boss = { x: number; y: number; h: number; ground: number };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** A line of ink with a light core, from share `k` 0 to 1. */
function beam(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, k: number, width: number, core: string) {
  if (k <= 0) return;
  bar(g, x0, y0, x1, y1, width + 8, 0, k, INK);
  bar(g, x0, y0, x1, y1, width, 0, k, core);
}

/**
 * The signature of a boss (E6): one sign each, small on his own moves, wide when he walks in or turns.
 * `foes` are the feet of the crew. Code stand-ins for `fx.boss.*` (REQ-090).
 */
function bossMark(boss: BossId, g: CanvasRenderingContext2D, p: number, rnd: () => number, b: Boss, foes: readonly Point[], wide: boolean) {
  const fade = p > 0.78 ? (1 - p) / 0.22 : 1;
  const far = wide ? foes : foes.slice(0, 2);
  const mid = foes.length ? foes.reduce((s, f) => s + f.x, 0) / foes.length : b.x - 700;
  g.save();
  g.globalAlpha = fade;
  switch (boss) {
    case 'brutus': {
      // The weighted net: it leaves his shoulder, opens in the air and comes down on them.
      const k = out(clamp(p * 1.5));
      const cx = b.x - 60 + ((wide ? (mid + b.x) / 2 - 80 : mid) - b.x + 60) * k;
      const cy = b.y - 60 - Math.sin(k * Math.PI) * 110 + k * 90;
      const w = (wide ? 420 : 250) * (0.15 + 0.85 * k);
      const h = w * 0.42;
      const at = (i: number, j: number): [number, number] => {
        const u = i / 4;
        const v = j / 3;
        const sag = (1 - u * u) * 34 * k + Math.sin(p * 14 + i * 1.7 + j) * 7;
        return [cx + u * w * (1 - Math.abs(v) * 0.22), cy + v * h + sag];
      };
      for (const [lw, col] of [[8, INK], [2.5, PAPER]] as const) {
        g.beginPath();
        for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) {
          if ((i + j) % 2) continue;
          for (const [di, dj] of [[1, 1], [1, -1]] as const) if (i + di <= 4 && Math.abs(j + dj) <= 3) {
            g.moveTo(...at(i, j));
            g.lineTo(...at(i + di, j + dj));
          }
        }
        g.lineWidth = lw;
        g.strokeStyle = col;
        g.stroke();
      }
      for (let i = -4; i <= 4; i++) for (const j of Math.abs(i) === 4 ? [-2, 0, 2] : i % 2 ? [-3, 3] : []) {
        const [x, y] = at(i, j);
        hexPath(g, x, y, 12);
        g.fillStyle = INK;
        g.fill();
        hexPath(g, x, y, 7);
        g.fillStyle = SULFUR;
        g.fill();
      }
      break;
    }
    case 'lucan': {
      // The rod strikes the floor; a ruled line runs from it to each of them, and closes on a tick.
      if (p < 0.3) streaks(g, b.x - 90, b.ground, p / 0.3, rnd, { n: 10, angle: -Math.PI / 2, spread: 1.3, reach: 130, width: 6 });
      const lines = wide ? 4 : 1;
      const end = Math.min(...foes.map((f) => f.x), b.x - 300) - 90;
      for (let i = 0; i < lines; i++) {
        const k = out(clamp(p * 2.4 - i * 0.22));
        beam(g, b.x - 90, b.ground - i * 74, end, b.ground - i * 74, k, i ? 2 : 5, i ? PAPER : SULFUR);
      }
      far.forEach((f, i) => {
        const q = clamp(p * 4 - 1.2 - i * 0.3);
        beam(g, f.x + 66, b.ground - (wide ? 250 : 150), f.x + 66, b.ground, q, 9, SULFUR);
      });
      break;
    }
    case 'ahala': {
      // Motions on paper: sheets drop out of the air and each one takes the seal.
      const n = wide ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const q = clamp(p * 2.6 - i * 0.2);
        if (q <= 0) continue;
        const f = foes[i % Math.max(1, foes.length)] ?? { x: b.x - 500, y: b.ground };
        const x = wide ? b.x - 210 - i * 165 + (rnd() - 0.5) * 40 : f.x + (rnd() - 0.5) * 40;
        const y = b.y + (rnd() - 0.5) * 110 - 170 * (1 - out(q));
        const s = wide ? 62 : 50;
        g.save();
        g.translate(x, y);
        g.rotate((rnd() - 0.5) * 0.5 + (1 - q) * 0.7);
        g.fillStyle = INK;
        g.fillRect(-s * 0.72 - 4, -s - 4, s * 1.44 + 8, s * 2 + 8);
        g.fillStyle = PAPER;
        g.fillRect(-s * 0.72, -s, s * 1.44, s * 2);
        g.fillStyle = STEEL;
        for (let r = 0; r < 5; r++) g.fillRect(-s * 0.52, -s * 0.76 + r * s * 0.2, s * (0.6 + rnd() * 0.42), 4);
        if (q > 0.72) {
          // The stamp comes down bigger than it stays.
          const z = 1 + 1.1 * (1 - clamp((q - 0.72) / 0.2));
          hexPath(g, s * 0.16, s * 0.5, s * 0.42 * z, 0.3);
          g.fillStyle = INK;
          g.fill();
          hexPath(g, s * 0.16, s * 0.5, s * 0.33 * z, 0.3);
          g.fillStyle = SULFUR;
          g.fill();
          hexPath(g, s * 0.16, s * 0.5, s * 0.14 * z, 0.3);
          g.fillStyle = INK;
          g.fill();
        }
        g.restore();
      }
      break;
    }
    case 'galerian': {
      // A rank of pila plants itself, one after the other, from him to them.
      const n = wide ? 9 : 5;
      const x1 = wide ? 60 : mid - 200;
      for (let i = 0; i < n; i++) {
        const q = clamp(p * 3.2 - i * 0.17);
        if (q <= 0) continue;
        const x = b.x - 150 + ((x1 - b.x + 150) * i) / (n - 1);
        const len = wide ? 300 : 210;
        const foot = b.ground + 6 - 330 * (1 - q * q);
        const shiver = q >= 1 ? Math.sin(p * 90 + i) * 4 * (1 - p) : 0;
        beam(g, x, foot, x + 26 + shiver, foot - len, 1, 6, STEEL);
        poly(g, [[x + 26 + shiver - 9, foot - len], [x + 29 + shiver, foot - len - 46], [x + 26 + shiver + 11, foot - len]], SULFUR, INK);
        if (q >= 1 && p < 0.7) pixels(g, x, b.ground, clamp(p * 2 - i * 0.1), rnd, { n: 4, angle: -Math.PI / 2, spread: 1.2, reach: 70, size: 9, colors: [INK, STEEL], drop: 60 });
      }
      break;
    }
    case 'vettius': {
      // Memory cable looks for the family along the floor; where it arrives, a wax face opens its eyes.
      const goal = wide ? foes : far;
      goal.forEach((f, i) => {
        const y = b.ground + 6 - i * 11;
        const top = b.y + 34 - i * 14;
        const way = [{ x: b.x - 40, y: b.ground }, { x: b.x - 150 - i * 40, y }, { x: f.x + 74, y }, { x: f.x + 74, y: top }];
        const k = out(clamp(p * 2 - i * 0.12));
        route(g, way, 0, k, 6);
        const q = clamp((k - 0.82) / 0.18);
        if (q > 0) face(g, f.x + 74, top, 34 * q, p > 0.42 ? 1 : 0);
      });
      if (wide) for (let i = 0; i < 6; i++) {
        const q = clamp(p * 2.4 - i * 0.2);
        // Three on each side: his own face stays clear.
        const a = -Math.PI * (i < 3 ? 0.31 - i * 0.16 : 0.69 + (i - 3) * 0.16);
        if (q > 0) face(g, b.x + Math.cos(a) * 210 * out(q), b.y + 20 + Math.sin(a) * 140 * out(q), 30 * q, q >= 1 ? 1 : 0);
      }
      break;
    }
  }
  g.restore();
}

/** A wax ancestor mask: shut, or awake. */
function face(g: CanvasRenderingContext2D, x: number, y: number, r: number, awake: number) {
  const shape = (s: number): Array<[number, number]> => [[x - r * 0.7 * s, y - r * 0.9 * s], [x + r * 0.7 * s, y - r * 0.9 * s], [x + r * 0.78 * s, y + r * 0.1 * s], [x + r * 0.36 * s, y + r * 1.15 * s], [x - r * 0.36 * s, y + r * 1.15 * s], [x - r * 0.78 * s, y + r * 0.1 * s]];
  poly(g, shape(1.16), INK);
  poly(g, shape(1), PAPER);
  g.fillStyle = INK;
  const h = awake ? r * 0.3 : r * 0.1;
  for (const s of [-1, 1]) g.fillRect(x + s * r * 0.34 - r * 0.22, y - r * 0.2 - h / 2, r * 0.44, h);
  g.fillRect(x - r * 0.05, y - r * 0.05, r * 0.1, r * 0.45);
  g.fillRect(x - r * 0.24, y + r * 0.66, r * 0.48, r * 0.09);
  if (!awake) return;
  g.fillStyle = SULFUR;
  for (const s of [-1, 1]) g.fillRect(x + s * r * 0.34 - r * 0.08, y - r * 0.2 - r * 0.08, r * 0.16, r * 0.16);
}

/** A sheet of the art: eight square frames in a row, drawn for something moving right. */
export interface Sheet {
  image: CanvasImageSource;
  frame: number;
}
export type SheetFor = (key: string) => Sheet | undefined;
const SHEET_FRAMES = 8;
const SHEET_MS = 480;

/** Key of the art that replaces a mark, when it has one. */
export function sheetKey(cue: Pick<Cue, 'kind' | 'family'>): string | undefined {
  switch (cue.kind) {
    case 'hit':
      return cue.family && cue.family !== 'plain' ? `fx.hit.${cue.family}` : 'fx.impact';
    case 'heal':
    case 'kill':
    case 'destroy':
    case 'sync':
    case 'interrupt':
    case 'flatline':
    case 'stabilize':
    case 'furor':
    case 'death':
      return `fx.${cue.kind}`;
    case 'block':
      return 'fx.block-gain';
    default:
      return undefined;
  }
}

/** The marks a cue leaves. Cues without a mark return nothing: their number or chip is enough. */
export function marksFor(cue: Cue, anchors: Record<string, Anchor>, now: number, seed: number, sheetFor: SheetFor = () => undefined): Mark[] {
  const a = cue.unitId ? anchors[cue.unitId] : undefined;
  if (!a) return [];
  const c = chest(a);
  const power = cue.power ?? 0.5;
  const make = (life: number, draw: Draw, n = 0): Mark => ({ born: now, life, seed: seed * 31 + n, draw });
  const src = cue.fromId ? anchors[cue.fromId] : undefined;
  // Blows push away from whoever deals them; with nobody to blame, away from the other side.
  const dir = src && src.x !== a.x ? Math.sign(a.x - src.x) : a.side === 'enemy' ? 1 : -1;
  const official = (key: string | undefined, width: number, facing: number, n: number, at = c, ms = SHEET_MS): Mark | undefined => {
    const sheet = key ? sheetFor(key) : undefined;
    if (!sheet) return undefined;
    return make(
      ms,
      (g, p) => {
        const i = Math.min(SHEET_FRAMES - 1, Math.floor(p * SHEET_FRAMES));
        g.save();
        g.translate(at.x, at.y);
        g.scale(facing, 1);
        g.drawImage(sheet.image, i * sheet.frame, 0, sheet.frame, sheet.frame, -width / 2, -width / 2, width, width);
        g.restore();
      },
      n,
    );
  };
  const signature = (ms: number, wide: boolean, width: number): Mark[] => {
    const boss = cue.boss;
    if (!boss) return [];
    const art = official(`fx.boss.${boss}`, width, 1, 0, c, ms);
    if (art) return [art];
    const foes = Object.values(anchors).filter((f) => f.side !== a.side).map((f) => ({ x: f.x, y: GROUND_Y }));
    return [make(ms, (g, p, rnd) => bossMark(boss, g, p, rnd, { ...c, h: a.h, ground: GROUND_Y }, foes, wide))];
  };
  switch (cue.kind) {
    case 'act':
    case 'rule':
      return signature(700, false, 460);
    case 'entrance':
    case 'phase':
      return signature(1500, true, 700);
    case 'hit': {
      const marks: Mark[] = [];
      if (cue.amount) {
        const art = official(sheetKey(cue), 300 + 240 * power, dir, 0);
        if (art) marks.push(art);
        else {
          const s = strikeMark(cue.family ?? 'plain', c.x, c.y, dir, power, src ? chest(src) : undefined);
          marks.push(make(s.life, s.draw));
          // What the blow knocks loose: the body breaks into squares, never into blood.
          const n = 5 + Math.round(18 * power);
          marks.push(make(540, (g, p, rnd) => pixels(g, c.x, c.y, p, rnd, { n, angle: dir > 0 ? -0.35 : Math.PI + 0.35, spread: 0.8, reach: 130 + 150 * power, size: 12, colors: [INK, INK, STEEL, SULFUR], drop: 130 }), 1));
        }
      }
      if (cue.blocked) {
        const art = official('fx.block-hit', 320, dir, 2);
        if (art) marks.push(art);
        else {
          // Armour cells on the side the blow came from: the struck one lights up, the edge breaks off.
          const wall = c.x - dir * 66;
          marks.push(
            make(
              440,
              (g, p, rnd) => {
                if (p < 0.65) {
                  const r = 31;
                  for (const [ix, iy] of [[0, -2], [0, -1], [0, 0], [0, 1], [0, 2], [1, -1], [1, 0], [1, 1]] as const) {
                    const cx = wall + dir * ix * r * 1.5;
                    const cy = c.y + iy * r * 1.74 + ix * r * 0.87;
                    const far = Math.abs(iy + ix * 0.5);
                    if (rnd() < p * (0.4 + far * 0.35)) continue;
                    cell(g, cx, cy, r, far < 0.6 + p * 3 && far > p * 3 - 1.2 && p < 0.45);
                  }
                }
                pixels(g, wall, c.y, p, rnd, { n: 12, angle: dir > 0 ? Math.PI : 0, spread: 1.1, reach: 130, size: 14, colors: [STEEL, STEEL, PAPER, SULFUR], drop: 170 });
              },
              2,
            ),
          );
        }
      }
      return marks;
    }
    case 'drip':
      return [make(480, (g, p, rnd) => pixels(g, c.x, c.y, p, rnd, { n: 7 + Math.round(8 * power), angle: Math.PI / 2, spread: 0.9, reach: 80, size: 9, colors: [INK, INK, SULFUR], drop: 90 }))];
    case 'heal': {
      const art = official(sheetKey(cue), 320, 1, 0);
      if (art) return [art];
      // The monitor finds a rhythm; the frame closes around it.
      return [
        make(680, (g, p, rnd) => {
          g.globalAlpha = p > 0.8 ? (1 - p) / 0.2 : 1;
          pulse(g, c.x - 92, c.x + 92, c.y, 62, Math.max(0, p * 1.6 - 0.6), Math.min(1, p * 2), 6);
          brackets(g, c.x, c.y, 106 - 14 * out(p), 24, PAPER, 3);
          for (let i = 0; i < 4; i++) {
            const px = c.x - 70 + rnd() * 140;
            const py = c.y + 70 - (40 + rnd() * 90) * out(p) - i * 8;
            const s = 6 + rnd() * 5;
            g.fillStyle = INK;
            g.fillRect(px - s - 3, py - s / 3 - 3, s * 2 + 6, (s * 2) / 3 + 6);
            g.fillRect(px - s / 3 - 3, py - s - 3, (s * 2) / 3 + 6, s * 2 + 6);
            g.fillStyle = SULFUR;
            g.fillRect(px - s, py - s / 3, s * 2, (s * 2) / 3);
            g.fillRect(px - s / 3, py - s, (s * 2) / 3, s * 2);
          }
          g.globalAlpha = 1;
        }),
      ];
    }
    case 'block': {
      const side = a.side === 'ally' ? 1 : -1;
      const art = official(sheetKey(cue), 320, side, 0);
      if (art) return [art];
      // Cells lock into place from the ground up.
      return [
        make(520, (g, p) => {
          g.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
          const r = 29;
          const spots = [[0, 2], [1, 1], [0, 1], [1, 0], [0, 0], [1, -1], [0, -1], [0, -2]] as const;
          spots.forEach(([ix, iy], i) => {
            const q = Math.min(1, Math.max(0, p * 3.2 - i * 0.14));
            if (q <= 0) return;
            const cx = c.x + side * (52 + ix * r * 1.5 + (1 - out(q)) * 70);
            cell(g, cx, c.y + iy * r * 1.74 + ix * r * 0.87, r, q > 0.75 && q < 1);
          });
          g.globalAlpha = 1;
        }),
      ];
    }
    case 'kill':
    case 'destroy': {
      const art = official(sheetKey(cue), 520, dir, 0);
      if (art) return [art];
      // The body loses its signal: rows tear, squares fly, one bright line closes.
      return [
        make(760, (g, p, rnd) => {
          tear(g, c.x, c.y + a.h * 0.1, a.h * 0.62, a.h * 0.95, p, rnd, 18);
          pixels(g, c.x, c.y, p, rnd, { n: 40, angle: -Math.PI / 2, spread: 2.4, reach: 250, size: 17, colors: cue.kind === 'destroy' ? [STEEL, STEEL, INK, SULFUR] : [INK, INK, STEEL, PAPER], drop: 200 });
          if (p < 0.6) {
            const w = a.h * 0.8 * (1 - out(p / 0.6));
            g.fillStyle = INK;
            g.fillRect(c.x - w - 4, c.y - 7, w * 2 + 8, 14);
            g.fillStyle = SULFUR;
            g.fillRect(c.x - w, c.y - 3, w * 2, 6);
          }
        }),
      ];
    }
    case 'sync':
    case 'combo': {
      const marks: Mark[] = [];
      const mate = src && src !== a ? src : undefined;
      if (mate) {
        // The line leaves one implant, runs over the heads and drops into the other; a packet rides it.
        const from = chest(mate);
        const top = Math.max(26, Math.min(GROUND_Y - mate.lift - mate.h, GROUND_Y - a.lift - a.h) - 26);
        const way = [from, { x: from.x, y: top }, { x: c.x, y: top }, c];
        marks.push(
          make(620, (g, p) => {
            const head = Math.min(1, p * 2.6);
            const tail = Math.max(0, p * 2.2 - 1.2);
            route(g, way, tail, head, 7);
            const at = along(way, head);
            if (head < 1) {
              g.fillStyle = INK;
              g.fillRect(at.x - 15, at.y - 15, 30, 30);
              g.fillStyle = PAPER;
              g.fillRect(at.x - 9, at.y - 9, 18, 18);
            }
            if (p < 0.75) brackets(g, from.x, from.y, 62 + 26 * out(p), 18, SULFUR);
          }),
        );
      }
      if (cue.kind === 'sync') {
        const art = official('fx.sync', 300, 1, 1);
        // It locks when the line arrives.
        if (art) marks.push({ ...art, born: now + (mate ? 200 : 0) });
      }
      const lockOn = cue.kind === 'combo' ? ((cue.toId ? anchors[cue.toId] : undefined) ?? a) : mate ? a : undefined;
      if (lockOn) {
        // Three frames close on the point, one after the other: the chain is shut.
        const at = chest(lockOn);
        const rings = cue.kind === 'combo' ? 3 : 1;
        marks.push({
          ...make(
            560,
            (g, p) => {
              for (let i = 0; i < rings; i++) {
                const q = Math.min(1, Math.max(0, p * 3.4 - i * 0.55));
                if (q <= 0) continue;
                const shut = 62 + i * 30;
                if (p > 0.72 + (rings - 1 - i) * 0.1) continue;
                brackets(g, at.x, at.y, shut + 90 * (1 - out(q)), 26, q >= 1 && i === rings - 1 ? PAPER : SULFUR, 6);
              }
            },
            2,
          ),
          born: now + (mate ? 180 : 0),
        });
      }
      return marks;
    }
    case 'interrupt': {
      const art = official('fx.interrupt', 460, dir, 0);
      return [
        ...(art ? [art] : []),
        // The signal is gone: a few rows of the figure drop out.
        make(420, (g, p, rnd) => tear(g, c.x, c.y, a.h * 0.5, a.h * 0.6, p, rnd, 8), 1),
      ];
    }
    case 'flatline': {
      const art = official('fx.flatline', 460, 1, 0, c, 760);
      return [
        // One line crosses the whole field at the height of the heart, then shrinks back to the body.
        make(1250, (g, p) => {
          const open = p < 0.3 ? out(p / 0.3) : p > 0.7 ? 1 - out((p - 0.7) / 0.3) : 1;
          const l = c.x * open;
          const r = (1920 - c.x) * open;
          for (const [h, col] of [[11, INK], [4, SULFUR]] as const) {
            g.fillStyle = col;
            g.fillRect(c.x - l, c.y - h / 2, Math.max(0, l - 200), h);
            g.fillRect(c.x + Math.min(200, r), c.y - h / 2, Math.max(0, r - 200), h);
          }
        }),
        ...(art ? [art] : [make(900, (g, p) => pulse(g, c.x - 200, c.x + 200, c.y, 90 * (1 - p), 0, Math.min(1, p * 3), 6), 1)]),
      ];
    }
    case 'toll':
    case 'toll-tick': {
      if (cue.left === undefined) return [];
      const left = cue.left;
      // What is left, one bar per tick: the one just spent breaks off and falls.
      return [
        {
          ...make(900, (g, p, rnd) => {
            const n = Math.min(left + 1, 10);
            const step = 24;
            const x0 = c.x - ((n - 1) * step) / 2;
            const y = GROUND_Y - a.lift - a.h * 0.3;
            g.globalAlpha = p > 0.8 ? (1 - p) / 0.2 : 1;
            for (let i = 0; i < n; i++) {
              const spent = i === n - 1;
              const drop = spent ? 90 * p * p : 0;
              if (spent && p > 0.7) continue;
              const x = x0 + i * step + (spent ? (rnd() - 0.5) * 10 * p : 0);
              g.fillStyle = INK;
              g.fillRect(x - 9, y - 22 + drop, 18, 44);
              g.fillStyle = spent ? PAPER : SULFUR;
              g.fillRect(x - 5, y - 18 + drop, 10, 36);
            }
            g.globalAlpha = 1;
          }),
          slot: `toll-${cue.unitId}`,
        },
      ];
    }
    case 'stabilize': {
      const art = official('fx.stabilize', 480, 1, 0, c, 1150);
      if (art) return [art];
      return [
        make(1150, (g, p, rnd) => {
          // Charge, discharge at 0.34 s with the sound, then the monitor finds a beat.
          const hit = 340 / 1150;
          if (p < hit) {
            const q = p / hit;
            brackets(g, c.x + (rnd() - 0.5) * 8 * q, c.y, 150 - 80 * q, 30, SULFUR, 6);
            return;
          }
          const q = (p - hit) / (1 - hit);
          if (q < 0.55) {
            streaks(g, c.x, c.y, q / 0.55, rnd, { n: 12, angle: 0, spread: 0.45, reach: 230, width: 7, drop: 0 });
            streaks(g, c.x, c.y, q / 0.55, rnd, { n: 12, angle: Math.PI, spread: 0.45, reach: 230, width: 7, drop: 0 });
          }
          g.globalAlpha = q > 0.8 ? (1 - q) / 0.2 : 1;
          pulse(g, c.x - 240, c.x + 10, c.y, 90, Math.max(0, q * 2 - 1), Math.min(1, q * 3), 7);
          pulse(g, c.x + 10, c.x + 240, c.y, 70, Math.max(0, q * 2 - 1.2), Math.min(1, Math.max(0, q * 3 - 0.8)), 7);
          g.globalAlpha = 1;
        }),
      ];
    }
    case 'furor': {
      const art = official('fx.furor', 540, 1, 0, c, 1000);
      if (art) return [art];
      return [
        make(1000, (g, p, rnd) => {
          // Every channel clips: the picture tears wider than the body, and the machine loses its lock.
          tear(g, c.x, c.y + a.h * 0.1, a.h * 0.95, a.h * 1.05, p * 0.8, rnd, 26);
          const r = rng(Math.floor(rnd() * 1e9) + Math.floor(p * 12) * 131);
          if (p < 0.85) for (let i = 0; i < 3; i++) brackets(g, c.x + (r() - 0.5) * 150, c.y + (r() - 0.5) * 130, 40 + r() * 80, 20, i ? PAPER : SULFUR, 4);
          streaks(g, c.x, c.y - a.h * 0.3, p, rnd, { n: 16, angle: -Math.PI / 2, spread: 1.4, reach: 220, width: 6, drop: 120 });
        }),
      ];
    }
    case 'death': {
      const art = official('fx.death', 560, 1, 0, { x: c.x, y: GROUND_Y - a.lift - a.h * 0.5 }, 1500);
      if (art) return [art];
      return [
        make(1500, (g, p, rnd) => {
          // The signal leaves from the feet up; one last line closes.
          const gone = out(Math.min(1, p * 1.2));
          tear(g, c.x, GROUND_Y - a.lift - a.h * (0.15 + 0.7 * gone), a.h * 0.6, a.h * 0.4, p * 0.7, rnd, 14);
          pixels(g, c.x, GROUND_Y - a.lift - a.h * 0.45, p, rnd, { n: 46, angle: -Math.PI / 2, spread: 0.7, reach: 330, size: 14, colors: [INK, INK, STEEL, PAPER], drop: -60 });
          if (p > 0.25) {
            const w = 330 * (1 - out((p - 0.25) / 0.75));
            g.fillStyle = INK;
            g.fillRect(c.x - w - 4, c.y - 8, w * 2 + 8, 16);
            g.fillStyle = SULFUR;
            g.fillRect(c.x - w, c.y - 3, w * 2, 6);
          }
        }),
      ];
    }
    default:
      return [];
  }
}
