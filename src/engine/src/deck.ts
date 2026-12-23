/**
 * Deck rules of the run (DECISIONS E, plan §4.4, decisions D2–D3). Pure checks: each returns
 * undefined when the move is legal, otherwise the reason in English for the UI.
 */
import type { Character, GameState, RunMember } from './meta';
import { RULES } from './rules';
import type { CardDef, Catalog, ClassId, Id } from './types';

function copies(deck: Id[], id: Id): number {
  return deck.filter((d) => d === id).length;
}

/** Distinct Core cards of a class (from its starter deck). */
export function coreCards(cat: Catalog, classId: string): Id[] {
  return [...new Set(cat.classes[classId]?.starterDeck ?? [])].filter((id) => cat.cards[id]?.source === 'core');
}

/** Which classes may hold a card ('neutral' = anyone). */
export function fitsClass(cat: Catalog, cardId: Id, classId: string): boolean {
  const def = cat.cards[cardId];
  return !!def && (def.pact ? def.pact.includes(classId as ClassId) : def.classId === classId || def.classId === 'neutral') && def.type !== 'glitch' && def.source !== 'system';
}

/** Loadout slots a client has earned (GDD §6.3, Honores M3): extra advanced cards on top of the base kit. */
export function loadoutSlots(ch: Pick<Character, 'level'>): number {
  return RULES.loadoutSlotLevels.filter((l) => ch.level >= l).length;
}

/** Cards of the base kit proper: positions from here on are loadout slots. */
export function kitBaseSize(cat: Catalog, ch: Pick<Character, 'classId'>): number {
  return cat.classes[ch.classId]?.starterDeck.length ?? RULES.deckMin;
}

/** Run-start kit: card `cardId` at `index` of the character's base kit. */
export function kitSwapProblem(cat: Catalog, game: GameState, ch: Character, index: number, cardId: Id | null): string | undefined {
  const base = kitBaseSize(cat, ch);
  const slots = loadoutSlots(ch);
  // The first free loadout slot sits right after the last card.
  if (index < 0 || index > ch.baseDeck.length || index >= base + slots) return 'No such slot';
  if (cardId === null) return index >= base && index < ch.baseDeck.length ? undefined : 'Only a loadout slot can be emptied';
  if (!fitsClass(cat, cardId, ch.classId)) return 'Wrong class for that card';
  const next = ch.baseDeck.slice();
  next[index] = cardId;
  const def = cat.cards[cardId]!;
  if (index >= base && def.source === 'core') return 'A loadout slot takes an advanced card';
  if (def.source !== 'core') {
    const owned = game.profile.collection[cardId] ?? 0;
    if (owned < copies(next, cardId)) return owned ? `You own ${owned} ${owned === 1 ? 'copy' : 'copies'}` : 'Not in the collection';
  }
  if (copies(next, cardId) > RULES.maxCopies) return `At most ${RULES.maxCopies} copies`;
  const advanced = next.filter((id) => cat.cards[id]?.source !== 'core').length;
  if (advanced > RULES.maxKitSwaps + slots) return `At most ${RULES.maxKitSwaps + slots} advanced cards at the start`;
  for (const core of coreCards(cat, ch.classId))
    if (!next.includes(core)) return `Keep at least one ${cat.cards[core]?.name ?? core}`;
  return undefined;
}

/** The build this deck has in full (C100): its anchor and at least `RULES.fullBuildCards` more cards of it. */
export function fullBuild(cat: Catalog, deck: readonly Id[]): Id | undefined {
  const cards = deck.map((id) => cat.cards[id]);
  return cards
    .filter((c) => c?.anchor)
    .flatMap((c) => c!.builds ?? [])
    .find((b) => cards.filter((c) => c && !c.anchor && c.builds?.includes(b)).length >= RULES.fullBuildCards);
}

/**
 * Ready-made kit (builds B9): the starter deck with the owned cards of one build in it, as many as the
 * rules allow. The anchor goes in first, then the build's own cards, then the bridges to other builds;
 * they take the seats of spare Core attacks before spare Core skills, and any free loadout slot.
 */
export function kitForBuild(cat: Catalog, game: GameState, ch: Character, buildId: Id): Id[] {
  let deck = [...(cat.classes[ch.classId]?.starterDeck ?? ch.baseDeck)];
  const owned = Object.keys(game.profile.collection)
    .map((id) => cat.cards[id])
    .filter((c): c is CardDef => !!c && c.classId === ch.classId && !!c.builds?.includes(buildId))
    .sort((a, b) => Number(!!b.anchor) - Number(!!a.anchor) || (a.builds?.length ?? 0) - (b.builds?.length ?? 0) || (a.id < b.id ? -1 : 1));
  for (const card of owned) {
    // A second copy of a build card is worth less than another card of the build, and a second anchor nothing.
    if (card.anchor && deck.some((id) => cat.cards[id]?.anchor)) continue;
    const spare = deck
      .map((id, i) => ({ i, id }))
      .filter((x) => cat.cards[x.id]?.source === 'core' && copies(deck, x.id) > 1)
      .sort((a, b) => Number(cat.cards[b.id]!.type === 'attack') - Number(cat.cards[a.id]!.type === 'attack') || b.i - a.i);
    for (const index of [...spare.map((x) => x.i), deck.length]) {
      if (kitSwapProblem(cat, game, { ...ch, baseDeck: deck }, index, card.id)) continue;
      deck = [...deck.slice(0, index), card.id, ...deck.slice(index + 1)];
      break;
    }
  }
  return deck;
}

/** In-run gain: add or replace (Cores can all go, D2). */
export function takeProblem(
  cat: Catalog,
  member: RunMember,
  cardId: Id,
  mode: 'add' | 'replace',
  replaceIndex?: number,
): string | undefined {
  const deck = member.deck.map((c) => c.defId);
  if (mode === 'add') {
    if (deck.length >= RULES.deckMax) return `The deck is full (${RULES.deckMax}): replace a card`;
    if (copies(deck, cardId) + 1 > RULES.maxCopies) return `At most ${RULES.maxCopies} copies`;
    return undefined;
  }
  if (replaceIndex === undefined || replaceIndex < 0 || replaceIndex >= deck.length) return 'Pick the card to replace';
  const next = deck.slice();
  next[replaceIndex] = cardId;
  if (copies(next, cardId) > RULES.maxCopies) return `At most ${RULES.maxCopies} copies`;
  if (next.length < RULES.deckMin) return `At least ${RULES.deckMin} cards`;
  return undefined;
}
