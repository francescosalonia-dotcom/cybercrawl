/**
 * Death and legacy (campaign plan L13, GDD §6.7, §8.6): Manes, Engram, Memoria, mourning, Imagines
 * and talents. Pure helpers over clones; randomness on the run's or the house's rng.
 */
import type { Character, GameState, RunMember } from './meta';
import { nextInt } from './rng';
import { RULES } from './rules';
import type { Catalog, GameEvent, Id, RngState } from './types';

export function hasImago(game: GameState, id: Id): boolean {
  return !!game.profile.imagines?.includes(id);
}

/** Houses that came before this one on the profile, whatever ended them (C100). */
export function pastHouses(game: GameState): number {
  return Math.max(0, (game.profile.lifetime.houses ?? 1) - 1);
}

/** Memoria for a closed munus (§8.6): by outcome, plus the levels of the fallen (§6.7). */
export function memoriaFor(outcome: 'success' | 'extracted' | 'failed', boss: boolean, fallenLevels: number[]): number {
  const base = outcome === 'success' ? RULES.memoriaSuccess + (boss ? RULES.memoriaBoss : 0) : outcome === 'extracted' ? RULES.memoriaExtracted : RULES.memoriaFailed;
  return base + fallenLevels.reduce((n, l) => n + l, 0);
}

/**
 * The Engram's card (§6.7): the fallen client's most played card in that munus, preferring cards
 * beyond the Core; ties go to the first in deck order. Deterministic. Undefined if nothing was played.
 */
export function engramCard(cat: Catalog, mem: RunMember): Id | undefined {
  const plays = mem.plays ?? {};
  const order = [...new Set(mem.deck.map((c) => cat.cards[c.defId]?.baseId ?? c.defId))];
  const ranked = order.filter((id) => (plays[id] ?? 0) > 0).sort((a, b) => (plays[b] ?? 0) - (plays[a] ?? 0));
  return ranked.find((id) => cat.cards[id]?.source !== 'core') ?? ranked[0];
}

/** One client dies for good: Manes, Engram, mourning (Memoria is counted by the caller). Mutates the clone. */
export function mourn(cat: Catalog, s: GameState, ch: Character, mem: RunMember, rng: RngState): GameEvent[] {
  const out: GameEvent[] = [];
  const words = cat.lastWords[ch.classId] ?? cat.lastWords.any ?? [''];
  const lastWords = words[nextInt(rng, words.length)] ?? '';
  const cardId = engramCard(cat, mem);
  // Honores M9: the card is what an Engram Shade will play.
  (s.domus.manes ??= []).push({ characterId: ch.id, name: ch.name, classId: ch.classId, level: ch.level, lastWords, lustrum: s.domus.lustrum, ...(cardId ? { cardId } : {}) });
  out.push({ type: 'ManesJoined', payload: { characterId: ch.id, name: ch.name, lastWords } });
  if (cardId && cat.cards[`${cardId}+`]) {
    const trait = ch.traits[0];
    (s.profile.engrams ??= []).push({ characterName: ch.name, classId: ch.classId, cardId, ...(trait ? { trait } : {}) });
    // The Engram (§6.7): the card joins the collection and every copy plays as +, with the Echo flaw.
    s.profile.collection[cardId] = (s.profile.collection[cardId] ?? 0) + 1;
    (s.profile.upgraded ??= {})[cardId] = true;
    out.push({ type: 'EngramForged', payload: { characterId: ch.id, cardId } });
  }
  return out;
}

/** Why a fallen client cannot be raised now (Honores M11, H11), or undefined. */
export function raiseProblem(game: GameState, id: Id | undefined): string | undefined {
  const ch = game.domus.roster.find((c) => c.id === id);
  if (!ch || ch.status !== 'dead') return 'Pick one of the fallen';
  if (ch.raised) return 'Nobody comes back twice';
  if (game.domus.roster.filter((c) => c.status !== 'dead' && c.status !== 'gone').length >= RULES.rosterMax) return 'The house is full';
  return undefined;
}

/** Raise the Dead (H11): the client as they first came, level 1 and Core cards; the Engram stays. Mutates the clone. */
export function raiseDead(cat: Catalog, s: GameState, id: Id): GameEvent[] {
  if (raiseProblem(s, id)) return [];
  const d = s.domus;
  const ch = d.roster.find((c) => c.id === id)!;
  const cls = cat.classes[ch.classId]!;
  Object.assign(ch, { level: 1, xp: 0, stats: { ...cls.stats }, traits: [], scars: [], afflictions: [], stressCarry: 0, baseDeck: [...cls.starterDeck], status: 'active', raised: true });
  delete ch.talents;
  delete ch.implants;
  d.manes = (d.manes ?? []).filter((m) => m.characterId !== id);
  const line = [...d.debt].sort((a, b) => b.principal - a.principal)[0];
  if (line) line.principal += RULES.raiseDebt;
  d.gauges.mens = Math.max(0, d.gauges.mens - RULES.raiseMens);
  return [{ type: 'DeadRaised', payload: { characterId: id, debt: RULES.raiseDebt, mens: RULES.raiseMens } }];
}

/** The dead the Engram Shades wear, the most recent first (Honores M9). */
export function shadesOf(game: GameState): Array<{ name: string; cardId?: Id }> {
  return (game.domus.manes ?? [])
    .slice()
    .reverse()
    .map((m) => {
      const cardId = m.cardId ?? (game.profile.engrams ?? []).find((e) => e.characterName === m.name)?.cardId;
      return { name: m.name.split(' ')[0] ?? m.name, ...(cardId ? { cardId } : {}) };
    });
}

/** Cards with the Echo flaw (§6.7): Engram cards; playing one may add a Glitch. */
export function echoCards(game: GameState): Id[] {
  return [...new Set((game.profile.engrams ?? []).map((e) => e.cardId))];
}

/** Talents a client may pick now: their class's tier at each level reached and not yet chosen. */
export function talentChoices(cat: Catalog, ch: Character): Id[] {
  const have = new Set(ch.talents ?? []);
  const tiers = ([2, 4, 6] as const).filter((l) => ch.level >= l && !Object.values(cat.talents).some((t) => t.classId === ch.classId && t.level === l && have.has(t.id)));
  const tier = tiers[0];
  if (!tier) return [];
  return Object.values(cat.talents)
    .filter((t) => t.classId === ch.classId && t.level === tier)
    .map((t) => t.id);
}

/** Why an Imago cannot be raised now, or undefined. */
export function imagoProblem(cat: Catalog, game: GameState, id: Id): string | undefined {
  const def = cat.imagines[id];
  if (!def) return 'No such Imago';
  if (game.domus.lustrum === 0) return 'The Atrium opens with Lustrum I.';
  if (hasImago(game, id)) return 'That mask already hangs in the Atrium';
  if (def.houses && pastHouses(game) < def.houses) return `Hangs after ${def.houses} past ${def.houses === 1 ? 'house' : 'houses'}`;
  if (game.profile.memoria < def.cost) return `Needs ${def.cost} Memoria`;
  return undefined;
}

/** Lowered interest with the Quaestor Imago (§8.6). */
export function effectiveRate(game: GameState, rate: number): number {
  return hasImago(game, 'quaestor') ? Math.max(0, Math.round((rate - RULES.quaestorRateCut) * 10000) / 10000) : rate;
}
