import { laresLines, loadNewGame } from '@aes/content';
import { MIGRATIONS, fromSave, newGame, reduceGame, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { laresFor } from '../src/app/src/game/guide';
import { catalog } from './support';

const fresh = (attempts = 0) => {
  const g = newGame(catalog, loadNewGame(catalog), 5);
  return { ...g, profile: { ...g.profile, lifetime: { ...g.profile.lifetime, munusZeroAttempts: attempts } } };
};
const toNode1 = (g: GameState) => {
  let s = reduceGame(catalog, g, { type: 'startRun', munusId: 'munus-zero', seed: 9 }).state;
  s = reduceGame(catalog, s, { type: 'setOut' }).state;
  return reduceGame(catalog, s, { type: 'enterNode', nodeId: 'n1' }).state;
};
const hand = (g: GameState, unit: string) => g.run!.combat!.units[unit]!.deck!.hand.map((id) => g.run!.combat!.cards[id]!.defId);
const draw = (g: GameState, unit: string) => g.run!.combat!.units[unit]!.deck!.draw.map((id) => g.run!.combat!.cards[id]!.defId);

describe('piloted node 1 (Munus Zero S3)', () => {
  it('first attempt: fixed opening hands and the next draws on top', () => {
    const g = toNode1(fresh(0));
    expect(hand(g, 'iunia')).toEqual(['augur.ping', 'augur.mercurius', 'augur.somnus', 'augur.vulcanus']);
    expect(hand(g, 'varro')).toEqual(['gladiator.gladius-thrust', 'gladiator.shield-bash', 'gladiator.execute', 'gladiator.scutum-up']);
    expect(draw(g, 'varro').slice(0, 3)).toEqual(['gladiator.gladius-thrust', 'gladiator.execute', 'gladiator.arena-roar']);
    // The scripted cards come from the run deck: no extra copies.
    expect(Object.values(g.run!.combat!.cards).filter((c) => c.ownerId === 'varro')).toHaveLength(8);
  });

  it('later attempts: shuffled, not piloted', () => {
    const hands = new Set([1, 2, 3, 4, 5].map((seed) => {
      let s = reduceGame(catalog, fresh(1), { type: 'startRun', munusId: 'munus-zero', seed }).state;
      s = reduceGame(catalog, s, { type: 'setOut' }).state;
      s = reduceGame(catalog, s, { type: 'enterNode', nodeId: 'n1' }).state;
      return hand(s, 'iunia').join();
    }));
    expect(hands.size).toBeGreaterThan(1);
  });
});

describe('Lares lines', () => {
  it('match event, node and payload bounds; each line once', () => {
    const turn = { type: 'TurnEnded', payload: { unitId: 'iunia', tempoSpent: 2 } };
    expect(laresFor(laresLines, [turn], { nodeId: 'n1', seen: new Set() })?.id).toBe('n1-light');
    expect(laresFor(laresLines, [turn], { nodeId: 'n2', seen: new Set() })).toBeUndefined();
    expect(laresFor(laresLines, [{ ...turn, payload: { tempoSpent: 3 } }], { nodeId: 'n1', seen: new Set() })).toBeUndefined();
    expect(laresFor(laresLines, [turn], { nodeId: 'n1', seen: new Set(['n1-light']) })).toBeUndefined();
    expect(laresFor(laresLines, [{ type: 'Delayed', payload: { unitId: 'enforcer' } }], { nodeId: 'n2', seen: new Set() })?.id).toBe('n2-delay');
  });

  it('every line respects the voice rule (≤ 14 words)', () => {
    for (const l of laresLines) expect(l.text.split(/\s+/).length).toBeLessThanOrEqual(14);
  });
});

describe('save migration 1 → 2', () => {
  it('adds card offers to a run saved before S2', () => {
    const g = toNode1(fresh(0)) as unknown as Record<string, any>;
    delete g.run.offers;
    const migrated = fromSave({ version: 1, savedAt: 'x', game: g }, MIGRATIONS, 2);
    expect(migrated.run?.offers).toEqual([]);
  });
});
