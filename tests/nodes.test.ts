import { loadNewGame } from '@aes/content';
import { encounterFromRun, mapOf, newGame, prototypePool, reduceGame, RULES, type GameState, type NodeType } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => String(act(g, a).events[0]?.payload.reason ?? '');

/** On a signed contract's map, with the first entry node turned into `type`, entered. */
function at(type: NodeType, mod?: (g: GameState) => void, seed = 2111): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), seed);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  const g = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  const r = g.run!;
  const map = mapOf(catalog, r);
  const node = { ...map.nodes.find((n) => n.id === map.start[0])! };
  node.type = type;
  delete node.encounter;
  r.map = { ...r.map!, nodes: r.map!.nodes.map((n) => (n.id === node.id ? node : n)) };
  r.denars = 500;
  mod?.(g);
  return ok(g, { type: 'enterNode', nodeId: node.id }).state;
}

describe('Card upgrades (campaign L8)', () => {
  it('every playable card has a + version: same class and art, its own text, built from the base', () => {
    for (const c of Object.values(catalog.cards)) {
      if (c.baseId || c.source === 'system' || c.source === 'implant') continue; // Implant cards come with the chrome, not the deck (L12).
      const up = catalog.cards[`${c.id}+`];
      expect(up, c.id).toBeDefined();
      expect(up!.baseId).toBe(c.id);
      expect(up!.name).toBe(`${c.name}+`);
      expect(up!.classId).toBe(c.classId);
      expect(up!.text).not.toBe(c.text);
    }
    for (const cls of ['gladiator', 'augur', 'medicus'] as const)
      for (const r of ['common', 'uncommon', 'rare'] as const) expect(prototypePool(catalog, cls, r).some((id) => id.endsWith('+'))).toBe(false);
  });
});

describe('Black Market (campaign L8, GDD §7.7)', () => {
  it('stock: Prototypes for living classes, consumables, Components; prices +10% with Invidia >= 40', () => {
    const g = at('market');
    expect(g.run!.phase.kind).toBe('market');
    const stock = g.run!.phase.kind === 'market' ? g.run!.phase.stock : [];
    expect(stock.filter((o) => o.kind === 'card').length).toBeGreaterThan(0);
    expect(stock.filter((o) => o.kind === 'item')).toHaveLength(RULES.marketItems);
    expect(stock.some((o) => o.kind === 'components')).toBe(true);
    const envied = at('market', (s) => (s.domus.gauges.invidia = 45));
    const es = envied.run!.phase.kind === 'market' ? envied.run!.phase.stock : [];
    // Same seed, same stock: every price is the base price ×1.1 (the 20% deal lands on the same line).
    stock.forEach((o, i) => expect(es[i]!.price).toBeGreaterThanOrEqual(o.price));
    expect(es.reduce((n, o) => n + o.price, 0)).toBeGreaterThan(stock.reduce((n, o) => n + o.price, 0));
  });

  it('buying spends run denars and lands the goods; no money, no sale; sold lines stay sold', () => {
    const g = at('market');
    const stock = g.run!.phase.kind === 'market' ? g.run!.phase.stock : [];
    const ci = stock.findIndex((o) => o.kind === 'card');
    const card = stock[ci]!;
    const after = ok(g, { type: 'buy', index: ci }).state;
    expect(after.run!.denars).toBe(500 - card.price);
    if (card.kind === 'card') expect(after.run!.party.find((m) => m.characterId === card.ownerId)!.deck.at(-1)).toMatchObject({ defId: card.cardId, origin: 'run' });
    expect(reason(after, { type: 'buy', index: ci })).toMatch(/Not for sale/);
    const ii = stock.findIndex((o) => o.kind === 'item');
    const withItem = ok(after, { type: 'buy', index: ii }).state;
    expect(withItem.run!.backpack?.length).toBe(1);
    const broke = structuredClone(g);
    broke.run!.denars = 0;
    expect(reason(broke, { type: 'buy', index: ci })).toMatch(/Not enough denars/);
    expect(ok(withItem, { type: 'leaveShop' }).state.run!.phase.kind).toBe('map');
  });
});

describe('Ferrer (campaign L8)', () => {
  it('patch heals 35% of max HP, calm takes 20 Stress; one job per client; it costs run denars', () => {
    const g = at('ferrer', (s) => {
      s.run!.party[0]!.hp = 10;
      s.run!.party[1]!.stress = 50;
    });
    const a = g.run!.party[0]!;
    const patched = ok(g, { type: 'ferrer', service: 'patch', characterId: a.characterId }).state;
    expect(patched.run!.party[0]!.hp).toBe(10 + Math.ceil(a.maxHp * RULES.ferrerPatchPct));
    expect(patched.run!.denars).toBe(500 - RULES.ferrerPatchPrice);
    expect(reason(patched, { type: 'ferrer', service: 'calm', characterId: a.characterId })).toMatch(/One job/);
    const calmed = ok(patched, { type: 'ferrer', service: 'calm', characterId: g.run!.party[1]!.characterId }).state;
    expect(calmed.run!.party[1]!.stress).toBe(30);
    expect(ok(calmed, { type: 'leaveShop' }).state.run!.phase.kind).toBe('map');
  });
});

describe('Refine and Fabrica Upgrade (campaign L8)', () => {
  it('Refine takes the night: the card plays as + in fights; a refined Core is plain again next munus', () => {
    const g = at('latibulum');
    const m = g.run!.party[0]!;
    const core = m.deck.findIndex((c) => catalog.cards[c.defId]!.source === 'core');
    expect(reason(g, { type: 'latibulum', choice: 'refine' })).toMatch(/Pick a card/);
    const r = ok(g, { type: 'latibulum', choice: 'refine', characterId: m.characterId, cardIndex: core });
    expect(r.events[0]!.type).toBe('CardRefined');
    expect(r.state.run!.phase.kind).toBe('map');
    const id = m.deck[core]!.defId;
    expect(r.state.run!.party[0]!.deck[core]!.upgraded).toBe(true);
    const enc = encounterFromRun(catalog, r.state, catalog.encounters['subura-opening']!, 1);
    expect(enc.allies.find((a) => a.unitId === m.characterId)!.deck).toContain(`${id}+`);
    // Close the munus: the Core is not a Prototype and nothing is unlocked for good.
    const s = structuredClone(r.state);
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const home = ok(s, { type: 'closeRun' }).state;
    expect(home.profile.upgraded?.[id]).toBeUndefined();
    expect(home.domus.prototypes.some((p) => p.cardId === id)).toBe(false);
  });

  it('a refined Prototype stays upgraded once stabilized; Fabrica Upgrade unlocks a collection card for good', () => {
    const g = at('latibulum', (s) => s.run!.party[0]!.deck.push({ defId: 'gladiator.rusted-trident', origin: 'run' }));
    const m = g.run!.party[0]!;
    const idx = m.deck.findIndex((c) => c.defId === 'gladiator.rusted-trident');
    const s = structuredClone(ok(g, { type: 'latibulum', choice: 'refine', characterId: m.characterId, cardIndex: idx }).state);
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    let home = ok(s, { type: "closeRun" }).state;
    if (home.domus.interlude) delete home.domus.interlude.events;
    const pi = home.domus.prototypes.findIndex((p) => p.cardId === 'gladiator.rusted-trident');
    expect(home.domus.prototypes[pi]!.upgraded).toBe(true);
    home = structuredClone(home);
    home.domus.components = 9;
    const t = home.domus.interlude!.tesserae.find((x) => x.ownerId === 'domus')!;
    t.value = 6;
    const st = ok(home, { type: 'assignTessera', tesseraId: t.id, actionId: 'fabrica.stabilize', characterId: m.characterId, prototypeIndex: pi }).state;
    expect(st.profile.upgraded?.['gladiator.rusted-trident']).toBe(true);
    // Fabrica Upgrade on another collection card, with a client tessera on a clean roll.
    const g2 = structuredClone(st);
    g2.profile.collection['gladiator.crowd-pleaser'] = 1;
    const t2 = g2.domus.interlude!.tesserae.find((x) => !x.used && x.ownerId !== 'domus' && x.quality !== 'burned')!;
    t2.value = 6;
    t2.quality = 'normal' as typeof t2.quality;
    expect(reason(g2, { type: 'assignTessera', tesseraId: t2.id, actionId: 'fabrica.upgrade' })).toMatch(/card to upgrade/);
    const up = ok(g2, { type: 'assignTessera', tesseraId: t2.id, actionId: 'fabrica.upgrade', cardId: 'gladiator.crowd-pleaser' }).state;
    expect(up.profile.upgraded?.['gladiator.crowd-pleaser']).toBe(true);
    expect(up.domus.components).toBe(g2.domus.components - 2 + (up.domus.interlude!.last!.band === 'exceptional' ? 1 : 0));
  });
});
