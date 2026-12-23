import { loadNewGame } from '@aes/content';
import { newGame, reduceGame, RULES, type GameAction, type GameState } from '@aes/engine';
import { playRun } from '@aes/sim';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: GameAction) => reduceGame(catalog, g, a);
const rejected = (g: GameState, a: GameAction) => {
  const r = act(g, a);
  expect(r.events[0]?.type).toBe('ActionRejected');
  expect(r.state).toBe(g);
  return String(r.events[0]?.payload.reason);
};

/** A second attempt (no preset), with some advanced cards owned. */
function setup(collection: Record<string, number> = {}) {
  let g = newGame(catalog, loadNewGame(catalog), 1);
  g = { ...g, profile: { ...g.profile, collection, lifetime: { ...g.profile.lifetime, munusZeroAttempts: 1 } } };
  return act(g, { type: 'startRun', munusId: 'munus-zero', seed: 3 }).state;
}

/** Put the run in a reward phase with the given offer (bypassing the fight). */
function withOffer(g: GameState, cards: string[]): GameState {
  const s = structuredClone(g);
  s.run!.phase = { kind: 'reward', nodeId: 'n2' };
  s.run!.position = 'n2';
  s.run!.visited = ['n1', 'n2'];
  const owner = { gladiator: 'varro', augur: 'iunia', medicus: 'aemilia' } as Record<string, string>;
  s.run!.offers = [{ nodeId: 'n2', bundles: cards.map((id) => ({ characterId: owner[id.split('.')[0]!]!, cards: [id] })) }];
  return s;
}

describe('run-start kit (DECISIONS E, D2)', () => {
  it('first Munus Zero attempt: the Lares preset, no configuration', () => {
    const g = act(newGame(catalog, loadNewGame(catalog), 1), { type: 'startRun', munusId: 'munus-zero', seed: 3 }).state;
    expect(g.run?.phase.kind).toBe('setup');
    expect(rejected(g, { type: 'configureDeck', characterId: 'varro', index: 0, cardId: 'gladiator.gladius-thrust' })).toMatch(/Lares/);
  });

  it('swaps an owned advanced card into the base kit, for this run and the next', () => {
    const g = setup({ 'gladiator.arena-roar': 1 });
    const i = g.domus.roster[0]!.baseDeck.indexOf('gladiator.shield-bash');
    const s = act(g, { type: 'configureDeck', characterId: 'varro', index: i, cardId: 'gladiator.arena-roar' }).state;
    expect(s.domus.roster[0]!.baseDeck[i]).toBe('gladiator.arena-roar');
    expect(s.run!.party[0]!.deck[i]!.defId).toBe('gladiator.arena-roar');
  });

  it('refuses cards not owned, of another class, beyond owned copies, or removing the last copy of a Core', () => {
    const g = setup({ 'gladiator.arena-roar': 1, 'gladiator.retiarius-net': 2 });
    expect(rejected(g, { type: 'configureDeck', characterId: 'varro', index: 0, cardId: 'gladiator.thumbs-down' })).toMatch(/collection/);
    expect(rejected(g, { type: 'configureDeck', characterId: 'varro', index: 0, cardId: 'augur.terminus' })).toMatch(/class/);
    let s = act(g, { type: 'configureDeck', characterId: 'varro', index: 7, cardId: 'gladiator.arena-roar' }).state;
    expect(rejected(s, { type: 'configureDeck', characterId: 'varro', index: 6, cardId: 'gladiator.arena-roar' })).toMatch(/own 1/);
    s = act(s, { type: 'configureDeck', characterId: 'varro', index: 0, cardId: 'gladiator.retiarius-net' }).state;
    // Index 1 is the second Gladius Thrust: replacing it would leave none.
    expect(rejected(s, { type: 'configureDeck', characterId: 'varro', index: 1, cardId: 'gladiator.retiarius-net' })).toMatch(/at least one Gladius Thrust/);
  });

  it(`allows at most ${RULES.maxKitSwaps} advanced cards and ${RULES.maxCopies} copies`, () => {
    const owned = { 'gladiator.arena-roar': 2, 'gladiator.retiarius-net': 2, 'gladiator.blood-for-the-crowd': 2 };
    let g = setup(owned);
    // Base kit order: thrust, thrust, scutum, scutum, execute, execute, bash, bash.
    for (const [i, id] of [[1, 'gladiator.arena-roar'], [3, 'gladiator.arena-roar'], [5, 'gladiator.retiarius-net'], [7, 'gladiator.retiarius-net']] as const)
      g = act(g, { type: 'configureDeck', characterId: 'varro', index: i, cardId: id }).state;
    expect(g.domus.roster[0]!.baseDeck.filter((id) => catalog.cards[id]!.source !== 'core')).toHaveLength(4);
    expect(rejected(g, { type: 'configureDeck', characterId: 'varro', index: 6, cardId: 'gladiator.blood-for-the-crowd' })).toMatch(/At most 4/);
  });

  it('setOut moves to the map', () => {
    expect(act(setup(), { type: 'setOut' }).state.run?.phase.kind).toBe('map');
  });
});

describe('card gains in the run (DECISIONS E, D2, D3)', () => {
  const base = () => withOffer(act(setup(), { type: 'setOut' }).state, ['gladiator.rusted-trident', 'augur.echo-shard', 'medicus.back-alley-suture']);

  it('add: the card joins its owner run deck as a run card; the base kit is untouched', () => {
    const g = base();
    const s = act(g, { type: 'takeCard', characterId: 'iunia', cardId: 'augur.echo-shard', mode: 'add' }).state;
    const iunia = s.run!.party.find((p) => p.characterId === 'iunia')!;
    expect(iunia.deck).toHaveLength(9);
    expect(iunia.deck[8]).toEqual({ defId: 'augur.echo-shard', origin: 'run', gainedAt: 'n2' });
    expect(s.domus.roster.find((c) => c.id === 'iunia')!.baseDeck).toHaveLength(8);
    // The other two still have a card to choose; leaving the rest closes the offer.
    expect(s.run!.phase.kind).toBe('reward');
    expect(s.run!.offers[0]!.bundles.map((b) => b.taken)).toEqual([undefined, 'augur.echo-shard', undefined]);
    expect(rejected(s, { type: 'takeCard', characterId: 'iunia', cardId: 'augur.echo-shard', mode: 'add' })).toMatch(/One card each/);
    const left = act(s, { type: 'skipCard' });
    expect(left.events[0]?.payload.cards).toEqual(['gladiator.rusted-trident', 'medicus.back-alley-suture']);
    expect(left.state.run!.offers).toHaveLength(0);
    expect(left.state.run!.phase.kind).toBe('map');
  });

  it('one card each: the offer closes when every client has taken theirs (C90)', () => {
    let g = base();
    expect(rejected(g, { type: 'takeCard', characterId: 'varro', cardId: 'augur.echo-shard', mode: 'add' })).toMatch(/offer/);
    g = act(g, { type: 'takeCard', characterId: 'varro', cardId: 'gladiator.rusted-trident', mode: 'add' }).state;
    g = act(g, { type: 'takeCard', characterId: 'iunia', cardId: 'augur.echo-shard', mode: 'replace', replaceIndex: 0 }).state;
    expect(g.run!.phase.kind).toBe('reward');
    g = act(g, { type: 'takeCard', characterId: 'aemilia', cardId: 'medicus.back-alley-suture', mode: 'add' }).state;
    expect(g.run!.phase.kind).toBe('map');
    expect(g.run!.party.map((p) => p.deck.length)).toEqual([9, 8, 9]);
  });

  it('replace: any card can go, Cores included, even the last copy', () => {
    let g = base();
    const s1 = act(g, { type: 'takeCard', characterId: 'varro', cardId: 'gladiator.rusted-trident', mode: 'replace', replaceIndex: 0 }).state;
    expect(s1.run!.party[0]!.deck[0]!.defId).toBe('gladiator.rusted-trident');
    g = withOffer(s1, ['gladiator.rusted-trident']);
    const s2 = act(g, { type: 'takeCard', characterId: 'varro', cardId: 'gladiator.rusted-trident', mode: 'replace', replaceIndex: 1 }).state;
    expect(s2.run!.party[0]!.deck.filter((c) => c.defId === 'gladiator.gladius-thrust')).toHaveLength(0);
    expect(s2.run!.party[0]!.deck).toHaveLength(8);
  });

  it('leave it, and the limits: not on offer, third copy, full deck, missing replace target', () => {
    const g = base();
    expect(act(g, { type: 'skipCard' }).state.run!.phase.kind).toBe('map');
    expect(rejected(g, { type: 'takeCard', characterId: 'varro', cardId: 'gladiator.thumbs-down', mode: 'add' })).toMatch(/offer/);
    expect(rejected(g, { type: 'takeCard', characterId: 'iunia', cardId: 'augur.echo-shard', mode: 'replace' })).toMatch(/Pick/);
    const two = structuredClone(g);
    two.run!.party[1]!.deck.push({ defId: 'augur.echo-shard', origin: 'run' }, { defId: 'augur.echo-shard', origin: 'run' });
    expect(rejected(two, { type: 'takeCard', characterId: 'iunia', cardId: 'augur.echo-shard', mode: 'add' })).toMatch(/2 copies/);
    const full = structuredClone(g);
    while (full.run!.party[2]!.deck.length < RULES.deckMax) full.run!.party[2]!.deck.push({ defId: 'medicus.patch', origin: 'base' });
    expect(rejected(full, { type: 'takeCard', characterId: 'aemilia', cardId: 'medicus.back-alley-suture', mode: 'add' })).toMatch(/full/);
    expect(act(full, { type: 'takeCard', characterId: 'aemilia', cardId: 'medicus.back-alley-suture', mode: 'replace', replaceIndex: 19 }).events[0]?.type).toBe('CardGained');
  });

  it('a gained card shows up in the next fight', () => {
    let g = base();
    g = act(g, { type: 'takeCard', characterId: 'varro', cardId: 'gladiator.rusted-trident', mode: 'add' }).state;
    g = act(g, { type: 'skipCard' }).state;
    g = act(g, { type: 'enterNode', nodeId: 'n3' }).state; // refuge
    g = act(g, { type: 'latibulum', choice: 'rest' }).state;
    g = act(g, { type: 'enterNode', nodeId: 'n4' }).state; // The Quiet Tax
    g = act(g, { type: 'chooseEvent', side: 'left' }).state;
    g = act(g, { type: 'enterNode', nodeId: 'n5' }).state;
    const c = g.run!.combat!;
    const varroCards = Object.values(c.cards).filter((x) => x.ownerId === 'varro').map((x) => x.defId);
    expect(varroCards).toContain('gladiator.rusted-trident');
    expect(varroCards).toHaveLength(9);
  });

  it('winning node 2 opens the card offer, three cards for each client', () => {
    let g = act(setup(), { type: 'setOut' }).state;
    for (let i = 0; i < 20000 && g.run!.phase.kind !== 'reward'; i++) g = playRun(catalog, g, 'heuristic', 4, 1).game;
    expect(g.run!.phase).toEqual({ kind: 'reward', nodeId: 'n2' });
    expect(g.run!.offers[0]!.bundles).toEqual([
      { characterId: 'varro', cards: ['gladiator.rusted-trident', 'gladiator.crowd-pleaser', 'gladiator.chain-sweep'] },
      { characterId: 'iunia', cards: ['augur.echo-shard', 'augur.backdoor', 'augur.packet-storm'] },
      { characterId: 'aemilia', cards: ['medicus.back-alley-suture', 'medicus.field-graft', 'medicus.bone-saw'] },
    ]);
  });
});
