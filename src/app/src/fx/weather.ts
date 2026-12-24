/**
 * Draws a place in motion (Phase 5, E4): everything is a function of the time, nothing is kept from
 * one frame to the next. It lies behind the figures, over the art.
 */
import type { Place, Tint } from './places';

const W = 1920;
const H = 616;
const TAU = Math.PI * 2;
const RGB: Record<Tint | 'dark', string> = { sulfur: '213,235,25', amber: '255,176,74', pale: '244,240,226', dark: '8,12,18' };
const PALE = 'rgb(214,224,232)';
const INK = 'rgb(28,40,54)';

/** A soft round spot, drawn once per colour. */
export type Spot = (rgb: string) => CanvasImageSource | undefined;

/** The same number for the same pair, 0–1. */
const at = (i: number, n: number) => {
  const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const wave = (t: number, i: number) => 0.5 + 0.28 * Math.sin(t * 7.3 + i * 2.1) + 0.22 * Math.sin(t * 12.7 + i * 5.3);

/** 1 = on. A tired tube drops twice, every ten seconds or so. */
export function tube(t: number, i: number): number {
  const k = (t + at(i, 1) * 11) % (8 + at(i, 2) * 8);
  return (k > 0.05 && k < 0.14) || (k > 0.5 && k < 0.62) ? 0 : 1;
}

/** `density` 0–1 thins the particles out on slow machines. */
export function drawPlace(g: CanvasRenderingContext2D, p: Place, t: number, density: number, spot: Spot): void {
  const many = (n = 0) => Math.round(n * density);
  const blob = (rgb: string, x: number, y: number, rx: number, ry: number, a: number) => {
    const s = spot(rgb);
    if (!s || a <= 0.004) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(s, x - rx, y - ry, rx * 2, ry * 2);
  };

  p.racks?.at.forEach(([x, y, w, h], b) => {
    g.fillStyle = `rgb(${RGB[p.racks!.tint]})`;
    for (let i = 0; i < many(Math.min(26, (w * h) / 700)); i++) {
      const id = b * 100 + i;
      const beat = Math.floor(t * (0.5 + at(id, 3) * 1.6) + at(id, 4));
      if (at(id, beat) < 0.5) continue;
      g.globalAlpha = 0.35 + at(id, beat + 9) * 0.5;
      g.fillRect(x + at(id, 5) * w, y + Math.floor((at(id, 6) * h) / 7) * 7, 5, 2);
    }
  });

  p.lamps?.forEach(([x, y, r], i) => {
    if (tube(t, i)) blob(RGB.sulfur, x, y, r, r, 0.2 + 0.05 * Math.sin(t * 1.3 + i));
    else blob(RGB.dark, x, y, r * 0.8, r * 0.5, 0.75);
  });
  p.flames?.at.forEach(([x, y, r], i) => {
    const w = wave(t, i);
    blob(RGB[p.flames!.tint], x + (w - 0.5) * r * 0.08, y - w * r * 0.08, r * (0.85 + w * 0.3), r * (0.85 + w * 0.3), 0.14 + 0.26 * w);
  });

  p.mist?.forEach(([x, y, w, a], b) => {
    for (let i = 0; i < 4; i++) {
      const drift = Math.sin(t * (0.05 + at(b * 9 + i, 1) * 0.05) + at(b * 9 + i, 2) * TAU);
      blob('226,232,238', x + (i - 1.5) * w * 0.24 + drift * 90, y + at(b * 9 + i, 3) * 26 - 13, w * 0.42, 34 + at(b * 9 + i, 4) * 34, a * (0.24 + 0.16 * Math.sin(t * 0.21 + i * 2 + b)));
    }
  });
  p.steam?.forEach(([x, y, a], b) => {
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.22 + i / 8 + at(b, 1)) % 1;
      const sway = Math.sin(t * 0.7 + i * 1.9 + b) * 14 * k;
      blob('222,228,233', x + sway - k * 34, y - k * 150, 14 + k * 58, 18 + k * 50, a * 0.5 * Math.min(1, k * 6) * (1 - k) ** 1.4);
    }
  });

  p.glints?.at.forEach(([x, y0, y1, w], b) => {
    g.fillStyle = `rgb(${RGB[p.glints!.tint]})`;
    for (let i = 0; i < many(16); i++) {
      const id = b * 40 + i;
      const y = y0 + ((i + at(id, 1)) / 16) * (y1 - y0);
      const a = Math.sin(t * (1.4 + at(id, 2) * 2.4) + at(id, 3) * TAU);
      if (a <= 0) continue;
      const wide = w * (0.35 + at(id, 4) * 0.65) * (0.6 + 0.4 * a);
      g.globalAlpha = 0.42 * a;
      g.fillRect(x - wide / 2 + Math.sin(t * 1.1 + y * 0.09) * 5, y, wide, 2);
    }
  });

  g.lineWidth = 1.2;
  g.strokeStyle = PALE;
  const ring = (x: number, y: number, k: number, size: number, a: number) => {
    // Flat ellipses, wider the nearer they are.
    const near = 0.45 + (0.9 * (y - p.floor)) / (H - p.floor);
    g.globalAlpha = a * (1 - k);
    g.beginPath();
    g.ellipse(x, y, Math.max(0.5, size * near * k), Math.max(0.3, size * near * k * 0.26), 0, 0, TAU);
    g.stroke();
  };
  for (let i = 0; i < many(p.rings); i++) {
    const c = t / (1 + at(i, 7) * 0.9) + at(i, 8);
    const n = Math.floor(c);
    ring(at(i, n + 20) * W, p.floor + 8 + at(i, n + 50) * (H - p.floor - 12), c - n, 30, 0.45);
  }

  if (p.rain) {
    const { open = [[0, W]], slant = 0, up, ink } = p.rain;
    const total = open.reduce((s, [a, b]) => s + b - a, 0);
    const across = (v: number) => {
      let x = v * total;
      for (const [a, b] of open) {
        if (x <= b - a) return a + x;
        x -= b - a;
      }
      return open[0]![0];
    };
    // Two weights of far rain, one path each: strokes are what costs.
    for (const heavy of [0, 1]) {
      g.beginPath();
      for (let i = heavy; i < many(p.rain.far); i += 2) {
        const v = up ? 150 + at(i, 1) * 130 : 760 + at(i, 1) * 300;
        const len = up ? 16 : 24 + at(i, 2) * 26;
        const end = p.floor - 24 + at(i, 3) * 40;
        const c = (t * v) / (end + len) + at(i, 4);
        const n = Math.floor(c);
        const y = up ? end - (c - n) * (end + len) : (c - n) * (end + len) - len;
        const x = across(at(i, n % 997)) + slant * (y - end);
        g.moveTo(x, Math.max(0, y));
        g.lineTo(x + slant * len, Math.min(end, y + len));
      }
      g.strokeStyle = ink ? INK : PALE;
      g.lineWidth = heavy ? 1.5 : 1;
      g.globalAlpha = heavy ? 0.36 : 0.22;
      g.stroke();
    }
    g.strokeStyle = PALE;
    const fall = new Path2D();
    const splash = new Path2D();
    for (let i = 0; i < many(p.rain.near); i++) {
      const id = i + 500;
      const v = 1350 + at(id, 1) * 450;
      const len = 54 + at(id, 2) * 44;
      const life = (H + len) / v + 0.22;
      const c = t / life + at(id, 4);
      const n = Math.floor(c) % 997;
      const y = (c - Math.floor(c)) * life * v - len;
      const land = p.floor + 14 + at(id, n + 60) * (H - p.floor - 20);
      const x = across(at(id, n));
      if (y < land) {
        fall.moveTo(x + slant * (y - land), y);
        fall.lineTo(x + slant * Math.min(0, y + len - land), Math.min(land, y + len));
      } else if (y - land < 0.12 * v) {
        const k = (y - land) / (0.12 * v);
        for (const s of [-1, -0.3, 0.6]) {
          splash.moveTo(x + s * 5 * (1 + k), land - 7 * k);
          splash.lineTo(x + s * 9 * (1 + k), land - 7 * k - 4 * (1 - k));
        }
      }
    }
    g.lineWidth = 1.8;
    g.globalAlpha = 0.34;
    g.stroke(fall);
    g.lineWidth = 1.5;
    g.globalAlpha = 0.6;
    g.stroke(splash);
  }

  const specks = (n: number, id0: number, f: (id: number) => void) => {
    for (let i = 0; i < n; i++) f(id0 + i);
  };
  if (p.dust) g.fillStyle = 'rgb(226,218,198)';
  specks(many(p.dust), 2000, (id) => {
    const x = (at(id, 1) * W + t * (6 + at(id, 2) * 16)) % W;
    const y = 40 + at(id, 3) * 470 + Math.sin(t * 0.4 + id) * 22;
    g.globalAlpha = 0.16 + 0.3 * Math.max(0, Math.sin(t * 0.8 + id * 1.7));
    const s = 1.5 + at(id, 4) * 2;
    g.fillRect(x, y, s, s);
  });
  if (p.ash) g.fillStyle = 'rgb(188,190,192)';
  specks(many(p.ash), 3000, (id) => {
    const c = t * (0.05 + at(id, 1) * 0.06) + at(id, 2);
    const k = c - Math.floor(c);
    g.globalAlpha = 0.55 * Math.min(1, (1 - k) * 5, k * 8);
    const s = 2 + at(id, 4) * 3;
    g.fillRect(at(id, Math.floor(c) + 5) * W + Math.sin(t * 0.9 + id) * 26, k * (p.floor + 120), s, s * (0.3 + 0.7 * Math.abs(Math.sin(t * 2 + id))));
  });
  const fires = p.flames?.at ?? [];
  if (p.embers && fires.length) g.fillStyle = `rgb(${RGB[p.flames!.tint === 'pale' ? 'amber' : p.flames!.tint]})`;
  if (fires.length)
    specks(many(p.embers), 4000, (id) => {
      const [x, y, r] = fires[id % fires.length]!;
      const c = t * (0.2 + at(id, 1) * 0.25) + at(id, 2);
      const k = c - Math.floor(c);
      g.globalAlpha = 0.95 * (1 - k) * Math.min(1, k * 10);
      // Sparks from burning shelves fall into the hall, a brazier's go up.
      const way = p.ash ? 1 : -1;
      g.fillRect(x + (at(id, Math.floor(c) + 3) - 0.5) * r * 1.4 + Math.sin(t * 2.2 + id) * 16 * k, y + way * k * (p.ash ? 280 : 120), 4, 3);
    });
  g.globalAlpha = 1;
}
