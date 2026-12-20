import { loadNewGame } from '@aes/content';
import { newGame, reduceGame, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** First attempt lost at the Target: Varro dead, one card already stabilized in the collection. */
function afterLostAttempt(mod?: (g: GameState) => void): { game: GameState; events: string[] } {
  let g = newGame(catalog, loadNewGame(catalog), 2111);
  g = ok(g, { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  const s = structuredClone(ok(g, { type: 'setOut' }).state);
  s.profile.collection['gladiator.crowd-pleaser'] = 1;
  s.run!.party[0]!.dead = true;
  s.run!.phase = { kind: 'debrief', outcome: 'failed' };
  mod?.(s);
  g = ok(s, { type: 'closeRun' }).state;
  g = ok(g, { type: 'missKalends' }).state;
  const end = ok(g, { type: 'endInterlude' });
  return { game: end.state, events: end.events.map((e) => e.type) };
}

describe('Munus Zero as a roguelite (D13, plan §2.1, S9)', () => {
  it('a lost attempt keeps the collection and the Publican sends a stand-in on credit', () => {
    const before = newGame(catalog, loadNewGame(catalog), 2111).domus.debt.reduce((n, l) => n + l.principal, 0);
    const { game, events } = afterLostAttempt();
    expect(game.profile.collection['gladiator.crowd-pleaser']).toBe(1);
    expect(game.profile.lifetime.munusZeroAttempts).toBe(1);
    expect(game.domus.roster.find((c) => c.id === 'varro')?.status).toBe('dead');
    const standIn = game.domus.roster.find((c) => c.id === 'brutus')!;
    expect(standIn).toMatchObject({ classId: 'gladiator', status: 'active', origin: 'nexus', level: 1 });
    expect(events).toContain('StandInSent');
    const after = game.domus.debt.reduce((n, l) => n + l.principal, 0);
    expect(after).toBeGreaterThanOrEqual(before + 1500);
    expect(game.domus.debt.some((l) => l.creditor === 'collegia')).toBe(true);
  });

  it('the second attempt starts with the stand-in, no Lares kit, and the chosen configuration', () => {
    const { game } = afterLostAttempt();
    const s = ok(game, { type: 'startRun', munusId: 'munus-zero', seed: 8 }).state;
    expect(s.run!.presetKit).toBeUndefined();
    expect(s.run!.party.map((p) => p.characterId)).toEqual(['brutus', 'iunia', 'aemilia']);
    const brutus = s.domus.roster.find((c) => c.id === 'brutus')!;
    const i = brutus.baseDeck.length - 1;
    const configured = ok(s, { type: 'configureDeck', characterId: 'brutus', index: i, cardId: 'gladiator.crowd-pleaser' }).state;
    expect(configured.run!.party[0]!.deck[i]!.defId).toBe('gladiator.crowd-pleaser');
    // The kit is the client's own: it is still there on the next attempt.
    expect(configured.domus.roster.find((c) => c.id === 'brutus')!.baseDeck[i]).toBe('gladiator.crowd-pleaser');
  });

  it('a wiped crew never locks the save: every class is filled again, even after the names run out', () => {
    let g = newGame(catalog, loadNewGame(catalog), 2111);
    for (let attempt = 0; attempt < 4; attempt++) {
      g = ok(g, { type: 'startRun', munusId: 'munus-zero', seed: 10 + attempt }).state;
      const s = structuredClone(ok(g, { type: 'setOut' }).state);
      for (const p of s.run!.party) p.dead = true;
      s.run!.phase = { kind: 'debrief', outcome: 'failed' };
      g = ok(s, { type: 'closeRun' }).state;
      g = ok(g, { type: 'missKalends' }).state;
      g = ok(g, { type: 'endInterlude' }).state;
      const active = g.domus.roster.filter((c) => c.status === 'active');
      expect(active.map((c) => c.classId).sort()).toEqual(['augur', 'gladiator', 'medicus']);
    }
    const ids = g.domus.roster.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
