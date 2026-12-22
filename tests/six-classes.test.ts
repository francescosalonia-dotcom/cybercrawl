import { loadNewGame } from '@aes/content';
import { drawOffer, newGame, reduceGame, type ClassId, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

/** A Lustrum I house whose three starting clients are `party`, on the map of a generated munus. */
function house(party: ClassId[]): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  g.domus.roster.forEach((c, i) => {
    const cls = party[i]!;
    Object.assign(c, { classId: cls, stats: { ...catalog.classes[cls]!.stats }, baseDeck: [...catalog.classes[cls]!.starterDeck] });
  });
  const r = reduceGame(catalog, g, { type: 'startRun', munusId: 'ostia-data-run', seed: 11 });
  return structuredClone(r.state);
}

describe('six classes (campaign L21)', () => {
  it('every class has 16 cards, a starter deck of its own Core cards and two talents per level', () => {
    for (const cls of Object.values(catalog.classes)) {
      const own = Object.values(catalog.cards).filter((c) => c.classId === cls.id && !c.baseId);
      if (['mimus', 'faber', 'speculator'].includes(cls.id)) expect(own.length).toBe(16);
      for (const id of cls.starterDeck) expect(catalog.cards[id]?.classId).toBe(cls.id);
      const talents = Object.values(catalog.talents).filter((t) => t.classId === cls.id);
      expect(talents.filter((t) => t.level === 2).length).toBe(2);
      expect(talents.filter((t) => t.level === 4).length).toBe(2);
      expect(talents.filter((t) => t.level === 6).length).toBe(2);
    }
  });

  it('Prototype offers spread across the classes of the living crew, new classes included', () => {
    const s = house(['mimus', 'faber', 'speculator']);
    for (let i = 0; i < 20; i++) {
      const rng = { seed: 300 + i, cursor: 0 };
      const offer = drawOffer(catalog, s, s.run!, rng);
      expect(offer.length).toBe(3);
      expect(new Set(offer.map((id) => catalog.cards[id]!.classId))).toEqual(new Set(['mimus', 'faber', 'speculator']));
    }
  });
});
