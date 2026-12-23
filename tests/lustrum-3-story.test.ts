/** Honores M11 (C88): the Numinet Eclipse, the Catacombs, the truth scenes and the Opera of Lustrum III. */
import { loadNewGame } from '@aes/content';
import {
  activeThresholds, createCombat, currentScene, curioStat, eclipseOn, endingOpen, interludeThresholds, livingClients, newGame, openOpera, placeOpen, raiseProblem, reduce, reduceGame,
  registerOpera, RULES, startInterlude, storySceneDue, totalDebt, type GameState,
} from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r.state;
};
const why = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const e = reduceGame(catalog, g, a).events[0];
  return e?.type === 'ActionRejected' ? String(e.payload.reason) : undefined;
};
function house(lustrum: 1 | 2 | 3, munus = 0): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = lustrum;
  g.domus.cursus.munus = munus;
  g.domus.gauges.denars = 5000;
  return g;
}
/** An Interlude just opened, settled and with nothing on the table; every tessera shows `value`. */
function interlude(g: GameState, value = 5): GameState {
  g.domus.interlude = { ...startInterlude(g, []).interlude, kalends: 'paid' };
  for (const t of g.domus.interlude.tesserae) Object.assign(t, { value, quality: 'healthy' });
  return g;
}
const clock = (g: GameState) => g.domus.clocks.find((c) => c.id === 'numinet-eclipse')!;

describe('Numinet Eclipse (GDD §8.4)', () => {
  const close = (g: GameState, outcome: 'success' | 'failed') => {
    let s = g;
    for (let seed = 1; seed < 400; seed++) {
      s.domus.rng = { seed, cursor: 0 };
      const r = [0, 1, 2].map((index) => reduceGame(catalog, s, { type: 'signContract', index }).state).find((x) => x.run && catalog.munera[x.run.munusId]!.kind === 'dataRun');
      if (!r) continue;
      s = structuredClone(ok(r, { type: 'setOut' }));
      s.run!.phase = { kind: 'debrief', outcome };
      return ok(s, { type: 'closeRun' });
    }
    throw new Error('no Data Run on the board');
  };
  it('a Data Run completed moves it by two, three for a house raised by faith; a lost one does not', () => {
    expect(clock(close(house(2), 'success')).filled).toBe(2);
    expect(clock(close(house(2), 'failed')).filled).toBe(0);
    const faith = house(2);
    faith.domus.flags['comitia2-faith'] = true;
    expect(clock(close(faith, 'success')).filled).toBe(3);
  });
  it('dims on its own in Lustrum III only', () => {
    for (const [l, n] of [[1, 0], [2, 0], [3, 1]] as const) {
      const g = interlude(house(l));
      interludeThresholds(catalog, g);
      expect(clock(g).filled).toBe(n);
    }
  });
  it('full: programs give 2 more Strain, digital Curio tests lose 2, and it lifts when the clock falls back', () => {
    const g = house(3);
    clock(g).filled = 8;
    expect(eclipseOn(g)).toBe(true);
    expect(activeThresholds(g)).toContain('eclipse');
    const id = g.domus.roster[0]!.id;
    const loom = catalog.curios['cable-loom']!;
    const shrine = catalog.curios['drowned-shrine']!;
    const base = g.domus.roster[0]!.stats;
    expect(curioStat(g, loom, id)).toBe(base.craft - RULES.eclipseCurio);
    expect(curioStat(g, shrine, id)).toBe(base.resolve);
    clock(g).filled = 7;
    expect(eclipseOn(g)).toBe(false);
    expect(curioStat(g, loom, id)).toBe(base.craft);
  });
  it('the rule holds for the whole fight', () => {
    const program = Object.values(catalog.cards).find((c) => c.classId === 'augur' && c.type === 'program' && !c.baseId && c.target !== 'enemy')!;
    const strain = (rules?: string[]) => {
      const s = createCombat(catalog, {
        id: 't', name: 't', seed: 1, ...(rules ? { rules } : {}),
        allies: [{ unitId: 'a', classId: 'augur', slot: 1, nextAt: 1, deck: Array(6).fill(program.id) }],
        enemies: [{ unitId: 'e', enemyId: 'subura-cutter', slot: 2, nextAt: 9 }],
      } as Parameters<typeof createCombat>[1]);
      const cs = s.state;
      const card = cs.units.a!.deck!.hand[0]!;
      const r = reduce(catalog, cs, { type: 'playCard', cardId: card, ...(program.target === 'ally' ? { targetId: 'a' } : {}) });
      expect(r.events[0]?.type).not.toBe('ActionRejected');
      return r.state.units.a!.stress - cs.units.a!.stress;
    };
    expect(strain(['eclipse'])).toBe(strain() + 2);
  });
});

describe('The Catacombs: Raise the Dead (H11)', () => {
  const fallen = (g: GameState) => {
    const ch = g.domus.roster[1]!;
    Object.assign(ch, { status: 'dead', level: 4, xp: 500, scars: ['cold-lungs'], talents: ['x'] });
    g.domus.manes = [{ characterId: ch.id, name: ch.name, classId: ch.classId, level: 4, lastWords: '', lustrum: 2 }];
    return ch.id;
  };
  const raise = (g: GameState, fallenId?: string) => ({ type: 'assignTessera' as const, tesseraId: `t-${g.domus.roster[0]!.id}`, actionId: 'catacombe.raise', ...(fallenId ? { fallenId } : {}) });

  it('opens with Lustrum III', () => {
    expect([1, 2, 3].map((l) => placeOpen(house(l as 1 | 2 | 3), catalog.locations.catacombe!))).toEqual([false, false, true]);
    const g = house(2);
    const id = fallen(g);
    expect(why(interlude(g), raise(g, id))).toBe('Nobody has shown you that door yet');
  });
  it('brings a fallen client back at level 1 with Core cards, for 1,000 debt and 10 Mens, once only', () => {
    const g = house(3);
    const id = fallen(g);
    const debt = totalDebt(g);
    const mens = g.domus.gauges.mens;
    interlude(g, 6);
    expect(why(g, raise(g))).toBe('Pick one of the fallen');
    expect(why(g, raise(g, g.domus.roster[0]!.id))).toBe('Pick one of the fallen');
    g.domus.roster[0]!.stats.resolve = 1;
    const s = ok(g, raise(g, id));
    const ch = s.domus.roster.find((c) => c.id === id)!;
    expect(ch).toMatchObject({ status: 'active', level: 1, xp: 0, scars: [], raised: true, baseDeck: catalog.classes[ch.classId]!.starterDeck });
    expect(ch.talents).toBeUndefined();
    expect(s.domus.manes).toEqual([]);
    expect(totalDebt(s)).toBe(debt + 1000);
    expect(s.domus.gauges.mens).toBe(mens - 10);
    ch.status = 'dead';
    expect(raiseProblem(s, id)).toBe('Nobody comes back twice');
  });
  it('a failed rite costs only the tessera; a full house has no bed', () => {
    const g = interlude(house(3), 1);
    const id = fallen(g);
    g.domus.roster[0]!.stats.resolve = 0;
    const debt = totalDebt(g);
    const s = ok(g, raise(g, id));
    expect(s.domus.roster.find((c) => c.id === id)!.status).toBe('dead');
    expect(totalDebt(s)).toBe(debt);
    while (livingClients(g).length < RULES.rosterMax) g.domus.roster.push({ ...structuredClone(g.domus.roster[0]!), id: `x${g.domus.roster.length}` });
    expect(raiseProblem(g, id)).toBe('The house is full');
  });
  it('the lamps turn denars into Mens', () => {
    const g = interlude(house(3), 6);
    g.domus.roster[0]!.stats.resolve = 1;
    const s = ok(g, { type: 'assignTessera', tesseraId: `t-${g.domus.roster[0]!.id}`, actionId: 'catacombe.lamps' });
    expect(s.domus.gauges.denars).toBe(g.domus.gauges.denars - 300);
    expect(s.domus.gauges.mens).toBe(g.domus.gauges.mens + 12);
  });
});

describe('The truth (GDD §10.3)', () => {
  it('Quintilla before the tenth munus, the Lares before the eleventh, one version only', () => {
    expect(storySceneDue(catalog, house(3, 0))).toBeUndefined();
    expect(storySceneDue(catalog, house(3, 1))?.id).toBe('quintillas-engram');
    let g = ok(interlude(house(3, 1)), { type: 'endInterlude' });
    expect(currentScene(catalog, g)?.id).toBe('quintillas-engram');
    g = ok(g, { type: 'chooseScene', choice: 'upload' });
    expect(g.domus.flags.numen_pact).toBe(true);
    g.domus.cursus.munus = 2;
    expect(storySceneDue(catalog, g)?.id).toBe('lares-truth');
    const whole = structuredClone(g);
    whole.domus.flags['opus-what-the-lares-knows-done'] = true;
    expect(storySceneDue(catalog, whole)?.id).toBe('lares-truth-whole');
    const tell = (s: GameState) => ok({ ...structuredClone(s), domus: { ...structuredClone(s.domus), scene: storySceneDue(catalog, s)!.id } }, { type: 'chooseScene', choice: 'tell' });
    const cold = tell(g);
    const warm = tell(whole);
    for (const s of [cold, warm]) expect(s.domus.flags.lares_truth).toBe(true);
    expect(cold.domus.gauges.fides).toBeLessThan(g.domus.gauges.fides);
    expect(warm.domus.gauges.fides).toBeGreaterThan(g.domus.gauges.fides);
    // Finishing the Opus later does not play the scene again.
    cold.domus.flags['opus-what-the-lares-knows-done'] = true;
    expect(storySceneDue(catalog, cold)).toBeUndefined();
  });
  it('both flags open the Apotheosis to a house of faith', () => {
    const g = house(3, 3);
    g.domus.alliances.augurum = 60;
    g.domus.gauges.mens = 30;
    Object.assign(g.domus.flags, { 'comitia2-faith': true, numen_pact: true });
    expect(endingOpen(g, catalog.endings.apotheosis!)).toBe(false);
    g.domus.flags.lares_truth = true;
    expect(endingOpen(g, catalog.endings.apotheosis!)).toBe(true);
  });
});

describe('Opera of Lustrum III', () => {
  const L3 = ['count-the-votes', 'name-the-emperor', 'open-the-grid', 'torches', 'what-the-lares-knows'];
  it('open in Lustrum III; votes and swords exclude each other', () => {
    const open = (l: 2 | 3) => {
      const g = house(l);
      g.domus.flags.transferKnown = true;
      return openOpera(catalog, g).map((o) => o.id).filter((id) => L3.includes(id)).sort();
    };
    expect(open(2)).toEqual([]);
    expect(open(3)).toEqual([...L3].sort());
    const g = interlude(house(3));
    registerOpera(catalog, g);
    const s = ok(g, { type: 'investOpus', tesseraId: 't-domus', opusId: 'count-the-votes', characterId: g.domus.roster[0]!.id });
    expect(openOpera(catalog, s).map((o) => o.id)).not.toContain('name-the-emperor');
  });
  it('Open the Grid pushes the Eclipse back', () => {
    const g = interlude(house(3), 6);
    clock(g).filled = 8;
    registerOpera(catalog, g);
    g.domus.opera!['open-the-grid']!.progress = 3;
    const s = ok(g, { type: 'investOpus', tesseraId: 't-domus', opusId: 'open-the-grid', characterId: g.domus.roster[0]!.id });
    expect(clock(s).filled).toBe(4);
    expect(eclipseOn(s)).toBe(false);
    expect(s.domus.interlude!.events).toContain('voice-in-the-relay');
  });
});
