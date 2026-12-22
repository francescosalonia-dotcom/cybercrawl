import { loadNewGame } from '@aes/content';
import { SAVE_VERSION, characterMaxHp, fromSave, kalendsDue, newGame, toSave, totalDebt } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const def = loadNewGame(catalog);

describe('new game (Munus Zero plan S0)', () => {
  const g = newGame(catalog, def, 2111);

  it('starts the house with the GDD §9.1 gauges and the §9.2 debt', () => {
    expect(g.domus.gauges).toEqual({ denars: 800, fides: 50, mens: 60, dignitas: 20, invidia: 20 });
    expect(totalDebt(g)).toBe(30000);
    expect(kalendsDue(g)).toBe(900);
    expect(g.domus.lustrum).toBe(0);
  });

  it('gives each starting client the class stats and an 8-card base kit, 2 copies of each Core', () => {
    expect(g.domus.roster.map((c) => c.name)).toEqual(['Varro Nine', 'Iunia Vex', 'Aemilia Thread']);
    for (const c of g.domus.roster) {
      expect(c.stats).toEqual(catalog.classes[c.classId]!.stats);
      expect(c.baseDeck).toHaveLength(8);
      const counts = new Map<string, number>();
      for (const id of c.baseDeck) counts.set(id, (counts.get(id) ?? 0) + 1);
      expect([...counts.values()]).toEqual([2, 2, 2, 2]);
      for (const id of counts.keys()) expect(catalog.cards[id]!.source).toBe('core');
      expect(characterMaxHp(catalog, c)).toBe(catalog.classes[c.classId]!.hp);
    }
  });

  it('is plain JSON and deterministic for a seed', () => {
    expect(JSON.parse(JSON.stringify(g))).toEqual(g);
    expect(newGame(catalog, def, 2111)).toEqual(g);
    expect(newGame(catalog, def, 7).domus.rng).not.toEqual(g.domus.rng);
  });
});

describe('save file', () => {
  const g = newGame(catalog, def, 42);

  it('round-trips through JSON unchanged', () => {
    const file = JSON.parse(JSON.stringify(toSave(g, '2026-12-20T12:00:00Z')));
    expect(file.version).toBe(SAVE_VERSION);
    expect(fromSave(file)).toEqual(g);
  });

  it('runs the migration chain in order', () => {
    const old = { version: 1, savedAt: 'x', game: { ...g, legacy: 1 } };
    const migrated = fromSave(old, { 1: (s) => ({ ...s, step1: true }), 2: (s) => ({ ...s, step2: true }) }, 3) as unknown as Record<string, unknown>;
    expect(migrated.step1).toBe(true);
    expect(migrated.step2).toBe(true);
  });

  it('refuses saves from the future, without a migration, or damaged', () => {
    expect(() => fromSave({ version: SAVE_VERSION + 1, savedAt: 'x', game: g })).toThrow(/newer/);
    expect(() => fromSave({ version: 0, savedAt: 'x', game: g }, {}, 1)).toThrow(/No migration/);
    expect(() => fromSave({ version: SAVE_VERSION, savedAt: 'x', game: { profile: {} } })).toThrow(/damaged/);
    expect(() => fromSave('nope')).toThrow();
  });
});
