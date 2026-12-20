/**
 * Black Market, Ferrer and card upgrades (GDD §7.7, campaign plan slice L8).
 * Upgraded cards are cards of their own in the catalog (`<id>+`, built from the card's `upgrade`):
 * combat never needs to know, it just plays the `+` id.
 */
import type { FerrerService, GameState, MarketOffer, RunCard, RunMember, RunState } from './meta';
import { drawOffer } from './rewards';
import { nextInt, shuffle } from './rng';
import { RULES } from './rules';
import type { Catalog, ClassId, Id } from './types';

/** The card a `+` card upgrades (or the id itself). */
export function baseCardId(id: Id): Id {
  return id.endsWith('+') ? id.slice(0, -1) : id;
}

/** The `+` id of a card, if it has one. */
export function upgradedId(cat: Catalog, id: Id): Id | undefined {
  const up = `${baseCardId(id)}+`;
  return cat.cards[up] ? up : undefined;
}

/** The id a run card plays as: its `+` if refined in the run or unlocked for good. */
export function playedId(cat: Catalog, game: GameState, c: RunCard): Id {
  const up = upgradedId(cat, c.defId);
  return up && (c.upgraded || game.profile.upgraded?.[c.defId]) ? up : c.defId;
}

/** A run card that a Refine can still improve. */
export function refinable(cat: Catalog, game: GameState, c: RunCard): boolean {
  return !!upgradedId(cat, c.defId) && !c.upgraded && !game.profile.upgraded?.[c.defId];
}

/** §7.7: Black Market and Ferrer charge 10% more once the house is envied (Invidia >= 40). */
export function priceOf(game: GameState, base: number): number {
  return game.domus.gauges.invidia >= RULES.marketInvidiaAt ? Math.round(base * RULES.marketInvidiaMult) : base;
}

function classOf(game: GameState, m: RunMember): ClassId | undefined {
  return game.domus.roster.find((c) => c.id === m.characterId)?.classId;
}

/** Black Market stock, rolled on the run's rng when the crew walks in. */
export function rollMarket(cat: Catalog, game: GameState, run: RunState): MarketOffer[] {
  const stock: MarketOffer[] = [];
  const living = run.party.filter((m) => !m.dead);
  const cards: Id[] = [];
  for (let i = 0; cards.length < RULES.marketCards && i < 4; i++)
    for (const id of drawOffer(cat, game, run, run.rng)) if (!cards.includes(id) && cards.length < RULES.marketCards) cards.push(id);
  for (const cardId of cards) {
    const def = cat.cards[cardId]!;
    const owner = living.find((m) => classOf(game, m) === def.classId);
    if (!owner) continue;
    stock.push({ kind: 'card', cardId, ownerId: owner.characterId, price: priceOf(game, RULES.marketCardPrice[def.rarity]) });
  }
  const consumables = Object.values(cat.items).filter((d) => d.kind === 'consumable').map((d) => d.id);
  for (const itemId of shuffle(run.rng, consumables).slice(0, RULES.marketItems))
    stock.push({ kind: 'item', itemId, price: priceOf(game, RULES.marketItemPrice) });
  stock.push({ kind: 'components', qty: RULES.marketComponents, price: priceOf(game, RULES.marketComponentsPrice) });
  // A tiny haggle: one random line is 20% off.
  const deal = stock[nextInt(run.rng, stock.length)];
  if (deal) deal.price = Math.round(deal.price * 0.8);
  return stock;
}

export function ferrerPrice(game: GameState, service: FerrerService): number {
  return priceOf(game, service === 'patch' ? RULES.ferrerPatchPrice : RULES.ferrerCalmPrice);
}
