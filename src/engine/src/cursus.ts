/**
 * The Lustrum cycle (GDD §4; campaign plan §3.2, slices L2–L3): contracts on the Tablinum board.
 *
 * The board is derived, not stored (DECISIONS C45): three offers are a pure function of the house's
 * seed, the Lustrum and the munus count, so they stay the same across reloads and need no save field.
 */
import { checkCondition } from './events';
import type { ContractOffer, GameState } from './meta';
import { nextInt, shuffle } from './rng';
import { RULES } from './rules';
import type { Catalog, Faction, Id } from './types';

/** Munera per Lustrum (GDD §4); the last one is the Lustrum's Target (L3, L16). */
export const MUNERA_PER_LUSTRUM = 4;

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
  return d.lustrum > 0 && !game.run && !d.interlude && d.cursus.munus < MUNERA_PER_LUSTRUM;
}

/** The three contracts on the board now (empty when the house is not choosing one). */
export function contractOffers(cat: Catalog, game: GameState): ContractOffer[] {
  if (!awaitingContract(game)) return [];
  const d = game.domus;
  const templates = Object.values(cat.munera).filter(
    (m) => m.kind !== 'tutorial' && m.generate && (m.lustra ?? [1]).includes(d.lustrum as 1 | 2 | 3) && (m.conditions ?? []).every((c) => checkCondition(game, c)),
  );
  if (!templates.length) return [];
  const rng = { seed: mix(d.rng.seed, d.lustrum * 64 + d.cursus.munus), cursor: 0 };
  const picked = shuffle(rng, templates);
  // Fewer templates than slots: the same contract may come back from another patron or district.
  while (picked.length < RULES.contractsOffered) picked.push(templates[nextInt(rng, templates.length)]!);
  return picked.slice(0, RULES.contractsOffered).map((m) => {
    const patrons: Faction[] = m.patrons?.length ? m.patrons : ['collegia'];
    const districts: Id[] = m.districts?.length ? m.districts : ['subura'];
    const [lo, hi] = m.fee ?? [m.contract.denars, m.contract.denars];
    const steps = Math.max(0, Math.floor((hi - lo) / 50));
    return {
      munusId: m.id,
      patron: patrons[nextInt(rng, patrons.length)]!,
      district: districts[nextInt(rng, districts.length)]!,
      denars: lo + 50 * nextInt(rng, steps + 1),
      xp: m.contract.xp,
      risk: m.risk ?? 2,
      seed: nextInt(rng, 0x7fffffff),
    };
  });
}
