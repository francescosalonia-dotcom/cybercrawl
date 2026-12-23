/** Honores M6 (C83): the Praetorian Purge, the story scenes and the Opera of Lustrum II. */
import { loadNewGame } from '@aes/content';
import {
  actionComponents, advanceClock, contractOffers, currentScene, enemyScale, endingOpen, interludeThresholds, locationAction, newGame, openOpera, purgeSteps, reduceGame, registerOpera,
  RULES, startInterlude, storySceneDue, totalDebt, type GameState,
} from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r.state;
};
function house(lustrum: 1 | 2 | 3, munus = 0, seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = lustrum;
  g.domus.cursus.munus = munus;
  g.domus.gauges.denars = 5000;
  return g;
}
/** An Interlude just opened, settled and with nothing on the table. */
function interlude(g: GameState): GameState {
  g.domus.interlude = { ...startInterlude(g, []).interlude, events: [] };
  delete g.domus.interlude.events;
  if (g.domus.interlude.kalends === 'due') g.domus.interlude.kalends = 'paid';
  return g;
}
const purge = (g: GameState) => g.domus.clocks.find((c) => c.id === 'praetorian-purge')!;

describe('Praetorian Purge (GDD §8.4)', () => {
  it('moves from Lustrum II with Legio standing and Invidia, one more after a Praetorship by force', () => {
    const steps = (legio: number, invidia: number, force = false) => {
      const g = house(2);
      g.domus.alliances.legio = legio;
      g.domus.gauges.invidia = invidia;
      if (force) g.domus.flags['comitia2-force'] = true;
      return purgeSteps(g);
    };
    expect([steps(0, 0), steps(30, 0), steps(0, 60), steps(30, 60), steps(0, 0, true), steps(30, 60, true)]).toEqual([0, 1, 1, 2, 0, 3]);
    const early = interlude(house(1));
    early.domus.gauges.invidia = 65;
    interludeThresholds(catalog, early);
    expect(purge(early).filled).toBe(0);
  });

  it('full: Curia and Collegia −15, no contract from either for one munus, then the clock starts again', () => {
    const g = interlude(house(2, 1));
    g.domus.gauges.invidia = 60;
    purge(g).filled = 7;
    interludeThresholds(catalog, g);
    expect(g.domus.alliances).toMatchObject({ curia: -15, collegia: -15 });
    expect(purge(g).filled).toBe(0);
    delete g.domus.interlude;
    for (let seed = 1; seed <= 30; seed++) {
      g.domus.rng = { seed, cursor: 0 };
      const offers = contractOffers(catalog, g);
      expect(offers).toHaveLength(3);
      for (const o of offers) expect(['curia', 'collegia']).not.toContain(o.patron);
    }
    let run = ok(ok(g, { type: 'signContract', index: 0 }), { type: 'setOut' });
    run = structuredClone(run);
    run.run!.phase = { kind: 'debrief', outcome: 'success' };
    expect(ok(run, { type: 'closeRun' }).domus.flags.purge).toBeUndefined();
  });
});

describe('Story scenes (Honores M6)', () => {
  it('each sits once, after its munus, in its own Lustrum, never over a Comitia', () => {
    const due = (l: 1 | 2 | 3, m: number) => storySceneDue(catalog, house(l, m))?.id;
    expect([due(1, 1), due(1, 2), due(2, 0), due(2, 1), due(3, 1)]).toEqual([undefined, 'beaten-auctoratus', undefined, 'sluices', undefined]);
    let g = ok(interlude(house(2, 1)), { type: 'endInterlude' });
    expect(currentScene(catalog, g)?.id).toBe('sluices');
    expect(contractOffers(catalog, g)).toEqual([]);
    g = ok(g, { type: 'chooseScene', choice: 'evacuate' });
    expect(contractOffers(catalog, g)).toHaveLength(3);
    expect(storySceneDue(catalog, g)).toBeUndefined();
    g.domus.cursus.munus = 2;
    expect(storySceneDue(catalog, g)?.id).toBe('grandfathers-transfer');
    g.domus.flags['scene-grandfathers-transfer'] = true;
    g.domus.cursus.munus = 3;
    expect(storySceneDue(catalog, g)?.id).toBe('ledger-page');
  });

  it('the sluices: the next munus meets enemies 15% weaker, only that one', () => {
    const g = house(2, 1);
    g.domus.scene = 'sluices';
    let s = ok(g, { type: 'chooseScene', choice: 'open' });
    const m = catalog.munera['campus-raid']!;
    expect(enemyScale(s, m)).toBeCloseTo(RULES.enemyScaleByTier[2]! * (1 - RULES.floodedEnemies));
    s = structuredClone(ok(ok(s, { type: 'signContract', index: 0 }), { type: 'setOut' }));
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    expect(enemyScale(ok(s, { type: 'closeRun' }), m)).toBe(RULES.enemyScaleByTier[2]);
  });

  it('the page: kept, it opens the Tabulae Novae; given to Vell, it cuts the debt and shuts that road', () => {
    const at = (choice: string) => {
      const g = house(2, 3);
      g.domus.scene = 'ledger-page';
      g.domus.alliances.collegia = 60;
      g.domus.gauges.dignitas = -50;
      g.domus.gauges.fides = 60;
      return { before: totalDebt(g), s: ok(g, { type: 'chooseScene', choice }) };
    };
    const kept = at('keep');
    expect(endingOpen(kept.s, catalog.endings['tabulae-novae']!)).toBe(true);
    expect(totalDebt(kept.s)).toBe(kept.before);
    const given = at('give');
    expect(totalDebt(given.s)).toBe(given.before - 2000);
    expect(given.s.domus.flags.vell_leverage).toBe(true);
    expect(endingOpen(given.s, catalog.endings['tabulae-novae']!)).toBe(false);
  });
});

describe('Opera of Lustrum II', () => {
  const five = ['teach-the-hands', 'rufus-muster', 'the-amnesty', 'safe-houses', 'quintillas-thread'];
  const open = (g: GameState) => openOpera(catalog, g).map((o) => o.id).filter((id) => five.includes(id));
  const invest = (start: GameState, opusId: string, times: number) => {
    let g = start;
    for (let i = 0; i < times; i++) {
      g = structuredClone(g);
      const ch = g.domus.roster.find((c) => c.status === 'active')!;
      ch.stats = { brawn: 0, craft: 0, voice: 0, streets: 0, resolve: 0 };
      g.domus.interlude!.tesserae = [{ id: `t${i}`, ownerId: ch.id, value: 6, quality: 'healthy', used: false }] as never;
      g = ok(g, { type: 'investOpus', tesseraId: `t${i}`, opusId, characterId: ch.id });
    }
    return g;
  };

  it('open in Lustrum II only; the Thread needs the revelation, the Amnesty a friendly Aurelia', () => {
    expect(open(house(1))).toEqual([]);
    const g = house(2);
    expect(open(g).sort()).toEqual(['rufus-muster', 'safe-houses', 'teach-the-hands', 'the-amnesty']);
    g.domus.flags.transferKnown = true;
    g.domus.flags.aureliaHostile = true;
    expect(open(g).sort()).toEqual(['quintillas-thread', 'rufus-muster', 'safe-houses', 'teach-the-hands']);
  });

  it('the Legio and the Collegia exclude each other', () => {
    const g = interlude(house(2));
    registerOpera(catalog, g);
    expect(open(invest(g, 'rufus-muster', 1))).not.toContain('safe-houses');
    expect(open(invest(g, 'safe-houses', 1))).not.toContain('rufus-muster');
  });

  it('done: the Amnesty clears the debt bar, the hands save a Component, the safe houses slow the Purge', () => {
    const g = interlude(house(2));
    advanceClock(g, 'praetorian-purge', 4);
    registerOpera(catalog, g);
    expect(invest(g, 'the-amnesty', 5).domus.flags.amnesty).toBe(true);
    const upgrade = locationAction(catalog, 'fabrica.upgrade')!;
    expect(actionComponents(invest(g, 'teach-the-hands', 4), upgrade)).toBe(actionComponents(g, upgrade) - 1);
    const safe = invest(g, 'safe-houses', 4);
    expect(purge(safe).filled).toBe(2);
    expect(safe.domus.alliances.collegia).toBe(10);
    expect(safe.domus.interlude!.events).toContain('knock-on-the-wall');
  });
});
