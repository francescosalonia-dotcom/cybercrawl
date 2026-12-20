import { loadNewGame } from '@aes/content';
import { bandFor, mapOf, newGame, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** On a signed contract's map, standing at a Curio node with the given Curio. */
function atCurio(curioId: string, seed = 2111): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), seed);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  const g = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  const r = g.run!;
  const node = mapOf(catalog, r).nodes.find((n) => n.type === 'combat' && n.act === 1)!;
  node.type = 'curio';
  node.curio = curioId;
  delete node.encounter;
  r.map = { ...r.map!, nodes: r.map!.nodes.map((n) => (n.id === node.id ? node : n)) };
  r.position = node.id;
  r.phase = { kind: 'curio', nodeId: node.id, curioId };
  return g;
}

describe('Curios (campaign L7, GDD §7.7)', () => {
  it('d6 + the Curio stat, Domus bands, for every stat; the outcome lands', () => {
    const stats = new Set<string>();
    for (const def of Object.values(catalog.curios)) {
      stats.add(def.stat);
      for (let seed = 1; seed <= 12; seed++) {
        const g = atCurio(def.id, seed);
        const who = g.run!.party[0]!.characterId;
        const r = ok(g, { type: 'tryCurio', characterId: who });
        const tried = r.events.find((e) => e.type === 'CurioTried')!.payload as { roll: number; stat: number; total: number; band: string };
        const ch = g.domus.roster.find((c) => c.id === who)!;
        expect(tried.stat).toBe(ch.stats[def.stat]);
        expect(tried.total).toBe(tried.roll + tried.stat);
        expect(tried.band).toBe(bandFor(tried.total));
        const o = tried.band === 'complication' ? def.complication : tried.band === 'costly' ? def.costly : def.success;
        if (r.state.run!.phase.kind === 'curio') expect(r.state.run!.phase.result?.text).toBe(o.text);
        if (o.components) expect(r.state.run!.components).toBe(g.run!.components + o.components);
      }
    }
    expect([...stats].sort()).toEqual(['brawn', 'craft', 'resolve', 'streets', 'voice']);
  });

  it('a failed Curio raises the Alert by 10 (plus its own Alert)', () => {
    let seen = 0;
    for (const def of Object.values(catalog.curios))
      for (let seed = 1; seed <= 40; seed++) {
        const g = atCurio(def.id, seed);
        g.run!.alert = 20;
        const r = ok(g, { type: 'tryCurio', characterId: g.run!.party[0]!.characterId });
        const band = r.events.find((e) => e.type === 'CurioTried')!.payload.band;
        if (band !== 'complication') continue;
        seen++;
        expect(r.state.run!.alert).toBe(20 + RULES.curioFailAlert + (def.complication.alert ?? 0));
      }
    expect(seen).toBeGreaterThan(0);
  });

  it('a spent tessera cannot be used again in the same act; a refuge night recharges it', () => {
    const g = atCurio('street-shrine');
    const who = g.run!.party[0]!.characterId;
    const tried = ok(g, { type: 'tryCurio', characterId: who }).state;
    expect(tried.run!.curioUsed).toEqual([who]);
    // Another Curio later in the same act: that client is refused, another one may go.
    const again = structuredClone(tried);
    again.run!.phase = { kind: 'curio', nodeId: g.run!.position!, curioId: 'street-shrine' };
    expect(act(again, { type: 'tryCurio', characterId: who }).events[0]?.payload.reason).toMatch(/no tessera/);
    expect(act(again, { type: 'tryCurio', characterId: g.run!.party[1]!.characterId }).events[0]?.type).toBe('CurioTried');
    // Rest at the act's refuge: the tessera is back.
    const rest = structuredClone(tried);
    rest.run!.phase = { kind: 'latibulum', nodeId: 'a1-refuge' };
    const rested = ok(rest, { type: 'latibulum', choice: 'rest' }).state;
    expect(rested.run!.curioUsed).toBeUndefined();
  });

  it('walking past leaves the node untouched; the result screen moves on with continue', () => {
    const g = atCurio('gang-toll-gate');
    expect(ok(g, { type: 'leaveCurio' }).state.run!.phase.kind).toBe('map');
    const after = ok(g, { type: 'tryCurio', characterId: g.run!.party[0]!.characterId }).state;
    if (after.run!.phase.kind === 'curio') expect(ok(after, { type: 'continue' }).state.run!.phase.kind).toBe('map');
  });

  it('a find that does not fit waits until the result is read, then asks what to drop', () => {
    const g = atCurio('vigiles-lockbox');
    const r = g.run!;
    r.backpack = [{ itemId: 'crash-kit', qty: 3 }];
    r.components = (RULES.backpackSlots - 1) * RULES.componentsPerSlot;
    // Only a clean success gives the stims: try clients until one lands it, on fresh copies.
    for (const m of r.party) {
      for (let seed = 0; seed < 40; seed++) {
        const g2 = structuredClone(g);
        g2.run!.rng = { ...g2.run!.rng, seed };
        const after = ok(g2, { type: 'tryCurio', characterId: m.characterId }).state;
        const ph = after.run!.phase;
        if (ph.kind !== 'curio' || ph.result?.band !== 'success') continue;
        expect(after.run!.itemOffers?.length).toBeGreaterThan(0);
        expect(ok(after, { type: 'continue' }).state.run!.phase.kind).toBe('items');
        return;
      }
    }
    throw new Error('no clean success found');
  });
});
