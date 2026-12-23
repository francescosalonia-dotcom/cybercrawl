import { loadNewGame } from '@aes/content';
import { encounterFromRun, engramCard, kalendsToPay, memoriaFor, newGame, reduceGame, RULES, talentChoices, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => String(act(g, a).events[0]?.payload.reason ?? '');

/** A Lustrum I house before its first contract. */
function lustrum(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}

/** Sign the first contract and set out. */
const setOut = (g: GameState) => ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;

/** A Lustrum I house in its Interlude, no Domus cards waiting, with money. */
function home(seed = 2111): GameState {
  const s = structuredClone(setOut(lustrum(seed)));
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  const h = structuredClone(ok(s, { type: 'closeRun' }).state);
  delete h.domus.interlude!.events;
  h.domus.gauges.denars = 5000;
  return h;
}

function operate(g: GameState, clientId: string, actionId: string, value: number) {
  const s = structuredClone(g);
  const t = s.domus.interlude!.tesserae.find((x) => x.ownerId === clientId && !x.used)!;
  t.value = value;
  t.quality = 'healthy';
  return ok(s, { type: 'assignTessera', tesseraId: t.id, actionId } as Parameters<typeof reduceGame>[2]);
}

const withImago = (g: GameState, ...ids: string[]) => {
  const s = structuredClone(g);
  s.profile.imagines = [...(s.profile.imagines ?? []), ...ids];
  return s;
};

describe('Death and legacy (GDD §6.7, §8.6, campaign L13)', () => {
  it('Memoria by outcome, plus the levels of the fallen', () => {
    expect(memoriaFor('success', false, [])).toBe(RULES.memoriaSuccess);
    expect(memoriaFor('success', true, [])).toBe(RULES.memoriaSuccess + RULES.memoriaBoss);
    expect(memoriaFor('extracted', false, [2])).toBe(RULES.memoriaExtracted + 2);
    expect(memoriaFor('failed', false, [1, 3])).toBe(RULES.memoriaFailed + 4);
  });

  it('a death: Manes with last words, mourning Fides, Memoria, and an Engram of the most played card', () => {
    const s = structuredClone(setOut(lustrum()));
    const mem = s.run!.party[0]!;
    const ch = s.domus.roster.find((c) => c.id === mem.characterId)!;
    const fav = catalog.cards[mem.deck[mem.deck.length - 1]!.defId]!.baseId ?? mem.deck[mem.deck.length - 1]!.defId;
    mem.dead = true;
    mem.plays = { [fav]: 5, [mem.deck[0]!.defId]: 1 };
    expect(engramCard(catalog, mem)).toBe(fav);
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const memoria = s.profile.memoria;
    const r = ok(s, { type: 'closeRun' });
    const g = r.state;
    expect(g.domus.manes).toHaveLength(1);
    expect(g.domus.manes![0]).toMatchObject({ characterId: ch.id, name: ch.name, level: ch.level });
    expect(g.domus.manes![0]!.lastWords.length).toBeGreaterThan(0);
    expect(g.profile.memoria - memoria).toBe(RULES.memoriaSuccess + ch.level);
    expect(r.events.some((e) => e.type === 'ManesJoined')).toBe(true);
    if (catalog.cards[`${fav}+`]) {
      expect(g.profile.engrams).toEqual([expect.objectContaining({ characterName: ch.name, cardId: fav })]);
      expect(g.profile.upgraded?.[fav]).toBe(true);
    }
    // Deterministic: the same state closes the same way.
    expect(ok(s, { type: 'closeRun' }).state.domus.manes).toEqual(g.domus.manes);
  });

  it('mourning costs Fides for each death', () => {
    const s = structuredClone(setOut(lustrum()));
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const alive = ok(s, { type: 'closeRun' }).state.domus.gauges.fides;
    const d = structuredClone(s);
    d.run!.party[0]!.dead = true;
    d.run!.party[1]!.dead = true;
    expect(ok(d, { type: 'closeRun' }).state.domus.gauges.fides).toBe(Math.max(0, alive + 2 * RULES.mourningFides));
  });

  it('Imagines: raised with Memoria in the Atrium, once each, not before Lustrum I', () => {
    const g = home();
    g.profile.memoria = 3;
    expect(reason(g, { type: 'buyImago', imagoId: 'spy' })).toMatch(/Needs 5 Memoria/);
    const r = ok(g, { type: 'buyImago', imagoId: 'gambler' });
    expect(r.state.profile.imagines).toEqual(['gambler']);
    expect(r.state.profile.memoria).toBe(0);
    r.state.profile.memoria = 9;
    expect(reason(r.state, { type: 'buyImago', imagoId: 'gambler' })).toMatch(/already hangs/);
    const z = structuredClone(g);
    z.domus.lustrum = 0;
    expect(reason(z, { type: 'buyImago', imagoId: 'gambler' })).toMatch(/Lustrum I/);
  });

  it('Gambler: the first reroll of the Interlude is free, Fortuna stays', () => {
    const g = withImago(home(), 'gambler');
    const t = g.domus.interlude!.tesserae[0]!;
    const r1 = ok(g, { type: 'fortuna', tesseraId: t.id, mode: 'reroll' });
    expect(r1.state.domus.interlude!.fortunaUsed).toBeFalsy();
    const r2 = ok(r1.state, { type: 'fortuna', tesseraId: t.id, mode: 'reroll' });
    expect(r2.state.domus.interlude!.fortunaUsed).toBe(true);
  });

  it('Quaestor: interest lower on every line', () => {
    const g = home();
    g.domus.interlude!.kalends = 'due';
    expect(kalendsToPay(withImago(g, 'quaestor'))).toBeLessThan(kalendsToPay(g));
  });

  it('Spy: one node type revealed in each later act', () => {
    const s = setOut(withImago(lustrum(), 'spy'));
    const acts = s.run!.map!.acts.filter((a) => a.act > 1).length;
    expect(s.run!.revealed).toHaveLength(acts * RULES.spyRevealsPerAct);
    for (const id of s.run!.revealed!) expect(s.run!.map!.nodes.find((n) => n.id === id)!.act).toBeGreaterThan(1);
  });

  it('Legate, Gladiator, Physician: once-per-munus boons reach the fight, and stop once spent', () => {
    const s = setOut(withImago(lustrum(), 'legate', 'gladiator', 'physician'));
    const enc = encounterFromRun(catalog, s, catalog.encounters['subura-opening']!, 1);
    expect(enc.boons).toEqual({ tempo: RULES.legateTempo, toll: RULES.gladiatorToll, freeStabilize: true });
    const spent = structuredClone(s);
    spent.run!.boonsUsed = { legate: true, toll: true, stabilize: true };
    expect(encounterFromRun(catalog, spent, catalog.encounters['subura-opening']!, 1).boons).toBeUndefined();
  });

  it('Vestal: clients set out with −10 Stress', () => {
    const g = lustrum();
    for (const c of g.domus.roster) c.stressCarry = 30;
    const plain = ok(g, { type: 'signContract', index: 0 }).state.run!.party;
    const calm = ok(withImago(g, 'vestal'), { type: 'signContract', index: 0 }).state.run!.party;
    expect(calm[0]!.stress).toBe(plain[0]!.stress - RULES.vestalStress);
  });

  it('Poet and Devout at the Lararium: the offering counts half again; the Devout finds peace', () => {
    const g = home();
    const c = g.domus.roster.find((x) => x.status === 'active')!;
    const base = operate(g, c.id, 'lararium.offer', 6).state.domus.gauges.mens - g.domus.gauges.mens;
    const poet = withImago(g, 'poet');
    const withPoet = operate(poet, c.id, 'lararium.offer', 6).state.domus.gauges.mens - g.domus.gauges.mens;
    if (g.domus.gauges.mens + Math.round(base * RULES.poetMult) <= 100) expect(withPoet).toBe(base + Math.round(base * (RULES.poetMult - 1)));
    const dv = structuredClone(g);
    const dc = dv.domus.roster.find((x) => x.id === c.id)!;
    dc.traits = ['devout'];
    dc.stressCarry = 25;
    expect(operate(dv, c.id, 'lararium.offer', 6).state.domus.roster.find((x) => x.id === c.id)!.stressCarry).toBe(25 - RULES.devoutLarariumStress);
  });

  it('Consult an Engram needs an Engram', () => {
    const g = home();
    const c = g.domus.roster.find((x) => x.status === 'active')!;
    const t = g.domus.interlude!.tesserae.find((x) => x.ownerId === c.id)!;
    expect(reason(g, { type: 'assignTessera', tesseraId: t.id, actionId: 'lararium.consult' })).toMatch(/Engram/);
  });

  it('Talents: one of three at level 2, then again at level 4; stats applied', () => {
    const g = home();
    const c = g.domus.roster.find((x) => x.status === 'active')!;
    expect(talentChoices(catalog, c)).toEqual([]);
    c.level = 2;
    const choices = talentChoices(catalog, c);
    expect(choices.length).toBe(3);
    for (const id of choices) expect(catalog.talents[id]).toMatchObject({ classId: c.classId, level: 2 });
    expect(reason(g, { type: 'chooseTalent', characterId: c.id, talentId: 'nope' })).toMatch(/Not a talent/);
    const r = ok(g, { type: 'chooseTalent', characterId: c.id, talentId: choices[0]! });
    const after = r.state.domus.roster.find((x) => x.id === c.id)!;
    expect(after.talents).toEqual([choices[0]]);
    for (const [k, v] of Object.entries(catalog.talents[choices[0]!]!.stats ?? {})) expect(after.stats[k as keyof typeof after.stats]).toBe(Math.max(0, c.stats[k as keyof typeof c.stats] + (v ?? 0)));
    expect(talentChoices(catalog, after)).toEqual([]);
    after.level = 4;
    expect(talentChoices(catalog, after).every((id) => catalog.talents[id]!.level === 4)).toBe(true);
  });
});
