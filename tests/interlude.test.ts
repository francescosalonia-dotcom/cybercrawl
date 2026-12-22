import { loadNewGame } from '@aes/content';
import { bandFor, createCombat, kalendsDue, newGame, reduceGame, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { cardInHand, catalog, engine, step } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** Close a successful Munus Zero by hand: two run cards, a new Scar on Varro, Iunia stressed. */
function inInterlude(mod?: (g: GameState) => void): GameState {
  let g = newGame(catalog, loadNewGame(catalog), 2111);
  g = act(g, { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  const s = structuredClone(act(g, { type: 'setOut' }).state);
  const r = s.run!;
  r.denars = 160;
  r.components = 4;
  r.party[0]!.deck.push({ defId: 'gladiator.rusted-trident', origin: 'run' });
  r.party[1]!.deck.push({ defId: 'augur.echo-shard', origin: 'run' });
  r.party[0]!.scars = ['cold-lungs'];
  r.party[1]!.stress = 70;
  r.phase = { kind: 'debrief', outcome: 'success' };
  mod?.(s);
  return ok(s, { type: 'closeRun' }).state;
}

/** Fix a tessera's face (tests choose the band). */
function face(g: GameState, id: string, value: number): GameState {
  const s = structuredClone(g);
  s.domus.interlude!.tesserae.find((t) => t.id === id)!.value = value;
  return s;
}

describe('Interlude (Munus Zero S8)', () => {
  it('closing a munus opens the Interlude: one tessera per client plus the house’s, with qualities', () => {
    const g = inInterlude();
    const ts = g.domus.interlude!.tesserae;
    expect(ts.map((t) => t.ownerId)).toEqual(['varro', 'iunia', 'aemilia', 'domus']);
    expect(ts.map((t) => t.quality)).toEqual(['cracked', 'unstable', 'healthy', 'healthy']);
    expect(ts[0]!.value).toBeLessThanOrEqual(4);
    for (const t of ts) expect(t.value).toBeGreaterThanOrEqual(1);
    expect(g.domus.interlude!.kalends).toBe('due');
    expect(act(g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).events[0]?.payload.reason).toMatch(/Interlude/);
  });

  it('§8.2 bands on every total', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map(bandFor)).toEqual([
      'complication', 'complication', 'complication', 'complication', 'costly', 'costly',
      'success', 'success', 'success', 'exceptional', 'exceptional', 'exceptional',
    ]);
  });

  it('Stabilize: 6+ clean into the collection, 4–5 with a Flaw, ≤3 loses the Component and keeps the Prototype', () => {
    // Varro has Craft 0, so the die alone decides (cracked: capped at 4, so use the house tessera).
    const base = inInterlude();
    const idx = base.domus.prototypes.findIndex((p) => p.cardId === 'augur.echo-shard');
    const use = (v: number) =>
      ok(face(base, 't-domus', v), { type: 'assignTessera', tesseraId: 't-domus', actionId: 'fabrica.stabilize', characterId: 'varro', prototypeIndex: idx }).state;
    const clean = use(6);
    expect(clean.profile.collection['augur.echo-shard']).toBe(1);
    expect(clean.profile.flawed?.['augur.echo-shard']).toBeUndefined();
    expect(clean.domus.prototypes.map((p) => p.cardId)).toEqual(['gladiator.rusted-trident']);
    expect(clean.domus.components).toBe(3);
    const flawed = use(4);
    expect(flawed.profile.collection['augur.echo-shard']).toBe(1);
    expect(flawed.profile.flawed?.['augur.echo-shard']).toBe(1);
    const failed = use(2);
    expect(failed.profile.collection['augur.echo-shard']).toBeUndefined();
    expect(failed.domus.prototypes).toHaveLength(2);
    expect(failed.domus.components).toBe(3);
    // Exceptional (Iunia, Craft 3, rolls 6 → 9): clean and one Component back.
    const ex = ok(face(base, 't-domus', 6), { type: 'assignTessera', tesseraId: 't-domus', actionId: 'fabrica.stabilize', characterId: 'iunia', prototypeIndex: idx });
    expect(ex.state.domus.components).toBe(4);
    expect(ex.events[0]).toMatchObject({ type: 'TesseraResolved', payload: { total: 9, band: 'exceptional' } });
  });

  it('tesserae are spent once; an unstable die is −1; closed and target-less actions are refused', () => {
    const g = face(inInterlude(), 't-iunia', 5); // unstable: 5 + Voice 1 − 1 = 5
    const r = ok(g, { type: 'assignTessera', tesseraId: 't-iunia', actionId: 'tablinum.negotiate' });
    expect(r.events[0]).toMatchObject({ payload: { total: 5, band: 'costly' } });
    expect(act(r.state, { type: 'assignTessera', tesseraId: 't-iunia', actionId: 'tablinum.negotiate' }).events[0]?.payload.reason).toMatch(/spent/);
    expect(act(g, { type: 'assignTessera', tesseraId: 't-aemilia', actionId: 'fabrica.upgrade' }).events[0]?.payload.reason).toMatch(/card to upgrade/);
    expect(act(g, { type: 'assignTessera', tesseraId: 't-aemilia', actionId: 'fabrica.stabilize' }).events[0]?.payload.reason).toMatch(/Prototype/);
    expect(act(g, { type: 'assignTessera', tesseraId: 't-domus', actionId: 'tablinum.negotiate' }).events[0]?.payload.reason).toMatch(/client/);
    const broke = structuredClone(g);
    broke.domus.components = 0;
    expect(act(broke, { type: 'assignTessera', tesseraId: 't-aemilia', actionId: 'fabrica.stabilize', prototypeIndex: 0 }).events[0]?.payload.reason).toMatch(/Components/);
  });

  it('Negotiate: complication Invidia +4, costly defers the Kalends but +0.5%, success −0.5%', () => {
    const g = inInterlude();
    const neg = (v: number) => ok(face(g, 't-domus', v), { type: 'assignTessera', tesseraId: 't-domus', actionId: 'tablinum.negotiate', characterId: 'aemilia' }).state;
    expect(neg(1).domus.gauges.invidia).toBe(24); // 1 + Voice 1 = 2
    const costly = neg(3); // 4
    expect(costly.domus.debt.find((d) => d.creditor === 'flavia')!.rate).toBe(0.035);
    expect(costly.domus.interlude!.deferred).toEqual(['flavia']);
    const paid = ok(costly, { type: 'payKalends' });
    expect(paid.events[0]).toMatchObject({ payload: { amount: 300 + 240 } });
    expect(paid.state.domus.debt.find((d) => d.creditor === 'flavia')!.principal).toBe(12000 + 420);
    expect(neg(5).domus.debt.find((d) => d.creditor === 'flavia')!.rate).toBe(0.025); // 6
  });

  it('Kalends: pay 900, or miss it (interest onto the principal, missed +1); then end the Interlude', () => {
    const g = inInterlude();
    expect(kalendsDue(g)).toBe(900);
    expect(act(g, { type: 'endInterlude' }).events[0]?.payload.reason).toMatch(/Kalends/);
    const paid = ok(g, { type: 'payKalends' }).state;
    expect(paid.domus.gauges.denars).toBe(800 + 400 + 160 - 900);
    const poor = structuredClone(g);
    poor.domus.gauges.denars = 100;
    expect(act(poor, { type: 'payKalends' }).events[0]?.payload.reason).toMatch(/900/);
    const missed = ok(poor, { type: 'missKalends' }).state;
    expect(missed.domus.debt.map((d) => [d.principal, d.missed])).toEqual([
      [12360, 1],
      [10300, 1],
      [8240, 1],
    ]);
    expect(missed.domus.gauges.denars).toBe(100);
  });

  it('endInterlude: unstabilized Prototypes vanish; a completed Munus Zero opens Lustrum I', () => {
    const g = ok(inInterlude(), { type: 'payKalends' }).state;
    const r = ok(g, { type: 'endInterlude' });
    expect(r.state.domus.interlude).toBeUndefined();
    expect(r.state.domus.prototypes).toEqual([]);
    expect(r.events[0]).toMatchObject({ type: 'InterludeEnded', payload: { prototypesLost: ['gladiator.rusted-trident', 'augur.echo-shard'] } });
    expect(r.state.domus.lustrum).toBe(1);
    expect(r.events).toContainEqual({ type: 'LustrumBegins', payload: { lustrum: 1 } });
    // A failed attempt: Interlude too, no Lustrum; the next attempt can start.
    const lost = inInterlude((s) => {
      s.run!.phase = { kind: 'debrief', outcome: 'extracted' };
    });
    const after = ok(ok(lost, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    expect(after.domus.lustrum).toBe(0);
    expect(act(after, { type: 'startRun', munusId: 'munus-zero', seed: 2 }).events[0]?.type).toBe('RunStarted');
  });

  it('a card stabilized with a Flaw gives +1 Strain when played', () => {
    const enc = catalog.encounters['subura-opening']!;
    const withFlaw = (flawed: string[]) => ({ ...enc, allies: enc.allies.map((a) => (a.unitId === 'augur' ? { ...a, flawed } : a)) });
    const strain = (flawed: string[]) => {
      const s = engine.start(withFlaw(flawed)).state;
      const r = step(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'augur.somnus'), targetId: 'enforcer' });
      return r.state.units.augur!.stress - s.units.augur!.stress;
    };
    expect(strain(['augur.somnus'])).toBe(strain([]) + 1);
    expect(createCombat(catalog, withFlaw(['augur.somnus'])).state.units.augur!.flawed).toEqual(['augur.somnus']);
  });
});
