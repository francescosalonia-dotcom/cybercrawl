import { useLayoutEffect, useState, type ReactNode } from 'react';

export const STAGE_W = 1920;
export const STAGE_H = 1080;

export function useStageScale(): number {
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setK(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return k;
}

/** Fixed 1920×1080 stage scaled to the window (DECISIONS C10). */
export function Stage({ children, reduced, className = '' }: { children: ReactNode; reduced?: boolean; className?: string }) {
  const k = useStageScale();
  return (
    <div className="viewport">
      <div
        className={`aes-ui stage ${className}`}
        data-motion={reduced ? 'reduced' : 'full'}
        style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${k})` }}
      >
        {children}
      </div>
    </div>
  );
}
