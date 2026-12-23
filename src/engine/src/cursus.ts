/**
 * The Lustrum cycle (GDD §4; campaign plan §3.2, slices L2–L3): contracts on the Tablinum board.
 *
 * The board is derived, not stored (DECISIONS C45): three offers are a pure function of the house's
 * seed, the Lustrum and the munus count, so they stay the same across reloads and need no save field.
 */
import { clone } from './clone';
import { bestAlly } from './alliances';
import { checkCondition } from './events';
import { closedPatrons, favouredPatron } from './thresholds';
import { newGame } from './game';
import { hasImago } from './legacy';
import type { ContractOffer, DamnatioReason, GameState, NewGameDef } from './meta';
import { nextInt, shuffle } from './rng';
import { RULES } from './rules';
import type { Catalog, Faction, Id } from './types';

/** Munera per Lustrum (GDD §4); the last one is the Lustrum's Target (L3, L16). */
export const MUNERA_PER_LUSTRUM = RULES.muneraPerLustrum;

function mix(a: number, b: number): number {
  let h = 0x811c9dc5;
  for (const n of [a >>> 0, b >>> 0])
    for (let i = 0; i < 4; i++) {
      h ^= (n >>> (i * 8)) & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  return h >>> 0;
}

/** True while the house waits in the Domus for its next contract. */
export function awaitingContract(game: GameState): boolean {
  const d = game.domus;
  return d.lustrum > 0 && !game.run && !d.interlude && !d.cursus.comitiaDue && !d.scene && !d.cursus.finished && d.cursus.munus < MUNERA_PER_LUSTRUM;
}

/** The three contracts on the board now (empty when the house is not choosing one). */
export function contractOffers(cat: Catalog, game: GameState): ContractOffer[] {
  if (!awaitingContract(game)) return [];
  const d = game.domus;
  // The fourth munus of a Lustrum is its Target (L3; the real boss arrives in L16): only boss contracts then.
  const lastOne = d.cursus.munus === MUNERA_PER_LUSTRUM - 1;
  // Honores M2: in Lustrum III it is the munus of the road chosen at Comitia III.
  const finalMunus = lastOne && d.path ? cat.endings[d.path]?.finalMunus : undefined;
  // §9.1 (L14): at a Dignitas extreme the other side's patrons shut their doors; the near side pays more.
  const closed = closedPatrons(game);
  const favoured = favouredPatron(game);
  const patronsOf = (m: (typeof cat.munera)[string]): Faction[] => ((m.patrons?.length ? m.patrons : ['collegia']) as Faction[]).filter((p) => !closed.includes(p));
  const templates = Object.values(cat.munera).filter(
    (m) =>
      m.kind !== 'tutorial' &&
      (finalMunus ? m.id === finalMunus : m.kind !== 'final' && (m.kind === 'boss') === lastOne) &&
      m.generate &&
      (m.lustra ?? [1]).includes(d.lustrum as 1 | 2 | 3) &&
      (m.conditions ?? []).every((c) => checkCondition(game, c)) &&
      (lastOne || patronsOf(m).length > 0),
  );
  if (!templates.length) return [];
  const rng = { seed: mix(d.rng.seed, d.lustrum * 64 + d.cursus.munus), cursor: 0 };
  const picked = shuffle(rng, templates);
  // Read the Forumnet (L14): one more contract on the next board.
  const extra = d.flags.forumnetTip ? RULES.forumnetExtra : 0;
  const slots = lastOne ? Math.min(templates.length, RULES.contractsOffered) : RULES.contractsOffered + extra;
  // Fewer templates than slots: the same contract may come back from another patron or district.
  while (picked.length < slots) picked.push(templates[nextInt(rng, templates.length)]!);
  const board = picked.slice(0, slots);
  // Honores M1: the force the house stands best with always has work for it, if its door is open.
  const ally = lastOne ? undefined : bestAlly(game);
  const theirs = ally ? templates.filter((m) => patronsOf(m).includes(ally)) : [];
  if (theirs.length && !board.some((m) => patronsOf(m).includes(ally!))) board[board.length - 1] = theirs[nextInt(rng, theirs.length)]!;
  const seat = ally ? board.findIndex((m) => patronsOf(m).includes(ally)) : -1;
  return board.map((m, i) => {
    const open = i === seat ? [ally!] : patronsOf(m);
    const patrons: Faction[] = open.length ? open : m.patrons?.length ? m.patrons : ['collegia'];
    const districts: Id[] = m.districts?.length ? m.districts : ['subura'];
    const [lo, hi] = m.fee ?? [m.contract.denars, m.contract.denars];
    const steps = Math.max(0, Math.floor((hi - lo) / 50));
    const patron = patrons[nextInt(rng, patrons.length)]!;
    const district = districts[nextInt(rng, districts.length)]!;
    const fee = lo + 50 * nextInt(rng, steps + 1);
    // Aedile Imago (C100): every patron pays the house more.
    const raise = (patron === favoured ? RULES.favourFeePct : 0) + (hasImago(game, 'aedile') ? RULES.aedileFeePct : 0);
    return {
      munusId: m.id,
      patron,
      district,
      denars: raise > 0 ? Math.round((fee * (1 + raise)) / 10) * 10 : fee,
      xp: m.contract.xp,
      risk: m.risk ?? 2,
      seed: nextInt(rng, 0x7fffffff),
    };
  });
}

/** True when the Lustrum's Target is the next contract (the board shows it alone). */
export function lustrumTargetNext(game: GameState): boolean {
  return awaitingContract(game) && game.domus.cursus.munus === MUNERA_PER_LUSTRUM - 1;
}

/**
 * Damnatio Memoriae (GDD §11, §9.2), checked at each Kalends from Lustrum I on: two missed in a row
 * (C76), or Vendetta (Invidia 100) with Fides under 40. The Munus Zero never ends a house (C48).
 */
export function damnatioReason(game: GameState): DamnatioReason | undefined {
  const d = game.domus;
  if (d.lustrum < 1) return undefined;
  // Only the Kalends just missed can end the house: a save from the three-Kalends rule may stand at two.
  if (d.interlude?.kalends === 'missed' && d.cursus.missedInARow >= RULES.damnatioMissed) return 'kalends';
  if (d.gauges.invidia >= RULES.damnatioInvidia && d.gauges.fides < RULES.damnatioFides) return 'vendetta';
  return undefined;
}

/** Share of the opening debt written off for the next house (C76): grows with each fall, up to a cap. */
export function rebuildDebtCut(game: GameState): number {
  return RULES.rebuildDebtCut * Math.min(RULES.rebuildDebtCutMax, game.profile.lifetime.damnatio ?? 0);
}

/**
 * A new house after a Damnatio (D2): the profile survives (collection, Memoria, flags, lifetime
 * counts), house, clients, debt and gauges start again at Lustrum I; the Munus Zero is not replayed.
 */
export function rebuildHouse(cat: Catalog, def: NewGameDef, fallen: GameState, seed: number): GameState {
  const g = newGame(cat, def, seed);
  g.profile = clone(fallen.profile);
  g.profile.lifetime.houses = (g.profile.lifetime.houses ?? 1) + 1;
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  const cut = rebuildDebtCut(fallen);
  for (const l of g.domus.debt) l.principal = Math.round((l.principal * (1 - cut)) / 100) * 100;
  return g;
}
