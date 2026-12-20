import { loadNewGame } from '@aes/content';
import { newGame, reachableNodes, reduceGame, type GameState } from '@aes/engine';
import { playRun } from '@aes/sim';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const fresh = (seed = 2111) => newGame(catalog, loadNewGame(catalog), seed);
const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);

function started(seed = 2111) {
  const g = act(fresh(seed), { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  return act(g, { type: 'setOut' }).state;
}

describe('run skeleton (Munus Zero S1)', () => {
  it('starts with the Munus Zero party at full HP with their base kits, on the map', () => {
    const g = started();
    expect(g.run?.phase.kind).toBe('map');
    expect(g.run?.party.map((p) => p.characterId)).toEqual(['varro', 'iunia', 'aemilia']);
    expect(g.run?.party.map((p) => p.hp)).toEqual([48, 34, 38]);
    expect(g.run?.party[0]?.deck).toHaveLength(8);
    // First attempt: the Lares preset swaps one Core each for Varro and Iunia.
    expect(g.run?.party[0]?.deck.map((c) => c.defId)).toContain('gladiator.arena-roar');
    expect(g.run?.party[1]?.deck.map((c) => c.defId)).toContain('augur.janus-gate');
    expect(g.domus.roster[0]?.baseDeck).not.toContain('gladiator.arena-roar');
    expect(reachableNodes(catalog, g.run!)).toEqual(['n1']);
  });

  it('refuses unreachable and sealed nodes, and a second run', () => {
    const g = started();
    for (const nodeId of ['n2', 's1', 'nope']) {
      const r = act(g, { type: 'enterNode', nodeId });
      expect(r.state).toBe(g);
      expect(r.events[0]?.type).toBe('ActionRejected');
    }
    expect(act(g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).events[0]?.type).toBe('ActionRejected');
  });

  it('launches node 1 with the run party as combat units (character ids, names, run HP)', () => {
    const g = act(started(), { type: 'enterNode', nodeId: 'n1' }).state;
    const c = g.run!.combat!;
    expect(g.run!.phase).toEqual({ kind: 'combat', nodeId: 'n1' });
    expect(Object.keys(c.units).sort()).toEqual(['aemilia', 'cutter', 'iunia', 'varro']);
    expect(c.units.varro!.name).toBe('Varro');
    expect(c.units.cutter!.intent?.targetId).toBe('varro'); // firstTarget remapped from "gladiator"
  });

  it('carries HP, Stress and Alert from node 1 into node 2', () => {
    const { game } = playUntil(started(), 'n2');
    const r = game.run!;
    const c = r.combat!;
    for (const m of r.party) {
      expect(c.units[m.characterId]!.hp).toBe(m.hp);
      expect(c.units[m.characterId]!.stress).toBe(m.stress);
    }
    expect(r.alert).toBeGreaterThanOrEqual(3);
    expect(r.party.some((m) => m.hp < m.maxHp || m.stress > 0)).toBe(true);
  });

  it('the input state is never mutated and the whole run replays identically', () => {
    const g = started();
    const before = JSON.stringify(g);
    const a = playRun(catalog, g, 'heuristic', 99);
    expect(JSON.stringify(g)).toBe(before);
    const b = playRun(catalog, g, 'heuristic', 99);
    expect(JSON.stringify(b.game)).toBe(JSON.stringify(a.game));
  });

  it('a played run ends in a debrief, and closing it updates the house', () => {
    const { game, report } = playRun(catalog, started(), 'heuristic', 5);
    expect(game.run?.phase.kind).toBe('debrief');
    expect(['success', 'failed']).toContain(report.outcome);
    const closed = act(game, { type: 'closeRun' }).state;
    expect(closed.run).toBeUndefined();
    expect(closed.profile.lifetime.munusZeroAttempts).toBe(1);
    if (report.outcome === 'success') {
      // Fee 400, loot 160 (20 + 40 + 40 + 60), and 900 more if the bot signed The Quiet Tax.
      expect(closed.domus.gauges.denars).toBe(800 + 400 + 160 + (closed.domus.flags.vell_leverage ? 900 : 0));
      expect(closed.domus.components).toBe(4);
      expect(closed.profile.flags.munusZeroDone).toBe(true);
      for (const c of closed.domus.roster.filter((x) => x.status === 'active')) expect(c.xp).toBeGreaterThan(30);
    } else {
      expect(closed.domus.roster.every((c) => c.status === 'dead')).toBe(true);
      expect(closed.domus.gauges.fides).toBe(30);
    }
  });
});

/** Bot-play the run until the given node's combat has just started. */
function playUntil(g: GameState, nodeId: string) {
  let game = g;
  for (let i = 0; i < 20000; i++) {
    const r = game.run!;
    if (r.phase.kind === 'combat' && r.phase.nodeId === nodeId) return { game };
    const out = playRun(catalog, game, 'heuristic', 3, 1);
    game = out.game;
  }
  throw new Error('never reached ' + nodeId);
}
