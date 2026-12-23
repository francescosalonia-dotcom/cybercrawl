/**
 * World clocks (GDD §8.4; campaign plan §3.6). A clock is a bar of segments: it fills by a rule
 * (a missed Kalends, a tessera, a choice) and something happens when it is full. The consequences
 * of each full clock arrive with their slices (Exactores in L3, the others in L14); here only the bar.
 * Mutates the clone it is given: callers pass a structuredClone of the state.
 */
import type { GameState } from './meta';
import type { GameEvent, Id } from './types';

export const CLOCK = { exactores: 'exactores-arrive', uprising: 'collegia-uprising', ledger: 'fathers-ledger', purge: 'praetorian-purge', eclipse: 'numinet-eclipse' } as const;

/** Move a clock by `delta` segments (clamped to 0..segments). Unknown clocks are ignored. */
export function advanceClock(s: GameState, clockId: Id, delta: number): GameEvent[] {
  const c = s.domus.clocks.find((x) => x.id === clockId);
  if (!c || delta === 0) return [];
  const before = c.filled;
  c.filled = Math.max(0, Math.min(c.segments, c.filled + delta));
  if (c.filled === before) return [];
  const events: GameEvent[] = [{ type: 'ClockAdvanced', payload: { clockId, from: before, to: c.filled, segments: c.segments } }];
  if (c.filled === c.segments && before < c.segments) events.push({ type: 'ClockFilled', payload: { clockId } });
  return events;
}

/** Numinet Eclipse (§8.4, Honores M11): while its clock is full the net is dark, in every fight and every digital Curio. */
export function eclipseOn(s: GameState): boolean {
  return s.domus.lustrum > 0 && clockFull(s, CLOCK.eclipse);
}

export function clockFull(s: GameState, clockId: Id): boolean {
  const c = s.domus.clocks.find((x) => x.id === clockId);
  return !!c && c.filled >= c.segments;
}
