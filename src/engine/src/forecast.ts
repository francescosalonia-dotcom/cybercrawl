import { compareEntries, isUp, patternOf, reduce } from './combat';
import { RULES } from './rules';
import type { Catalog, CombatAction, CombatState, GameEvent, Id } from './types';

/**
 * certainty:
 *  - now:       the unit acting at this moment
 *  - scheduled: an existing nextAt / tollAt; only player actions can move it
 *  - projected: follows from known rules (enemy pattern, active unit ending its turn now)
 *  - estimate:  depends on choices not yet made (future ally turns assume RULES.forecastAllySpend)
 */
export type Certainty = 'now' | 'scheduled' | 'projected' | 'estimate';

export interface TimelineEntry {
  kind: 'ally' | 'construct' | 'enemy' | 'toll' | 'vote' | 'order';
  unitId: Id;
  tick: number;
  certainty: Certainty;
  /** Enemy intent expected at that entry. */
  intentId?: Id;
  /** Honores M7: the Standing Order read at that entry. */
  ruleId?: Id;
}

interface QItem extends TimelineEntry {
  slot: number;
  patternIndex?: number;
  follow: 'activeReturn' | 'allyEstimate' | 'enemy' | 'vote' | 'order' | 'construct' | 'none';
}

/** Ticks at which the active unit returns if it ends the turn now. */
export function returnTickIfEnd(s: CombatState): number | undefined {
  const a = s.active;
  if (!a) return undefined;
  return Math.max(s.tick + 1, s.tick + RULES.returnBase + a.tempoSpent - a.selfAccelerate);
}

/** The next `length` timeline entries (§5.1). Pure. */
export function forecastTimeline(cat: Catalog, s: CombatState, length: number = RULES.timelineLength): TimelineEntry[] {
  const q: QItem[] = [];
  for (const u of Object.values(s.units)) {
    if (u.dead) continue;
    if (u.flatline) {
      q.push({ kind: 'toll', unitId: u.id, tick: u.flatline.tollAt, certainty: 'scheduled', slot: u.slot, follow: 'none' });
      continue;
    }
    if (!isUp(u)) continue;
    if (u.construct) {
      // L19: constructs keep their own clock; a decoy never shows.
      if (u.actsEvery) q.push({ kind: 'construct', unitId: u.id, tick: u.nextAt, certainty: 'scheduled', slot: u.slot, follow: 'construct' });
    } else if (s.active?.unitId === u.id) {
      q.push({ kind: 'ally', unitId: u.id, tick: s.tick, certainty: 'now', slot: -1, follow: 'activeReturn' });
    } else if (u.side === 'ally') {
      q.push({ kind: 'ally', unitId: u.id, tick: u.nextAt, certainty: 'scheduled', slot: u.slot, follow: 'allyEstimate' });
    } else if (u.intent) {
      q.push({
        kind: 'enemy',
        unitId: u.id,
        tick: u.nextAt,
        certainty: 'scheduled',
        slot: u.slot,
        intentId: u.intent.intentId,
        patternIndex: u.intent.patternIndex,
        follow: 'enemy',
      });
    }
  }
  // L16: the crowd votes every `every` ticks while its boss stands.
  if (s.crowd && s.units[s.crowd.unitId] && isUp(s.units[s.crowd.unitId]!))
    q.push({ kind: 'vote', unitId: s.crowd.unitId, tick: s.crowd.nextAt, certainty: 'scheduled', slot: 99, follow: 'vote' });
  // Honores M7: the Prefect's next Standing Orders, each with its name.
  const o = s.orders;
  if (o && s.units[o.unitId] && isUp(s.units[o.unitId]!))
    q.push({ kind: 'order', unitId: o.unitId, tick: o.nextAt, certainty: 'scheduled', slot: 99, ruleId: o.rules[o.index % o.rules.length]!, patternIndex: o.index, follow: 'order' });
  const out: TimelineEntry[] = [];
  while (out.length < length && q.length) {
    q.sort(compareEntries);
    const it = q.shift() as QItem;
    const entry: TimelineEntry = { kind: it.kind, unitId: it.unitId, tick: it.tick, certainty: it.certainty };
    if (it.intentId) entry.intentId = it.intentId;
    if (it.ruleId) entry.ruleId = it.ruleId;
    out.push(entry);
    const u = s.units[it.unitId];
    if (!u) continue;
    if (it.follow === 'activeReturn') {
      q.push({
        kind: 'ally',
        unitId: u.id,
        tick: returnTickIfEnd(s) ?? it.tick + RULES.returnBase,
        certainty: 'projected',
        slot: u.slot,
        follow: 'allyEstimate',
      });
    } else if (it.follow === 'allyEstimate') {
      q.push({
        kind: 'ally',
        unitId: u.id,
        tick: it.tick + RULES.returnBase + RULES.forecastAllySpend,
        certainty: 'estimate',
        slot: u.slot,
        follow: 'allyEstimate',
      });
    } else if (it.follow === 'construct' && u.actsEvery) {
      q.push({ kind: 'construct', unitId: u.id, tick: it.tick + u.actsEvery, certainty: 'projected', slot: u.slot, follow: 'construct' });
    } else if (it.follow === 'vote' && s.crowd) {
      q.push({ kind: 'vote', unitId: u.id, tick: it.tick + s.crowd.every, certainty: 'scheduled', slot: 99, follow: 'vote' });
    } else if (it.follow === 'order' && o) {
      const k = (it.patternIndex ?? 0) + 1;
      q.push({ kind: 'order', unitId: u.id, tick: it.tick + o.every, certainty: 'scheduled', slot: 99, ruleId: o.rules[k % o.rules.length]!, patternIndex: k, follow: 'order' });
    } else if (it.follow === 'enemy' && it.intentId !== undefined && it.patternIndex !== undefined) {
      const def = cat.intents[it.intentId];
      const pat = patternOf(cat, u);
      if (def && pat.length) {
        const idx = (it.patternIndex + 1) % pat.length;
        q.push({
          kind: 'enemy',
          unitId: u.id,
          tick: it.tick + def.delay,
          certainty: 'projected',
          slot: u.slot,
          intentId: pat[idx] as Id,
          patternIndex: idx,
          follow: 'enemy',
        });
      }
    }
  }
  return out;
}

export interface Preview {
  ok: boolean;
  reason?: string;
  before: CombatState;
  after: CombatState;
  events: GameEvent[];
}

/**
 * Simulate an action on an immutable copy (INTERFACE.md "Anteprima affidabile").
 * The real state, including its RNG cursor, is never touched.
 */
export function previewAction(cat: Catalog, s: CombatState, action: CombatAction): Preview {
  const res = reduce(cat, s, action);
  const rejected = res.events.find((e) => e.type === 'ActionRejected');
  if (rejected) {
    return { ok: false, reason: String(rejected.payload.reason), before: s, after: s, events: res.events };
  }
  return { ok: true, before: s, after: res.state, events: res.events };
}
