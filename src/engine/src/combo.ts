/**
 * Combos, Cues and Stances (docs/BUILDS-PLAN.md §2.2): pure queries on the state, used by the rules
 * in combat.ts and by the UI to show what a card would set off.
 */
import { RULES } from './rules';
import type { AuraDef, CardDef, Catalog, CombatState, CueState, Id, TriggerDef, Unit } from './types';

const up = (u: Unit | undefined): u is Unit => !!u && !u.dead && !u.flatline;

/** Another ally played a card with the Sync's tag within its window (§5.3). */
export function syncHolds(s: CombatState, unitId: Id, def: CardDef): boolean {
  const sync = def.sync;
  return !!sync && s.recentPlays.some((p) => p.unitId !== unitId && p.tags.includes(sync.tag) && s.tick - p.tick <= sync.withinTicks);
}

/** The card's combo condition holds now. Without a chosen target, any enemy that fits will do. */
export function comboHolds(cat: Catalog, s: CombatState, unitId: Id, def: CardDef, targetId?: Id): boolean {
  const when = def.combo?.when;
  if (!when) return false;
  const target = targetId ? s.units[targetId] : undefined;
  const aimed = target ? [target] : Object.values(s.units).filter((u) => u.side === 'enemy' && up(u));
  const hurt = (u: Unit | undefined, pct: number) => !!u && u.hp < (u.maxHp * pct) / 100;
  switch (when.is) {
    case 'targetStatus':
      return aimed.some((u) => u.statuses.some((st) => when.any.includes(st.id)));
    case 'targetDelayed':
      return aimed.some((u) => u.lastDelayedAt !== undefined && s.tick - u.lastDelayedAt <= RULES.delayDiminishWindow);
    case 'targetHurt':
      return hurt(target, when.pct);
    case 'selfHurt':
      return hurt(s.units[unitId], when.pct);
    case 'clamor':
      return (s.clamor ?? 0) >= when.min;
    case 'program':
      return s.programs.length > 0;
    case 'heavyIntent':
      return aimed.some((u) => !!u.intent && !!cat.intents[u.intent.intentId]?.heavy);
  }
}

/** The card is the one a Cue is waiting for: its tag, or any attack when the Cue names none. */
export function cueFits(cue: CueState | undefined, def: CardDef): boolean {
  return !!cue && (cue.tag ? def.tags.includes(cue.tag) : def.type === 'attack');
}

/** A Stance or Program in force, with whoever holds it and its once-per-turn memory. */
export interface HeldAura {
  id: Id;
  def: AuraDef;
  owner: Unit;
  mem: { spent?: Record<string, number> };
}

export function auras(cat: Catalog, s: CombatState): HeldAura[] {
  const out: HeldAura[] = [];
  for (const u of Object.values(s.units)) {
    const def = u.stance && up(u) ? cat.stances[u.stance.id] : undefined;
    if (def) out.push({ id: def.id, def, owner: u, mem: u.stance! });
  }
  for (const p of s.programs) {
    const def = cat.programs[p.programId];
    const owner = s.units[p.ownerId];
    if (def && owner) out.push({ id: def.id, def, owner, mem: p });
  }
  return out;
}

/** Has this once-per-turn part of an aura still to answer in this ally turn? */
export const fresh = (s: CombatState, h: HeldAura, key: string): boolean => h.mem.spent?.[key] !== s.turn;

export function triggerFits(s: CombatState, h: HeldAura, t: TriggerDef, actorId: Id, info: { def?: CardDef; tempoSpent?: number }): boolean {
  if ((t.by ?? 'owner') === 'owner' && h.owner.id !== actorId) return false;
  if (t.minClamor !== undefined && (s.clamor ?? 0) < t.minClamor) return false;
  if (t.maxTempo !== undefined && (info.tempoSpent ?? 0) > t.maxTempo) return false;
  if (t.tag && !info.def?.tags.includes(t.tag)) return false;
  if (t.attack && info.def?.type !== 'attack') return false;
  if (t.onAlly && info.def?.target !== 'ally') return false;
  return true;
}
