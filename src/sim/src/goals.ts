/**
 * Honores M12: what a bot that chases one ending wants. The ending's own requirements (endings.json)
 * say it: every effect is worth what it moves toward them, so new content needs no change here.
 */
import type { Catalog, Condition, Faction, Id, InterludeEffect, SceneEffect } from '@aes/engine';

const flat = (c: Condition): Condition[] => (c.op === 'all' || c.op === 'any' ? c.conds.flatMap(flat) : [c]);
const wants = (cat: Catalog, goal: Id): Condition[] => (cat.endings[goal]?.requires ?? []).flatMap((r) => flat(r.when));

/** The force whose alliance the ending asks for. */
export function goalForce(cat: Catalog, goal: Id): Faction | undefined {
  for (const c of wants(cat, goal)) if (c.op === 'gte' && c.path.startsWith('domus.alliances.')) return c.path.slice(16) as Faction;
  return undefined;
}

/** How far these effects (and the flags the choice leaves) move the house toward the ending. */
export function leans(cat: Catalog, goal: Id, effects: ReadonlyArray<InterludeEffect | SceneEffect>, flags: readonly Id[] = []): number {
  let n = 0;
  for (const c of wants(cat, goal)) {
    if (c.op === 'flag') {
      if (flags.includes(c.key) || effects.some((e) => e.op === 'flag' && e.key === c.key && e.value === (c.value ?? true))) n += 100;
    } else if (c.op === 'gte' || c.op === 'lte') {
      const sign = c.op === 'gte' ? 1 : -1;
      for (const e of effects) {
        if (e.op === 'gauge' && c.path === `domus.gauges.${e.gauge}`) n += sign * e.delta;
        if (e.op === 'alliance' && c.path === `domus.alliances.${e.faction}`) n += sign * e.delta;
      }
    }
  }
  return n;
}
