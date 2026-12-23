/**
 * Combo bot (builds B0, docs/BUILDS-PLAN.md §6): looks at whole turns instead of one card at a time.
 * A small beam search over the acting client's hand, played on copies of the state, and a value of the
 * board that knows what a setup is worth to whoever acts next. Uses public information plus the order of
 * its own draws, as `engine.preview` does.
 */
import { cueFits, enemiesOf, isUp, type Catalog, type CombatAction, type CombatState, type createEngine, type Unit } from '@aes/engine';

type Eng = ReturnType<typeof createEngine>;

const WIDTH = 3;
const DEPTH = 5;
const tri = (n: number) => (n * (n + 1)) / 2;
const stacks = (u: Unit, id: string) => u.statuses.find((x) => x.id === id)?.stacks ?? 0;

/** Damage an enemy's visible intent is about to do, and to whom. */
function threat(cat: Catalog, s: CombatState, e: Unit): { amount: number; targetId?: string; soon: number } {
  const it = e.intent ? cat.intents[e.intent.intentId] : undefined;
  if (!it) return { amount: 6, soon: 0.5 };
  let amount = 4;
  for (const x of it.effects) {
    if (x.op === 'damage') amount += x.amount * (x.hits ?? 1);
    else if (x.op === 'stress') amount += x.amount * 0.4;
    else if (x.op === 'status') amount += 3;
  }
  if (stacks(e, 'weak')) amount *= 0.75;
  return { amount, targetId: e.intent!.targetId, soon: 8 / (8 + Math.max(0, e.nextAt - s.tick)) };
}

export function valueOf(cat: Catalog, s: CombatState): number {
  if (s.result === 'victory') return 10000 - s.tick;
  if (s.result === 'defeat') return -10000;
  let v = 0;
  const incoming: Record<string, number> = {};
  const units = Object.values(s.units);
  const crew = units.filter((u) => u.side === 'ally');
  const blackLiver = s.programs.some((p) => cat.programs[p.programId]?.freezes === 'corrupt');
  for (const e of enemiesOf(s)) {
    if (!isUp(e)) continue;
    const c = stacks(e, 'corrupt');
    const poison = Math.min(e.hp, (blackLiver ? c * 4 : tri(c)) * 0.75 + tri(stacks(e, 'bleed')) * 0.7);
    v -= 14 + e.hp + e.block * 0.6 - poison;
    v += Math.min(stacks(e, 'marked'), 5) * 2.6 + (stacks(e, 'exposed') ? 5 : 0);
    const t = threat(cat, s, e);
    v -= t.amount * t.soon;
    if (t.targetId) incoming[t.targetId] = (incoming[t.targetId] ?? 0) + t.amount * t.soon;
  }
  for (const u of crew) {
    if (u.dead) {
      if (!u.construct) v -= 120;
      continue;
    }
    if (u.construct) {
      const acts = (cat.constructs[u.defId]?.effects ?? []).reduce((n, x) => n + (x.op === 'damage' ? x.amount * (x.hits ?? 1) : 4), 0);
      v += 3 + u.hp * 0.25 + acts * 1.2 * (6 / (6 + Math.max(0, u.nextAt - s.tick)));
      continue;
    }
    if (u.flatline) {
      v -= 70;
      continue;
    }
    const pct = u.hp / u.maxHp;
    v += u.hp * 1.6 - (pct < 0.5 ? (0.5 - pct) * 40 : 0);
    v -= u.stress * 0.4 + (u.stress > 70 ? (u.stress - 70) * 0.8 : 0);
    const need = incoming[u.id] ?? 0;
    v += Math.min(u.block, need) * 0.8 + Math.max(0, u.block - need) * 0.12;
    v -= Math.max(0, u.nextAt - s.tick) * 0.9;
    v += stacks(u, 'riposte') * 1.2 + (stacks(u, 'overclocked') ? 3 : 0) + (stacks(u, 'taunt') ? 1 : 0);
    if (u.stance) v += 7;
    if (u.cue) {
      const holds = (u.deck?.hand ?? []).some((id) => cueFits(u.cue, cat.cards[s.cards[id]!.defId]!));
      const worth = u.cue.bonus.reduce((n, x) => n + (x.op === 'damage' ? x.amount : x.op === 'status' ? tri(x.stacks) : 3), 0);
      v += worth * (holds ? 0.9 : 0.3);
    }
  }
  for (const p of s.programs) v += Math.max(0, p.expiresAt - s.tick) * 0.75;
  v += (s.clamor ?? 0) * 0.5 + (s.loot ?? 0) * 0.06;
  return v;
}

const sign = (s: CombatState) => `${s.encounterId}|${s.tick}|${s.turn}|${s.rng.seed}.${s.rng.cursor}|${s.active?.unitId}|${s.active?.tempoSpent}|${s.units[s.active!.unitId]!.deck!.hand.join()}|${enemiesOf(s).map((e) => e.hp).join()}`;

/** The plan of the turn being played: the search runs once, the rest of the turn follows it. */
let plan: Map<string, CombatAction> = new Map();

export function planTurn(s: CombatState, eng: Eng): CombatAction {
  const cached = plan.get(sign(s));
  if (cached) return cached;
  const cat = eng.catalog;
  type Node = { s: CombatState; path: Array<[string, CombatAction]>; v: number };
  // A turn costs its Tempo: the caster comes back that much later.
  const score = (x: CombatState) => valueOf(cat, x) - (x.active ? x.active.tempoSpent * 1.1 : 0);
  let beam: Node[] = [{ s, path: [], v: score(s) }];
  let best = beam[0]!;
  for (let d = 0; d < DEPTH; d++) {
    const next: Node[] = [];
    for (const n of beam) {
      if (!n.s.active || n.s.result) continue;
      const seen = new Set<string>();
      for (const cardId of n.s.units[n.s.active.unitId]!.deck?.hand ?? []) {
        const defId = n.s.cards[cardId]!.defId;
        if (seen.has(defId)) continue;
        seen.add(defId);
        const p = eng.playability(n.s, cardId);
        if (!p.playable) continue;
        for (const targetId of p.needsTarget ? p.targets : [undefined]) {
          const action: CombatAction = { type: 'playCard', cardId, ...(targetId ? { targetId } : {}) };
          const r = eng.reduce(n.s, action);
          if (r.events[0]?.type === 'ActionRejected') continue;
          next.push({ s: r.state, path: [...n.path, [sign(n.s), action]], v: score(r.state) });
        }
      }
    }
    if (!next.length) break;
    beam = next.sort((a, b) => b.v - a.v).slice(0, WIDTH);
    if (beam[0]!.v > best.v) best = beam[0]!;
  }
  plan = new Map(best.path);
  if (best.s.active && !best.s.result) plan.set(sign(best.s), { type: 'endTurn' });
  return best.path[0]?.[1] ?? { type: 'endTurn' };

}

