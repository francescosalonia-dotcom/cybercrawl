/**
 * The paths to an ending (GDD §10.4; Honores M1, H10): requirements are content (endings.json), read
 * against the house so the Tablinum can show what is met, what is missing and what is still secret.
 */
import { checkCondition, readPath } from './events';
import type { EndingDef, GameState } from './meta';
import type { Catalog, Id } from './types';

export interface PathStatus {
  id: Id;
  open: boolean;
  requires: Array<{ label: string; met: boolean; hidden: boolean; now?: number }>;
}

export function endingOpen(game: GameState, def: EndingDef): boolean {
  return def.requires.every((r) => checkCondition(game, r.when));
}

export function pathStatus(cat: Catalog, game: GameState): PathStatus[] {
  return Object.values(cat.endings).map((def) => ({
    id: def.id,
    open: endingOpen(game, def),
    requires: def.requires.map((r) => {
      const met = checkCondition(game, r.when);
      const now = r.when.op === 'gte' || r.when.op === 'lte' ? (readPath(game, r.when.path) ?? 0) : undefined;
      return { label: r.label, met, hidden: !!r.secret && !met, ...(typeof now === 'number' ? { now } : {}) };
    }),
  }));
}
