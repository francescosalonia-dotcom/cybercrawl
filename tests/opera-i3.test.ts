import { loadNewGame } from '@aes/content';
import { encounterFromRun, interludeThresholds, newGame, openOpera, registerOpera, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

type Action = Parameters<typeof reduceGame>[2];
const ok = (g: GameState, a: Action) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Action) => String(reduceGame(catalog, g, a).events[0]?.payload.reason ?? '');

function lustrum(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}

/** Close a munus (optionally for a given patron) and land in its Interlude with no Domus card waiting. */
function closeMunus(g: GameState, patron?: string, outcome: 'success' | 'failure' = 'success'): GameState {
  const s = structuredClone(ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  if (patron) s.run!.contract!.patron = patron as never;
  s.run!.phase = { kind: 'debrief', outcome } as never;
  const h = structuredClone(ok(s, { type: 'closeRun' }).state);
  delete h.domus.interlude!.events;
  h.domus.gauges.denars = 5000;
  return h;
}

/** The Valetudinarium pair shows from the second munus (I4): move the house there. */
function second(g: GameState): GameState {
  g.domus.cursus.munus = 2;
  registerOpera(catalog, g);
  return g;
}

function invest(g: GameState, opusId: string, value: number) {
  const s = structuredClone(g);
  const t = s.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus' && !x.used)!;
  Object.assign(t, { value, quality: 'healthy' });
  return { r: ok(s, { type: 'investOpus', tesseraId: t.id, opusId }), who: s.domus.roster.find((c) => c.id === t.ownerId)! };
}

describe('Opera of Lustrum I (Interlude redesign I3)', () => {
  it('all eighteen Opera load; the Lustrum I set is on the table after the first munus', () => {
    expect(Object.keys(catalog.opera)).toHaveLength(18);
    const open = openOpera(catalog, closeMunus(lustrum())).map((o) => o.id);
    expect(open).toEqual(expect.arrayContaining(['gallus-last-work', 'sextus-protection', 'aurelia-votes']));
    expect(open).not.toContain('voice-in-the-net');
  });

  it("the first tessera in Sextus's Protection closes Aurelia's Votes (and Pegs closes Prisca)", () => {
    const h = closeMunus(lustrum());
    const { r } = invest(h, 'sextus-protection', 4);
    expect(r.state.domus.opera!['aurelia-votes']!.status).toBe('closed');
    expect(reason(r.state, { type: 'investOpus', tesseraId: r.state.domus.interlude!.tesserae.find((x) => !x.used && x.ownerId !== 'domus')!.id, opusId: 'aurelia-votes' })).toMatch(/not open/);
    expect(invest(second(structuredClone(h)), 'pegs', 6).r.state.domus.opera!['prisca-bargain']!.status).toBe('closed');
  });

  it("a contract won for the Collegia moves Sextus's Protection one segment, without closing its rival", () => {
    const h = closeMunus(lustrum(), 'collegia');
    expect(h.domus.opera!['sextus-protection']).toMatchObject({ status: 'open', progress: 1 });
    expect(h.domus.opera!['aurelia-votes']!.status).toBe('open');
    expect(closeMunus(lustrum(), 'collegia', 'failure').domus.opera!['sextus-protection']!.progress).toBe(0);
  });

  it("Sextus's Protection: Collegia +10, the Uprising stays still this Lustrum, Comitia I weighs in", () => {
    const h = closeMunus(lustrum());
    h.domus.opera = { ...h.domus.opera!, 'sextus-protection': { ...h.domus.opera!['sextus-protection']!, progress: 4 } };
    const before = h.domus.alliances.collegia ?? 0;
    const s = invest(h, 'sextus-protection', 6).r.state;
    expect(s.domus.opera!['sextus-protection']!.status).toBe('done');
    expect(s.domus.flags.sextusProtection).toBe(true);
    expect(s.domus.alliances.collegia).toBe(before + 10);
    const t = structuredClone(s);
    t.domus.gauges.dignitas = -10;
    const clock = (x: GameState) => x.domus.clocks.find((c) => c.id === 'collegia-uprising')?.filled ?? -1;
    const c0 = clock(t);
    expect(c0).toBeGreaterThanOrEqual(0);
    interludeThresholds(catalog, t);
    expect(clock(t)).toBe(c0);
    const u = structuredClone(t);
    delete u.domus.flags.sextusProtection;
    interludeThresholds(catalog, u);
    expect(clock(u)).toBe(c0 + 1);
    // Comitia I: the Collegia's bid is worth the Opus bonus on top.
    const cm = structuredClone(s);
    cm.domus.cursus.comitiaDue = 1;
    delete cm.domus.interlude;
    const base = cm.domus.alliances.collegia ?? 0;
    const after = ok(cm, { type: 'chooseScene', choice: 'collegia' }).state;
    expect(after.domus.alliances.collegia).toBe(Math.min(100, base + RULES.comitiaAlliance + RULES.comitiaOpusAlliance));
  });

  it("Gallus's Last Work gives the class's rare Prototype; his Sight running out makes Upgrades dearer", () => {
    const h = closeMunus(lustrum());
    h.domus.opera = { ...h.domus.opera!, 'gallus-last-work': { ...h.domus.opera!['gallus-last-work']!, progress: 4 } };
    const { r, who } = invest(h, 'gallus-last-work', 6);
    const rare = Object.values(catalog.cards).find((c) => c.classId === who.classId && c.rarity === 'rare' && c.source === 'prototype' && !c.id.endsWith('+'))!;
    expect(r.state.profile.collection[rare.id]).toBe((h.profile.collection[rare.id] ?? 0) + 1);
    // Failure: the rival clock fills at the end of the Interlude.
    const f = structuredClone(h);
    f.domus.opera!['gallus-last-work']!.rival = 3;
    const ended = ok(ok(f, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    expect(ended.domus.opera!['gallus-last-work']!.status).toBe('failed');
    expect(ended.domus.flags.gallusBlind).toBe(true);
    const g2 = closeMunus(ended);
    g2.domus.flags.gallusBlind = true;
    g2.profile.collection['gladiator.crowd-pleaser'] = 1;
    g2.domus.components = 2;
    const t = g2.domus.interlude!.tesserae.find((x) => !x.used && x.ownerId !== 'domus')!;
    Object.assign(t, { value: 6, quality: 'healthy' });
    expect(reason(g2, { type: 'assignTessera', tesseraId: t.id, actionId: 'fabrica.upgrade', cardId: 'gladiator.crowd-pleaser' })).toMatch(/Components/);
  });

  it("Where the Pegs Go clears the Claudia's pledges", () => {
    const h = second(closeMunus(lustrum()));
    h.domus.roster[0]!.implants = [{ id: 'mantis-blades', kind: 'ferro', pegged: true }];
    h.domus.opera = { ...h.domus.opera!, pegs: { ...h.domus.opera!.pegs!, progress: 4 } };
    const s = invest(h, 'pegs', 6).r.state;
    expect(s.domus.opera!.pegs!.status).toBe('done');
    expect(s.domus.roster[0]!.implants![0]!.pegged).toBeUndefined();
    expect(s.domus.flags.pegsKnown).toBe(true);
  });

  it("Prisca's Bargain: the next munus carries a free stabilization (Pignus Vitae)", () => {
    const h = second(closeMunus(lustrum()));
    h.domus.opera = { ...h.domus.opera!, 'prisca-bargain': { ...h.domus.opera!['prisca-bargain']!, progress: 2 } };
    const s = invest(h, 'prisca-bargain', 6).r.state;
    expect(s.domus.flags.pignus).toBe(true);
    const next = structuredClone(ok(ok(s, { type: 'payKalends' }).state, { type: 'endInterlude' }).state);
    // Honores M6: the story scene after the second munus is not what this test reads.
    delete next.domus.scene;
    const run = ok(ok(next, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
    expect(encounterFromRun(catalog, run, catalog.encounters['subura-opening']!, 1).boons?.devotio).toBe(true);
  });

  it('A Voice in Numinet opens once the house has its dead', () => {
    const h = closeMunus(lustrum());
    expect(openOpera(catalog, h).map((o) => o.id)).not.toContain('voice-in-the-net');
    h.domus.manes = [{ id: 'x' } as never];
    expect(openOpera(catalog, h).map((o) => o.id)).toContain('voice-in-the-net');
  });
});

describe('Opera pacing (Interlude redesign I4)', () => {
  it('an opportunity left untouched lapses at its deadline, with no failure effects', () => {
    const h = closeMunus(lustrum());
    h.domus.opera = { ...h.domus.opera!, 'sextus-protection': { ...h.domus.opera!['sextus-protection']!, left: 1 } };
    const r = ok(ok(h, { type: 'payKalends' }).state, { type: 'endInterlude' });
    expect(r.state.domus.opera!['sextus-protection']!.status).toBe('closed');
    expect(r.state.domus.flags['opus-sextus-protection-failed']).toBeUndefined();
    expect(r.events.map((e) => e.type)).toContain('OpusLapsed');
  });

  it('a started one fails at its deadline as before; a threat (Vell) fails even untouched', () => {
    const h = closeMunus(lustrum());
    const s = structuredClone(invest(h, 'sextus-protection', 4).r.state);
    s.domus.opera!['sextus-protection']!.left = 1;
    s.domus.opera!['vell-offer']!.left = 1;
    const r = ok(ok(s, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    expect(r.domus.opera!['sextus-protection']!.status).toBe('failed');
    expect(r.domus.opera!['vell-offer']!.status).toBe('failed');
  });

  it("Where the Pegs Go and Prisca's Bargain wait for the second munus", () => {
    const first = openOpera(catalog, closeMunus(lustrum())).map((o) => o.id);
    expect(first).not.toContain('pegs');
    const g = structuredClone(closeMunus(lustrum()));
    g.domus.cursus.munus = 2;
    expect(openOpera(catalog, g).map((o) => o.id)).toEqual(expect.arrayContaining(['pegs', 'prisca-bargain']));
  });
});
