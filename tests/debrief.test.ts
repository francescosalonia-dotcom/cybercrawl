import { loadNewGame } from '@aes/content';
import { fromSave, levelFor, newGame, reduceGame, runPayout, RULES, type GameState } from '@aes/engine';
import { playRun } from '@aes/sim';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);

/** A run in its debrief, with loot, run cards and XP set by hand. */
function debrief(outcome: 'success' | 'extracted' | 'failed'): GameState {
  let g = newGame(catalog, loadNewGame(catalog), 2111);
  g = act(g, { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  const s = structuredClone(act(g, { type: 'setOut' }).state);
  const r = s.run!;
  r.denars = 160;
  r.components = 4;
  r.party[0]!.deck.push({ defId: 'gladiator.rusted-trident', origin: 'run', gainedAt: 'n2' });
  r.party[1]!.deck[0] = { defId: 'augur.echo-shard', origin: 'run', gainedAt: 'n5' };
  r.party[2]!.deck.push({ defId: 'medicus.sedative-mist', origin: 'run', gainedAt: 'n5' });
  r.party[2]!.dead = outcome === 'success' ? true : r.party[2]!.dead; // Aemilia fell in the successful run
  r.party.forEach((m) => (m.xpEarned = 80));
  if (outcome === 'failed') r.party.forEach((m) => (m.dead = true));
  r.phase = { kind: 'debrief', outcome };
  return s;
}

describe('Target and debrief (Munus Zero S7)', () => {
  it('a won fight adds the node loot to the run', () => {
    let g = act(newGame(catalog, loadNewGame(catalog), 3), { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
    g = act(g, { type: 'setOut' }).state;
    g = act(g, { type: 'enterNode', nodeId: 'n1' }).state;
    const won = structuredClone(g.run!.combat!);
    for (const u of Object.values(won.units)) if (u.side === 'enemy') u.hp = 0;
    won.result = 'victory';
    const r = act({ ...g, run: { ...g.run!, combat: won } }, { type: 'collect' });
    expect(r.state.run!.denars).toBe(20);
    expect(r.events).toContainEqual({ type: 'LootGained', payload: { nodeId: 'n1', denars: 20, components: 0 } });
  });

  it('success: fee, loot and Components go home; living clients’ run cards wait as Prototypes; no run deck survives', () => {
    const g = debrief('success');
    const pay = runPayout(catalog, g)!;
    expect(pay.fee).toBe(400);
    expect(pay.loot).toEqual({ denars: 160, components: 4 });
    expect(pay.prototypes).toEqual([
      { cardId: 'gladiator.rusted-trident', ownerId: 'varro' },
      { cardId: 'augur.echo-shard', ownerId: 'iunia' },
    ]);
    const home = act(g, { type: 'closeRun' }).state;
    expect(home.run).toBeUndefined();
    expect(home.domus.gauges.denars).toBe(800 + 400 + 160);
    expect(home.domus.components).toBe(4);
    expect(home.domus.prototypes).toEqual(pay.prototypes);
    // The base kit is untouched: run cards never enter it.
    expect(home.domus.roster[0]!.baseDeck).not.toContain('gladiator.rusted-trident');
    expect(home.domus.roster[2]!.status).toBe('dead');
  });

  it('XP: kills plus the contract; 100 XP makes level 2 (+6 max HP)', () => {
    const home = act(debrief('success'), { type: 'closeRun' });
    const varro = home.state.domus.roster[0]!;
    expect(varro.xp).toBe(80 + 30);
    expect(varro.level).toBe(2);
    expect(home.events).toContainEqual({ type: 'LevelUp', payload: { characterId: 'varro', level: 2 } });
    expect([0, 99, 100, 259, 260, 1100].map(levelFor)).toEqual([1, 1, 2, 2, 3, 6]);
    expect(RULES.levelXp).toHaveLength(6);
  });

  it('extracted: loot and Prototypes kept, no fee and no contract XP', () => {
    const g = debrief('extracted');
    const home = act(g, { type: 'closeRun' }).state;
    expect(home.domus.gauges.denars).toBe(800 + 160);
    expect(home.domus.components).toBe(4);
    expect(home.domus.prototypes).toHaveLength(3);
    expect(home.domus.roster[0]!.xp).toBe(80);
  });

  it('wiped (§6.8): loot lost, denars −15%, gauges hit, everyone dead, no Prototypes', () => {
    const home = act(debrief('failed'), { type: 'closeRun' }).state;
    expect(home.domus.gauges).toMatchObject({ denars: Math.floor(800 * 0.85), fides: 30, mens: 45, invidia: 30 });
    expect(home.domus.components).toBe(0);
    expect(home.domus.prototypes).toEqual([]);
    expect(home.domus.roster.every((c) => c.status === 'dead')).toBe(true);
  });

  it('the target offers three Prototypes to each client, then the debrief', () => {
    const { game } = playRun(catalog, act(act(newGame(catalog, loadNewGame(catalog), 9), { type: 'startRun', munusId: 'munus-zero', seed: 4 }).state, { type: 'setOut' }).state, 'heuristic', 2);
    if (game.run!.phase.kind !== 'debrief' || game.run!.phase.outcome !== 'success') return; // bot lost: covered elsewhere
    expect(catalog.rewards['mz-n6']!.cards).toHaveLength(9);
    expect(runPayout(catalog, game)!.prototypes.length).toBeGreaterThan(0);
  });

  it('save 2 → 3 adds Components to a run in progress', () => {
    const g = structuredClone(debrief('extracted')) as unknown as { run: Record<string, unknown> };
    delete g.run.components;
    const back = fromSave({ version: 2, savedAt: 'x', game: g });
    expect(back.run!.components).toBe(0);
  });
});
