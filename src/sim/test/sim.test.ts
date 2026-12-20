import { buildCatalog, loadEncounter } from '@aes/content';
import { describe, expect, it } from 'vitest';
import { runCombat, simulate } from '../src/runner';

const cat = buildCatalog();

describe('simulation bots', () => {
  it('every bot finishes 100 combats of each encounter without stalling', () => {
    for (const key of ['subura-opening', 'subura-crowd'] as const) {
      const enc = loadEncounter(key, cat);
      for (const bot of ['random', 'greedy', 'heuristic'] as const) {
        const agg = simulate(cat, enc, bot, 100);
        expect(agg.stalled, `${key}/${bot}`).toBe(0);
      }
    }
  });
  it('a replay with the same seeds gives the same report', () => {
    const enc = loadEncounter('subura-crowd', cat);
    expect(runCombat(cat, enc, 'random', 42)).toEqual(runCombat(cat, enc, 'random', 42));
  });
});
