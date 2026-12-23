import { loadNewGame } from '@aes/content';
import { contractOffers, damnatioReason, lustrumTargetNext, newGame, rebuildHouse, reduceGame, RULES, totalDebt, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** These tests are about the Kalends, not Domus cards: drop the cards drawn for the Interlude (campaign L10). */
function quiet(g: GameState): GameState {
  if (g.domus.interlude?.events) delete g.domus.interlude.events;
  return g;
}

function lustrumHouse(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.profile.lifetime.munusZeroAttempts = 1;
  g.domus.lustrum = 1;
  return g;
}

/** Sign the first contract on the board and close it at once with `outcome` (into the Interlude). */
function playContract(g0: GameState, outcome: 'success' | 'failed'): GameState {
  let g = ok(g0, { type: 'signContract', index: 0 }).state;
  const s = structuredClone(g);
  s.run!.phase = { kind: 'debrief', outcome };
  if (outcome === 'failed') for (const m of s.run!.party) m.dead = true;
  g = quiet(ok(s, { type: "closeRun" }).state);
  return g;
}

/** Honores M6: take the first choice of a story scene, if one waits. */
const answer = (g: GameState): GameState => {
  const def = g.domus.scene ? catalog.scenes[g.domus.scene] : undefined;
  return def ? ok(g, { type: 'chooseScene', choice: def.choices[0]!.id }).state : g;
};

describe('Lustrum cycle (campaign L3)', () => {
  it('C76: two Kalends missed in a row end the house; every action is then refused', () => {
    let g = lustrumHouse();
    g = playContract(g, 'success');
    g = ok(g, { type: 'missKalends' }).state;
    expect(g.domus.cursus.ended).toBeUndefined();
    g = ok(g, { type: 'endInterlude' }).state;
    g = playContract(g, 'success');
    const r = ok(g, { type: 'missKalends' });
    expect(r.state.domus.cursus.ended).toEqual({ reason: 'kalends', lustrum: 1, munus: 2 });
    expect(r.events.some((e) => e.type === 'DamnatioMemoriae')).toBe(true);
    expect(r.state.profile.lifetime.damnatio).toBe(1);
    expect(act(r.state, { type: 'endInterlude' }).events[0]?.type).toBe('ActionRejected');
  });

  it('one missed and one paid do not: the row starts again', () => {
    let g = lustrumHouse();
    g.domus.gauges.denars = 50_000;
    for (const pay of [false, true, false, true, false]) {
      g = playContract(g, 'success');
      g = ok(g, { type: pay ? 'payKalends' : 'missKalends' }).state;
      expect(g.domus.cursus.ended).toBeUndefined();
      g = ok(g, { type: 'endInterlude' }).state;
      // L16: crossing into Lustrum II the Comitia sits first.
      if (g.domus.cursus.comitiaDue) g = ok(g, { type: 'chooseScene', choice: 'flavia' }).state;
      // Honores M6: the story scene after the second munus, and the ones of Lustrum II.
      g = answer(g);
    }
    expect(g.domus.cursus.missedInARow).toBe(1);
  });

  it('C76: a save from the three-Kalends rule, already at two, only falls if it misses the next', () => {
    const g = lustrumHouse();
    g.domus.cursus.missedInARow = 2;
    g.domus.gauges.denars = 50_000;
    const il = playContract(g, 'success');
    expect(damnatioReason(il)).toBeUndefined();
    const paid = ok(il, { type: 'payKalends' }).state;
    expect(paid.domus.cursus.ended).toBeUndefined();
    expect(paid.domus.cursus.missedInARow).toBe(0);
    expect(ok(il, { type: 'missKalends' }).state.domus.cursus.ended?.reason).toBe('kalends');
  });

  it('C76: Kalends missed in the Munus Zero do not count once Lustrum I begins', () => {
    const g = newGame(catalog, loadNewGame(catalog), 3);
    g.domus.cursus.missedInARow = 2;
    const s = ok(reduceGame(catalog, g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).state, { type: 'setOut' }).state;
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const il = ok(quiet(ok(s, { type: 'closeRun' }).state), { type: 'missKalends' }).state;
    const next = ok(il, { type: 'endInterlude' }).state;
    expect(next.domus.lustrum).toBe(1);
    expect(next.domus.cursus.missedInARow).toBe(0);
  });

  it('C76: each fallen house opens the next debt 10% lower, 30% at most', () => {
    const def = loadNewGame(catalog);
    const opening = def.debt.reduce((n, l) => n + l.principal, 0);
    for (const [falls, share] of [[1, 0.9], [2, 0.8], [3, 0.7], [7, 0.7]] as const) {
      const fallen = lustrumHouse();
      fallen.profile.lifetime.damnatio = falls;
      expect(totalDebt(rebuildHouse(catalog, def, fallen, 9))).toBe(Math.round(opening * share));
    }
  });

  it('Vendetta: Invidia 100 with Fides under 40 ends the house at the Kalends, also when paid', () => {
    let g = playContract(lustrumHouse(), 'success');
    g = structuredClone(g);
    g.domus.gauges.invidia = 100;
    g.domus.gauges.fides = 39;
    g.domus.gauges.denars = 50_000;
    expect(ok(g, { type: 'payKalends' }).state.domus.cursus.ended?.reason).toBe('vendetta');
    g.domus.gauges.fides = 40;
    expect(ok(g, { type: 'payKalends' }).state.domus.cursus.ended).toBeUndefined();
  });

  it('the Munus Zero never ends a house (C48)', () => {
    let g = newGame(catalog, loadNewGame(catalog), 3);
    g = structuredClone(g);
    g.domus.cursus.missedInARow = 2;
    g = reduceGame(catalog, g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).state;
    g = ok(g, { type: 'setOut' }).state;
    g.run!.phase = { kind: 'debrief', outcome: 'failed' };
    g = quiet(ok(g, { type: "closeRun" }).state);
    expect(ok(g, { type: 'missKalends' }).state.domus.cursus.ended).toBeUndefined();
  });

  it('§6.8: an empty roster gets a Starter Trio on credit, +1,500 debt per client', () => {
    let g = lustrumHouse();
    g = playContract(g, 'failed');
    expect(g.domus.roster.some((c) => c.status === 'active')).toBe(false);
    g = ok(g, { type: 'missKalends' }).state;
    const before = totalDebt(g);
    const r = ok(g, { type: 'endInterlude' });
    const active = r.state.domus.roster.filter((c) => c.status === 'active');
    expect(active.map((c) => c.classId).sort()).toEqual(['augur', 'gladiator', 'medicus']);
    expect(totalDebt(r.state) - before).toBe(3 * RULES.starterTrioDebt);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'StarterTrioSent' }));
    // The trio can sign the next contract.
    expect(contractOffers(catalog, r.state).length).toBeGreaterThan(0);
    expect(() => playContract(r.state, 'success')).not.toThrow();
  });

  it('the fourth munus is the Lustrum Target, then the Lustrum closes and the next begins', () => {
    let g = lustrumHouse();
    g.domus.gauges.denars = 50_000;
    for (let i = 0; i < 3; i++) {
      expect(contractOffers(catalog, g).every((o) => catalog.munera[o.munusId]!.kind !== 'boss')).toBe(true);
      g = playContract(g, 'success');
      g = ok(g, { type: 'payKalends' }).state;
      g = answer(ok(g, { type: 'endInterlude' }).state);
    }
    expect(lustrumTargetNext(g)).toBe(true);
    const offers = contractOffers(catalog, g);
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.every((o) => catalog.munera[o.munusId]!.kind === 'boss')).toBe(true);
    g = playContract(g, 'success');
    g = ok(g, { type: 'payKalends' }).state;
    const r = ok(g, { type: 'endInterlude' });
    expect(r.events.map((e) => e.type)).toEqual(expect.arrayContaining(['LustrumEnded', 'LustrumBegins']));
    expect(r.state.domus.lustrum).toBe(2);
    expect(r.state.domus.cursus.munus).toBe(0);
  });

  it('D2: a new house after a Damnatio keeps the profile and starts at Lustrum I', () => {
    const fallen = lustrumHouse();
    fallen.profile.collection = { 'gladiator.shield-bash': 1 };
    fallen.profile.memoria = 12;
    fallen.domus.cursus.ended = { reason: 'kalends', lustrum: 1, munus: 3 };
    fallen.domus.gauges.denars = 9;
    const g = rebuildHouse(catalog, loadNewGame(catalog), fallen, 77);
    expect(g.profile.collection).toEqual(fallen.profile.collection);
    expect(g.profile.memoria).toBe(12);
    expect(g.profile.lifetime.houses).toBe(2);
    expect(g.domus.lustrum).toBe(1);
    expect(g.domus.cursus).toEqual({ munus: 0, missedInARow: 0 });
    expect(g.domus.gauges.denars).toBe(loadNewGame(catalog).gauges.denars);
    expect(contractOffers(catalog, g)).toHaveLength(3);
  });
});
