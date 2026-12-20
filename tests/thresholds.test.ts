import { loadNewGame } from '@aes/content';
import { activeThresholds, contractOffers, encounterFromRun, newGame, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => String(act(g, a).events[0]?.payload.reason ?? '');

function lustrum(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}
const setOut = (g: GameState) => ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;

/** Close a successful munus with these gauges set first; returns the Interlude result. */
function closeWith(gauges: Partial<GameState['domus']['gauges']>, seed = 2111, tweak?: (s: GameState) => void) {
  const s = structuredClone(setOut(lustrum(seed)));
  Object.assign(s.domus.gauges, gauges);
  tweak?.(s);
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  return ok(s, { type: 'closeRun' });
}
const bites = (r: { events: Array<{ type: string; payload: Record<string, unknown> }> }, t: string) => r.events.filter((e) => e.type === 'ThresholdBites' && e.payload.threshold === t);

/** An Interlude with no Domus cards waiting. */
function home(gauges: Partial<GameState['domus']['gauges']> = {}, seed = 2111): GameState {
  const h = structuredClone(closeWith({}, seed).state);
  delete h.domus.interlude!.events;
  Object.assign(h.domus.gauges, { denars: 3000, ...gauges });
  return h;
}

function operate(g: GameState, actionId: string, value: number, clientId?: string) {
  const s = structuredClone(g);
  const t = s.domus.interlude!.tesserae.find((x) => (clientId ? x.ownerId === clientId : x.ownerId !== 'domus') && !x.used)!;
  t.value = value;
  t.quality = 'healthy';
  return ok(s, { type: 'assignTessera', tesseraId: t.id, actionId } as Parameters<typeof reduceGame>[2]);
}

describe('Gauge thresholds (GDD §9.1, campaign L14)', () => {
  it('Devotio: Invidia +3 at the Interlude; the next munus carries the free stabilization', () => {
    const base = closeWith({ fides: 50, invidia: 20 }).state.domus.gauges.invidia;
    const r = closeWith({ fides: 90, invidia: 20 });
    expect(bites(r, 'devotio')).toHaveLength(1);
    expect(r.state.domus.gauges.invidia).toBe(base + RULES.devotioInvidia);
    const g = lustrum();
    g.domus.gauges.fides = 90;
    const s = setOut(g);
    expect(encounterFromRun(catalog, s, catalog.encounters['subura-opening']!, 1).boons?.devotio).toBe(true);
  });

  it('Fides under 20: a client may walk out (seeded)', () => {
    let left = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const r = closeWith({ fides: 10 }, seed);
      if (bites(r, 'mutiny').length) {
        left += 1;
        const id = bites(r, 'mutiny')[0]!.payload.characterId;
        expect(r.state.domus.roster.find((c) => c.id === id)!.status).toBe('gone');
        expect(r.state.domus.interlude!.tesserae.some((t) => t.ownerId === id)).toBe(false);
      }
    }
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(30);
  });

  it('Unrest: one client tessera turns Unstable', () => {
    const r = closeWith({ mens: 10 }, 2111, (s) => s.domus.roster.forEach((c) => (c.stressCarry = 0)));
    expect(bites(r, 'unrest')).toHaveLength(1);
    expect(r.state.domus.interlude!.tesserae.filter((t) => t.quality === 'unstable')).toHaveLength(1);
  });

  it('Breakdown at Mens 0: every client tessera Unstable, Stress for all, a Crisis card on the table', () => {
    const r = closeWith({ mens: 0 }, 2111, (s) => s.domus.roster.forEach((c) => (c.stressCarry = 0)));
    expect(bites(r, 'breakdown')).toHaveLength(1);
    const il = r.state.domus.interlude!;
    expect(il.tesserae.filter((t) => t.ownerId !== 'domus').every((t) => t.quality === 'unstable')).toBe(true);
    expect(r.state.domus.roster.filter((c) => c.status === 'active').every((c) => c.stressCarry === RULES.breakdownStress)).toBe(true);
    expect(catalog.events[il.events![0]!]!.category).toBe('crisis');
  });

  it('Ataraxia: −1 to Voice tests', () => {
    const calm = home({ mens: 60 });
    const numb = home({ mens: 90 });
    expect(activeThresholds(numb)).toContain('ataraxia');
    const c = calm.domus.roster.find((x) => x.status === 'active')!;
    const a = operate(calm, 'thermae.court', 4, c.id).state.domus.interlude!.last!;
    const b = operate(numb, 'thermae.court', 4, c.id).state.domus.interlude!.last!;
    expect(b.stat).toBe(Math.max(0, a.stat - RULES.ataraxiaVoice));
  });

  it('Invidia 40 / 70 / 100: envied, sabotage, Vendetta', () => {
    expect(activeThresholds(home({ invidia: 45 }))).toContain('invidia40');
    // 70: an implant is recalled, or the next Curio is trapped (seeded).
    let hits = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const r = closeWith({ invidia: 75 }, seed, (s) => {
        s.domus.roster.find((c) => c.status === 'active')!.implants = [{ id: 'subdermal-lorica', kind: 'ferro' }];
      });
      if (bites(r, 'sabotage').length) {
        hits += 1;
        expect(r.state.domus.roster.flatMap((c) => c.implants ?? [])).toHaveLength(0);
      }
    }
    expect(hits).toBeGreaterThan(0);
    const trapped = closeWith({ invidia: 75 }, [...Array(40).keys()].find((k) => bites(closeWith({ invidia: 75 }, k + 1), 'sabotage').length)! + 1);
    expect(trapped.state.domus.flags.trappedCurio).toBe(true);
    // 100: the Vendetta Crisis card comes first.
    const v = closeWith({ invidia: 100, fides: 60 });
    expect(v.state.domus.interlude!.events![0]).toBe('crisis-vendetta');
  });

  it('Dignitas ±60: the other side closes its contracts, the near side pays 10% more', () => {
    const g = lustrum();
    const plain = contractOffers(catalog, g);
    g.domus.gauges.dignitas = -70;
    const trib = contractOffers(catalog, g);
    expect(trib.every((o) => o.patron !== 'curia')).toBe(true);
    for (const o of trib.filter((x) => x.patron === 'collegia')) {
      const same = plain.find((p) => p.munusId === o.munusId && p.patron === 'collegia');
      if (same) expect(o.denars).toBe(Math.round((same.denars * 1.1) / 10) * 10);
    }
    g.domus.gauges.dignitas = 70;
    expect(contractOffers(catalog, g).every((o) => o.patron !== 'collegia')).toBe(true);
  });

  it('Denars over 5,000: Invidia +2 at the Kalends', () => {
    const rich = home({ denars: 6000, invidia: 20 });
    expect(ok(rich, { type: 'payKalends' }).state.domus.gauges.invidia).toBe(20 + RULES.wealthInvidia);
    const poor = home({ denars: 3000, invidia: 20 });
    expect(ok(poor, { type: 'payKalends' }).state.domus.gauges.invidia).toBe(20);
  });

  it("Collegia Uprising fills on the Plebs side and closes the Subura; Father's Ledger fills as an Opus (redesign I2)", () => {
    const r = closeWith({ dignitas: -10 }, 2111, (s) => (s.domus.clocks.find((c) => c.id === 'collegia-uprising')!.filled = 5));
    expect(r.state.domus.flags.uprising).toBe(true);
    expect(r.state.domus.interlude!.events![0]).toBe('crisis-uprising');
    const h = structuredClone(r.state);
    delete h.domus.interlude!.events;
    const t = h.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    expect(reason(h, { type: 'assignTessera', tesseraId: t.id, actionId: 'subura.steam' })).toMatch(/revolt/);
    const g = home();
    g.domus.clocks.find((c) => c.id === 'fathers-ledger')!.filled = 5;
    // Negotiating no longer turns a page by itself (C64): the Ledger takes tesserae by choice.
    expect(operate(g, 'tablinum.negotiate', 6).state.domus.flags.fathersLedger).toBeUndefined();
    const s2 = structuredClone(g);
    const t2 = s2.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    Object.assign(t2, { value: 6, quality: 'healthy' });
    const read = ok(s2, { type: 'investOpus', tesseraId: t2.id, opusId: 'fathers-ledger' });
    expect(read.state.domus.flags.fathersLedger).toBe(true);
    expect(read.state.domus.interlude!.events).toEqual(['crisis-fathers-ledger']);
  });
});

describe('Subura, Forum, Thermae (campaign L14)', () => {
  it('Blow off steam: Stress down; a bad night leaves the client Hooked (+10 Stress each munus)', () => {
    const g = home();
    const c = g.domus.roster.find((x) => x.status === 'active')!;
    c.stressCarry = 40;
    const good = operate(g, 'subura.steam', 6, c.id).state.domus.roster.find((x) => x.id === c.id)!;
    expect(good.stressCarry).toBe(20);
    const bad = operate(g, 'subura.steam', 1, c.id).state.domus.roster.find((x) => x.id === c.id)!;
    expect(bad.traits).toContain('hooked');
  });

  it('Read the Forumnet: one more contract on the next board, then the tip is spent', () => {
    const g = lustrum();
    const n = contractOffers(catalog, g).length;
    g.domus.flags.forumnetTip = true;
    expect(contractOffers(catalog, g)).toHaveLength(n + RULES.forumnetExtra);
    expect(ok(g, { type: 'signContract', index: 0 }).state.domus.flags.forumnetTip).toBeUndefined();
  });

  it('Browse puts an item in the stash; the city is closed in the Munus Zero', () => {
    const g = home();
    const r = operate(g, 'forum.browse', 6);
    expect(r.state.domus.stash).toContain('stim-injector');
    expect(r.state.domus.gauges.denars).toBe(3000 - 100);
    const z = structuredClone(g);
    z.domus.lustrum = 0;
    const t = z.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    expect(reason(z, { type: 'assignTessera', tesseraId: t.id, actionId: 'thermae.court' })).toMatch(/Lustrum I/);
  });
});
