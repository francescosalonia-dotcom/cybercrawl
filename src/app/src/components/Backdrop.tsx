import { artUrl } from '../game/assets';

/**
 * Procedural stand-in for bg.subura-causeway (public/assets/manifest.json).
 * Pale misty sky, cut-open arches with server blades, a Colosseum data tower,
 * maglev over aqueduct, wet floor. Replaced automatically when the real file lands.
 */
export function Backdrop({ artKey }: { artKey?: string }) {
  const url = artUrl(artKey);
  if (url) return <div className="backdrop backdrop--art" style={{ backgroundImage: `url(${url})` }} />;
  const arches = Array.from({ length: 9 }, (_, i) => i);
  const aqueduct = Array.from({ length: 22 }, (_, i) => i);
  return (
    <div className="backdrop" aria-hidden>
      <svg viewBox="0 0 1920 800" preserveAspectRatio="xMidYMax slice" className="backdrop__svg">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dfe3e6" />
            <stop offset="0.55" stopColor="#eef0ef" />
            <stop offset="1" stopColor="#c9d0d5" />
          </linearGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9aa6b0" />
            <stop offset="0.35" stopColor="#5e6c79" />
            <stop offset="1" stopColor="#1d2836" />
          </linearGradient>
          <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3f2ec" stopOpacity="0" />
            <stop offset="0.6" stopColor="#f3f2ec" stopOpacity="0.85" />
            <stop offset="1" stopColor="#f3f2ec" stopOpacity="0" />
          </linearGradient>
          <pattern id="blades" width="14" height="10" patternUnits="userSpaceOnUse">
            <rect width="14" height="10" fill="#2b3746" />
            <rect x="2" y="2" width="10" height="2" fill="#4b5a6a" />
            <rect x="9" y="6" width="3" height="1.5" fill="#d5eb19" opacity="0.7" />
          </pattern>
        </defs>
        <rect width="1920" height="800" fill="url(#sky)" />
        {/* far: Colosseum data tower */}
        <g opacity="0.35" fill="#8996a2">
          <rect x="820" y="110" width="300" height="420" />
          {Array.from({ length: 6 }, (_, r) =>
            Array.from({ length: 7 }, (_, c) => (
              <rect key={`${r}-${c}`} x={835 + c * 41} y={130 + r * 62} width="26" height="40" fill="#5f6d7a" />
            )),
          )}
          <rect x="800" y="96" width="340" height="14" />
        </g>
        {/* far: aqueduct + maglev */}
        <g opacity="0.45" fill="#7f8c98">
          <rect x="0" y="420" width="1920" height="16" />
          {aqueduct.map((i) => (
            <path key={i} d={`M${i * 90} 436 h90 v120 h-12 a33 33 0 0 0 -66 0 h-12z`} />
          ))}
          <path d="M1000 250 C1300 230 1600 200 1920 170 L1920 196 C1600 226 1300 256 1000 276z" />
          {[1080, 1300, 1520, 1740].map((x) => (
            <rect key={x} x={x} y={250 - (x - 1000) / 12} width="22" height={330 + (x - 1000) / 12} />
          ))}
          <rect x="1350" y="214" width="260" height="20" fill="#556372" />
          <rect x="1360" y="220" width="240" height="4" fill="#d5eb19" opacity="0.6" />
        </g>
        {/* mid-left: cut-open travertine arches exposing server blades */}
        <g opacity="0.62">
          {arches.slice(0, 5).map((i) => (
            <g key={i} transform={`translate(${i * 150 - 40} ${150 + (i % 2) * 12})`}>
              <rect width="150" height="450" fill="#d8d3c6" />
              <path d="M0 0 h150 M0 40 h150 M0 80 h150" stroke="#a69f8f" strokeWidth="2" />
              <path d="M22 450 V170 a53 53 0 0 1 106 0 V450z" fill="url(#blades)" />
              <path d="M8 60 l14 -4 M128 120 l14 -6 M40 420 l20 -6" stroke="#8c8577" strokeWidth="2" />
              <path d="M34 40 v130 M116 40 v130" stroke="#2b3746" strokeWidth="7" />
            </g>
          ))}
          <path d="M610 130 l26 0 l-8 70 l-10 -18 z" fill="#d5eb19" opacity="0.85" />
        </g>
        {/* mid-right: industrial scaffold */}
        <g opacity="0.55" stroke="#4b5867" strokeWidth="5" fill="none">
          <path d="M1500 120 V600 M1620 90 V600 M1740 120 V600 M1860 90 V600 M1480 200 H1900 M1480 330 H1900 M1480 460 H1900" />
          <path d="M1500 200 L1620 330 M1620 200 L1740 330 M1740 330 L1860 460" />
        </g>
        <rect x="0" y="300" width="1920" height="260" fill="url(#mist)" />
        {/* floor: flooded causeway */}
        <rect x="0" y="600" width="1920" height="200" fill="url(#floor)" />
        <g stroke="#f3f2ec" strokeOpacity="0.25" strokeWidth="2">
          {Array.from({ length: 18 }, (_, i) => (
            <line key={i} x1={i * 110 + 20} y1={620 + (i % 4) * 40} x2={i * 110 + 80 + (i % 3) * 20} y2={620 + (i % 4) * 40} />
          ))}
        </g>
        <rect x="0" y="596" width="1920" height="6" fill="#141e2b" opacity="0.35" />
      </svg>
      <div className="backdrop__rain" />
      <div className="backdrop__grain" />
    </div>
  );
}
