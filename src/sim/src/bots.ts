import {
  alliesOf,
  constructsUp,
  itemUsability,
  RULES,
  enemiesOf,
  isUp,
  type Catalog,
  type CombatAction,
  type CombatState,
  type createEngine,
} from '@aes/engine';
import { planTurn } from './planner';
import { nextFloat } from './rand';

type Eng = ReturnType<typeof createEngine>;
export type Bot = (s: CombatState, eng: Eng, rand: () => number) => CombatAction;

interface Option {
  cardId: string;
  defId: string;
  cost: number;
  targets: string[];
  needsTarget: boolean;
}

function options(s: CombatState, eng: Eng): Option[] {
  const a = s.active;
  if (!a) return [];
  const u = s.units[a.unitId]!;
  return (u.deck?.hand ?? []).flatMap((cardId) => {
    const p = eng.playability(s, cardId);
    if (!p.playable) return [];
    return [{ cardId, defId: s.cards[cardId]!.defId, cost: p.cost, targets: p.targets, needsTarget: p.needsTarget }];
  });
}

function act(o: Option, targetId?: string): CombatAction {
  return { type: 'playCard', cardId: o.cardId, ...(o.needsTarget && targetId ? { targetId } : {}) };
}

/** Any Medicus holding Stabilize can save a flatlined ally out of turn. */
function reactionIfNeeded(s: CombatState, eng: Eng): CombatAction | undefined {
  const down = alliesOf(s).find((a) => a.flatline && !a.dead);
  if (!down) return undefined;
  for (const ally of alliesOf(s).filter(isUp)) {
    for (const cardId of ally.deck?.hand ?? []) {
      const def = eng.catalog.cards[s.cards[cardId]!.defId]!;
      if (def.type !== 'reaction') continue;
      const p = eng.playability(s, cardId, { asReaction: true, unitId: ally.id });
      if (p.playable && p.targets.includes(down.id)) {
        return s.active?.unitId === ally.id
          ? { type: 'playCard', cardId, targetId: down.id }
          : { type: 'playReaction', unitId: ally.id, cardId, targetId: down.id };
      }
    }
  }
  return undefined;
}

export const randomBot: Bot = (s, eng, rand) => {
  const r = reactionIfNeeded(s, eng);
  if (r && rand() < 0.5) return r;
  const opts = options(s, eng);
  if (!opts.length || rand() < 0.2) return { type: 'endTurn' };
  const o = opts[Math.floor(rand() * opts.length)]!;
  return act(o, o.targets[Math.floor(rand() * o.targets.length)]);
};

function expectedDamage(cat: Catalog, defId: string): number {
  return cat.cards[defId]!.effects.reduce((sum, e) => {
    if (e.op === 'damage') return sum + e.amount * (e.hits ?? 1);
    if (e.op === 'status' && (e.status === 'bleed' || e.status === 'corrupt')) return sum + (e.stacks * (e.stacks + 1)) / 2;
    // Builds B1: poison cashed in now, constructs on call.
    if (e.op === 'burst') return sum + e.max * 0.4;
    if (e.op === 'fire') return sum + 7 * (e.times ?? 1);
    // Campaign L19: a construct that shoots is worth about two of its volleys.
    if (e.op === 'construct') return sum + 2 * (cat.constructs[e.constructId]?.effects ?? []).reduce((d, x) => d + (x.op === 'damage' ? x.amount : 0), 0);
    return sum;
  }, 0);
}

function weakestEnemy(s: CombatState, ids: string[]): string | undefined {
  return ids.slice().sort((a, b) => s.units[a]!.hp - s.units[b]!.hp)[0];
}

/** Maximises damage per Tempo, ignores everything else. */
export const greedyBot: Bot = (s, eng) => {
  const r = reactionIfNeeded(s, eng);
  if (r) return r;
  const attacks = options(s, eng)
    .map((o) => ({ o, dpt: expectedDamage(eng.catalog, o.defId) / Math.max(1, o.cost) }))
    .filter((x) => x.dpt > 0)
    .sort((a, b) => b.dpt - a.dpt);
  const best = attacks[0];
  if (!best) return { type: 'endTurn' };
  return act(best.o, weakestEnemy(s, best.o.targets));
};

/** Campaign L21: the backpack is used like a player would: a Crash Kit on a Flatlined ally, a calming item on a client close to breaking. */
function useItems(s: CombatState, cat: Catalog): CombatAction | undefined {
  for (const it of s.items ?? []) {
    if (it.qty <= 0) continue;
    const use = cat.items[it.itemId]?.use;
    if (!use) continue;
    const p = itemUsability(cat, s, it.itemId);
    if (!p.playable) continue;
    if (use.target === 'allyFlatlined') return { type: 'useItem', itemId: it.itemId, targetId: p.targets[0]! };
    if (use.effects.some((e) => e.op === 'stress' && e.amount < 0)) {
      const t = p.targets.map((id) => s.units[id]!).sort((a, b) => b.stress - a.stress)[0];
      if (t && t.stress >= 60) return { type: 'useItem', itemId: it.itemId, targetId: t.id };
    }
  }
  return undefined;
}

/** Uses Interrupt on heavy intents, Marked before big hits, heals and blocks when threatened. */
export const heuristicBot: Bot = (s, eng) => {
  const r = reactionIfNeeded(s, eng);
  if (r) return r;
  const cat = eng.catalog;
  const opts = options(s, eng);
  const me = s.units[s.active!.unitId]!;
  const enemies = enemiesOf(s).filter(isUp);
  const heavy = enemies.find((e) => e.intent && cat.intents[e.intent.intentId]?.heavy);
  const byDef = (id: string) => opts.find((o) => o.defId === id);

  const item = useItems(s, cat);
  if (item) return item;

  // Interrupt a heavy intent with any card that can (Somnus; Drown Out, L18).
  const stop = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'interrupt') && heavy && o.targets.includes(heavy.id));
  if (stop && heavy) return act(stop, heavy.id);
  // Campaign L20 (Speculator): no Interrupt to hand, push a heavy intent back with a Delay.
  const push = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'delay') && heavy && (o.targets.includes(heavy.id) || cat.cards[o.defId]!.target === 'allEnemies'));
  if (push && heavy && heavy.nextAt <= s.tick + 6) return act(push, push.targets.includes(heavy.id) ? heavy.id : undefined);

  const hurt = alliesOf(s)
    .filter(isUp)
    .filter((a) => a.hp / a.maxHp < 0.5)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  const triage = byDef('medicus.triage');
  if (hurt && triage) return act(triage);
  const patch = byDef('medicus.patch');
  if (hurt && patch) return act(patch, hurt.id);
  // Campaign L18: any other card that heals the hurt one (Soothing Verse, Field Graft...).
  const mend = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'heal') && (!o.needsTarget || (hurt && o.targets.includes(hurt.id))));
  if (hurt && mend) return act(mend, hurt.id);

  // Campaign L18 (Mimus): calm a strained crew before it breaks.
  const stressed = alliesOf(s).filter(isUp).sort((a, b) => b.stress - a.stress)[0];
  const relief = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'stress' && e.amount < 0) && (!o.needsTarget || (stressed && o.targets.includes(stressed.id))));
  if (relief && stressed && stressed.stress >= 30) return act(relief, stressed.id);

  // Campaign L19 (Faber): keep the construct line full.
  const build = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'construct'));
  if (build && constructsUp(s) < RULES.maxConstructs) return act(build);

  // Builds B1: a Stance or a lasting Program goes up early in the turn, a Cue goes to whoever acts next.
  const setup = opts.find((o) => {
    const def = cat.cards[o.defId]!;
    return def.anchor && def.effects.every((e) => (e.op === 'stance' ? !me.stance : e.op === 'install' ? s.programs.length < 2 && !s.programs.some((p) => p.programId === e.program) : true));
  });
  if (setup && s.active!.tempoLeft >= setup.cost + 2) return act(setup);
  const cue = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'cue'));
  const mate = cue && cue.targets.map((id) => s.units[id]!).filter((u) => u.id !== me.id && !u.construct && !u.cue && u.stress < 70).sort((a, b) => a.nextAt - b.nextAt)[0];
  if (cue && mate) return act(cue, mate.id);

  const ping = byDef('augur.ping');
  const focus = weakestEnemy(s, enemies.map((e) => e.id));
  if (ping && focus) return act(ping, focus);

  const threatened = enemies.some((e) => e.intent?.targetId === me.id && e.nextAt < me.nextAt + 6);
  const block = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'block' && (cat.cards[o.defId]!.target === 'self' || e.to === 'self')));
  const attacker = enemies.find((e) => e.intent?.targetId === me.id);
  if (threatened && block && s.active!.tempoLeft >= 2) return act(block, block.needsTarget ? (block.targets.includes(attacker?.id ?? '') ? attacker!.id : block.targets[0]) : undefined);
  // Campaign L20: a card that only draws (Dead Drop) is played first, while there is Tempo to use what it brings.
  const cycle = opts.find((o) => { const fx = cat.cards[o.defId]!.effects; return !o.needsTarget && fx.some((e) => e.op === 'draw') && fx.every((e) => e.op === 'draw' || e.op === 'accelerate'); });
  if (cycle && s.active!.tempoLeft >= 3) return act(cycle);

  const attacks = opts
    .filter((o) => expectedDamage(cat, o.defId) > 0)
    .sort((a, b) => expectedDamage(cat, b.defId) / Math.max(1, b.cost) - expectedDamage(cat, a.defId) / Math.max(1, a.cost));
  const atk = attacks[0];
  // Keep 1-2 Tempo unspent sometimes to come back sooner.
  if (atk && s.active!.tempoSpent < 5) return act(atk, weakestEnemy(s, atk.targets));
  // Campaign L18: with Tempo left and nothing to hit, warm the crowd.
  const warm = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'clamor' && e.amount > 0) && expectedDamage(cat, o.defId) === 0);
  if (warm && s.active!.tempoSpent < 5) return act(warm);
  // Campaign L20: with Tempo left over, pocket what can be pocketed.
  const take = opts.find((o) => cat.cards[o.defId]!.effects.some((e) => e.op === 'loot') && expectedDamage(cat, o.defId) === 0 && !cat.cards[o.defId]!.strain);
  if (take && s.active!.tempoSpent < 5) return act(take);
  return { type: 'endTurn' };
};

/**
 * A middling player (C76): each decision is the heuristic's or the greedy's on a coin flip. The first
 * Lustrum is tuned on this one; the greedy bot alone never completes a generated contract.
 */
export const mixedBot: Bot = (s, eng, rand) => (rand() < 0.5 ? heuristicBot : greedyBot)(s, eng, rand);

/** Builds B0: plans the whole turn and sees combos, Cues and Stances (planner.ts). */
export const comboBot: Bot = (s, eng) => reactionIfNeeded(s, eng) ?? useItems(s, eng.catalog) ?? planTurn(s, eng);

export const BOTS = { random: randomBot, greedy: greedyBot, mixed: mixedBot, heuristic: heuristicBot, combo: comboBot } as const;
export type BotName = keyof typeof BOTS;
export { nextFloat };
