/**
 * Event cards (GDD §9.3, §12.6; plan §4.3): conditions and effects as pure functions over GameState.
 * Callers pass a state they own (already cloned); applyEffects mutates it in place.
 */
import type { Condition, EventCardDef, EventEffect, GameState, Gauges } from './meta';
import { nextInt } from './rng';
import type { Catalog, GameEvent } from './types';

/** Read a dotted path in the game state; only numbers and booleans count. */
export function readPath(game: GameState, path: string): number | boolean | undefined {
  let cur: unknown = game;
  for (const k of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return typeof cur === 'number' || typeof cur === 'boolean' ? cur : undefined;
}

export function checkCondition(game: GameState, c: Condition): boolean {
  switch (c.op) {
    case 'all':
      return c.conds.every((x) => checkCondition(game, x));
    case 'any':
      return c.conds.some((x) => checkCondition(game, x));
    case 'flag': {
      const v = game.domus.flags[c.key] ?? game.profile.flags[c.key] ?? false;
      return v === (c.value ?? true);
    }
    case 'eq':
      return readPath(game, c.path) === c.value;
    case 'gte':
    case 'lte': {
      const v = readPath(game, c.path);
      if (typeof v !== 'number' || typeof c.value !== 'number') return false;
      return c.op === 'gte' ? v >= c.value : v <= c.value;
    }
  }
}

/** Can this card be drawn now (conditions hold, and a `once` card not seen yet)? */
export function eventAvailable(game: GameState, def: EventCardDef): boolean {
  if (def.once && game.domus.seenEvents.includes(def.id)) return false;
  return def.conditions.every((c) => checkCondition(game, c));
}

const GAUGE_RANGE: Record<keyof Gauges, [number, number]> = {
  denars: [0, Number.MAX_SAFE_INTEGER],
  fides: [0, 100],
  mens: [0, 100],
  dignitas: [-100, 100],
  invidia: [0, 100],
};

const clamp = (v: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v));

/** Apply effects in order to `game` (mutated). Returns one EffectApplied event per effect, with the real change. */
export function applyEffects(cat: Catalog, game: GameState, effects: readonly EventEffect[]): GameEvent[] {
  void cat;
  const out: GameEvent[] = [];
  const living = () => game.run?.party.filter((m) => !m.dead) ?? [];
  const pickTargets = (target: 'party' | 'random') => {
    const alive = living();
    if (target === 'party' || alive.length === 0 || !game.run) return alive;
    return [alive[nextInt(game.run.rng, alive.length)]!];
  };
  for (const e of effects) {
    switch (e.op) {
      case 'gauge':
      case 'denars': {
        const gauge = e.op === 'gauge' ? e.gauge : 'denars';
        const delta = e.op === 'gauge' ? e.delta : e.amount;
        const before = game.domus.gauges[gauge];
        game.domus.gauges[gauge] = clamp(before + delta, GAUGE_RANGE[gauge]);
        out.push({ type: 'GaugeChanged', payload: { gauge, delta: game.domus.gauges[gauge] - before, value: game.domus.gauges[gauge] } });
        break;
      }
      case 'flag':
        game.domus.flags[e.key] = e.value;
        out.push({ type: 'FlagSet', payload: { key: e.key, value: e.value } });
        break;
      case 'stress':
      case 'hp':
        for (const m of pickTargets(e.target)) {
          if (e.op === 'stress') {
            const before = m.stress;
            m.stress = clamp(m.stress + e.amount, [0, 100]);
            out.push({ type: 'StressChanged', payload: { characterId: m.characterId, delta: m.stress - before } });
          } else {
            const before = m.hp;
            // An event never kills: HP stays at 1 or more.
            m.hp = clamp(m.hp + e.amount, [1, m.maxHp]);
            out.push({ type: 'HpChanged', payload: { characterId: m.characterId, delta: m.hp - before } });
          }
        }
        break;
      case 'alert':
        if (game.run) {
          const before = game.run.alert;
          game.run.alert = clamp(before + e.delta, [0, 100]);
          out.push({ type: 'AlertChanged', payload: { delta: game.run.alert - before, value: game.run.alert } });
        }
        break;
      case 'debt': {
        const line = game.domus.debt.find((d) => d.creditor === e.creditor);
        if (line) line.principal = Math.max(0, line.principal + e.delta);
        else if (e.delta > 0) game.domus.debt.push({ creditor: e.creditor, principal: e.delta, rate: 0.02, missed: 0 });
        out.push({ type: 'DebtChanged', payload: { creditor: e.creditor, delta: e.delta } });
        break;
      }
    }
  }
  return out;
}
