import { loadNewGame } from '@aes/content';
import { ALERT, alertLootMult, alertTier, mapOf, newGame, reachableNodes, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** A signed Lustrum I contract on its map, with the Alert set to `alert`. */
function onMap(alert: number, seed = 2111, index = 0): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), seed);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  let g = ok(g0, { type: 'signContract', index }).state;
  g = ok(g, { type: 'setOut' }).state;
  g.run!.alert = alert;
  return g;
}

/** Enter the first normal fight reachable from the start; undefined if none. */
function enterFight(g: GameState) {
  const map = mapOf(catalog, g.run!);
  const id = reachableNodes(catalog, g.run!).find((n) => map.nodes.find((x) => x.id === n)?.type === 'combat');
  if (!id) return undefined;
  const node = map.nodes.find((x) => x.id === id)!;
  return { node, r: ok(g, { type: 'enterNode', nodeId: id }) };
}

describe('Vigiles Alert (campaign L4, GDD §7.4)', () => {
  it('tiers: 0 below 30, then 30, 60, 90 and Lockdown at 100', () => {
    expect([0, 29, 30, 59, 60, 89, 90, 99, 100].map(alertTier)).toEqual([0, 0, 30, 30, 60, 60, 90, 90, 100]);
  });

  it('§9.4: a contract starts with Invidia / 5 Alert; the Munus Zero starts at 0', () => {
    const g0 = newGame(catalog, loadNewGame(catalog), 1);
    g0.profile.flags.munusZeroDone = true;
    g0.domus.lustrum = 1;
    g0.domus.gauges.invidia = 47;
    expect(ok(g0, { type: 'signContract', index: 0 }).state.run!.alert).toBe(9);
    const mz = newGame(catalog, loadNewGame(catalog), 1);
    mz.domus.gauges.invidia = 47;
    expect(ok(mz, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).state.run!.alert).toBe(0);
  });

  it('30: a normal fight gets a reinforcement (one more enemy, or one tick sooner when the line is full)', () => {
    const calm = enterFight(onMap(29))!;
    const hot = enterFight(onMap(30))!;
    const n0 = Object.values(calm.r.state.run!.combat!.units).filter((u) => u.side === 'enemy').length;
    const n1 = Object.values(hot.r.state.run!.combat!.units).filter((u) => u.side === 'enemy').length;
    expect(hot.r.events.some((e) => e.type === 'ReinforcementArrived')).toBe(true);
    expect(calm.r.events.some((e) => e.type === 'ReinforcementArrived')).toBe(false);
    if (n0 < RULES.maxEnemies) expect(n1).toBe(n0 + 1);
    else expect(n1).toBe(n0);
  });

  it('60: some normal fights become patrols (elite fights) that pay +20% loot', () => {
    let patrols = 0;
    let fights = 0;
    for (let seed = 0; seed < 200; seed++) {
      const f = enterFight(onMap(60, seed, seed % 3));
      if (!f) continue;
      fights++;
      const patrol = f.r.events.find((e) => e.type === 'PatrolMet');
      if (!patrol) continue;
      patrols++;
      expect(f.r.state.run!.patrols).toContain(f.node.id);
      expect(catalog.encounters[String(patrol.payload.encounter)]).toBeDefined();
      // Win at once and check the loot: base × (1 + 10% per 20 Alert) × 1.2.
      const s = structuredClone(f.r.state);
      s.run!.combat!.result = 'victory';
      const got = ok(s, { type: 'collect' }).events.find((e) => e.type === 'LootGained')!;
      expect(got.payload.denars).toBe(Math.round(f.node.loot!.denars * alertLootMult(s.run!.alert + RULES.runAlertPerCombat) * RULES.alertPatrolLoot));
    }
    expect(fights).toBeGreaterThan(100);
    expect(patrols / fights).toBeGreaterThan(0.2);
    expect(patrols / fights).toBeLessThan(0.5);
    // Below 60, never.
    for (let seed = 0; seed < 50; seed++) expect(enterFight(onMap(59, seed))?.r.events.some((e) => e.type === 'PatrolMet') ?? false).toBe(false);
  });

  it('90: the cohorts tier is reached (rarer Prototypes arrive with the rarity pools, L5)', () => {
    expect(alertTier(90)).toBe(ALERT.cohorts);
  });

  it('loot +10% for every 20 Alert', () => {
    expect([0, 19, 20, 45, 60, 99, 100].map(alertLootMult)).toEqual([1, 1, 1.1, 1.2, 1.3, 1.4, 1.5]);
  });

  it('100: Lockdown sends every road to the Target, and Extract is refused with a reason', () => {
    const g = onMap(100);
    expect(reachableNodes(catalog, g.run!)).toEqual(['target']);
    const s = structuredClone(g);
    const refuge = mapOf(catalog, s.run!).nodes.find((n) => n.type === 'latibulum')!;
    s.run!.position = refuge.id;
    s.run!.phase = { kind: 'latibulum', nodeId: refuge.id };
    const r = reduceGame(catalog, s, { type: 'latibulum', choice: 'extract' });
    expect(r.events[0]).toEqual({ type: 'ActionRejected', payload: { reason: 'Lockdown: the Vigiles hold every exit' } });
    // Below 100 the crew may still leave.
    s.run!.alert = 99;
    expect(reduceGame(catalog, s, { type: 'latibulum', choice: 'extract' }).events[0]?.type).toBe('RunExtracted');
  });
});
