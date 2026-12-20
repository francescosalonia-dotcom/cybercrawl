import { loadEncounter, loadNewGame } from '@aes/content';
import { createCombat, createEngine, gainItem, newGame, reduce, reduceGame, slotsUsed, type CombatState, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

function onMap(seed = 2111): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), seed);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  return ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
}

/** The opening fight with the given consumables and Votives. */
function fight(items: Array<{ itemId: string; qty: number }>, votives: string[] = []): CombatState {
  const enc = loadEncounter('subura-opening', catalog);
  return createCombat(catalog, { ...enc, items, votives }).state;
}

describe('Backpack, consumables and Votives (campaign L6, GDD §7.5, §11.5)', () => {
  it('slots: consumables stack 3, Components 10, Votives take none', () => {
    const run = { backpack: [{ itemId: 'stim-injector', qty: 3 }], components: 0 };
    expect(slotsUsed(catalog, run)).toBe(1);
    expect(slotsUsed(catalog, { ...run, backpack: [{ itemId: 'stim-injector', qty: 4 }] })).toBe(2);
    expect(slotsUsed(catalog, { ...run, components: 10 })).toBe(2);
    expect(slotsUsed(catalog, { ...run, components: 11 })).toBe(3);
    expect(slotsUsed(catalog, { backpack: [{ itemId: 'data-shard', qty: 2 }], components: 0 })).toBe(2);
  });

  it('a full backpack makes you choose: drop something to take it, or leave it', () => {
    let g = onMap();
    g = structuredClone(g);
    const r = g.run!;
    r.backpack = [{ itemId: 'data-shard', qty: 12 }];
    const ev = gainItem(catalog, g, r, 'crash-kit');
    expect(ev[0]?.type).toBe('BackpackFull');
    r.phase = { kind: 'items', nodeId: r.visited[0] ?? 'target' };
    expect(reduceGame(catalog, g, { type: 'takeItem' }).events[0]?.payload.reason).toMatch(/full/);
    let after = ok(g, { type: 'dropItem', itemId: 'data-shard' }).state;
    after = ok(after, { type: 'takeItem' }).state;
    expect(after.run!.backpack).toContainEqual({ itemId: 'crash-kit', qty: 1 });
    expect(after.run!.phase.kind).not.toBe('items');
    const left = ok(g, { type: 'leaveItem' }).state;
    expect(left.run!.backpack).toEqual([{ itemId: 'data-shard', qty: 12 }]);
  });

  it('Votives go on at once and take no room; the Tiber-water Vial calms the crew when found', () => {
    const g = structuredClone(onMap());
    const r = g.run!;
    for (const m of r.party) m.stress = 30;
    gainItem(catalog, g, r, 'tiber-water-vial');
    expect(r.votives).toEqual(['tiber-water-vial']);
    expect(r.party.every((m) => m.stress === 20)).toBe(true);
    expect(slotsUsed(catalog, r)).toBe(0);
  });

  it('Crash Kit brings a flatlined ally back at 25% HP and uses 1 Tempo; the preview changes nothing', () => {
    let s = fight([{ itemId: 'crash-kit', qty: 1 }]);
    const eng = createEngine(catalog);
    // Let the first ally act, and put another one in Flatline.
    while (!s.active) s = reduce(catalog, s, { type: 'advance' }).state;
    const down = Object.values(s.units).find((u) => u.side === 'ally' && u.id !== s.active!.unitId)!;
    s = structuredClone(s);
    s.units[down.id]!.hp = 0;
    s.units[down.id]!.flatline = { tollAt: s.tick + 6 };
    const before = JSON.stringify(s);
    const action = { type: 'useItem', itemId: 'crash-kit', targetId: down.id } as const;
    const pv = eng.preview(s, action);
    expect(pv.ok).toBe(true);
    expect(JSON.stringify(s)).toBe(before);
    const tempo = s.active!.tempoLeft;
    const r = reduce(catalog, s, action);
    expect(r.events.some((e) => e.type === 'UnitStabilized')).toBe(true);
    expect(r.state.units[down.id]!.hp).toBe(Math.floor((down.maxHp * 25) / 100));
    expect(r.state.active!.tempoLeft).toBe(tempo - 1);
    expect(r.state.items ?? []).toEqual([]);
    expect(reduce(catalog, r.state, action).events[0]?.type).toBe('ActionRejected');
  });

  it('Votives in fights: Saint\'s Knucklebone gives Block at the start; Cracked Gladius adds 4 to the first attack only', () => {
    const s0 = fight([], ['saints-knucklebone']);
    // Block lasts until each ally's own turn, so the one acting at tick 0 has already spent it.
    const waiting = Object.values(s0.units).filter((x) => x.side === 'ally' && x.id !== s0.active?.unitId);
    expect(waiting.length).toBeGreaterThan(0);
    for (const u of waiting) expect(u.block).toBe(4);
    let s = fight([], ['cracked-gladius']);
    let plain = fight([]);
    while (!s.active) {
      s = reduce(catalog, s, { type: 'advance' }).state;
      plain = reduce(catalog, plain, { type: 'advance' }).state;
    }
    const attack = s.units[s.active!.unitId]!.deck!.hand.find((id) => catalog.cards[s.cards[id]!.defId]!.type === 'attack' && catalog.cards[s.cards[id]!.defId]!.target === 'enemy');
    expect(attack).toBeDefined();
    const enemy = Object.values(s.units).find((u) => u.side === 'enemy' && u.block === 0)!;
    const a = reduce(catalog, s, { type: 'playCard', cardId: attack!, targetId: enemy.id }).state;
    const b = reduce(catalog, plain, { type: 'playCard', cardId: attack!, targetId: enemy.id }).state;
    expect(b.units[enemy.id]!.hp - a.units[enemy.id]!.hp).toBe(4);
  });

  it('shards are sold at home: their value joins the loot of a kept munus', () => {
    const g = structuredClone(onMap());
    g.run!.backpack = [{ itemId: 'data-shard', qty: 2 }];
    g.run!.phase = { kind: 'debrief', outcome: 'success' };
    const before = g.domus.gauges.denars;
    const after = ok(g, { type: 'closeRun' }).state;
    expect(after.domus.gauges.denars - before).toBe(g.run!.contract!.denars + g.run!.denars + 120);
  });
});
