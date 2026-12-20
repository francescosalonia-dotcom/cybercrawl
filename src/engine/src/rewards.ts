/**
 * Prototype offers by rarity (GDD §7.6, campaign plan slice L5). Generated munera draw their card
 * offers here, on the run's own rng; the Munus Zero keeps its authored offers (rewards.json).
 */
import { alertTier } from './alert';
import type { GameState, NodeDef, RunState } from './meta';
import { nextInt, shuffle } from './rng';
import { RULES } from './rules';
import type { Catalog, ClassId, Id, Rarity, RngState } from './types';

const ORDER: Rarity[] = ['common', 'uncommon', 'rare'];

/** Weights common/uncommon/rare at this Alert (§7.6: 60/32/8, pushed up by the Alert). */
export function rarityWeights(alert: number): [number, number, number] {
  return RULES.rarityByAlert[alertTier(alert)];
}

export function rollRarity(rng: RngState, alert: number): Rarity {
  const w = rarityWeights(alert);
  let roll = nextInt(rng, w[0] + w[1] + w[2]);
  for (let i = 0; i < 3; i++) {
    if (roll < w[i]!) return ORDER[i]!;
    roll -= w[i]!;
  }
  return 'common';
}

/** Prototype cards of a class by rarity (the pool). */
export function prototypePool(cat: Catalog, classId: ClassId, rarity: Rarity): Id[] {
  return Object.values(cat.cards)
    .filter((c) => !c.baseId && c.source === 'prototype' && c.classId === classId && c.rarity === rarity)
    .map((c) => c.id);
}

/**
 * Three cards spread over the living crew's classes, each of a rolled rarity; when a class has no
 * card left of that rarity the nearest rarity stands in (rarer first). `rareFirst` forces the first
 * slot to Rare (the Lustrum Target's guaranteed Rare). Mutates `rng`.
 */
export function drawOffer(cat: Catalog, game: GameState, run: RunState, rng: RngState, rareFirst = false): Id[] {
  const classes = shuffle(
    rng,
    [...new Set(run.party.filter((m) => !m.dead).map((m) => game.domus.roster.find((c) => c.id === m.characterId)?.classId).filter((c): c is ClassId => !!c))],
  );
  if (!classes.length) return [];
  const out: Id[] = [];
  for (let slot = 0; slot < RULES.offerSize; slot++) {
    const classId = classes[slot % classes.length]!;
    const want = rareFirst && slot === 0 ? 'rare' : rollRarity(rng, run.alert);
    const i = ORDER.indexOf(want);
    const tries = [i, i + 1, i - 1, i + 2, i - 2].filter((k) => k >= 0 && k < 3).map((k) => ORDER[k]!);
    for (const r of tries) {
      const pool = prototypePool(cat, classId, r).filter((id) => !out.includes(id));
      if (pool.length) {
        out.push(pool[nextInt(rng, pool.length)]!);
        break;
      }
    }
  }
  return out;
}

/** §7.6: how many offers a won fight gives: normal 1, elite (and patrols, contract Targets) 2, a boss Target 1 with a Rare. */
export function offersFor(node: NodeDef, run: RunState, boss: boolean): { count: number; rareFirst: boolean } {
  if (node.type === 'target') return boss ? { count: 1, rareFirst: true } : { count: 2, rareFirst: false };
  if (node.type === 'elite' || run.patrols?.includes(node.id)) return { count: 2, rareFirst: false };
  return { count: 1, rareFirst: false };
}
