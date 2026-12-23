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

/** What playing `a` gives to `b` in a teammate's hand (rewards and planning): the reason in one word, if any. */
export function feeds(cat: Catalog, a: CardDef, b: CardDef): string | undefined {
  // A Foedus (B10) only speaks to the two clients it binds.
  if (a.pact && b.classId !== 'neutral' && !a.pact.includes(b.classId)) return undefined;
  const strikes = b.type === 'attack';
  const when = b.combo?.when;
  const onEnemy = (e: CardDef['effects'][number]) => (!e.to || e.to === 'target' || e.to === 'allEnemies') && (a.target === 'enemy' || a.target === 'allEnemies');
  for (const e of a.effects) {
    if (e.op === 'cue' && (e.tag ? b.tags.includes(e.tag) : strikes)) return 'Cue';
    if (e.op === 'status' && onEnemy(e)) {
      if (when?.is === 'targetStatus' && when.any.includes(e.status)) return NAMES[e.status];
      if (e.status === 'marked' && b.effects.some((x) => x.op === 'damage' && (x.hits ?? 1) > 1)) return NAMES.marked;
      if (b.effects.some((x) => (x.op === 'burst' && (x.statuses as string[]).includes(e.status)) || (x.op === 'spread' && x.status === e.status))) return NAMES[e.status];
    }
    if (e.op === 'delay' && when?.is === 'targetDelayed') return 'Delay';
    if (e.op === 'install' && (when?.is === 'program' || b.effects.some((x) => x.op === 'choir'))) return 'Program';
    const aura = e.op === 'stance' ? cat.stances[e.stance] : e.op === 'install' ? cat.programs[e.program] : undefined;
    for (const t of aura?.triggers ?? []) {
      if (t.by !== 'crew') continue;
      if (t.on === 'play' && (!t.tag || b.tags.includes(t.tag)) && (!t.attack || strikes)) return aura!.name;
      if ((t.on === 'delay' || t.on === 'interrupt') && b.effects.some((x) => x.op === t.on)) return aura!.name;
    }
  }
  if (b.sync && a.tags.includes(b.sync.tag)) return 'Sync';
  return undefined;
}

const NAMES: Partial<Record<string, string>> = { marked: 'Marked', bleed: 'Bleed', corrupt: 'Corrupt', exposed: 'Exposed', weak: 'Weak' };

/** A teammate's card in hand is ready to give its bonus: combo true, Sync open, Cue waiting for it. */
export function cardLit(cat: Catalog, s: CombatState, unitId: Id, def: CardDef, targetId?: Id): 'combo' | 'sync' | 'cue' | undefined {
  if (cueFits(s.units[unitId]?.cue, def)) return 'cue';
  if (def.combo && comboHolds(cat, s, unitId, def, targetId)) return 'combo';
  if (syncHolds(s, unitId, def)) return 'sync';
  return undefined;
}
