/** Honores M12 (C89): what a bot after an ending wants, read from the ending's own requirements. */
import { describe, expect, it } from 'vitest';
import { goalForce, leans } from '../src/sim/src/goals';
import { catalog } from './support';

describe('sim:endings goals', () => {
  it('reads the force and the direction of every requirement', () => {
    expect(['consul', 'tabulae-novae', 'imperator', 'apotheosis'].map((g) => goalForce(catalog, g))).toEqual(['curia', 'collegia', 'legio', 'augurum']);
    expect(leans(catalog, 'tabulae-novae', [{ op: 'gauge', gauge: 'dignitas', delta: -12 }, { op: 'gauge', gauge: 'fides', delta: 5 }])).toBe(17);
    expect(leans(catalog, 'consul', [{ op: 'gauge', gauge: 'dignitas', delta: -12 }])).toBe(-12);
    expect(leans(catalog, 'consul', [], ['comitia2-law'])).toBe(100);
    expect(leans(catalog, 'apotheosis', [{ op: 'flag', key: 'numen_pact', value: true }])).toBe(100);
    expect(leans(catalog, 'exile', [{ op: 'gauge', gauge: 'fides', delta: 5 }])).toBe(0);
  });
  it('every story flag an ending needs can be won in a scene or an Opus', () => {
    const given = JSON.stringify([catalog.scenes, catalog.opera]);
    for (const key of ['ledgers_found', 'numen_pact', 'lares_truth', 'amnesty']) expect(given, key).toContain(`"key":"${key}"`);
  });
});
