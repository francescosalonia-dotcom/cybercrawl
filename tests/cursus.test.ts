import { loadNewGame } from '@aes/content';
import { CLOCK, fromSave, newGame, reduceGame, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** Close a run in its debrief with the given outcome; `munusId` may be swapped for a non-tutorial copy. */
function closed(g0: GameState, outcome: 'success' | 'failed', cat = catalog): GameState {
  let g = reduceGame(cat, g0, { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  g = reduceGame(cat, g, { type: 'setOut' }).state;
  const s = structuredClone(g);
  s.run!.phase = { kind: 'debrief', outcome };
  return reduceGame(cat, s, { type: 'closeRun' }).state;
}

const exactores = (g: GameState) => g.domus.clocks.find((c) => c.id === CLOCK.exactores)!;

describe('Cursus (campaign L0)', () => {
  it('a new house starts the cycle: Lustrum 0, no munera closed, world clocks empty, no alliances', () => {
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    expect(g.domus.cursus).toEqual({ munus: 0, missedInARow: 0 });
    expect(g.domus.clocks.map((c) => [c.id, c.segments, c.filled])).toEqual([
      ['exactores-arrive', 6, 0],
      ['collegia-uprising', 6, 0],
      ['fathers-ledger', 6, 0],
      ['praetorian-purge', 8, 0],
      ['numinet-eclipse', 8, 0],
    ]);
    expect(g.domus.alliances).toEqual({});
    expect(g.domus.comitia).toEqual({});
  });

  it('§9.2, §8.4: a missed Kalends counts in a row and moves Exactores; paying resets the row, not the clock', () => {
    let g = closed(newGame(catalog, loadNewGame(catalog), 2111), 'failed');
    let r = ok(g, { type: 'missKalends' });
    expect(r.state.domus.cursus.missedInARow).toBe(1);
    expect(exactores(r.state).filled).toBe(1);
    expect(r.events).toContainEqual({ type: 'ClockAdvanced', payload: { clockId: CLOCK.exactores, from: 0, to: 1, segments: 6 } });
    g = ok(r.state, { type: 'endInterlude' }).state;
    g = closed(g, 'failed');
    g = ok(g, { type: 'missKalends' }).state;
    expect(g.domus.cursus.missedInARow).toBe(2);
    g = ok(g, { type: 'endInterlude' }).state;
    g = closed(g, 'success');
    r = ok(g, { type: 'payKalends' });
    expect(r.state.domus.cursus.missedInARow).toBe(0);
    expect(exactores(r.state).filled).toBe(2);
  });

  it('a full clock says so once and never overflows', () => {
    let g = newGame(catalog, loadNewGame(catalog), 1);
    g = structuredClone(g);
    exactores(g).filled = 5;
    g = closed(g, 'failed');
    const r = ok(g, { type: 'missKalends' });
    expect(exactores(r.state).filled).toBe(6);
    expect(r.events.filter((e) => e.type === 'ClockFilled')).toHaveLength(1);
  });

  it('munera of a Lustrum are counted, the Munus Zero is not', () => {
    const zero = closed(newGame(catalog, loadNewGame(catalog), 3), 'success');
    expect(zero.domus.cursus.munus).toBe(0);
    // A non-tutorial copy of the same map stands in for a Lustrum contract until L2 brings real ones.
    const cat = structuredClone(catalog);
    cat.munera['munus-zero'] = { ...cat.munera['munus-zero']!, kind: 'raid' };
    const lustrum = structuredClone(newGame(catalog, loadNewGame(catalog), 3));
    lustrum.domus.lustrum = 1;
    expect(closed(lustrum, 'failed', cat).domus.cursus.munus).toBe(1);
  });

  it('save 3 → 4 (Cursus D11): adds the cycle, clocks from missed Kalends, and moves a finished Munus Zero to Lustrum I', () => {
    const g = newGame(catalog, loadNewGame(catalog), 9) as unknown as Record<string, unknown>;
    const v3 = structuredClone(g) as Record<string, any>;
    for (const k of ['cursus', 'clocks', 'alliances', 'comitia']) delete v3.domus[k];
    v3.domus.debt[0].missed = 2;
    v3.profile.flags.munusZeroDone = true;
    const m = fromSave({ version: 3, savedAt: 'x', game: v3 });
    expect(m.domus.lustrum).toBe(1);
    expect(m.domus.cursus).toEqual({ munus: 0, missedInARow: 2 });
    expect(m.domus.clocks.find((c) => c.id === CLOCK.exactores)!.filled).toBe(2);
    expect(m.domus.clocks.map((c) => c.id)).toEqual(Object.keys(catalog.clocks));
    expect(m.domus.alliances).toEqual({});
    // A house still inside the Munus Zero stays there.
    const mid = structuredClone(g) as Record<string, any>;
    for (const k of ['cursus', 'clocks', 'alliances', 'comitia']) delete mid.domus[k];
    expect(fromSave({ version: 3, savedAt: 'x', game: mid }).domus.lustrum).toBe(0);
  });
});
