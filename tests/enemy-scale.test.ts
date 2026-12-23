import { loadEncounter, loadNewGame } from '@aes/content';
import { enemyScale, RULES, intentLabel, newGame, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine } from './support';

const house = (lustrum: 1 | 2 | 3): GameState => {
  const g = newGame(catalog, loadNewGame(catalog), 1);
  g.domus.lustrum = lustrum;
  return g;
};

describe('Enemies of a contract replayed in a later Lustrum (Honores M0, Cursus D13)', () => {
  it('+6% per Lustrum above the contract tier; the Munus Zero never scales', () => {
    const job = catalog.munera['street-job']!;
    // Tier 1 weighs 0.95 since the builds (C91).
    const base = RULES.enemyScaleByTier[1]!;
    expect(enemyScale(house(1), job)).toBe(base);
    expect(enemyScale(house(2), job)).toBeCloseTo(1.06 * base);
    expect(enemyScale(house(3), job)).toBeCloseTo(1.12 * base);
    expect(enemyScale(house(3), { ...job, tier: 3 })).toBe(RULES.enemyScaleByTier[3]);
    expect(enemyScale(house(2), catalog.munera['munus-zero']!)).toBe(1);
  });

  it('scales HP, damage and the printed intent alike', () => {
    const enc = loadEncounter('subura-opening', catalog);
    const plain = engine.start(enc).state;
    const hard = engine.start({ ...enc, enemyScale: 1.5 }).state;
    expect(hard.units.enforcer!.hp).toBe(Math.round(plain.units.enforcer!.hp * 1.5));
    expect(intentLabel(catalog, plain, 'enforcer.riot-baton')).toBe('Riot Baton 12');
    expect(intentLabel(catalog, hard, 'enforcer.riot-baton')).toBe('Riot Baton 18');
    // Every damage intent prints its number, so the label can follow the scale.
    for (const i of Object.values(catalog.intents)) {
      const hit = i.effects.find((e) => e.op === 'damage');
      if (hit?.op === 'damage') expect(i.label, i.id).toMatch(new RegExp(`(?<!\\d)${hit.amount}(?!\\d)`));
    }
    // The Cutter's Slash lands for what its label says.
    const hits = (s0: typeof plain) => {
      let s = s0;
      for (let n = 0; n < 12; n++) {
        const r = engine.reduce(s, s.active ? { type: 'endTurn' } : { type: 'advance' });
        const hit = r.events.find((e) => e.type === 'DamageDealt' && e.payload.sourceId === 'cutter');
        if (hit) return Number(hit.payload.amount);
        s = r.state;
      }
      return -1;
    };
    expect(hits(plain)).toBe(6);
    expect(hits(hard)).toBe(9);
  });
});
