import { useEffect, useRef } from 'react';
import { useGame } from '../game/store';
import { FRAME_MS } from './marks';
import { PLACES } from './places';
import { drawPlace, type Spot } from './weather';

const W = 1920;
const H = 616;
/** Past this mean cost per frame the particles are halved: the fight comes first. */
const BUDGET_MS = 4;

const spots = new Map<string, HTMLCanvasElement>();
const spot: Spot = (rgb) => {
  let c = spots.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    if (!g) return undefined;
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.25, 0.62], [0.5, 0.26], [0.75, 0.07], [1, 0]] as const) fade.addColorStop(at, `rgba(${rgb},${a})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    spots.set(rgb, c);
  }
  return c;
};

/** Rain, steam, dust and lights of the place, between the art and the figures. At a key moment the rain hangs in the air. */
export function WeatherCanvas({ background }: { background: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const place = PLACES[background];
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!place || !canvas || !g) return;
    let raf = 0;
    let last = performance.now();
    let drawn = -1;
    let clock = 20;
    let speed = 1;
    let density = 1;
    let cost = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const frame = Math.floor(now / FRAME_MS);
      if (frame === drawn) return;
      drawn = frame;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      speed += ((useGame.getState().moment ? 0.06 : 1) - speed) * Math.min(1, dt * 9);
      clock += dt * speed;
      // Soft things: the size of the stage is enough, even on a 4K screen.
      const scale = Math.min(1, Math.max(0.5, (canvas.getBoundingClientRect().width / W) * devicePixelRatio));
      const w = Math.round(W * scale);
      if (canvas.width !== w) {
        canvas.width = w;
        canvas.height = Math.round(H * scale);
      }
      const from = performance.now();
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, W, H);
      drawPlace(g, place, clock, density, spot);
      cost += (performance.now() - from - cost) * 0.03;
      if (cost > BUDGET_MS && density > 0.3) {
        density /= 2;
        cost = 0;
      }
    };
    raf = requestAnimationFrame(tick);
    // Test hook (Playwright): what a frame costs.
    (window as unknown as { __aesWeather: () => object }).__aesWeather = () => ({ background, cost, density, clock });
    return () => cancelAnimationFrame(raf);
  }, [background]);
  return PLACES[background] ? <canvas ref={ref} className="field__weather" width={W} height={H} aria-hidden /> : null;
}
