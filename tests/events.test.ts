import { loadNewGame } from '@aes/content';
import { applyEffects, checkCondition, eventAvailable, newGame, reachableNodes, reduceGame, type GameState } from '@aes/engine';
import { playRun } from '@aes/sim';
import { describe, expect, it } from 'vitest';
import { arrowSize, arrowsFor, buildEvent } from '../src/app/src/game/present-event';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const home = () => newGame(catalog, loadNewGame(catalog), 2111);

function inRun(): GameState {
  let g = act(home(), { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  g = act(g, { type: 'setOut' }).state;
  return g;
}

/** Run standing at the Publican's door (n4). */
function atPublican(mod?: (g: GameState) => void): GameState {
  const s = structuredClone(inRun());
  s.run!.position = 'n3';
  s.run!.visited = ['n1', 'n2', 'n3'];
  s.run!.party[0]!.hp = 20;
  s.run!.party[0]!.stress = 30;
  mod?.(s);
  return s;
}

describe('event conditions (Munus Zero S5)', () => {
  const g = home(); // fides 50, mens 60, dignitas 20, invidia 20, denars 800
  it('gte, lte and eq read a path in the game state', () => {
    expect(checkCondition(g, { op: 'gte', path: 'domus.gauges.fides', value: 50 })).toBe(true);
    expect(checkCondition(g, { op: 'gte', path: 'domus.gauges.fides', value: 51 })).toBe(false);
    expect(checkCondition(g, { op: 'lte', path: 'domus.gauges.mens', value: 60 })).toBe(true);
    expect(checkCondition(g, { op: 'lte', path: 'domus.gauges.mens', value: 59 })).toBe(false);
    expect(checkCondition(g, { op: 'eq', path: 'domus.lustrum', value: 0 })).toBe(true);
    expect(checkCondition(g, { op: 'eq', path: 'domus.lustrum', value: 1 })).toBe(false);
    // Missing paths and non-numbers never pass a comparison.
    expect(checkCondition(g, { op: 'gte', path: 'run.alert', value: 0 })).toBe(false);
    expect(checkCondition(g, { op: 'lte', path: 'domus.roster', value: 99 })).toBe(false);
  });

  it('flag reads house then profile flags; unset counts as false', () => {
    const s = structuredClone(g);
    expect(checkCondition(s, { op: 'flag', key: 'vell_leverage' })).toBe(false);
    expect(checkCondition(s, { op: 'flag', key: 'vell_leverage', value: false })).toBe(true);
    s.domus.flags.vell_leverage = true;
    expect(checkCondition(s, { op: 'flag', key: 'vell_leverage' })).toBe(true);
    s.profile.flags.munusZeroDone = true;
    expect(checkCondition(s, { op: 'flag', key: 'munusZeroDone' })).toBe(true);
  });

  it('all and any combine conditions', () => {
    const yes = { op: 'gte', path: 'domus.gauges.denars', value: 1 } as const;
    const no = { op: 'flag', key: 'nope' } as const;
    expect(checkCondition(g, { op: 'all', conds: [yes, yes] })).toBe(true);
    expect(checkCondition(g, { op: 'all', conds: [yes, no] })).toBe(false);
    expect(checkCondition(g, { op: 'any', conds: [no, yes] })).toBe(true);
    expect(checkCondition(g, { op: 'any', conds: [no, no] })).toBe(false);
  });

  it('once cards are not drawn again after being seen', () => {
    const def = { ...catalog.events['quiet-tax']!, once: true };
    const s = structuredClone(g);
    expect(eventAvailable(s, def)).toBe(true);
    s.domus.seenEvents.push('quiet-tax');
    expect(eventAvailable(s, def)).toBe(false);
  });
});

describe('event effects (Munus Zero S5)', () => {
  it('gauge and denars clamp to their ranges', () => {
    const s = structuredClone(home());
    applyEffects(catalog, s, [
      { op: 'gauge', gauge: 'fides', delta: 70 },
      { op: 'gauge', gauge: 'mens', delta: -90 },
      { op: 'gauge', gauge: 'dignitas', delta: -200 },
      { op: 'gauge', gauge: 'invidia', delta: 5 },
      { op: 'denars', amount: -1000 },
    ]);
    expect(s.domus.gauges).toEqual({ denars: 0, fides: 100, mens: 0, dignitas: -100, invidia: 25 });
    const ev = applyEffects(catalog, s, [{ op: 'denars', amount: 250 }]);
    expect(ev[0]).toEqual({ type: 'GaugeChanged', payload: { gauge: 'denars', delta: 250, value: 250 } });
  });

  it('flag sets a house flag', () => {
    const s = structuredClone(home());
    applyEffects(catalog, s, [{ op: 'flag', key: 'vell_leverage', value: true }]);
    expect(s.domus.flags.vell_leverage).toBe(true);
  });

  it('stress and hp hit the living crew, or one at random; an event never kills', () => {
    const s = structuredClone(inRun());
    s.run!.party[2]!.dead = true;
    s.run!.party[2]!.hp = 0;
    applyEffects(catalog, s, [
      { op: 'stress', target: 'party', amount: 10 },
      { op: 'hp', target: 'party', amount: -100 },
    ]);
    expect(s.run!.party.map((m) => m.stress)).toEqual([10, 10, 0]);
    expect(s.run!.party.map((m) => m.hp)).toEqual([1, 1, 0]);
    const one = applyEffects(catalog, s, [{ op: 'stress', target: 'random', amount: 5 }]);
    expect(one).toHaveLength(1);
    expect(['varro', 'iunia']).toContain(one[0]!.payload.characterId);
    applyEffects(catalog, s, [{ op: 'hp', target: 'party', amount: 999 }]);
    expect(s.run!.party.map((m) => m.hp)).toEqual([48, 34, 0]);
  });

  it('alert moves within 0–100 and is ignored outside a run', () => {
    const s = structuredClone(inRun());
    applyEffects(catalog, s, [{ op: 'alert', delta: 150 }]);
    expect(s.run!.alert).toBe(100);
    applyEffects(catalog, s, [{ op: 'alert', delta: -500 }]);
    expect(s.run!.alert).toBe(0);
    const h = structuredClone(home());
    expect(applyEffects(catalog, h, [{ op: 'alert', delta: 5 }])).toEqual([]);
  });

  it('debt changes a creditor line, or opens one', () => {
    const s = structuredClone(home());
    applyEffects(catalog, s, [
      { op: 'debt', creditor: 'flavia', delta: 1500 },
      { op: 'debt', creditor: 'vigiles', delta: 300 },
      { op: 'debt', creditor: 'claudia', delta: -20000 },
    ]);
    expect(s.domus.debt.find((d) => d.creditor === 'flavia')!.principal).toBe(13500);
    expect(s.domus.debt.find((d) => d.creditor === 'vigiles')!.principal).toBe(300);
    expect(s.domus.debt.find((d) => d.creditor === 'claudia')!.principal).toBe(0);
  });
});

describe('The Quiet Tax at node 4', () => {
  it('opens as an event card, and Sign pays, costs Fides and leaves Vell leverage', () => {
    const g = act(atPublican(), { type: 'enterNode', nodeId: 'n4' });
    expect(g.state.run!.phase).toEqual({ kind: 'event', nodeId: 'n4', eventId: 'quiet-tax' });
    const r = act(g.state, { type: 'chooseEvent', side: 'right' });
    const d = r.state.domus;
    expect(d.gauges.denars).toBe(800 + 900);
    expect(d.gauges.fides).toBe(40);
    expect(d.flags.vell_leverage).toBe(true);
    expect(d.seenEvents).toEqual(['quiet-tax']);
    expect(r.state.run!.phase.kind).toBe('map');
    expect(reachableNodes(catalog, r.state.run!)).toEqual(['n5']);
    expect(r.events[0]).toMatchObject({ type: 'EventChosen', payload: { side: 'right', label: 'Sign.' } });
  });

  it('Refuse raises Dignitas and Invidia; the crew is untouched', () => {
    const g = act(atPublican(), { type: 'enterNode', nodeId: 'n4' }).state;
    const r = act(g, { type: 'chooseEvent', side: 'left' }).state;
    expect(r.domus.gauges).toMatchObject({ denars: 800, dignitas: 26, invidia: 24, fides: 50 });
    expect(r.run!.party[0]).toMatchObject({ hp: 20, stress: 30 });
    expect(act(r, { type: 'chooseEvent', side: 'left' }).events[0]?.type).toBe('ActionRejected');
  });

  it('once Vell holds leverage, node 4 is a quiet street (no second payout)', () => {
    const g = act(
      atPublican((s) => {
        s.domus.flags.vell_leverage = true;
      }),
      { type: 'enterNode', nodeId: 'n4' },
    ).state;
    expect(g.run!.phase.kind).toBe('stub');
  });

  it('shows effects as arrows: sign and size, never numbers', () => {
    const g = act(atPublican(), { type: 'enterNode', nodeId: 'n4' }).state;
    const vm = buildEvent(catalog, g)!;
    expect(vm.speakerName).toBe('Marcus Vell');
    expect(vm.choices[0].arrows).toEqual([
      { label: 'Dignitas', dir: 'up', size: 2, good: true },
      { label: 'Invidia', dir: 'up', size: 1, good: false },
    ]);
    expect(vm.choices[1].arrows).toEqual([
      { label: 'Denars', dir: 'up', size: 3, good: true },
      { label: 'Fides', dir: 'down', size: 3, good: false },
    ]);
    expect(vm.choices[1].hidden).toBe(true);
    expect(JSON.stringify(vm.choices)).not.toMatch(/900|10|"6"/);
    expect([arrowSize(4), arrowSize(-5), arrowSize(9), arrowSize(10), arrowSize(-40)]).toEqual([1, 2, 2, 3, 3]);
    expect(arrowsFor([{ op: 'stress', target: 'party', amount: -8 }])).toEqual([{ label: 'Crew Stress', dir: 'down', size: 2, good: true }]);
  });

  it('the run bot answers the card', () => {
    const g = act(atPublican(), { type: 'enterNode', nodeId: 'n4' }).state;
    const a = playRun(catalog, g, 'heuristic', 1, 1);
    expect(a.events[0]?.type).toBe('EventChosen');
  });
});
