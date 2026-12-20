import { cardPlayability, createCombat, reduce } from './combat';
import { forecastTimeline, previewAction } from './forecast';
import type { Catalog, CombatAction, CombatState, EncounterDef, GameEvent } from './types';

/** GDD §12.7 engine contract, bound to a content catalogue. */
export interface Engine<S, A> {
  reduce(state: S, action: A): { state: S; events: GameEvent[] };
}

export function createEngine(cat: Catalog) {
  return {
    catalog: cat,
    start: (enc: EncounterDef) => createCombat(cat, enc),
    reduce: (s: CombatState, a: CombatAction) => reduce(cat, s, a),
    preview: (s: CombatState, a: CombatAction) => previewAction(cat, s, a),
    playability: (s: CombatState, cardId: string, opts?: { asReaction?: boolean; unitId?: string }) =>
      cardPlayability(cat, s, cardId, opts),
    timeline: (s: CombatState, length?: number) => forecastTimeline(cat, s, length),
  } satisfies Engine<CombatState, CombatAction> & Record<string, unknown>;
}
