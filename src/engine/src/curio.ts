/**
 * Curios (GDD §7.7, campaign plan slice L7): each client has one tessera per act, recharged at a
 * Latibulum. A Curio is d6 + one stat, with the Domus bands (§8.2); a complication always also
 * raises the Alert (+10, §7.4).
 */
import { bandFor } from './domus';
import { eclipseOn } from './clocks';
import { componentRoom, gainItem } from './items';
import type { CurioDef, CurioOutcome, CurioResult, GameState, RunState } from './meta';
import { rollD6 } from './rng';
import { RULES } from './rules';
import type { Catalog, GameEvent, Id } from './types';

/** Clients who can still try a Curio this act. */
export function curioTesters(game: GameState): Id[] {
  const run = game.run;
  if (!run) return [];
  return run.party.filter((m) => !m.dead && !run.curioUsed?.includes(m.characterId)).map((m) => m.characterId);
}

/** What a client brings to a Curio: their stat, less in a digital one during the Eclipse (Honores M11). */
export function curioStat(game: GameState, def: CurioDef, characterId: Id): number {
  const stat = game.domus.roster.find((c) => c.id === characterId)?.stats[def.stat] ?? 0;
  return def.digital && eclipseOn(game) ? stat - RULES.eclipseCurio : stat;
}

export function outcomeFor(def: CurioDef, band: CurioResult['band']): CurioOutcome {
  return band === 'complication' ? def.complication : band === 'costly' ? def.costly : def.success;
}

/** Resolve a Curio for one client. Mutates the clone `s` (its run). */
export function resolveCurio(cat: Catalog, s: GameState, def: CurioDef, characterId: Id): { result: CurioResult; events: GameEvent[] } {
  const run = s.run as RunState;
  const mem = run.party.find((m) => m.characterId === characterId)!;
  run.curioUsed = [...(run.curioUsed ?? []), characterId];
  const roll = rollD6(run.rng);
  const stat = curioStat(s, def, characterId);
  // Sabotage at Invidia 70 (§9.1, L14): the first Curio after it is trapped.
  const trapped = !!s.domus.flags.trappedCurio;
  if (trapped) delete s.domus.flags.trappedCurio;
  const total = trapped ? Math.min(roll + stat, 3) : roll + stat;
  const band = bandFor(total);
  const o = outcomeFor(def, band);
  const events: GameEvent[] = [{ type: 'CurioTried', payload: { curioId: def.id, characterId, roll, stat, total, band } }];
  const clampStress = (v: number) => Math.max(0, Math.min(RULES.stressMax, v));
  if (o.testerHp) mem.hp = Math.max(1, Math.min(mem.maxHp, mem.hp + o.testerHp));
  if (o.testerStress) mem.stress = clampStress(mem.stress + o.testerStress);
  if (o.partyStress) for (const m of run.party) if (!m.dead) m.stress = clampStress(m.stress + o.partyStress);
  const alert = (o.alert ?? 0) + (band === 'complication' ? RULES.curioFailAlert : 0);
  if (alert) {
    const before = run.alert;
    run.alert = Math.max(0, Math.min(100, run.alert + alert));
    events.push({ type: 'AlertChanged', payload: { delta: run.alert - before, value: run.alert } });
  }
  if (o.denars) run.denars = Math.max(0, run.denars + o.denars);
  if (o.components) {
    const kept = Math.min(o.components, componentRoom(cat, run));
    run.components += kept;
    if (kept < o.components) events.push({ type: 'LootLeft', payload: { nodeId: (run.phase as { nodeId?: Id }).nodeId, components: o.components - kept } });
  }
  for (const itemId of o.items ?? []) events.push(...gainItem(cat, s, run, itemId));
  return { result: { characterId, roll, stat, total, band, text: o.text }, events };
}
