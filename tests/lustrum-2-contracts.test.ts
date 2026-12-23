/** Honores M5 (C82): the contracts of Lustrum II, their events and Curio. */
import { loadNewGame } from '@aes/content';
import { contractOffers, enemyScale, newGame, RULES, type Faction, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const FORCES: Faction[] = ['curia', 'collegia', 'legio', 'augurum', 'cornelia', 'claudia', 'flavia'];
const templates = (lustrum: 1 | 2 | 3) => Object.values(catalog.munera).filter((m) => m.generate && !['tutorial', 'boss', 'final'].includes(m.kind) && (m.lustra ?? [1]).includes(lustrum));
function house(lustrum: 1 | 2 | 3, seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = lustrum;
  return g;
}

describe('Contracts of Lustrum II (Honores M5)', () => {
  it('every force has at least one contract from Lustrum II on', () => {
    for (const l of [2, 3] as const) for (const f of FORCES) expect(templates(l).filter((m) => m.patrons?.includes(f)).length, `${f} in Lustrum ${l}`).toBeGreaterThan(0);
  });

  it('the Lustrum I contracts leave the board of Lustrum II, which only visits Campo Marzio and the Hills', () => {
    const first = new Set(templates(1).map((m) => m.id));
    for (let seed = 1; seed <= 60; seed++) {
      const offers = contractOffers(catalog, house(2, seed));
      expect(offers).toHaveLength(RULES.contractsOffered);
      expect(new Set(offers.map((o) => o.munusId)).size).toBe(3);
      for (const o of offers) {
        expect(first.has(o.munusId)).toBe(false);
        expect(['campo-marzio', 'colli']).toContain(o.district);
      }
    }
  });

  it('tier 2: their enemies carry the weight of the tier in Lustrum II and grow 6% only in Lustrum III', () => {
    expect(templates(2)).toHaveLength(5);
    for (const m of templates(2)) {
      expect(enemyScale(house(2), m), m.id).toBeCloseTo(RULES.enemyScaleByTier[2]!);
      expect(enemyScale(house(3), m), m.id).toBeCloseTo(RULES.enemyScaleByTier[2]! * (1 + RULES.enemyScalePerLustrum));
    }
  });

  it('only their own enemies stand on their maps, and every new event and Curio is on some map', () => {
    const own = /^(p[123]|pe)-/;
    const seen = new Set<string>();
    for (const m of templates(2)) {
      const g = m.generate!;
      for (const p of g.pools) for (const e of [...p.encounters, ...p.elites]) expect(e).toMatch(own);
      expect(g.target.encounter).toMatch(own);
      for (const e of [...g.events, ...(g.curios ?? [])]) seen.add(e);
    }
    for (const id of ['drill-square', 'ballot-seller', 'deserter', 'parade-crowd', 'triumph-arch', 'servants-door', 'dry-nymphaeum', 'notary-cart', 'hunting-party', 'funeral-masks', 'legion-field-chest', 'ballot-machine', 'ancestor-gallery', 'sunken-cellar'])
      expect(seen, id).toContain(id);
  });
});
