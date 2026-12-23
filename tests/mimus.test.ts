import { loadEncounter, loadNewGame } from '@aes/content';
import { newGame, recruitClasses, reduceGame, RULES, type EncounterDef, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { BUILD_CARDS, cardInHand, catalog, engine, play, step } from './support';

/** The opening fight with a Mimus in the Augur's place, holding `hand`. */
function withMimus(hand: string[], talents?: string[]) {
  const enc = structuredClone(loadEncounter('subura-opening', catalog)) as EncounterDef;
  enc.allies[0] = { unitId: 'mimus', classId: 'mimus', slot: 1, nextAt: 0, openingHand: hand, ...(talents ? { talents } : {}) };
  return engine.start(enc).state;
}

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

const NEW = new Set(BUILD_CARDS);

describe('Mimus (campaign L18, GDD §6.2)', () => {
  it('Stage Presence: a fight with the Mimus starts at 3 Clamor; Histrio Voice adds 2', () => {
    expect(withMimus(['mimus.heckle']).clamor).toBe(3);
    expect(withMimus(['mimus.heckle'], ['mimus.histrio-voice']).clamor).toBe(5);
    // Without a Mimus the crowd starts cold.
    expect(engine.start(loadEncounter('subura-opening', catalog)).state.clamor).toBe(0);
  });

  it('op clamor: Heckle deals 6, Marks and adds 1 Clamor; Crowd Work adds 3 and draws', () => {
    let s = withMimus(['mimus.heckle', 'mimus.crowd-work', 'mimus.encore', 'mimus.soothing-verse']);
    const hp = s.units.cutter!.hp;
    s = play(s, 'mimus', 'mimus.heckle', 'cutter');
    expect(s.units.cutter!.hp).toBe(hp - 6);
    expect(s.clamor).toBe(4);
    const hand = s.units.mimus!.deck!.hand.length;
    s = play(s, 'mimus', 'mimus.crowd-work');
    expect(s.clamor).toBe(7);
    expect(s.units.mimus!.deck!.hand.length).toBe(hand); // played one, drew one
  });

  it('clamorCost: unplayable below the cost, with a reason; playing spends it', () => {
    const s = withMimus(['mimus.encore', 'mimus.soothing-verse', 'mimus.heckle']);
    const encore = cardInHand(s, 'mimus', 'mimus.encore');
    const p = engine.playability(s, encore);
    expect(p.playable).toBe(false);
    expect(p.reason).toBe('Not enough Clamor (4 needed, 3 now)');
    // Soothing Verse costs 2 of the 3: every ally loses 5 Stress and heals 8 (L21).
    const s0 = structuredClone(s);
    for (const u of Object.values(s0.units)) if (u.side === 'ally') Object.assign(u, { stress: 20, hp: u.maxHp - 10 });
    const r = step(s0, { type: 'playCard', cardId: cardInHand(s0, 'mimus', 'mimus.soothing-verse') });
    expect(r.state.clamor).toBe(1);
    for (const u of Object.values(r.state.units)) if (u.side === 'ally') expect([u.stress, u.maxHp - u.hp]).toEqual([15, 2]);
    expect(r.events.some((e) => e.type === 'ClamorChanged' && e.payload.cause === 'spent' && e.payload.delta === -2)).toBe(true);
  });

  it('Encore spends 4 Clamor to Accelerate an ally by 3', () => {
    const s = withMimus(['mimus.encore', 'mimus.heckle']);
    s.clamor = 5;
    const before = s.units.medicus!.nextAt;
    const after = play(s, 'mimus', 'mimus.encore', 'medicus');
    expect(after.clamor).toBe(1);
    expect(after.units.medicus!.nextAt).toBe(Math.max(after.tick + 1, before - 3));
  });

  it('the Mimus has 25 cards: 4 Core, 6 Loadout, 6 Prototype (3 common, 2 uncommon, 1 rare) and 9 for its builds', () => {
    const cards = Object.values(catalog.cards).filter((c) => c.classId === 'mimus' && !c.baseId);
    expect(cards.length).toBe(25);
    expect(cards.filter((c) => c.source === 'core').length).toBe(4);
    expect(cards.filter((c) => c.source === 'loadout').length).toBe(6);
    const proto = cards.filter((c) => c.source === 'prototype' && !NEW.has(c.id));
    expect(proto.map((c) => c.rarity).sort()).toEqual(['common', 'common', 'common', 'rare', 'uncommon', 'uncommon']);
  });

  it('D6: the Mimus joins the recruits only after the first Spectacle won, announced in the Interlude', () => {
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = 1;
    expect(recruitClasses(catalog, g)).not.toContain('mimus');
    const s = structuredClone(ok(g, { type: 'startRun', munusId: 'subura-spectacle', seed: 7 }).state);
    s.run!.contract = { munusId: 'subura-spectacle', patron: 'flavia', district: 'subura', denars: 1000, xp: 40, risk: 2, seed: 7 };
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const r = ok(s, { type: 'closeRun' });
    expect(r.state.profile.flags[RULES.classUnlocks[0]!.flag]).toBe(true);
    expect(r.state.domus.interlude!.unlocked).toBe('mimus');
    expect(r.events.some((e) => e.type === 'ClassUnlocked')).toBe(true);
    expect(recruitClasses(catalog, r.state)).toContain('mimus');
    // A Spectacle lost unlocks nothing.
    const lost = structuredClone(s);
    lost.run!.phase = { kind: 'debrief', outcome: 'extracted' };
    expect(ok(lost, { type: 'closeRun' }).state.profile.flags.classMimus).toBeUndefined();
  });
});
