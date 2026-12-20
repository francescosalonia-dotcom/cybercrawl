/**
 * Chrome and scars at home (campaign plan L12, GDD §6.5–6.6): implants, Load, the Claudia pledge,
 * Aurum upkeep, scar stat effects and the fourth Scar. Pure helpers over clones.
 */
import type { Character, GameState } from './meta';
import { RULES } from './rules';
import type { Catalog, GameEvent, Id } from './types';

/** Scars that change a stat while they last (§6.6). */
const SCAR_STATS: Record<Id, Partial<Character['stats']>> = {
  'crushed-arm': { brawn: -1 },
  'hollow-look': { voice: -1 },
};

/**
 * Chrome Load (§6.5): the sum of the implants' Load. Gladiators carry Ferro lighter (Iron Discipline,
 * −1 each, never under 1); a Crushed Arm makes Arms implants weigh +1.
 */
export function chromeLoad(cat: Catalog, ch: Character): number {
  return (ch.implants ?? []).reduce((n, fit) => {
    const def = cat.implants[fit.id];
    if (!def) return n;
    let load = def.load;
    if (ch.classId === 'gladiator' && def.kind === 'ferro') load = Math.max(1, load - 1);
    if (def.slot === 'arms' && ch.scars.includes('crushed-arm')) load += 1;
    return n + load;
  }, 0);
}

/** Why this implant cannot be fitted on this client now, or undefined. */
export function implantProblem(cat: Catalog, ch: Character, implantId: Id | undefined, pegged?: boolean): string | undefined {
  const def = implantId ? cat.implants[implantId] : undefined;
  if (!def) return 'Pick an implant';
  if ((ch.implants ?? []).some((f) => cat.implants[f.id]?.slot === def.slot)) return `The ${def.slot} slot is taken`;
  if (pegged && def.kind !== 'ferro') return 'Only Ferro goes on pledge';
  return undefined;
}

/** Fits an implant (Aurum pays its Dignitas once). Mutates the clone. */
export function fitImplant(cat: Catalog, s: GameState, ch: Character, implantId: Id, pegged: boolean): GameEvent[] {
  const def = cat.implants[implantId]!;
  (ch.implants ??= []).push({ id: implantId, kind: def.kind, ...(pegged ? { pegged: true } : {}) });
  if (def.dignitas) s.domus.gauges.dignitas = Math.max(-100, Math.min(100, s.domus.gauges.dignitas + def.dignitas));
  return [{ type: 'ImplantFitted', payload: { characterId: ch.id, implantId, pegged, load: chromeLoad(cat, ch) } }];
}

/** Removes an implant. Mutates the clone. */
export function removeImplant(cat: Catalog, ch: Character, implantId: Id, cause: string): GameEvent[] {
  if (!ch.implants?.some((f) => f.id === implantId)) return [];
  ch.implants = ch.implants.filter((f) => f.id !== implantId);
  if (!ch.implants.length) delete ch.implants;
  return [{ type: 'ImplantRemoved', payload: { characterId: ch.id, implantId, cause, load: chromeLoad(cat, ch) } }];
}

/** Aurum upkeep at the Kalends (§6.5): 40 denars per Aurum implant on a living client. */
export function aurumUpkeep(game: GameState): number {
  return game.domus.roster
    .filter((c) => c.status !== 'dead' && c.status !== 'gone')
    .reduce((n, c) => n + (c.implants ?? []).filter((f) => f.kind === 'aurum').length * RULES.aurumUpkeep, 0);
}

/** A missed Kalends: the Claudia take back every pledged implant (§6.5). Mutates the clone. */
export function repossessPledges(cat: Catalog, s: GameState): GameEvent[] {
  const out: GameEvent[] = [];
  for (const c of s.domus.roster) for (const f of [...(c.implants ?? [])]) if (f.pegged) out.push(...removeImplant(cat, c, f.id, 'repossessed'));
  return out;
}

/**
 * Sets a client's Scars, applying stat changes for those gained or healed; at the fourth Scar the
 * client breaks and leaves the house (§6.6). Mutates the clone.
 */
export function setScars(ch: Character, scars: readonly Id[]): GameEvent[] {
  const out: GameEvent[] = [];
  const before = new Set(ch.scars);
  const after = new Set(scars);
  const shift = (id: Id, sign: 1 | -1) => {
    for (const [k, v] of Object.entries(SCAR_STATS[id] ?? {})) {
      const key = k as keyof Character['stats'];
      ch.stats[key] = Math.max(0, ch.stats[key] + sign * (v ?? 0));
    }
  };
  for (const id of after) if (!before.has(id)) shift(id, 1);
  for (const id of before) if (!after.has(id)) shift(id, -1);
  ch.scars = [...scars];
  if (ch.scars.length >= RULES.scarsToBreak && ch.status !== 'dead' && ch.status !== 'gone') {
    ch.status = 'gone';
    out.push({ type: 'ClientBroken', payload: { characterId: ch.id, scars: ch.scars.length } });
  }
  return out;
}
