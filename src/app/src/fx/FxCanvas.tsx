import { useEffect, useRef } from 'react';
import { onCue } from './bus';
import { FRAME_MS, marksFor, rng, type Anchor, type Mark } from './ink';

const W = 1920;
const H = 616;

/** The ink layer: one canvas over the figures, awake only while there is a mark to draw. */
export function FxCanvas({ anchors }: { anchors: Record<string, Anchor> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const where = useRef(anchors);
  useEffect(() => {
    where.current = anchors;
  });
  useEffect(() => {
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
        for (const m of marks) m.draw(g, Math.max(0, Math.min(1, (now - m.born) / m.life)), rng(m.seed));
      }
      if (marks.length) raf = requestAnimationFrame(tick);
    };
    const off = onCue((cue) => {
      const fresh = marksFor(cue, where.current, performance.now(), serial++);
      if (!fresh.length) return;
      marks.push(...fresh);
      drawn = -1;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={ref} className="field__ink" width={W} height={H} aria-hidden />;
}
