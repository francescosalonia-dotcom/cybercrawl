import { loadEncounter, loadNewGame } from '@aes/content';
import { applyEffects, constructsUp, eventAvailable, newGame, recruitClasses, RULES, type CombatState, type EncounterDef, type GameEvent } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { BUILD_CARDS, cardInHand, catalog, engine, play, step } from './support';

/** The opening fight with a Faber in the Augur's place, holding `hand`. */
function withFaber(hand: string[]) {
  const enc = structuredClone(loadEncounter('subura-opening', catalog)) as EncounterDef;
  enc.allies[0] = { unitId: 'faber', classId: 'faber', slot: 1, nextAt: 0, openingHand: hand };
  return engine.start(enc).state;
}

/** Ends turns and resolves the timeline until `until` sees an event, or the fight ends. */
function runUntil(s: CombatState, until: (e: GameEvent) => boolean, max = 80): { state: CombatState; events: GameEvent[] } {
  const all: GameEvent[] = [];
  for (let i = 0; i < max && !s.result; i++) {
    const r = step(s, s.active ? { type: 'endTurn' } : { type: 'advance' });
    s = r.state;
    all.push(...r.events);
    if (r.events.some(until)) break;
  }
  return { state: s, events: all };
}

const constructs = (s: CombatState) => Object.values(s.units).filter((u) => u.construct);

const NEW = new Set(BUILD_CARDS);

describe('Faber and constructs (campaign L19, GDD §6.2)', () => {
  it('Field Rig: the Faber opens the fight with a Scrap Drone that acts every 4 ticks', () => {
    const s = withFaber(['faber.spanner']);
    const [drone] = constructs(s);
    expect(drone).toBeDefined();
    expect(drone!.defId).toBe('faber.drone');
    expect(drone!.nextAt).toBe(s.tick + 4);
    expect(constructsUp(s)).toBe(1);
    // It acts on its own: 3 damage to the weakest enemy, then again 4 ticks later.
    const r = runUntil(s, (e) => e.type === 'ConstructActed');
    const acted = r.events.find((e) => e.type === 'ConstructActed')!;
    expect(acted.payload.unitId).toBe(drone!.id);
    expect(r.state.units[drone!.id]!.nextAt).toBe(drone!.nextAt + 4);
    expect(r.events.some((e) => e.type === 'DamageDealt' && e.payload.sourceId === drone!.id)).toBe(true);
  });

  it('op construct: at most 2 constructs; a third card is unplayable with a reason', () => {
    let s = withFaber(['faber.deploy-turret', 'faber.deploy-drone', 'faber.spanner']);
    s = play(s, 'faber', 'faber.deploy-turret');
    expect(constructsUp(s)).toBe(RULES.maxConstructs);
    const p = engine.playability(s, cardInHand(s, 'faber', 'faber.deploy-drone'));
    expect(p.playable).toBe(false);
    expect(p.reason).toBe('Constructs full (2 out)');
  });

  it('a construct at 0 HP is destroyed: no Flatline, no Toll, no Stress for the crew, the fight goes on', () => {
    const s0 = withFaber(['faber.spanner']);
    const drone = constructs(s0)[0]!;
    drone.hp = 1;
    drone.statuses.push({ id: 'taunt', stacks: 9 });
    const stress = Object.fromEntries(Object.values(s0.units).filter((u) => u.side === 'ally').map((u) => [u.id, u.stress]));
    const r = runUntil(s0, (e) => e.type === 'ConstructDestroyed');
    expect(r.events.some((e) => e.type === 'ConstructDestroyed')).toBe(true);
    expect(r.events.some((e) => e.type === 'UnitFlatlined' && e.payload.unitId === drone.id)).toBe(false);
    const d = r.state.units[drone.id]!;
    expect(d.dead).toBe(true);
    expect(d.flatline).toBeUndefined();
    expect(d.stress).toBe(0);
    expect(r.state.result).toBeUndefined();
    expect(constructsUp(r.state)).toBe(0);
    // Nobody took Stress from watching a machine fall.
    expect(r.events.some((e) => e.type === 'StressChanged' && e.payload.cause === 'allyFlatlined')).toBe(false);
    for (const [id, before] of Object.entries(stress)) if (id !== drone.id) expect(r.state.units[id]!.stress).toBeGreaterThanOrEqual(before);
  });

  it('the crew still loses when every client is down, whatever constructs remain', () => {
    const s = withFaber(['faber.spanner']);
    for (const u of Object.values(s.units)) if (u.side === 'ally' && !u.construct) u.hp = 1;
    const r = runUntil(s, () => false, 400);
    expect(r.state.result).toBe('defeat');
    expect(constructs(r.state).some((u) => !u.dead)).toBe(true);
    // A drone alone never keeps a lost fight alive.
    const clientsUp = Object.values(r.state.units).some((u) => u.side === 'ally' && !u.construct && !u.dead && !u.flatline);
    if (r.state.result === 'defeat') expect(clientsUp).toBe(false);
  });

  it('the Faber has 25 cards: 4 Core, 6 Loadout, 6 Prototype (3 common, 2 uncommon, 1 rare) and 9 for its builds', () => {
    const cards = Object.values(catalog.cards).filter((c) => c.classId === 'faber' && !c.baseId);
    expect(cards.length).toBe(25);
    expect(cards.filter((c) => c.source === 'core').length).toBe(4);
    expect(cards.filter((c) => c.source === 'loadout').length).toBe(6);
    const proto = cards.filter((c) => c.source === 'prototype' && !NEW.has(c.id));
    expect(proto.map((c) => c.rarity).sort()).toEqual(['common', 'common', 'common', 'rare', 'uncommon', 'uncommon']);
  });

  it('D6: Gallus brings his apprentice from the second munus; taking her unlocks the Faber', () => {
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = 1;
    const ev = catalog.events['gallus-apprentice']!;
    g.domus.cursus = { ...g.domus.cursus!, munus: 1 };
    expect(eventAvailable(g, ev)).toBe(false);
    g.domus.cursus = { ...g.domus.cursus!, munus: 2 };
    expect(eventAvailable(g, ev)).toBe(true);
    expect(recruitClasses(catalog, g)).not.toContain('faber');
    const denars = g.domus.gauges.denars;
    const events = applyEffects(catalog, g, ev.left.effects);
    expect(g.domus.roster.some((c) => c.classId === 'faber' && c.name === 'Tullia Wren')).toBe(true);
    expect(g.domus.gauges.denars).toBe(denars - 150);
    expect(g.profile.flags.classFaber).toBe(true);
    expect(events.some((e) => e.type === 'ClassUnlocked')).toBe(true);
    expect(recruitClasses(catalog, g)).toContain('faber');
    expect(eventAvailable(g, ev)).toBe(false);
  });
});
