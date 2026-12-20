/**
 * Game-level helpers: a fresh house and derived values over Character.
 * Pure functions of (catalog, input); no browser, no storage.
 */
import type { Character, GameState, NewGameDef } from './meta';
import { RULES } from './rules';
import type { Catalog } from './types';

export function newGame(cat: Catalog, def: NewGameDef, seed: number): GameState {
  const roster: Character[] = def.roster.map((c) => {
    const cls = cat.classes[c.classId];
    if (!cls) throw new Error(`newGame: unknown class ${c.classId} for ${c.id}`);
    return {
      id: c.id,
      name: c.name,
      classId: c.classId,
      level: 1,
      xp: 0,
      stats: { ...cls.stats },
      traits: [...(c.traits ?? [])],
      scars: [],
      baseDeck: [...cls.starterDeck],
      status: 'active',
      origin: c.origin,
      stressCarry: 0,
      afflictions: [],
      ...(c.hook ? { hook: c.hook } : {}),
    };
  });
  return {
    version: 1,
    seed,
    profile: {
      collection: {},
      memoria: 0,
      flags: {},
      lifetime: { munera: 0, deaths: 0, munusZeroAttempts: 0 },
    },
    domus: {
      lustrum: 0,
      gauges: { ...def.gauges },
      debt: def.debt.map((d) => ({ ...d, missed: 0 })),
      roster,
      components: 0,
      prototypes: [],
      flags: {},
      seenEvents: [],
      cursus: { munus: 0, missedInARow: 0 },
      clocks: Object.values(cat.clocks).map((c) => ({ id: c.id, segments: c.segments, filled: 0, kind: c.kind })),
      alliances: {},
      comitia: {},
      rng: { seed: (seed ^ 0x5bd1e995) >>> 0, cursor: 0 },
    },
  };
}

/** Max HP outside combat: class base (+6 at levels 2, 3, 5 — GDD §6.3), less Cold Lungs (§6.6). */
export function characterMaxHp(cat: Catalog, ch: Character): number {
  const base = cat.classes[ch.classId]?.hp ?? 0;
  const bonus = [2, 3, 5].filter((l) => ch.level >= l).length * 6;
  const scars = ch.scars.includes('cold-lungs') ? RULES.scarColdLungsMaxHp : 0;
  // Subdermal Lorica (§6.5, L12).
  const chrome = (ch.implants ?? []).reduce((n, f) => n + (cat.implants[f.id]?.maxHp ?? 0), 0);
  return Math.max(1, base + bonus - scars + chrome);
}

/** Interest due at the next Kalends (§9.2), rounded per line. */
export function kalendsDue(game: GameState): number {
  return game.domus.debt.reduce((n, d) => n + Math.round(d.principal * d.rate), 0);
}

export function totalDebt(game: GameState): number {
  return game.domus.debt.reduce((n, d) => n + d.principal, 0);
}
