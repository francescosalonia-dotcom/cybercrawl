/**
 * Atrium (campaign plan L11, GDD §6.4, §6.9): recruits, audiences, the household bill at the Kalends
 * and the traits that act outside combat. Pure functions over clones; randomness on domus.rng.
 */
import { aurumUpkeep } from './chrome';
import { addClient, eventAvailable } from './events';
import type { Character, GameState, RecruitOffer } from './meta';
import { nextFloat, nextInt } from './rng';
import { RULES } from './rules';
import type { Catalog, ClassId, GameEvent, Id } from './types';

const ORIGINS: RecruitOffer['origin'][] = ['nexus', 'auctoratus', 'vet'];

/** Clients still with the house (in the field, on the bench or healing). */
export function livingClients(game: GameState): Character[] {
  return game.domus.roster.filter((c) => c.status !== 'dead' && c.status !== 'gone');
}

/** Classes a recruit can have: those with a starter deck, and a class with an unlock flag only once the profile has it (D6, L18). */
export function recruitClasses(cat: Catalog, game: GameState): ClassId[] {
  return Object.values(cat.classes)
    .filter((c) => c.starterDeck.length > 0 && (!c.unlockFlag || !!game.profile.flags[c.unlockFlag]))
    .map((c) => c.id);
}

function pickFrom<T>(s: GameState, list: readonly T[]): T | undefined {
  return list.length ? list[nextInt(s.domus.rng, list.length)] : undefined;
}

function priceIn(s: GameState, [lo, hi]: readonly [number, number]): number {
  const steps = Math.floor((hi - lo) / RULES.recruitPriceStep);
  return lo + nextInt(s.domus.rng, steps + 1) * RULES.recruitPriceStep;
}

/** §6.9: a Nexus leans to bad traits, an Auctoratus to good ones, a Vet has one of each. */
function rollTraits(cat: Catalog, s: GameState, origin: RecruitOffer['origin']): Id[] {
  const good = Object.values(cat.traits).filter((t) => t.polarity === 'good').map((t) => t.id);
  const bad = Object.values(cat.traits).filter((t) => t.polarity === 'bad').map((t) => t.id);
  const out: Id[] = [];
  const add = (id: Id | undefined) => id && !out.includes(id) && out.push(id);
  if (origin === 'nexus') {
    add(pickFrom(s, bad));
    if (nextInt(s.domus.rng, 100) < RULES.nexusGoodTraitPct) add(pickFrom(s, good));
  } else if (origin === 'auctoratus') {
    add(pickFrom(s, good));
    if (nextInt(s.domus.rng, 100) < RULES.auctoratusBadTraitPct) add(pickFrom(s, bad));
  } else {
    add(pickFrom(s, good));
    add(pickFrom(s, bad));
  }
  return out;
}

/** Fills the Atrium with `count` recruits: a Nexus first, then an Auctoratus, then a Vet. Mutates the clone. */
export function rollRecruits(cat: Catalog, s: GameState, count: number, discount = 0): GameEvent[] {
  const il = s.domus.interlude;
  if (!il || count <= 0) return [];
  const classes = recruitClasses(cat, s);
  const taken = new Set(livingClients(s).map((c) => c.name));
  const offers: RecruitOffer[] = [];
  // Honores M8: the streets of a later Lustrum send people who have already fought.
  const extra = Math.max(0, Math.min(3, s.domus.lustrum) - 1);
  for (let i = 0; i < count; i++) {
    const origin = ORIGINS[Math.min(i, ORIGINS.length - 1)]!;
    const classId = pickFrom(s, classes)!;
    const names = cat.recruits.names.filter((n) => !taken.has(n));
    const name = pickFrom(s, names) ?? `Recruit ${i + 1}`;
    taken.add(name);
    const base = origin === 'nexus' ? priceIn(s, RULES.recruitNexus) : origin === 'auctoratus' ? priceIn(s, RULES.recruitAuctoratus) : RULES.recruitVet;
    const level = origin === 'vet' ? RULES.vetLevels[nextInt(s.domus.rng, RULES.vetLevels.length)]! + extra : 1 + extra;
    offers.push({
      name,
      classId,
      origin,
      level,
      traits: rollTraits(cat, s, origin),
      hook: pickFrom(s, cat.recruits.hooks[classId] ?? []) ?? '',
      price: Math.round(((base + extra * RULES.recruitPerLevel) * (1 - discount)) / 10) * 10,
      ...(origin === 'auctoratus' ? { upkeep: RULES.auctoratusUpkeep } : {}),
    });
  }
  il.recruits = offers;
  return [{ type: 'RecruitsArrived', payload: { count: offers.length, discount } }];
}

/** Why a recruit cannot be hired now, or undefined. */
export function hireProblem(game: GameState, offer: RecruitOffer | undefined): string | undefined {
  if (!offer) return 'No such recruit';
  if (livingClients(game).length >= RULES.rosterMax) return `The roster is full (${RULES.rosterMax})`;
  if (game.domus.gauges.denars < offer.price) return `Not enough denars: ${offer.price}`;
  if (offer.origin === 'vet' && (game.domus.alliances.cornelia ?? 0) < RULES.vetCorneliaMin) return 'A Vet needs the Cornelia\'s favour';
  return undefined;
}

/** Hires a recruit into the roster. Mutates the clone. */
export function hire(cat: Catalog, s: GameState, index: number): GameEvent[] {
  const il = s.domus.interlude!;
  const offer = il.recruits![index]!;
  il.recruits!.splice(index, 1);
  if (!il.recruits!.length) delete il.recruits;
  s.domus.gauges.denars -= offer.price;
  const origin: Character['origin'] = offer.origin === 'nexus' ? 'nexus' : offer.origin === 'auctoratus' ? 'auctoratus' : 'vet';
  const ch = addClient(cat, s, { name: offer.name, classId: offer.classId, level: offer.level, traits: offer.traits, origin, hook: offer.hook })!;
  const g = s.domus.gauges;
  // Vets come with the Cornelia's paperwork: someone notices (§6.9).
  if (offer.origin === 'vet') g.invidia = Math.min(100, g.invidia + RULES.vetInvidia);
  // Debtor (§6.9): the house takes on the debt, and the client is grateful.
  if (ch.traits.includes('debtor')) g.fides = Math.min(100, g.fides + RULES.traitDebtorFides);
  return [{ type: 'ClientHired', payload: { characterId: ch.id, classId: ch.classId, origin, price: offer.price } }];
}

/** Hold audience (L11): the next scene someone wants to play, weighted, once-only respected. Mutates the clone. */
export function drawScene(cat: Catalog, s: GameState): GameEvent[] {
  const il = s.domus.interlude;
  if (!il) return [];
  const pending = il.events ?? [];
  const deck = Object.values(cat.events).filter((e) => e.scope === 'scene' && !pending.includes(e.id) && eventAvailable(s, e));
  const total = deck.reduce((n, e) => n + e.weight, 0);
  if (total <= 0) return [{ type: 'NoAudience', payload: {} }];
  let roll = nextFloat(s.domus.rng) * total;
  const card = deck.find((e) => (roll -= e.weight) < 0) ?? deck[deck.length - 1]!;
  il.events = [...pending, card.id];
  return [{ type: 'AudienceGranted', payload: { eventId: card.id, speaker: card.speaker } }];
}

/** What the household costs at the Kalends on top of interest: Auctorati wages and Debtor interest (§6.9). */
export function householdUpkeep(game: GameState): number {
  // Campaign L12: Aurum implants cost their upkeep too (§6.5).
  return aurumUpkeep(game) + livingClients(game).reduce(
    (n, c) => n + (c.origin === 'auctoratus' ? RULES.auctoratusUpkeep : 0) + (c.traits.includes('debtor') ? RULES.traitDebtorInterest : 0),
    0,
  );
}

/** At the Kalends, paid or missed: Gamblers lose at the tables, Auctorati walk out under Fides 30 (§6.9). Mutates the clone. */
export function settleHousehold(s: GameState): GameEvent[] {
  const out: GameEvent[] = [];
  const g = s.domus.gauges;
  for (const c of livingClients(s)) {
    if (c.traits.includes('gambler') && g.denars > 0) {
      const lost = Math.min(g.denars, RULES.traitGamblerLoss);
      g.denars -= lost;
      out.push({ type: 'GamblerLost', payload: { characterId: c.id, denars: lost } });
    }
  }
  if (g.fides < RULES.auctoratusLeaveFides) {
    for (const c of livingClients(s)) {
      if (c.origin !== 'auctoratus') continue;
      c.status = 'gone';
      out.push({ type: 'ClientLeft', payload: { characterId: c.id, reason: 'fides' } });
    }
  }
  return out;
}
