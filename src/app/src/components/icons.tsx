/**
 * Code placeholders for the P1/P2 icon set (assets/manifest.json → icon.*).
 * Single-colour, currentColor, 24×24. Replace by dropping SVGs in /assets/icons.
 */
import type { JSX } from 'react';

const P: Record<string, JSX.Element> = {
  tempo: <path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" />,
  hp: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />,
  block: <path d="M5 4h14v8c0 4-3.5 7-7 8-3.5-1-7-4-7-8V4zM12 4v16M5 10h14" />,
  stress: <path d="M3 12h4l2-6 3 12 3-9 2 3h4" />,
  heavy: <path d="M12 3l9 16H3L12 3zM12 9v5M12 16.5v.5" />,
  marked: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />,
  bleed: <path d="M12 3c3 5 6 8 6 11a6 6 0 0 1-12 0c0-3 3-6 6-11z" />,
  corrupt: <path d="M4 6h6v4H4zM14 6h6v4h-6zM9 14h6v4H9zM4 20l16-16" />,
  delay: <path d="M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM19 3l2 2" />,
  interrupt: <path d="M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" />,
  toll: <path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 10h.5M14.5 10h.5M9 15c2 1.3 4 1.3 6 0" />,
  overclocked: <path d="M13 2L5 14h6l-1 8 8-12h-6l1-8z" />,
  taunt: <path d="M4 6l8-3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM9 11l3 3 3-3" />,
  weak: <path d="M4 18h16M8 18V9M12 18V13M16 18v-3" />,
  exposed: <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 9v6M9 12h6" />,
  empowered: <path d="M12 3v18M5 10l7-7 7 7" />,
  riposte: <path d="M5 4h14v7c0 4-3.5 7-7 9-3.5-2-7-5-7-9V4zM15 8l-6 6M9 10v4h4" />,
  challenged: <path d="M4 4l12 12M20 4L8 16M5 15l4 4M19 15l-4 4" />,
  rule: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />,
  accelerate: <path d="M4 6l7 6-7 6M12 6l7 6-7 6" />,
  sync: <path d="M7 7h10l-3-3M17 17H7l3 3" />,
  voice: <path d="M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4M9 21h6" />,
  ward: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8 12h8" />,
  stance: <path d="M12 3v7M5 21l7-11 7 11M8 6h8" />,
  cue: <path d="M4 5h16v10H11l-5 5v-5H4zM9 10h6" />,
  numen: <path d="M12 3l3 6 6 1-4.5 4 1 6L12 17l-5.5 3 1-6L3 10l6-1 3-6z" />,
};

export function Icon({ name, size = 16, title }: { name: string; size?: number; title?: string }) {
  return (
    <svg
      className="aes-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {P[name] ?? <circle cx="12" cy="12" r="6" />}
    </svg>
  );
}
