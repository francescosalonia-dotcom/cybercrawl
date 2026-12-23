/**
 * Prototype offers by rarity (GDD §7.6, campaign plan slice L5). Generated munera draw their card
 * offers here, on the run's own rng; the Munus Zero keeps its authored offers (rewards.json).
 */
import { alertTier } from './alert';
import { fitsClass } from './deck';
import type { GameState, NodeDef, OfferBundle, RunMember, RunState } from './meta';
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

/** Advanced cards of a class by rarity (the pool): every card that is neither Core nor from an implant (builds B0). */
export function prototypePool(cat: Catalog, classId: ClassId, rarity: Rarity): Id[] {
  return Object.values(cat.cards)
    .filter((c) => !c.baseId && (c.source === 'prototype' || c.source === 'loadout') && c.classId === classId && c.rarity === rarity)
    .map((c) => c.id);
}

/**
 * `offerSize` different cards, cycling through `classes`, each of a rolled rarity; when a class has no
 * card left of that rarity the nearest rarity stands in (rarer first). `rareFirst` forces the first
 * slot to Rare. Mutates `rng`.
 */
function drawCards(cat: Catalog, classes: ClassId[], alert: number, rng: RngState, rareFirst: boolean): Id[] {
  if (!classes.length) return [];
  const out: Id[] = [];
  for (let slot = 0; slot < RULES.offerSize; slot++) {
    const classId = classes[slot % classes.length]!;
    const want = rareFirst && slot === 0 ? 'rare' : rollRarity(rng, alert);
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

const classOf = (game: GameState, m: RunMember): ClassId | undefined => game.domus.roster.find((c) => c.id === m.characterId)?.classId;

/** Three cards spread over the living crew's classes (Black Market stock). Mutates `rng`. */
export function drawOffer(cat: Catalog, game: GameState, run: RunState, rng: RngState): Id[] {
  const classes = new Set(run.party.filter((m) => !m.dead).map((m) => classOf(game, m)).filter((c): c is ClassId => !!c));
  return drawCards(cat, shuffle(rng, [...classes]), run.alert, rng, false);
}

/** The cards that start a class's builds, one each (docs/BUILDS-PLAN.md §2.1). */
export function anchorsOf(cat: Catalog, classId: ClassId): Id[] {
  return Object.values(cat.cards)
    .filter((c) => c.anchor && !c.baseId && c.classId === classId)
    .map((c) => c.id);
}

/**
 * A won fight's offer (C90): three cards of their own class for each living client. `rareFirst` puts a
 * Rare in every bundle (the Lustrum Target). Mutates `rng`.
 */
export function drawBundles(cat: Catalog, game: GameState, run: RunState, rng: RngState, rareFirst = false, anchors = false): OfferBundle[] {
  return run.party.flatMap((m) => {
    const classId = m.dead ? undefined : classOf(game, m);
    // Builds B0: the first offer of a munus puts the class's three anchors on the table (plan P2),
    // unless the client already brings one in the kit.
    const cards = !classId ? [] : anchors && !m.deck.some((c) => cat.cards[c.defId]?.anchor) && anchorsOf(cat, classId).length ? anchorsOf(cat, classId) : drawCards(cat, [classId], run.alert, rng, rareFirst);
    return cards.length ? [{ characterId: m.characterId, cards }] : [];
  });
}

/**
 * Builds B10: an elite may put a Foedus on the table. One pair of living clients is drawn; if its card
 * is not in a deck yet, it takes the last seat in the bundle of one of the two. Mutates both arguments.
 */
export function addFoedus(cat: Catalog, game: GameState, run: RunState, rng: RngState, bundles: OfferBundle[]): void {
  const crew = run.party.filter((m) => !m.dead).map((m) => ({ id: m.characterId, classId: classOf(game, m) }));
  const held = new Set(run.party.flatMap((m) => m.deck.map((c) => c.defId)));
  const open = Object.values(cat.cards).flatMap((c) => {
    if (!c.pact || c.baseId || held.has(c.id)) return [];
    const [a, b] = c.pact.map((k) => crew.find((x) => x.classId === k));
    return a && b ? [{ cardId: c.id, sides: [a.id, b.id] }] : [];
  });
  if (!open.length) return;
  const { cardId, sides } = open[nextInt(rng, open.length)]!;
  const holder = sides[nextInt(rng, 2)];
  const bundle = bundles.find((b) => b.characterId === holder);
  if (bundle) bundle.cards[bundle.cards.length - 1] = cardId;
}

/** An authored offer (Munus Zero) split into bundles: each living client gets the cards of their class. */
export function fixedBundles(cat: Catalog, game: GameState, run: RunState, cards: Id[]): OfferBundle[] {
  return run.party.flatMap((m) => {
    const classId = m.dead ? undefined : classOf(game, m);
    const own = classId ? cards.filter((id) => fitsClass(cat, id, classId)) : [];
    return own.length ? [{ characterId: m.characterId, cards: own }] : [];
  });
}

/** §7.6: how many offers a won fight gives: normal 1, elite (and patrols, contract Targets) 2, a boss Target 1 with a Rare per bundle. */
export function offersFor(node: NodeDef, run: RunState, boss: boolean): { count: number; rareFirst: boolean } {
  if (node.type === 'target') return boss ? { count: 1, rareFirst: true } : { count: 2, rareFirst: false };
  if (node.type === 'elite' || run.patrols?.includes(node.id)) return { count: 2, rareFirst: false };
  return { count: 1, rareFirst: false };
}
