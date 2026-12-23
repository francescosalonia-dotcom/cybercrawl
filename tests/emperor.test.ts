/** Honores M14 (C96): Emperor Galerian behind his guards, then alone. */
import { loadNewGame } from '@aes/content';
import { contractOffers, newGame, reduceGame, wardOf, type CombatState, type EncounterDef, type GameAction, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play, step } from './support';

const def = catalog.encounters['palatine-galerian']! as EncounterDef;
const start = () => engine.start(def).state;
const hand = (s: CombatState, unit: string, defId: string): CombatState => {
  const c = structuredClone(s);
  c.cards['t1'] = { id: 't1', defId, ownerId: unit };
  c.units[unit]!.deck!.hand.push('t1');
  return c;
};
const fell = (s: CombatState, ...ids: string[]): CombatState => {
  const c = structuredClone(s);
  for (const id of ids) Object.assign(c.units[id]!, { hp: 0, dead: true, intent: undefined });
  return c;
};
const ping = catalog.cards['augur.ping']!.effects.find((e) => e.op === 'damage')!;
const lost = (s: CombatState) => s.units.galerian!.hp - play(hand(s, 'augur', 'augur.ping'), 'augur', 'augur.ping', 'galerian').units.galerian!.hp;

describe('Emperor Galerian (Honores M14)', () => {
  it('a hit on him deals 75% less while one guard stands, and all of it once they are gone', () => {
    const s = start();
    const full = ping.op === 'damage' ? ping.amount : 0;
    expect(wardOf(catalog, s, s.units.galerian!)).toBe(75);
    expect(lost(s)).toBe(Math.floor(full * 0.25));
    expect(lost(fell(s, 'guard1', 'guard2'))).toBe(Math.floor(full * 0.25));
    expect(lost(fell(s, 'guard1', 'guard2', 'guard3'))).toBe(full);
    // The guards cover him, not each other.
    expect(wardOf(catalog, s, s.units.guard1!)).toBe(0);
  });

  it('poison goes past the guards', () => {
    const s = start();
    s.units.galerian!.statuses = [{ id: 'corrupt', stacks: 6 }];
    let cur = s;
    for (let i = 0; i < 40 && cur.units.galerian!.hp === s.units.galerian!.hp; i++) cur = step(cur, cur.active ? { type: 'endTurn' } : { type: 'advance' }).state;
    expect(s.units.galerian!.hp - cur.units.galerian!.hp).toBe(6);
  });

  it('when the last guard falls he calls a duel at once, exactly as the preview shows', () => {
    const s = fell(start(), 'guard1', 'guard2');
    s.units.guard3!.hp = 1;
    const ready = hand(s, 'augur', 'augur.ping');
    const pv = engine.preview(ready, { type: 'playCard', cardId: 't1', targetId: 'guard3' });
    expect(pv.after.units.galerian!.intent!.intentId).toBe('emperor.challenge');
    expect(pv.after.units.galerian!.nextAt).toBe(s.units.galerian!.nextAt);
    let cur = step(ready, { type: 'playCard', cardId: 't1', targetId: 'guard3' }).state;
    expect(cur).toEqual(pv.after);
    for (let i = 0; i < 20 && !cur.units.galerian!.duel; i++) cur = step(cur, cur.active ? { type: 'endTurn' } : { type: 'advance' }).state;
    const foe = cur.units[cur.units.galerian!.duel!]!;
    expect(foe.statuses.some((x) => x.id === 'challenged')).toBe(true);
    expect(cur.units.galerian!.intent).toMatchObject({ intentId: 'emperor.sword', targetId: foe.id });
  });

  it('his Edict moves every guard to the next tick', () => {
    let s = start();
    s.units.galerian!.intent = { intentId: 'emperor.edict', patternIndex: 1 };
    for (const id of ['guard1', 'guard2', 'guard3']) s.units[id]!.nextAt = 20;
    for (const u of Object.values(s.units)) if (u.side === 'ally') Object.assign(u, { hp: 999, maxHp: 999 });
    for (let i = 0; i < 20 && s.units.galerian!.intent!.intentId === 'emperor.edict'; i++) s = step(s, s.active ? { type: 'endTurn' } : { type: 'advance' }).state;
    expect(['guard1', 'guard2', 'guard3'].map((id) => s.units[id]!.nextAt)).toEqual([4, 4, 4]);
  });

  it('the road: Legio 60, Invidia 50 and the Praetorship by Force lead to The Purple Night', () => {
    const ok = (g: GameState, a: GameAction): GameState => {
      const r = reduceGame(catalog, g, a);
      expect(r.events[0]?.type).not.toBe('ActionRejected');
      return r.state;
    };
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = 3;
    Object.assign(g.domus.cursus, { munus: 3, comitia: { '1': 'legio', '2': 'force' }, comitiaDue: 3 });
    g.domus.alliances.legio = 60;
    g.domus.gauges.invidia = 50;
    expect(reduceGame(catalog, g, { type: 'chooseScene', choice: 'imperator' }).events[0]!.type).toBe('ActionRejected');
    g.domus.flags['comitia2-force'] = true;
    const s = ok(g, { type: 'chooseScene', choice: 'imperator' });
    expect(contractOffers(catalog, s).map((o) => o.munusId)).toEqual(['purple-night']);
    const out = ok(ok(s, { type: 'signContract', index: 0 }), { type: 'setOut' });
    expect(out.run!.map!.nodes.find((n) => n.type === 'target')!.encounter).toBe('palatine-galerian');
    out.run!.phase = { kind: 'debrief', outcome: 'success' };
    expect(ok(out, { type: 'closeRun' }).domus.cursus.finished).toEqual({ ending: 'imperator', won: true });
  });
});
