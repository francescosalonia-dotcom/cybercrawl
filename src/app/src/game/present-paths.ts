/** Adapter: the roads to an ending and the house's standing with each force (Honores M1). Pure. */
import { FORCES, pathStatus, type Catalog, type GameState } from '@aes/engine';
import { PATRON } from './present-contracts';

export interface PathVM {
  id: string;
  name: string;
  text: string;
  open: boolean;
  /** An earlier house already ended this way (Honores M16). */
  reached: boolean;
  requires: Array<{ label: string; met: boolean; now?: string }>;
}

export interface PathsVM {
  forces: Array<{ id: string; name: string; value: number }>;
  paths: PathVM[];
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en-US')}`;

/** Undefined before Lustrum II (H10): the house has no road to choose yet. */
export function buildPaths(cat: Catalog, g: GameState): PathsVM | undefined {
  if (g.domus.lustrum < 2) return undefined;
  return {
    forces: FORCES.map((f) => ({ id: f, name: PATRON[f]?.name ?? f, value: g.domus.alliances[f] ?? 0 })),
    paths: pathStatus(cat, g).map((p) => ({
      id: p.id,
      name: cat.endings[p.id]!.name,
      text: cat.endings[p.id]!.text,
      open: p.open,
      reached: !!g.profile.endings?.includes(p.id),
      requires: p.requires.map((r) => ({ label: r.hidden ? '?' : r.label, met: r.met, ...(r.now !== undefined ? { now: r.label.startsWith('Dignitas') ? signed(r.now) : String(r.now) } : {}) })),
    })),
  };
}
