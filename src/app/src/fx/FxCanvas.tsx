import { useEffect, useRef } from 'react';
import { artUrl } from '../game/assets';
import { onCue } from './bus';
import { FRAME_MS, marksFor, rng, type Anchor, type Mark, type Sheet } from './marks';

const W = 1920;
const H = 616;

const sheets = new Map<string, HTMLImageElement>();
/** The art's sheet for a key, once delivered and loaded. The first time it is only asked for. */
function sheetFor(key: string): Sheet | undefined {
  const url = artUrl(key);
  if (!url) return undefined;
  let image = sheets.get(key);
  if (!image) {
    image = new Image();
    image.src = url;
    sheets.set(key, image);
  }
  return image.complete && image.naturalHeight ? { image, frame: image.naturalHeight } : undefined;
}
/** Every effect the art may replace: asked for when the fight opens, so the first blow finds them. */
const FX_KEYS = ['blade', 'net', 'med', 'crowd', 'forge', 'shadow', 'blunt', 'shot'].map((f) => `fx.hit.${f}`).concat('fx.impact', 'fx.sync', 'fx.interrupt', 'fx.flatline', 'fx.stabilize', 'fx.furor', 'fx.death', 'fx.block-hit', 'fx.block-gain', 'fx.heal', 'fx.kill', 'fx.destroy', 'fx.boss.brutus', 'fx.boss.lucan', 'fx.boss.ahala', 'fx.boss.galerian', 'fx.boss.vettius');

/** The effect layer: one canvas over the figures, awake only while there is a mark to draw. */
export function FxCanvas({ anchors }: { anchors: Record<string, Anchor> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const where = useRef(anchors);
  useEffect(() => {
    where.current = anchors;
  });
  useEffect(() => {
    FX_KEYS.forEach(sheetFor);
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    let marks: Mark[] = [];
    let raf = 0;
    let drawn = -1;
    let serial = 1;
    const tick = (now: number) => {
      raf = 0;
      marks = marks.filter((m) => now - m.born < m.life);
      const frame = Math.floor(now / FRAME_MS);
      if (frame !== drawn || !marks.length) {
        drawn = frame;
        // Sharp at the size it is shown at, never above twice the stage.
        const scale = Math.min(2, Math.max(0.5, (canvas.getBoundingClientRect().width / W) * devicePixelRatio));
        const w = Math.round(W * scale);
        if (canvas.width !== w) {
          canvas.width = w;
          canvas.height = Math.round(H * scale);
        }
        g.setTransform(scale, 0, 0, scale, 0, 0);
        g.clearRect(0, 0, W, H);
        for (const m of marks) if (now >= m.born) m.draw(g, Math.min(1, (now - m.born) / m.life), rng(m.seed));
      }
      if (marks.length) raf = requestAnimationFrame(tick);
    };
    const off = onCue((cue) => {
      const fresh = marksFor(cue, where.current, performance.now(), serial++, sheetFor);
      if (!fresh.length) return;
      const slots = new Set(fresh.map((m) => m.slot).filter(Boolean));
      if (slots.size) marks = marks.filter((m) => !slots.has(m.slot));
      marks.push(...fresh);
      drawn = -1;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={ref} className="field__fx" width={W} height={H} aria-hidden />;
}
