/**
 * Deck rules of the run (DECISIONS E, plan §4.4, decisions D2–D3). Pure checks: each returns
 * undefined when the move is legal, otherwise the reason in English for the UI.
 */
import type { Character, GameState, RunMember } from './meta';
import { RULES } from './rules';
import type { Catalog, Id } from './types';

function copies(deck: Id[], id: Id): number {
  return deck.filter((d) => d === id).length;
}

/** Distinct Core cards of a class (from its starter deck). */
export function coreCards(cat: Catalog, classId: string): Id[] {
  return [...new Set(cat.classes[classId]?.starterDeck ?? [])].filter((id) => cat.cards[id]?.source === 'core');
}

/** Which classes may hold a card ('neutral' = anyone). */
function fitsClass(cat: Catalog, cardId: Id, classId: string): boolean {
  const def = cat.cards[cardId];
  return !!def && (def.classId === classId || def.classId === 'neutral') && def.type !== 'glitch' && def.source !== 'system';
}

/** Run-start kit: card `cardId` at `index` of the character's base kit. */
export function kitSwapProblem(cat: Catalog, game: GameState, ch: Character, index: number, cardId: Id): string | undefined {
  if (index < 0 || index >= ch.baseDeck.length) return 'No such slot';
  if (!fitsClass(cat, cardId, ch.classId)) return 'Wrong class for that card';
  const next = ch.baseDeck.slice();
  next[index] = cardId;
  const def = cat.cards[cardId]!;
  if (def.source !== 'core') {
    const owned = game.profile.collection[cardId] ?? 0;
    if (owned < copies(next, cardId)) return owned ? `You own ${owned} ${owned === 1 ? 'copy' : 'copies'}` : 'Not in the collection';
  }
  if (copies(next, cardId) > RULES.maxCopies) return `At most ${RULES.maxCopies} copies`;
  const advanced = next.filter((id) => cat.cards[id]?.source !== 'core').length;
  if (advanced > RULES.maxKitSwaps) return `At most ${RULES.maxKitSwaps} advanced cards at the start`;
  for (const core of coreCards(cat, ch.classId))
    if (!next.includes(core)) return `Keep at least one ${cat.cards[core]?.name ?? core}`;
  return undefined;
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

/** Living party member who would own a card (class match). */
export function ownerOf(cat: Catalog, game: GameState, cardId: Id): RunMember | undefined {
  const run = game.run;
  if (!run) return undefined;
  return run.party.find((m) => {
    if (m.dead) return false;
    const ch = game.domus.roster.find((c) => c.id === m.characterId);
    return !!ch && fitsClass(cat, cardId, ch.classId);
  });
}
