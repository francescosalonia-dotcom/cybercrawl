import { loadNewGame } from '@aes/content';
import { contractOffers, newGame, reduceGame, runPayout, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2], cat = catalog) => reduceGame(cat, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2], cat = catalog) => {
  const r = act(g, a, cat);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** A house past the Munus Zero, waiting for its first contract of Lustrum I. */
function lustrumHouse(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}

describe('Contracts and preparation (campaign L2)', () => {
  it('the board shows three different contracts, the same on every look, fees in 50s inside each range', () => {
    const g = lustrumHouse();
    const offers = contractOffers(catalog, g);
    expect(offers).toHaveLength(RULES.contractsOffered);
    expect(new Set(offers.map((o) => o.munusId)).size).toBe(3);
    expect(contractOffers(catalog, structuredClone(g))).toEqual(offers);
    for (const o of offers) {
      const m = catalog.munera[o.munusId]!;
      expect(o.denars).toBeGreaterThanOrEqual(m.fee![0]);
      expect(o.denars).toBeLessThanOrEqual(m.fee![1]);
      expect(o.denars % 50).toBe(0);
      expect(m.patrons).toContain(o.patron);
      expect(m.districts).toContain(o.district);
    }
    // Another munus of the Lustrum, another board.
    const later = structuredClone(g);
    later.domus.cursus.munus = 1;
    expect(contractOffers(catalog, later)).not.toEqual(offers);
  });

  it('no board in the Munus Zero, during a munus, during the Interlude, or after four munera', () => {
    expect(contractOffers(catalog, newGame(catalog, loadNewGame(catalog), 1))).toEqual([]);
    const g = lustrumHouse();
    expect(contractOffers(catalog, ok(g, { type: 'signContract', index: 0 }).state)).toEqual([]);
    const done = structuredClone(g);
    done.domus.cursus.munus = 4;
    expect(contractOffers(catalog, done)).toEqual([]);
    expect(act(done, { type: 'signContract', index: 0 }).events[0]?.payload.reason).toMatch(/No contracts/);
  });

  it('a template whose conditions fail is never offered', () => {
    const cat = structuredClone(catalog);
    cat.munera['subura-culling'] = { ...cat.munera['subura-culling']!, conditions: [{ op: 'gte', path: 'domus.gauges.dignitas', value: 90 }] };
    for (let seed = 0; seed < 200; seed++) expect(contractOffers(cat, lustrumHouse(seed)).some((o) => o.munusId === 'subura-culling')).toBe(false);
  });

  it('signing starts the munus on its generated map, in the Preparation, with the contract kept', () => {
    const g = lustrumHouse();
    const offer = contractOffers(catalog, g)[1]!;
    const r = ok(g, { type: 'signContract', index: 1 });
    expect(r.events[0]).toEqual({ type: 'ContractSigned', payload: { ...offer } });
    expect(r.state.run!.munusId).toBe(offer.munusId);
    expect(r.state.run!.contract).toEqual(offer);
    expect(r.state.run!.phase.kind).toBe('setup');
    expect(r.state.run!.map!.nodes.length).toBeGreaterThan(20);
    expect(act(g, { type: 'signContract', index: 5 }).events[0]?.payload.reason).toMatch(/No such/);
  });

  it('Preparation: with four clients, pick three; the wrong count or a dead client is refused', () => {
    const g0 = lustrumHouse();
    const fourth = { ...structuredClone(g0.domus.roster[0]!), id: 'quarta', name: 'Quarta Nail' };
    g0.domus.roster.push(fourth);
    const g = ok(g0, { type: 'signContract', index: 0 }).state;
    expect(g.run!.party.map((p) => p.characterId)).toEqual(['varro', 'iunia', 'aemilia']);
    const picked = ok(g, { type: 'pickParty', characterIds: ['quarta', 'iunia', 'aemilia'] }).state;
    expect(picked.run!.party.map((p) => p.characterId)).toEqual(['quarta', 'iunia', 'aemilia']);
    expect(act(g, { type: 'pickParty', characterIds: ['iunia', 'aemilia'] }).events[0]?.payload.reason).toMatch(/Pick 3/);
    const dead = structuredClone(g);
    dead.domus.roster.find((c) => c.id === 'quarta')!.status = 'dead';
    expect(act(dead, { type: 'pickParty', characterIds: ['quarta', 'iunia', 'aemilia'] }).events[0]?.payload.reason).toMatch(/cannot go/);
    const out = ok(picked, { type: 'setOut' }).state;
    expect(act(out, { type: 'pickParty', characterIds: ['varro', 'iunia', 'aemilia'] }).events[0]?.payload.reason).toMatch(/set out/);
  });

  it('§7.9, §6.8 payout: the full fee on success, 40% with Dignitas −6 and Invidia +4 on Extract, nothing on a wipe', () => {
    const g = ok(ok(lustrumHouse(), { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
    const fee = g.run!.contract!.denars;
    const at = (outcome: 'success' | 'extracted' | 'failed') => {
      const s = structuredClone(g);
      s.run!.phase = { kind: 'debrief', outcome };
      s.run!.denars = 100;
      return s;
    };
    expect(runPayout(catalog, at('success'))!.fee).toBe(fee);
    expect(runPayout(catalog, at('extracted'))!.fee).toBe(Math.round(fee * 0.4));
    expect(runPayout(catalog, at('failed'))!.fee).toBe(0);
    const before = g.domus.gauges;
    const ex = ok(at('extracted'), { type: 'closeRun' }).state.domus;
    expect(ex.gauges.denars).toBe(before.denars + Math.round(fee * 0.4) + 100);
    expect(ex.gauges.dignitas).toBe(before.dignitas - 6);
    expect(ex.gauges.invidia).toBe(before.invidia + 4);
    expect(ex.cursus.munus).toBe(1);
    const won = ok(at('success'), { type: 'closeRun' }).state.domus;
    expect(won.gauges.denars).toBe(before.denars + fee + 100);
    expect(won.gauges.dignitas).toBe(before.dignitas);
  });
});
