import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const STAGE_W = 1920;
const BUBBLE_W = 300;

interface Pos {
  x: number;
  y: number;
  side: 'top' | 'bottom';
}

/**
 * Tooltip shown on hover and keyboard focus. The bubble is portalled into the
 * stage so clipped parents (plates, cards use clip-path) never cut it, and it is
 * positioned in stage coordinates (the 1920×1080 stage is CSS-scaled).
 */
export function Tip({
  title,
  text,
  side = 'top',
  children,
  className = '',
}: {
  title: string;
  text: string;
  side?: 'top' | 'bottom';
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<Pos>();
  const show = () => {
    const el = ref.current;
    const stage = el?.closest('.stage');
    if (!el || !stage) return;
    const r = el.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const k = s.width / STAGE_W || 1;
    const left = (r.left - s.left) / k;
    const x = Math.min(Math.max(8, left), STAGE_W - BUBBLE_W - 8);
    const y = side === 'top' ? (r.top - s.top) / k - 8 : (r.bottom - s.top) / k + 8;
    setPos({ x, y, side });
  };
  const hide = () => setPos(undefined);
  const stage = ref.current?.closest('.stage');
  return (
    <span ref={ref} className={`tip ${className}`} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      {pos && stage
        ? createPortal(
            <span className={`tipfloat tipfloat--${pos.side}`} role="tooltip" style={{ left: pos.x, top: pos.y }}>
              <b>{title}</b>
              <span>{text}</span>
            </span>,
            stage,
          )
        : null}
    </span>
  );
}
