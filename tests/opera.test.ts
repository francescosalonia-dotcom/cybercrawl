import { loadNewGame } from '@aes/content';
import { newGame, openOpera, reduceGame, type Catalog, type GameState, type OpusDef } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

type Action = Parameters<typeof reduceGame>[2];
const ok = (g: GameState, a: Action, cat: Catalog = catalog) => {
  const r = reduceGame(cat, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Action, cat: Catalog = catalog) => String(reduceGame(cat, g, a).events[0]?.payload.reason ?? '');

function lustrum(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}

/** Close a successful munus and land in its Interlude, with no Domus card waiting. */
function closeMunus(g: GameState): GameState {
  const s = structuredClone(ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  const h = structuredClone(ok(s, { type: 'closeRun' }).state);
  h.domus.gauges.denars = 5000;
  return h;
}
const clear = (g: GameState) => {
  const h = structuredClone(g);
  delete h.domus.interlude!.events;
  return h;
};

/** Put a client's tessera, set to `value`, into an Opus. */
function invest(g: GameState, opusId: string, value: number, cat: Catalog = catalog, nth = 0) {
  const s = structuredClone(g);
  const t = s.domus.interlude!.tesserae.filter((x) => x.ownerId !== 'domus' && !x.used)[nth]!;
  Object.assign(t, { value, quality: 'healthy' });
  return ok(s, { type: 'investOpus', tesseraId: t.id, opusId }, cat);
}
const endInterlude = (g: GameState) => ok(ok(g, { type: 'payKalends' }).state, { type: 'endInterlude' });

describe('Opera (Interlude redesign I2)', () => {
  it("Vell's Offer appears from the second Interlude of Lustrum I, with a two-Interlude deadline", () => {
    expect(openOpera(catalog, lustrum()).map((o) => o.id)).not.toContain('vell-offer');
    const h = clear(closeMunus(lustrum()));
    expect(openOpera(catalog, h).map((o) => o.id)).toEqual(expect.arrayContaining(['fathers-ledger', 'vell-offer']));
    expect(h.domus.opera?.['vell-offer']).toMatchObject({ status: 'open', progress: 0, left: 2 });
  });

  it('bands move an Opus by 0, 1, 1 or 2 segments; complications and costly successes pay the cost', () => {
    const h = clear(closeMunus(lustrum()));
    const t = h.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    h.domus.roster.find((c) => c.id === t.ownerId)!.stats.voice = 2;
    const at = (total: number) => invest(h, 'vell-offer', total - 2);
    const comp = at(3);
    expect(comp.state.domus.opera!['vell-offer']!.progress).toBe(0);
    expect(comp.state.domus.gauges.invidia).toBe(h.domus.gauges.invidia + 2);
    const costly = at(5);
    expect(costly.state.domus.opera!['vell-offer']!.progress).toBe(1);
    expect(costly.state.domus.gauges.denars).toBe(h.domus.gauges.denars - 100);
    expect(at(7).state.domus.opera!['vell-offer']!.progress).toBe(1);
    expect(at(9).state.domus.opera!['vell-offer']!.progress).toBe(2);
  });

  it("a full Opus applies its success and puts its card on the table (Vell's Offer: rate −1%)", () => {
    const h = clear(closeMunus(lustrum()));
    h.domus.opera!['vell-offer']!.progress = 3;
    const line = () => h.domus.debt.reduce((a, b) => (b.principal > a.principal ? b : a));
    const before = line().rate;
    const r = invest(h, 'vell-offer', 6);
    expect(r.state.domus.opera!['vell-offer']!.status).toBe('done');
    expect(r.state.domus.flags['opus-vell-offer-done']).toBe(true);
    expect(r.state.domus.flags.vellAlly).toBe(true);
    const after = r.state.domus.debt.find((l) => l.creditor === line().creditor)!.rate;
    expect(after).toBeCloseTo(before - 0.01);
    expect(r.state.domus.interlude!.events).toEqual(['vell-consolidates']);
    expect(reason(r.state, { type: 'payKalends' })).toMatch(/answer first/);
    expect(r.events.map((e) => e.type)).toEqual(expect.arrayContaining(['OpusAdvanced', 'OpusCompleted']));
  });

  it('a missed deadline fails the Opus at the end of the Interlude; its card leads the next table', () => {
    const h = clear(closeMunus(lustrum()));
    const once = endInterlude(h);
    expect(once.state.domus.opera!['vell-offer']).toMatchObject({ status: 'open', left: 1 });
    const second = clear(closeMunus(once.state));
    const before = second.domus.debt.reduce((a, b) => (b.principal > a.principal ? b : a));
    const twice = endInterlude(second);
    expect(twice.state.domus.opera!['vell-offer']!.status).toBe('failed');
    expect(twice.state.domus.flags.vellSold).toBe(true);
    expect(twice.state.domus.debt.find((l) => l.creditor === before.creditor)!.rate).toBeCloseTo(before.rate + 0.005);
    expect(twice.events.map((e) => e.type)).toContain('OpusFailed');
    // Honores M6: the story scene after the second munus is not what this test reads.
    const free = structuredClone(twice.state);
    delete free.domus.scene;
    const third = closeMunus(free);
    expect(third.domus.interlude!.events![0]).toBe('rufus-holds-the-note');
  });

  it("the Father's Ledger lives in its world clock: a Domus card can fill it, and that completes it", () => {
    const h = clear(closeMunus(lustrum()));
    h.domus.clocks.find((c) => c.id === 'fathers-ledger')!.filled = 5;
    const card = Object.values(catalog.events).find((e) => e.scope === 'domus' && e.left.effects.some((x) => x.op === 'clock' && x.clock === 'fathers-ledger'))!;
    h.domus.interlude!.events = [card.id];
    const r = ok(h, { type: 'chooseDomusEvent', side: 'left' });
    expect(r.state.domus.opera!['fathers-ledger']!.status).toBe('done');
    expect(r.state.domus.flags.fathersLedger).toBe(true);
    expect(r.state.domus.interlude!.events).toEqual(['crisis-fathers-ledger']);
  });

  it('excludes close the rival Opus on the first tessera; once-per-Interlude and rival clocks hold', () => {
    const a: OpusDef = {
      ...catalog.opera['vell-offer']!,
      id: 'test-a',
      deadline: undefined,
      conditions: [],
      excludes: ['test-b'],
      oncePerInterlude: true,
      rival: { name: 'Sight', segments: 2, perInterlude: 1 },
      thenCard: undefined,
    };
    const b: OpusDef = { ...a, id: 'test-b', excludes: ['test-a'], oncePerInterlude: false, rival: undefined };
    const cat: Catalog = { ...catalog, opera: { ...catalog.opera, 'test-a': a, 'test-b': b } };
    const h = clear(closeMunus(lustrum()));
    const r = invest(h, 'test-a', 5, cat);
    expect(r.state.domus.opera!['test-b']!.status).toBe('closed');
    expect(r.events.map((e) => e.type)).toContain('OpusClosed');
    expect(reason(r.state, { type: 'investOpus', tesseraId: r.state.domus.interlude!.tesserae.find((t) => !t.used)!.id, opusId: 'test-b' }, cat)).toMatch(/not open/);
    expect(reason(r.state, { type: 'investOpus', tesseraId: r.state.domus.interlude!.tesserae.find((t) => !t.used && t.ownerId !== 'domus')!.id, opusId: 'test-a' }, cat)).toMatch(/One tessera/);
    const e1 = ok(ok(r.state, { type: 'payKalends' }, cat).state, { type: 'endInterlude' }, cat);
    expect(e1.state.domus.opera!['test-a']).toMatchObject({ status: 'open', rival: 1 });
    expect(e1.state.domus.opera!['test-a']!.investedNow).toBeUndefined();
    const s2 = structuredClone(e1.state);
    s2.domus.interlude = structuredClone(h.domus.interlude);
    delete s2.domus.interlude!.events;
    const e2 = ok(ok(s2, { type: 'payKalends' }, cat).state, { type: 'endInterlude' }, cat);
    expect(e2.state.domus.opera!['test-a']!.status).toBe('failed');
  });

  it('nothing in the Munus Zero', () => {
    const g = newGame(catalog, loadNewGame(catalog), 7);
    expect(openOpera(catalog, g)).toEqual([]);
  });
});
