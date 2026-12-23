/** Honores M5 (C82), M10 (C87): the contracts of Lustrum II, their events and Curio. */
import { loadNewGame } from '@aes/content';
import { contractOffers, enemyScale, newGame, reduceGame, RULES, type Faction, type GameState } from '@aes/engine';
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
  it('every force has at least one contract', () => {
    for (const l of [2] as const) for (const f of FORCES) expect(templates(l).filter((m) => m.patrons?.includes(f)).length, `${f} in Lustrum ${l}`).toBeGreaterThan(0);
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

describe('Contracts of Lustrum III (Honores M10)', () => {
  it('every force, the Cults too, has a contract, and the board only visits the Tiber, the Catacombs and the Hills', () => {
    expect(templates(3)).toHaveLength(5);
    for (const f of [...FORCES, 'cults'] as Faction[]) expect(templates(3).some((m) => m.patrons?.includes(f)), f).toBe(true);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++)
      for (const o of contractOffers(catalog, house(3, seed))) {
        seen.add(o.district);
        expect(templates(2).some((m) => m.id === o.munusId)).toBe(false);
      }
    expect([...seen].sort()).toEqual(['catacombe', 'colli', 'tevere']);
  });

  it('their own enemies, at the weight of tier 3, and every new event and Curio on some map', () => {
    const seen = new Set<string>();
    for (const m of templates(3)) {
      expect(enemyScale(house(3), m), m.id).toBeCloseTo(RULES.enemyScaleByTier[3] ?? 1);
      for (const e of [...m.generate!.pools.flatMap((p) => [...p.encounters, ...p.elites]), m.generate!.target.encounter]) expect(e).toMatch(/^(c[123]|ce)-/);
      for (const e of [...m.generate!.events, ...(m.generate!.curios ?? [])]) seen.add(e);
    }
    for (const id of ['black-water', 'server-barge', 'fishing-boy', 'bridge-tax', 'singing-cable', 'bone-seller', 'wax-faces', 'free-clinic', 'name-on-niche', 'last-lamp', 'drowned-shrine', 'cable-loom', 'engram-drawer', 'ferrymans-chest'])
      expect(seen, id).toContain(id);
  });

  it('a Devout client refuses the Cults', () => {
    const g = house(3);
    const at = contractOffers(catalog, g).findIndex((o) => o.patron === 'cults');
    if (at < 0) {
      // Look for a board where the Cults pay.
      const seed = Array.from({ length: 60 }, (_, i) => i + 1).find((s) => contractOffers(catalog, house(3, s)).some((o) => o.patron === 'cults'))!;
      return check(house(3, seed));
    }
    return check(g);
    function check(h: GameState) {
      h.domus.roster[0]!.traits.push('devout');
      const signed = reduceGame(catalog, h, { type: 'signContract', index: contractOffers(catalog, h).findIndex((o) => o.patron === 'cults') }).state;
      const r = reduceGame(catalog, signed, { type: 'pickParty', characterIds: h.domus.roster.slice(0, 3).map((c) => c.id) });
      expect(String(r.events[0]!.payload.reason)).toMatch(/will not work for the Cults/);
    }
  });
});
