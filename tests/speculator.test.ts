import { loadEncounter, loadNewGame } from '@aes/content';
import {
  crewSight,
  emergencyExtractor,
  newGame,
  partyLootBonus,
  recruitClasses,
  reduceGame,
  RULES,
  runPayout,
  type EncounterDef,
  type GameState,
} from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { BUILD_CARDS, catalog, engine, play } from './support';

/** The opening fight with a Speculator in the first ally's place (acting first), holding `hand`. */
function withSpeculator(hand: string[]) {
  const enc = structuredClone(loadEncounter('subura-opening', catalog)) as EncounterDef;
  enc.allies[0] = { unitId: 'speculator', classId: 'speculator', slot: 1, nextAt: 0, openingHand: hand };
  return engine.start(enc).state;
}

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const e = reduceGame(catalog, g, a).events[0];
  return e?.type === 'ActionRejected' ? String(e.payload.reason) : undefined;
};

/** A Lustrum I house on an Ostia contract, the Gladiator turned Speculator, the crew on the map. */
function onContract(speculator = true): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  if (speculator) {
    const varro = g.domus.roster.find((c) => c.classId === 'gladiator')!;
    Object.assign(varro, { classId: 'speculator', baseDeck: [...catalog.classes.speculator!.starterDeck] });
  }
  const s = structuredClone(ok(g, { type: 'startRun', munusId: 'ostia-data-run', seed: 7 }).state);
  s.run!.contract = { munusId: 'ostia-data-run', patron: 'augurum', district: 'ostia', denars: 1000, xp: 40, risk: 2, seed: 7 };
  s.run!.phase = { kind: 'map' };
  s.run!.denars = 120;
  return s;
}

const NEW = new Set(BUILD_CARDS);

describe('Speculator (campaign L20, GDD §6.2)', () => {
  it('Long Eye: with the Speculator standing the crew sees one intent ahead of every enemy', () => {
    expect(crewSight(catalog, engine.start(loadEncounter('subura-opening', catalog)).state).ahead).toBe(0);
    const s = withSpeculator(['speculator.tag-target']);
    expect(crewSight(catalog, s).ahead).toBe(1);
  });

  it('op loot: Pocket the Take deals 8 and pockets 15 denars in the fight', () => {
    const s = withSpeculator(['speculator.pocket-the-take', 'speculator.dead-drop']);
    const hp = s.units.cutter!.hp;
    const after = play(s, 'speculator', 'speculator.pocket-the-take', 'cutter');
    expect(after.units.cutter!.hp).toBe(hp - 8);
    expect(after.loot).toBe(15);
  });

  it('Light Fingers: node loot ×1.15 while the Speculator lives', () => {
    const g = onContract();
    expect(partyLootBonus(catalog, g, g.run!)).toBeCloseTo(0.15);
    expect(partyLootBonus(catalog, onContract(false), onContract(false).run!)).toBe(0);
  });

  it('emergency extraction: from the map, even in Lockdown, paid like Extract, once per munus', () => {
    const g = onContract();
    g.run!.alert = 100; // Lockdown: the Latibulum exit is shut, this one is not.
    expect(emergencyExtractor(catalog, g, g.run!)).toBeDefined();
    const r = ok(g, { type: 'emergencyExtract' });
    expect(r.state.run!.phase).toEqual({ kind: 'debrief', outcome: 'extracted' });
    expect(r.state.run!.emergencyUsed).toBe(true);
    expect(r.events.some((e) => e.type === 'RunExtracted' && e.payload.emergency === true)).toBe(true);
    // Same pay as an Extract at a Latibulum: 40% of the fee and the loot carried.
    const pay = runPayout(catalog, r.state)!;
    expect(pay.fee).toBe(Math.round(1000 * RULES.extractFeePct));
    expect(pay.loot.denars).toBe(120);
    // Once per munus: used, the way out is gone.
    const again = structuredClone(g);
    again.run!.emergencyUsed = true;
    expect(reason(again, { type: 'emergencyExtract' })).toBe('Nobody in the crew knows a way out');
  });

  it('no Speculator alive, no way out; never in the middle of a fight', () => {
    expect(reason(onContract(false), { type: 'emergencyExtract' })).toBe('Nobody in the crew knows a way out');
    const dead = onContract();
    const varro = dead.domus.roster.find((c) => c.classId === 'speculator')!;
    dead.run!.party.find((p) => p.characterId === varro.id)!.dead = true;
    expect(reason(dead, { type: 'emergencyExtract' })).toBe('Nobody in the crew knows a way out');
    const fighting = onContract();
    fighting.run!.phase = { kind: 'combat', nodeId: 'n1' } as never;
    expect(reason(fighting, { type: 'emergencyExtract' })).toBe('Not in the middle of a fight');
  });

  it('the Speculator has 25 cards: 4 Core, 6 Loadout, 6 Prototype (3 common, 2 uncommon, 1 rare) and 9 for its builds', () => {
    const cards = Object.values(catalog.cards).filter((c) => c.classId === 'speculator' && !c.baseId);
    expect(cards.length).toBe(25);
    expect(cards.filter((c) => c.source === 'core').length).toBe(4);
    expect(cards.filter((c) => c.source === 'loadout').length).toBe(6);
    const proto = cards.filter((c) => c.source === 'prototype' && !NEW.has(c.id));
    expect(proto.map((c) => c.rarity).sort()).toEqual(['common', 'common', 'common', 'rare', 'uncommon', 'uncommon']);
  });

  it('D6: the first Ostia contract won brings the Speculator to the Atrium', () => {
    const s = onContract(false);
    expect(recruitClasses(catalog, s)).not.toContain('speculator');
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const r = ok(s, { type: 'closeRun' });
    expect(r.state.profile.flags.classSpeculator).toBe(true);
    expect(r.state.domus.interlude!.unlocked).toBe('speculator');
    expect(recruitClasses(catalog, r.state)).toContain('speculator');
    // A Subura contract won unlocks nothing of the kind.
    const sub = onContract(false);
    sub.run!.contract!.district = 'subura';
    sub.run!.phase = { kind: 'debrief', outcome: 'success' };
    expect(ok(sub, { type: 'closeRun' }).state.profile.flags.classSpeculator).toBeUndefined();
  });
});
