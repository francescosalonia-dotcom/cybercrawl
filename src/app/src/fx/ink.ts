/**
 * Ink on the battlefield (Phase 5, E1): each cue leaves a mark drawn from its age alone, so a frame
 * can be skipped, repeated or tested. Marks move on twos like drawn animation (ART.md: fine ink,
 * paper, one sulfur accent; wounds are black).
 */
import type { Cue } from './cues';
import type { Family } from './styles';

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
}

export const FRAME_MS = 1000 / 15;
export const GROUND_Y = 444;
const INK = '#0b1018';
const PAPER = '#f3f2ec';
const STONE = '#cfc8b8';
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

/** A brush stroke: thin, thick, thin, a little ragged. `from`–`to` is the part already drawn. */
function brush(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, bend: number, from: number, to: number, fill: string, rnd: () => number, edge?: string) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  const n = 12;
  const a: Array<[number, number]> = [];
  const b: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const rough = 0.6 + rnd() * 0.75;
    const t = from + (to - from) * k;
    const c = Math.sin(t * Math.PI) * bend;
    const w = Math.sin(k * Math.PI) ** 0.7 * width * 0.5 * rough;
    const x = x0 + (x1 - x0) * t + nx * c;
    const y = y0 + (y1 - y0) * t + ny * c;
    a.push([x + nx * w, y + ny * w]);
    b.push([x - nx * w, y - ny * w]);
  }
  poly(g, [...a, ...b.reverse()], fill, edge);
}

/** Splinters flung along `angle` ± `spread`. */
function shards(g: CanvasRenderingContext2D, x: number, y: number, p: number, rnd: () => number, o: { n: number; angle: number; spread: number; reach: number; size: number; colors: string[]; drop?: number; edge?: string }) {
  const k = out(p);
  for (let i = 0; i < o.n; i++) {
    const ang = o.angle + (rnd() - 0.5) * 2 * o.spread;
    const d = o.reach * (0.25 + rnd() * 0.75) * k;
    const s = o.size * (0.4 + rnd() * 0.6) * (1 - p * p);
    const turn = ang + (rnd() - 0.5) * 1.2 + p * (rnd() - 0.5) * 5;
    const cx = x + Math.cos(ang) * d;
    const cy = y + Math.sin(ang) * d + (o.drop ?? 60) * p * p;
    const c = o.colors[Math.floor(rnd() * o.colors.length)] ?? INK;
    const long = 1.2 + rnd() * 1.6;
    poly(
      g,
      [
        [cx + Math.cos(turn) * s * long, cy + Math.sin(turn) * s * long],
        [cx + Math.cos(turn + 2.2) * s * 0.7, cy + Math.sin(turn + 2.2) * s * 0.7],
        [cx + Math.cos(turn - 2.4) * s * 0.6, cy + Math.sin(turn - 2.4) * s * 0.6],
      ],
      c,
      o.edge,
    );
  }
}

/** Black drops thrown from a wound, each with a short tail. */
function spatter(g: CanvasRenderingContext2D, x: number, y: number, p: number, rnd: () => number, n: number, angle: number, reach: number) {
  const k = out(p);
  g.fillStyle = INK;
  for (let i = 0; i < n; i++) {
    const ang = angle + (rnd() - 0.5) * 1.5;
    const d = reach * (0.2 + rnd() * 0.8) * k;
    const r = (2 + rnd() ** 3 * 11) * (1 - p * 0.6);
    const cx = x + Math.cos(ang) * d;
    const cy = y + Math.sin(ang) * d + 110 * p * p * (0.4 + rnd());
    // Drops with a tail pointing back at the wound; a thin paper rim keeps them legible over dark armour.
    const dirNow = ang + p * 0.9;
    const tail = r * (5 - p * 3);
    g.beginPath();
    g.moveTo(cx - Math.cos(dirNow) * tail, cy - Math.sin(dirNow) * tail);
    g.arc(cx, cy, r, dirNow - 1.7, dirNow + 1.7);
    g.closePath();
    if (p > 0.12) {
      g.strokeStyle = PAPER;
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.fill();
  }
}

/** A stain with a torn edge. */
function blot(g: CanvasRenderingContext2D, x: number, y: number, r: number, rnd: () => number, fill = INK, edge?: string) {
  const n = 40;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const d = r * (rnd() < 0.22 ? 1.1 + rnd() * 0.8 : 0.62 + rnd() * 0.22);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  poly(g, pts, fill, edge);
}

type Draw = Mark['draw'];

/** What each family leaves on whoever it strikes. */
function strikeMark(family: Family, x: number, y: number, dir: number, power: number, from?: { x: number; y: number }): { draw: Draw; life: number } {
  const size = 90 + 110 * power;
  const push = dir > 0 ? 0 : Math.PI;
  switch (family) {
    case 'blade':
      return {
        life: 380,
        draw(g, p, rnd) {
          const tilt = 0.45 + rnd() * 0.5;
          const x0 = x - dir * size * 0.9;
          const y0 = y - size * tilt;
          const x1 = x + dir * size * 0.9;
          const y1 = y + size * tilt;
          const head = Math.min(1, p * 3.2);
          const tail = Math.max(0, p * 1.7 - 0.7);
          if (tail < head) {
            brush(g, x0, y0, x1, y1, 14 + 22 * power, dir * -26, tail, head, INK, rnd, PAPER);
            brush(g, x0, y0, x1, y1, 3 + 5 * power, dir * -26, tail, head, SULFUR, rnd);
          }
          if (p > 0.15) shards(g, x, y, (p - 0.15) / 0.85, rnd, { n: 5 + Math.round(9 * power), angle: push - 0.25 * dir, spread: 0.7, reach: size * 1.3, size: 9, colors: [SULFUR, PAPER, INK] });
        },
      };
    case 'net':
      return {
        life: 460,
        draw(g, p, rnd) {
          if (from && p < 0.35) {
            // The signal arrives as a broken line.
            const n = 9;
            g.lineWidth = 5;
            g.strokeStyle = INK;
            g.beginPath();
            for (let i = 0; i <= n; i++) {
              const k = i / n;
              const px = from.x + (x - from.x) * k;
              const py = from.y + (y - from.y) * k + (i % n ? (rnd() - 0.5) * 60 : 0);
              if (i) g.lineTo(px, py);
              else g.moveTo(px, py);
            }
            g.stroke();
            g.lineWidth = 2;
            g.strokeStyle = SULFUR;
            g.stroke();
          }
          // Rows of the picture slip sideways.
          const rows = 5 + Math.round(6 * power);
          for (let i = 0; i < rows; i++) {
            const step = Math.floor(p * 6);
            const r = rng(Math.floor(rnd() * 1e9) + step * 977);
            if (r() < p * 0.9) continue;
            const w = size * (0.5 + r() * 1.3);
            const hh = 3 + r() * 11;
            const yy = y - size * 0.95 + (i / rows) * size * 2.1;
            g.fillStyle = r() < 0.2 ? SULFUR : r() < 0.5 ? PAPER : INK;
            g.fillRect(x - w / 2 + (r() - 0.5) * 70, yy, w, hh);
          }
        },
      };
    case 'med':
      return {
        life: 420,
        draw(g, p, rnd) {
          const head = Math.min(1, p * 4);
          brush(g, x - dir * size * 1.4, y - size * 0.25, x + dir * 12, y, 8, 0, Math.max(0, p * 2 - 1), head, INK, rnd, PAPER);
          if (p > 0.2) {
            const q = (p - 0.2) / 0.8;
            for (let i = 0; i < 7; i++) {
              const ang = push + (rnd() - 0.5) * 2;
              const d = size * 0.8 * out(q) * (0.3 + rnd() * 0.7);
              const r = (3 + rnd() * 7) * (1 - q);
              g.beginPath();
              g.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d + 90 * q * q, r + 2, 0, TAU);
              g.fillStyle = INK;
              g.fill();
              g.beginPath();
              g.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d + 90 * q * q, Math.max(0, r - 1), 0, TAU);
              g.fillStyle = SULFUR;
              g.fill();
            }
          }
        },
      };
    case 'crowd':
      return {
        life: 460,
        draw(g, p, rnd) {
          for (let ring = 0; ring < 3; ring++) {
            const q = p * 1.5 - ring * 0.22;
            if (q <= 0 || q >= 1) continue;
            const r = size * 1.25 * out(q);
            const gaps = 5;
            for (let i = 0; i < gaps; i++) {
              const a0 = (i / gaps) * TAU + rnd() * 0.8;
              g.beginPath();
              g.arc(x, y, r, a0, a0 + 0.55 + rnd() * 0.45);
              g.lineWidth = (12 - ring * 3) * (1 - q) + 3;
              g.strokeStyle = INK;
              g.stroke();
              g.lineWidth = Math.max(1, (6 - ring * 2) * (1 - q));
              g.strokeStyle = ring === 1 ? SULFUR : PAPER;
              g.stroke();
            }
          }
          shards(g, x, y - 20, p, rnd, { n: 8 + Math.round(8 * power), angle: -Math.PI / 2, spread: 1.5, reach: size, size: 8, colors: [PAPER, PAPER, STONE, SULFUR], drop: 130, edge: INK });
        },
      };
    case 'forge':
      return {
        life: 440,
        draw(g, p, rnd) {
          if (p < 0.4) {
            const k = 1 - p / 0.4;
            star(g, x, y, size * (0.35 + 0.3 * k), 8, INK, rnd);
            star(g, x, y, size * (0.2 + 0.22 * k), 8, SULFUR, rnd);
          }
          shards(g, x, y, p, rnd, { n: 9 + Math.round(12 * power), angle: push - 0.6 * dir, spread: 1.1, reach: size * 1.35, size: 11, colors: [INK, INK, SULFUR, STEEL], drop: 170 });
        },
      };
    case 'shadow':
      return {
        life: 440,
        draw(g, p, rnd) {
          // A stain closes on the target, then one short cut opens it.
          const q = Math.min(1, p / 0.45);
          for (let i = 0; i < 9; i++) {
            const ang = (i / 9) * TAU + rnd() * 0.5;
            const d = size * 0.95 * (1 - out(q));
            const r = size * (0.16 + rnd() * 0.16) * (p < 0.45 ? 0.6 + q * 0.6 : 1.2 * (1 - (p - 0.45) / 0.55));
            if (r <= 0) continue;
            blot(g, x + Math.cos(ang) * (d + 12), y + Math.sin(ang) * (d + 12), r, rnd);
          }
          if (p > 0.4) brush(g, x - dir * size * 0.55, y + size * 0.3, x + dir * size * 0.55, y - size * 0.3, 10, 0, Math.max(0, (p - 0.7) / 0.3), Math.min(1, (p - 0.4) / 0.2), PAPER, rnd);
        },
      };
    case 'shot':
      return {
        life: 340,
        draw(g, p, rnd) {
          if (from && p < 0.4) {
            const q = p / 0.4;
            brush(g, from.x, from.y, x, y, 9, 0, q * 0.8, 1, INK, rnd, PAPER);
            brush(g, from.x, from.y, x, y, 4, 0, q * 0.8, 1, SULFUR, rnd);
          }
          shards(g, x, y, p, rnd, { n: 6 + Math.round(8 * power), angle: push, spread: 0.45, reach: size * 1.4, size: 9, colors: [INK, SULFUR, PAPER] });
        },
      };
    case 'blunt':
      return {
        life: 420,
        draw(g, p, rnd) {
          if (p < 0.45) {
            const k = 1 - p / 0.45;
            star(g, x, y, size * (0.5 + 0.35 * k), 11, INK, rnd);
            star(g, x, y, size * (0.3 + 0.28 * k), 11, PAPER, rnd);
          }
          shards(g, x, y, p, rnd, { n: 6 + Math.round(9 * power), angle: push, spread: 1.2, reach: size * 1.1, size: 12, colors: [INK, STEEL, PAPER], drop: 120 });
        },
      };
    default:
      return {
        life: 340,
        draw(g, p, rnd) {
          shards(g, x, y, p, rnd, { n: 6 + Math.round(8 * power), angle: push, spread: 1, reach: size, size: 9, colors: [INK, PAPER, SULFUR] });
        },
      };
  }
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, points: number, fill: string, rnd: () => number) {
  const turn = rnd() * TAU;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i / (points * 2)) * TAU;
    const d = i % 2 ? r * 0.42 : r * (0.75 + rnd() * 0.5);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  poly(g, pts, fill);
}

/** The marks a cue leaves. Cues without a mark return nothing: their number or chip is enough. */
export function marksFor(cue: Cue, anchors: Record<string, Anchor>, now: number, seed: number): Mark[] {
  const a = cue.unitId ? anchors[cue.unitId] : undefined;
  if (!a) return [];
  const c = chest(a);
  const power = cue.power ?? 0.5;
  const make = (life: number, draw: Draw, n = 0): Mark => ({ born: now, life, seed: seed * 31 + n, draw });
  const src = cue.fromId ? anchors[cue.fromId] : undefined;
  // Blows push away from whoever deals them; with nobody to blame, away from the other side.
  const dir = src && src.x !== a.x ? Math.sign(a.x - src.x) : a.side === 'enemy' ? 1 : -1;
  switch (cue.kind) {
    case 'hit': {
      const marks: Mark[] = [];
      if (cue.amount) {
        const s = strikeMark(cue.family ?? 'plain', c.x, c.y, dir, power, src ? chest(src) : undefined);
        marks.push(make(s.life, s.draw));
        const n = 4 + Math.round(16 * power);
        marks.push(make(520, (g, p, rnd) => spatter(g, c.x, c.y, p, rnd, n, dir > 0 ? -0.35 : Math.PI + 0.35, 110 + 130 * power), 1));
      }
      if (cue.blocked) {
        // Travertine takes the blow: a flat edge on the side it came from, chips falling straight down.
        const wall = c.x - dir * 62;
        marks.push(
          make(
            400,
            (g, p, rnd) => {
              const hh = 88 * (1 - p * 0.25);
              if (p < 0.55) {
                poly(g, [[wall - 7, c.y - hh], [wall + 7, c.y - hh + 12], [wall + 9, c.y + hh - 10], [wall - 5, c.y + hh]], PAPER, INK);
                brush(g, wall, c.y - hh * 0.5, wall + dir * 6, c.y + hh * 0.6, 5, 8, 0, 1, INK, rnd);
              }
              shards(g, wall, c.y, p, rnd, { n: 9, angle: dir > 0 ? Math.PI : 0, spread: 1.2, reach: 95, size: 15, colors: [STONE, PAPER, STONE], drop: 210, edge: INK });
            },
            2,
          ),
        );
      }
      return marks;
    }
    case 'drip':
      return [make(520, (g, p, rnd) => spatter(g, c.x, c.y, p, rnd, 6 + Math.round(8 * power), Math.PI / 2, 70))];
    case 'heal':
      // A suture: stitches close one after the other.
      return [
        make(620, (g, p, rnd) => {
          const n = 7;
          const done = Math.min(n, Math.floor(p * 1.7 * n) + 1);
          const fade = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
          g.globalAlpha = fade;
          for (let i = 0; i < done; i++) {
            const y = c.y - 66 + i * 22;
            const x = c.x + Math.sin(i * 1.3) * 12;
            const w = 17 + rnd() * 9;
            brush(g, x - w, y + 6, x + w, y - 6, 8, 0, 0, 1, INK, rnd, PAPER);
            brush(g, x - w, y + 6, x + w, y - 6, 3, 0, 0, 1, SULFUR, rnd);
          }
          g.globalAlpha = 1;
        }),
      ];
    case 'block':
      return [
        make(420, (g, p, rnd) => {
          // Slabs slide together in front of the figure.
          const side = a.side === 'ally' ? 1 : -1;
          const q = out(Math.min(1, p * 2.2));
          g.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
          for (let i = 0; i < 3; i++) {
            const y = c.y - 58 + i * 46;
            const x = c.x + side * (58 + (1 - q) * (40 + i * 26));
            const w = 24 + rnd() * 8;
            poly(g, [[x - w, y], [x + w, y + 4], [x + w - 3, y + 40], [x - w + 2, y + 42]], i === 1 ? PAPER : STONE, INK);
          }
          g.globalAlpha = 1;
        }),
      ];
    case 'kill':
    case 'destroy':
      return [
        make(680, (g, p, rnd) => {
          if (p < 0.4) blot(g, c.x, c.y, 55 + 60 * out(p * 2.5), rnd, INK, PAPER);
          spatter(g, c.x, c.y, p, rnd, 26, -Math.PI / 2, 210);
          shards(g, c.x, c.y, p, rnd, { n: 12, angle: -Math.PI / 2, spread: 2.2, reach: 190, size: 13, colors: cue.kind === 'destroy' ? [STEEL, INK, SULFUR] : [INK, INK, STEEL], drop: 220, edge: PAPER });
        }),
      ];
    default:
      return [];
  }
}
