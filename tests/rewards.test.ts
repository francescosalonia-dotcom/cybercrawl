import { loadNewGame } from '@aes/content';
import { drawBundles, drawOffer, fromSave, mapOf, newGame, offersFor, reduceGame, RULES, type GameState, type NodeDef } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { BUILD_CARDS, catalog } from './support';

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

function shares(g: GameState, alert: number, n = 10_000) {
  const run = structuredClone(g.run!);
  run.alert = alert;
  const rng = { seed: 99, cursor: 0 };
  const count = { common: 0, uncommon: 0, rare: 0 } as Record<string, number>;
  let total = 0;
  for (let i = 0; i < n / 3; i++)
    for (const id of drawOffer(catalog, g, run, rng)) {
      count[catalog.cards[id]!.rarity]!++;
      total++;
    }
  return { common: (100 * count.common!) / total, uncommon: (100 * count.uncommon!) / total, rare: (100 * count.rare!) / total };
}

/** Win the given node's fight at once and return the state after collect. */
function winAt(g: GameState, nodeType: string) {
  const map = mapOf(catalog, g.run!);
  const node = map.nodes.find((n) => n.type === nodeType)!;
  const s = structuredClone(g);
  s.run!.position = node.id;
  s.run!.visited.push(node.id);
  s.run!.phase = { kind: 'combat', nodeId: node.id };
  s.run!.combat = { ...ok(g, { type: 'enterNode', nodeId: map.start[0]! }).state.run!.combat!, result: 'victory' };
  return ok(s, { type: 'collect' }).state;
}

describe('Prototype rarity (campaign L5, GDD §7.6)', () => {
  it('on 10,000 offered cards at Alert 0 the rarities sit within ±2 points of 60/32/8', () => {
    const s = shares(onMap(), 0);
    expect(Math.abs(s.common - 60)).toBeLessThanOrEqual(2);
    expect(Math.abs(s.uncommon - 32)).toBeLessThanOrEqual(2);
    expect(Math.abs(s.rare - 8)).toBeLessThanOrEqual(2);
  });

  it('the Alert pushes rarity up', () => {
    const g = onMap();
    expect(shares(g, 90).rare).toBeGreaterThan(shares(g, 0).rare + 8);
  });

  it('offers cover only the classes of the living crew, three different cards', () => {
    const g = onMap();
    const run = structuredClone(g.run!);
    const dead = run.party[0]!;
    dead.dead = true;
    const deadClass = g.domus.roster.find((c) => c.id === dead.characterId)!.classId;
    const rng = { seed: 5, cursor: 0 };
    for (let i = 0; i < 500; i++) {
      const offer = drawOffer(catalog, g, run, rng);
      expect(offer).toHaveLength(RULES.offerSize);
      expect(new Set(offer).size).toBe(offer.length);
      for (const id of offer) expect(catalog.cards[id]!.classId).not.toBe(deadClass);
    }
  });

  it('a normal fight gives one offer, an elite two, never a Core card', () => {
    const g = onMap();
    const normal = winAt(g, 'combat');
    expect(normal.run!.phase.kind).toBe('reward');
    expect(normal.run!.offers).toHaveLength(1);
    const elite = mapOf(catalog, g.run!).nodes.some((n) => n.type === 'elite') ? winAt(g, 'elite') : undefined;
    if (elite) expect(elite.run!.offers).toHaveLength(2);
    for (const o of [...normal.run!.offers, ...(elite?.run!.offers ?? [])])
      for (const id of o.bundles.flatMap((b) => b.cards)) expect(['prototype', 'loadout']).toContain(catalog.cards[id]!.source);
  });

  it('the Lustrum Target guarantees a Rare; a contract Target gives two offers', () => {
    const node: NodeDef = { id: 'target', act: 3, col: 13, lane: 1, type: 'target', next: [], seed: 1 };
    const run = onMap().run!;
    expect(offersFor(node, run, true)).toEqual({ count: 1, rareFirst: true });
    expect(offersFor(node, run, false)).toEqual({ count: 2, rareFirst: false });
    const g = onMap();
    const rng = { seed: 3, cursor: 0 };
    for (let i = 0; i < 100; i++)
      for (const b of drawBundles(catalog, g, g.run!, rng, true)) expect(catalog.cards[b.cards[0]!]!.rarity).toBe('rare');
  });

  it('each living client gets three different cards of their class; the dead get none (C90)', () => {
    const g = onMap();
    const run = structuredClone(g.run!);
    const classOf = (id: string) => g.domus.roster.find((c) => c.id === id)!.classId;
    const rng = { seed: 8, cursor: 0 };
    for (let i = 0; i < 200; i++) {
      if (i === 100) run.party[1]!.dead = true;
      const bundles = drawBundles(catalog, g, run, rng);
      expect(bundles.map((b) => b.characterId)).toEqual(run.party.filter((m) => !m.dead).map((m) => m.characterId));
      for (const b of bundles) {
        expect(new Set(b.cards).size).toBe(RULES.offerSize);
        for (const id of b.cards) expect(catalog.cards[id]!.classId).toBe(classOf(b.characterId));
      }
    }
  });

  it('a version 5 save with an offer pending opens as bundles', () => {
    const g = structuredClone(winAt(onMap(), 'combat')) as any;
    g.run.offers = [{ nodeId: 'x', cards: ['gladiator.rusted-trident', 'gladiator.iron-oath', 'augur.backdoor'] }];
    const m = fromSave({ version: 5, savedAt: 'x', game: g });
    expect(m.run!.offers[0]!.bundles.map((b) => b.cards)).toEqual([['gladiator.rusted-trident', 'gladiator.iron-oath'], ['augur.backdoor']]);
    expect(ok(m, { type: 'skipCard' }).state.run!.phase.kind).toBe('map');
  });

  it('each class of the trio has six Prototypes (three common, two uncommon, one rare) besides the 11 cards of its builds', () => {
    for (const cls of ['gladiator', 'augur', 'medicus']) {
      const protos = Object.values(catalog.cards).filter((c) => !c.baseId && c.classId === cls && c.source === 'prototype' && !BUILD_CARDS.includes(c.id));
      expect(protos.map((c) => c.rarity).sort()).toEqual(['common', 'common', 'common', 'rare', 'uncommon', 'uncommon']);
    }
  });
});
