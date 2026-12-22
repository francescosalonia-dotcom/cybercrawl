/**
 * Standing with the city's forces (GDD §10.3; Honores M1, H3): −100..100 per force. Contracts move it,
 * and every gain annoys that force's rival. Helpers mutate the clone they are given.
 */
import type { GameState, RunState } from './meta';
import { RULES } from './rules';
import type { Faction, GameEvent } from './types';

/** The forces whose standing opens an ending or a door, in the order the house reads them. */
export const FORCES: readonly Faction[] = ['curia', 'collegia', 'legio', 'augurum', 'cornelia', 'claudia', 'flavia'];

const RIVALS: Partial<Record<Faction, Faction>> = {
  curia: 'collegia',
  collegia: 'curia',
  cornelia: 'flavia',
  flavia: 'cornelia',
  claudia: 'augurum',
  augurum: 'claudia',
};

export function rivalOf(f: Faction): Faction | undefined {
  return RIVALS[f];
}

export function shiftAlliance(game: GameState, faction: Faction, delta: number): GameEvent {
  const before = game.domus.alliances[faction] ?? 0;
  const value = Math.max(-100, Math.min(100, before + delta));
  game.domus.alliances[faction] = value;
  return { type: 'AllianceChanged', payload: { faction, delta: value - before, value } };
}

/** What closing a contract does to the house's standing: shown on the board and in the debrief. */
export function contractStanding(patron: Faction, outcome: 'success' | 'extracted' | 'failed'): Array<{ faction: Faction; delta: number }> {
  if (outcome === 'failed') return [];
  if (outcome === 'extracted') return [{ faction: patron, delta: RULES.allianceExtract }];
  const rival = rivalOf(patron);
  return [{ faction: patron, delta: RULES.allianceContract }, ...(rival ? [{ faction: rival, delta: RULES.allianceRival }] : [])];
}

/** The run's own standing change, once it is over. */
export function runStanding(run: RunState | undefined): Array<{ faction: Faction; delta: number }> {
  return run?.contract && run.phase.kind === 'debrief' ? contractStanding(run.contract.patron, run.phase.outcome) : [];
}

/** The force the house stands best with (undefined while nobody likes it). First in FORCES on a tie. */
export function bestAlly(game: GameState): Faction | undefined {
  const at = (f: Faction) => game.domus.alliances[f] ?? 0;
  const best = FORCES.reduce((a, b) => (at(b) > at(a) ? b : a));
  return at(best) > 0 ? best : undefined;
}
