import { loadNewGame } from '@aes/content';
import { newGame, reachableNodes, reduceGame, RULES, type GameState } from '@aes/engine';
import { playRun } from '@aes/sim';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);

/** A run standing before the refuge (n3), with worn clients and some Alert. */
function atRefugeDoor(mod?: (g: GameState) => void): GameState {
  let g = newGame(catalog, loadNewGame(catalog), 2111);
  g = act(g, { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  g = act(g, { type: 'setOut' }).state;
  const s = structuredClone(g);
  const r = s.run!;
  r.position = 'n2';
  r.visited = ['n1', 'n2'];
  r.alert = 15;
  const [varro, iunia, aemilia] = r.party;
  varro!.hp = 10; // max 48: +19 → 29
  varro!.stress = 60;
  iunia!.hp = 30; // max 34: +13 capped at 34
  iunia!.stress = 10;
  iunia!.afflictions = ['paranoid'];
  aemilia!.dead = true;
  aemilia!.hp = 0;
  aemilia!.stress = 50;
  mod?.(s);
  return s;
}

function inRefuge(mod?: (g: GameState) => void): GameState {
  const g = act(atRefugeDoor(mod), { type: 'enterNode', nodeId: 'n3' }).state;
  expect(g.run!.phase).toEqual({ kind: 'latibulum', nodeId: 'n3' });
  return g;
}

describe('Latibulum (Munus Zero S4)', () => {
  it('Rest heals 40% of max HP, rounded down, never past the max; the dead stay dead', () => {
    const g = inRefuge();
    const r = act(g, { type: 'latibulum', choice: 'rest' });
    const p = r.state.run!.party;
    expect(p[0]!.hp).toBe(10 + Math.floor(48 * RULES.latibulumRestPct));
    expect(p[1]!.hp).toBe(34);
    expect(p[2]!.hp).toBe(0);
    expect(p.map((m) => m.stress)).toEqual([60, 10, 50]);
    expect(r.state.run!.alert).toBe(15);
    expect(r.state.run!.phase.kind).toBe('map');
    expect(reachableNodes(catalog, r.state.run!)).toEqual(['n4']);
    expect(r.events[0]).toMatchObject({ type: 'RefugeUsed', payload: { choice: 'rest', alert: 0 } });
  });

  it('Calm removes 25 Stress (not below 0) and lowers Alert by 20 (not below 0)', () => {
    const r = act(inRefuge(), { type: 'latibulum', choice: 'calm' });
    const p = r.state.run!.party;
    expect(p.map((m) => m.stress)).toEqual([35, 0, 50]);
    expect(p.map((m) => m.hp)).toEqual([10, 30, 0]);
    expect(r.state.run!.alert).toBe(0);
    const high = act(
      inRefuge((s) => {
        s.run!.alert = 45;
      }),
      { type: 'latibulum', choice: 'calm' },
    );
    expect(high.state.run!.alert).toBe(25);
  });

  it('only one choice per refuge, and never outside one', () => {
    const g = inRefuge();
    const once = act(g, { type: 'latibulum', choice: 'rest' }).state;
    const again = act(once, { type: 'latibulum', choice: 'calm' });
    expect(again.state).toBe(once);
    expect(again.events[0]?.type).toBe('ActionRejected');
  });

  it('Refine is refused with a reason in the Munus Zero', () => {
    const g = inRefuge();
    const r = act(g, { type: 'latibulum', choice: 'refine' });
    expect(r.state).toBe(g);
    expect(r.events[0]).toMatchObject({ type: 'ActionRejected' });
    expect(String(r.events[0]!.payload.reason)).toMatch(/workbench/);
  });

  it('Extract ends the munus with the loot and no fee', () => {
    const g = inRefuge((s) => {
      s.run!.denars = 35;
    });
    const r = act(g, { type: 'latibulum', choice: 'extract' });
    expect(r.state.run!.phase).toEqual({ kind: 'debrief', outcome: 'extracted' });
    const closed = act(r.state, { type: 'closeRun' });
    expect(closed.events[0]).toMatchObject({ type: 'RunClosed', payload: { outcome: 'extracted', denars: 35 } });
    expect(closed.state.domus.gauges.denars).toBe(800 + 35);
    expect(closed.state.profile.lifetime.munusZeroAttempts).toBe(1);
    expect(closed.state.profile.flags.munusZeroDone).toBeFalsy();
    // Survivors carry their Stress home; the fallen are lost.
    const roster = closed.state.domus.roster;
    expect(roster.find((c) => c.id === 'varro')!.stressCarry).toBe(60);
    expect(roster.find((c) => c.id === 'aemilia')!.status).toBe('dead');
  });

  it('afflictions last from node to node until the munus ends', () => {
    const g = act(inRefuge(), { type: 'latibulum', choice: 'calm' }).state;
    expect(g.run!.party[1]!.afflictions).toEqual(['paranoid']);
    // Into the next fight: the affliction is on the combat unit.
    const s = structuredClone(g);
    s.run!.position = 'n4';
    s.run!.visited.push('n4');
    const fight = act(s, { type: 'enterNode', nodeId: 'n5' }).state;
    expect(fight.run!.combat!.units.iunia!.afflictions).toEqual(['paranoid']);
    // Cleared at home.
    const ended = structuredClone(fight);
    ended.run!.phase = { kind: 'debrief', outcome: 'extracted' };
    delete ended.run!.combat;
    const home = act(ended, { type: 'closeRun' }).state;
    expect(home.domus.roster.find((c) => c.id === 'iunia')!.afflictions).toEqual([]);
  });

  it('the run bot passes the refuge (Calm when worn out, otherwise Rest)', () => {
    const worn = inRefuge((s) => {
      for (const m of s.run!.party) m.stress = 80;
    });
    const a = playRun(catalog, worn, 'heuristic', 1, 1);
    expect(a.events[0]).toMatchObject({ type: 'RefugeUsed', payload: { choice: 'calm' } });
    const b = playRun(catalog, inRefuge(), 'heuristic', 1, 1);
    expect(b.events[0]).toMatchObject({ type: 'RefugeUsed', payload: { choice: 'rest' } });
  });
});
