import { loadNewGame } from '@aes/content';
import { mapOf, newGame, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** A signed Lustrum I contract standing in its first refuge, every client at 10 HP. */
function atRefuge(): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), 2111);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  const g = ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
  const refuge = mapOf(catalog, g.run!).nodes.find((n) => n.type === 'latibulum')!;
  g.run!.position = refuge.id;
  g.run!.phase = { kind: 'latibulum', nodeId: refuge.id };
  for (const m of g.run!.party) m.hp = 10;
  return g;
}

describe('Lustrum I balance (campaign L17, DECISIONS C62)', () => {
  it('Rest on a contract map heals 40% of max HP, more than the Munus Zero 25%', () => {
    expect(RULES.latibulumRestPctContract).toBeGreaterThan(RULES.latibulumRestPct);
    const g = atRefuge();
    const after = ok(g, { type: 'latibulum', choice: 'rest' }).state;
    for (const m of after.run!.party) expect(m.hp).toBe(Math.min(m.maxHp, 10 + Math.floor(m.maxHp * RULES.latibulumRestPctContract)));
  });

  it('Brutus Kael: 300 HP, Net and Trident hits for 30', () => {
    expect(catalog.enemies['brutus-kael']!.hp).toBe(300);
    const e = catalog.intents['brutus.net-trident']!.effects[0]!;
    expect(e.op === 'damage' && e.amount).toBe(30);
  });
});
