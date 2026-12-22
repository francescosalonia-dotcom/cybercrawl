/** Honores M4 (C81): what the enemies of Lustrum II add to the rules. */
import { loadEncounter } from '@aes/content';
import { effectiveCost, forecastTimeline, type CombatState, type EncounterDef } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play } from './support';

type Foe = { enemyId: string; intent: string; nextAt?: number; hp?: number };

/** The opening crew against these enemies; each one starts on `intent`. */
function fight(foes: Foe[], prep?: (e: EncounterDef) => void): CombatState {
  const enc = structuredClone(loadEncounter('subura-opening', catalog)) as EncounterDef;
  enc.enemies = foes.map((f, i) => ({
    unitId: `e${i + 1}`,
    enemyId: f.enemyId,
    slot: i + 1,
    nextAt: f.nextAt ?? 1,
    hp: f.hp ?? 60,
    patternStart: catalog.enemies[f.enemyId]!.pattern.indexOf(f.intent),
  }));
  enc.allies.forEach((a, i) => {
    a.nextAt = 5 + i;
    delete a.openingHand;
  });
  prep?.(enc);
  return engine.start(enc).state;
}
const advance = (s: CombatState) => engine.reduce(s, { type: 'advance' }).state;
const handed = (s: CombatState, unit: string, defId: string) => {
  const c = structuredClone(s);
  c.cards['t1'] = { id: 't1', defId, ownerId: unit };
  c.units[unit]!.deck!.hand.push('t1');
  return c;
};
const first = (s: CombatState) => Object.values(s.units).filter((u) => u.side === 'ally').sort((a, b) => a.nextAt - b.nextAt)[0]!;

describe('Imposed rules (CombatState.rules)', () => {
  it('Writ Server: Blade cards cost 1 more for 8 ticks, for the engine and for the preview', () => {
    let s = fight([{ enemyId: 'writ-server', intent: 'writ.blades' }]);
    const g = s.units.gladiator!;
    const thrust = catalog.cards['gladiator.gladius-thrust']!;
    const scutum = catalog.cards['gladiator.scutum-up']!;
    expect(effectiveCost(s, g, thrust)).toBe(thrust.cost);
    s = advance(s);
    expect(s.rules).toMatchObject([{ id: 'writ-blades', sourceId: 'e1', expiresAt: 9 }]);
    expect(effectiveCost(s, s.units.gladiator!, thrust)).toBe(thrust.cost + 1);
    expect(effectiveCost(s, s.units.gladiator!, scutum)).toBe(scutum.cost);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('the rule ends on time, and falls with the enemy that imposed it', () => {
    let s = advance(fight([{ enemyId: 'writ-server', intent: 'writ.blades', hp: 4 }, { enemyId: 'garden-hound', intent: 'hound.bite', nextAt: 90 }], (e) => (e.allies.find((a) => a.classId === 'gladiator')!.nextAt = 2)));
    s = handed(s, 'gladiator', 'gladiator.gladius-thrust');
    const before = s.active!.tempoLeft;
    s = play(s, 'gladiator', 'gladiator.gladius-thrust', 'e1');
    expect(before - s.active!.tempoLeft).toBe(catalog.cards['gladiator.gladius-thrust']!.cost + 1);
    expect(s.units.e1!.dead).toBe(true);
    expect(s.rules).toBeUndefined();

    let late = advance(fight([{ enemyId: 'writ-server', intent: 'writ.blades' }]));
    for (let i = 0; i < 40 && late.tick < 9; i++) late = engine.reduce(late, late.active ? { type: 'endTurn' } : { type: 'advance' }).state;
    expect((late.rules ?? []).some((r) => r.id === 'writ-blades')).toBe(false);
  });
});

describe('Formation fighting', () => {
  it('Praetorian Guard: Riposte answers each attack card once, not skills', () => {
    let s = advance(fight([{ enemyId: 'praetorian-guard', intent: 'praetorian.wall' }], (e) => (e.allies.find((a) => a.classId === 'gladiator')!.nextAt = 2)));
    expect(s.units.e1!.statuses.find((x) => x.id === 'riposte')).toMatchObject({ stacks: 5 });
    const hp = s.units.gladiator!.hp;
    s = play(handed(s, 'gladiator', 'gladiator.gladius-thrust'), 'gladiator', 'gladiator.gladius-thrust', 'e1');
    expect(s.units.gladiator!.hp).toBe(hp - 5);
    const up = play(handed(s, 'gladiator', 'gladiator.scutum-up'), 'gladiator', 'gladiator.scutum-up');
    expect(up.units.gladiator!.hp).toBe(hp - 5);
  });

  it('Cohort Tribune: In Step makes every other enemy act on the next tick, and the timeline shows it', () => {
    const s = advance(fight([{ enemyId: 'cohort-tribune', intent: 'tribune.in-step' }, { enemyId: 'cohort-legionary', intent: 'legionary.pilum', nextAt: 20 }, { enemyId: 'garden-hound', intent: 'hound.bite', nextAt: 30 }]));
    expect([s.units.e2!.nextAt, s.units.e3!.nextAt]).toEqual([s.tick + 1, s.tick + 1]);
    expect(forecastTimeline(catalog, s).slice(0, 2).map((e) => e.unitId)).toEqual(['e2', 'e3']);
  });

  it('Curia Lictor: delays the client who was about to act', () => {
    const s = fight([{ enemyId: 'curia-lictor', intent: 'lictor.bar' }]);
    const next = first(s);
    expect(s.units.e1!.intent!.targetId).toBe(next.id);
    expect(advance(s).units[next.id]!.nextAt).toBe(next.nextAt + 3);
  });

  it('Cornelian Marksman: shoots the client it painted, and the mark adds its bonus', () => {
    let s = advance(fight([{ enemyId: 'cornelian-marksman', intent: 'marksman.paint' }]));
    const marked = Object.values(s.units).find((u) => u.statuses.some((x) => x.id === 'marked'))!;
    expect(s.units.e1!.intent).toMatchObject({ intentId: 'marksman.shot', targetId: marked.id });
    const hp = marked.hp;
    s = advance(s);
    expect(s.units[marked.id]!.hp).toBe(hp - 13 - 4);
  });

  it('Gilded Duellist: fights only the challenged client, 5 harder, until the challenge is wiped or it falls', () => {
    let s = advance(fight([{ enemyId: 'gilded-duellist', intent: 'duellist.challenge' }]));
    const foe = s.units[s.units.e1!.duel!]!;
    expect(foe.statuses.some((x) => x.id === 'challenged')).toBe(true);
    expect(s.units.e1!.intent!.targetId).toBe(foe.id);
    const wiped = structuredClone(s);
    wiped.units[foe.id]!.statuses = [];
    s = advance(s);
    expect(s.units[foe.id]!.hp).toBe(foe.hp - 14);
    expect(Object.values(advance(wiped).units).filter((u) => u.side === 'ally').reduce((n, u) => n + u.maxHp - u.hp, 0)).toBe(9);
  });

  it('Villa Steward: rings for a hound, never past the enemy limit', () => {
    let s = advance(fight([{ enemyId: 'villa-steward', intent: 'steward.bell' }]));
    expect(Object.values(s.units).filter((u) => u.defId === 'garden-hound')).toHaveLength(1);
    s = advance(fight([{ enemyId: 'villa-steward', intent: 'steward.bell' }, ...[1, 2, 3].map(() => ({ enemyId: 'garden-hound', intent: 'hound.bite', nextAt: 9 }))]));
    expect(Object.values(s.units).filter((u) => u.side === 'enemy')).toHaveLength(4);
  });
});
