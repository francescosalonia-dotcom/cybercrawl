/** Honores M13 (C95): Senator Ahala, his laws, the burning archive, and the two roads they close. */
import { loadNewGame } from '@aes/content';
import { contractOffers, encounterFromRun, forecastTimeline, newGame, reduceGame, type CombatState, type EncounterDef, type GameAction, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play, step } from './support';

const senate = catalog.encounters['senate-ahala']! as EncounterDef;
const archive = catalog.encounters['archive-ahala']! as EncounterDef;
const start = (def = senate) => engine.start(def).state;
const LAWS = ['law-blades', 'law-quiet', 'law-wounds', 'law-wires', 'law-hours'];
function pass(s: CombatState, stop: (s: CombatState) => boolean, max = 200): CombatState {
  let cur = s;
  for (let i = 0; i < max && !cur.result && !stop(cur); i++) cur = step(cur, cur.active ? { type: 'endTurn' } : { type: 'advance' }).state;
  return cur;
}
const sturdy = (s: CombatState): CombatState => {
  const c = structuredClone(s);
  for (const u of Object.values(c.units)) if (u.side === 'ally') Object.assign(u, { hp: 9999, maxHp: 9999 });
  return c;
};
const hand = (s: CombatState, unit: string, defId: string): CombatState => {
  const c = structuredClone(s);
  c.cards['t1'] = { id: 't1', defId, ownerId: unit };
  c.units[unit]!.deck!.hand.push('t1');
  return c;
};
const force = (s: CombatState, ...ids: string[]): CombatState => ({ ...structuredClone(s), rules: ids.map((id) => ({ ...catalog.rules[id]!, sourceId: 'ahala' })) });

describe('Senator Ahala (Honores M13)', () => {
  it('his laws are on the timeline, one every 9 ticks, and they add up without expiring', () => {
    const tl = forecastTimeline(catalog, start(), 80).filter((e) => e.kind === 'order');
    expect(tl.slice(0, 5).map((e) => [e.tick, e.ruleId])).toEqual(LAWS.map((id, i) => [5 + 9 * i, id]));
    const s = pass(sturdy(start()), (x) => (x.rules?.length ?? 0) === 5);
    expect(s.rules!.map((r) => r.id)).toEqual(LAWS);
    expect(s.rules!.every((r) => r.expiresAt === undefined && r.sourceId === 'ahala')).toBe(true);
    // Once every law is in force, reading one again changes nothing.
    expect(pass(s, (x) => x.orders!.index >= 7).rules).toHaveLength(5);
  });

  it('interrupting the Filibuster strikes down every law, and the preview shows it', () => {
    const s = force(start(), 'law-blades', 'law-quiet', 'law-wounds');
    s.units.ahala!.intent = { intentId: 'senator.filibuster', patternIndex: 1 };
    const ready = hand(s, 'augur', 'augur.somnus');
    const pv = engine.preview(ready, { type: 'playCard', cardId: 't1', targetId: 'ahala' });
    expect(pv.after.rules).toBeUndefined();
    expect(play(ready, 'augur', 'augur.somnus', 'ahala').rules).toBeUndefined();
    // His rotation goes on from where it was.
    expect(pv.after.orders).toEqual(ready.orders);
  });

  it('his laws die with him', () => {
    const s = force(start(), 'law-blades', 'law-hours');
    s.units.ahala!.hp = 1;
    const done = play(hand(s, 'augur', 'augur.ping'), 'augur', 'augur.ping', 'ahala');
    expect(done.result).toBe('victory');
    expect(done.rules).toBeUndefined();
  });

  it('Law of Wounds halves what the crew heals, not what enemies do', () => {
    const healed = (s: CombatState) => {
      const c = pass(sturdy(s), (x) => x.active?.unitId === 'medicus');
      const ready = hand({ ...c, rules: s.rules }, 'medicus', 'medicus.patch');
      ready.units.gladiator!.hp = 100;
      return step(ready, { type: 'playCard', cardId: 't1', targetId: 'gladiator' }).state.units.gladiator!.hp - 100;
    };
    const full = healed(start());
    expect(full).toBeGreaterThan(1);
    expect(healed(force(start(), 'law-wounds'))).toBe(Math.floor(full / 2));
  });

  it('below half HP he calls two lictors', () => {
    const s = sturdy(start());
    s.units.ahala!.hp = Math.floor(s.units.ahala!.maxHp / 2) + 1;
    const hit = play(hand(s, 'augur', 'augur.ping'), 'augur', 'augur.ping', 'ahala');
    expect(hit.units.ahala!.intent!.intentId).toBe('senator.lictors');
    const called = pass(hit, (x) => Object.values(x.units).some((u) => u.defId === 'curia-lictor'));
    expect(Object.values(called.units).filter((u) => u.defId === 'curia-lictor')).toHaveLength(2);
  });
});

describe('The burning archive (Honores M13)', () => {
  it('whoever starts a turn burns for 3, on both sides, and Block stops it', () => {
    const plain = { ...archive, rules: [] };
    const first = start(archive);
    const id = first.active!.unitId;
    expect(start(plain).units[id]!.hp - first.units[id]!.hp).toBe(3);
    const foe = pass(first, (x) => !x.active);
    const next = step(foe, { type: 'advance' });
    expect(next.events.some((e) => e.type === 'DamageDealt' && e.payload.cause === 'fire')).toBe(true);
    const shielded = structuredClone(foe);
    for (const u of Object.values(shielded.units)) u.block = 10;
    const kept = step(shielded, { type: 'advance' });
    expect(kept.events.find((e) => e.type === 'DamageDealt' && e.payload.cause === 'fire')!.payload).toMatchObject({ blocked: 3, hpLoss: 0 });
  });

  it('the fire outlives the laws he loses to an Interrupt', () => {
    const s = start(archive);
    s.rules = [...s.rules!, { ...catalog.rules['law-quiet']!, sourceId: 'ahala' }];
    s.units.ahala!.intent = { intentId: 'senator.filibuster', patternIndex: 1 };
    expect(play(hand(s, 'augur', 'augur.somnus'), 'augur', 'augur.somnus', 'ahala').rules!.map((r) => r.id)).toEqual(['archive-fire']);
  });
});

describe('The roads to Consul and Tabulae Novae (Honores M13)', () => {
  const ok = (g: GameState, a: GameAction): GameState => {
    const r = reduceGame(catalog, g, a);
    expect(r.events[0]?.type).not.toBe('ActionRejected');
    return r.state;
  };
  const atComitia3 = (): GameState => {
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    const d = g.domus;
    g.profile.flags.munusZeroDone = true;
    d.lustrum = 3;
    d.cursus.munus = 3;
    d.cursus.comitia = { '1': 'collegia', '2': 'law' };
    d.cursus.comitiaDue = 3;
    return g;
  };
  const roads: Array<[string, string, string, (g: GameState) => void]> = [
    ['consul', 'consul-seat', 'senate-ahala', (g) => {
      g.domus.alliances.curia = 60;
      g.domus.gauges.dignitas = 50;
      Object.assign(g.domus.flags, { 'comitia2-law': true, amnesty: true });
    }],
    ['tabulae-novae', 'burning-ledgers', 'archive-ahala', (g) => {
      g.domus.alliances.collegia = 60;
      g.domus.gauges.dignitas = -50;
      g.domus.gauges.fides = 60;
      g.domus.flags.ledgers_found = true;
    }],
  ];
  it.each(roads)('%s: its last munus is alone on the board, ends at its boss, and won it closes the story', (ending, munus, encounter, open) => {
    const g = atComitia3();
    expect(reduceGame(catalog, g, { type: 'chooseScene', choice: ending }).events[0]!.type).toBe('ActionRejected');
    open(g);
    const chosen = ok(g, { type: 'chooseScene', choice: ending });
    expect(contractOffers(catalog, chosen).map((o) => o.munusId)).toEqual([munus]);
    const s = ok(ok(chosen, { type: 'signContract', index: 0 }), { type: 'setOut' });
    expect(s.run!.map!.nodes.find((n) => n.type === 'target')!.encounter).toBe(encounter);
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const won = ok(s, { type: 'closeRun' });
    expect(won.domus.cursus.finished).toEqual({ ending, won: true });
    expect(won.profile.endings).toEqual([ending]);
    s.run!.phase = { kind: 'debrief', outcome: 'failed' };
    expect(ok(s, { type: 'closeRun' }).domus.cursus.finished).toEqual({ ending: 'exile', won: false, road: ending });
  });

  it('under an Eclipse the archive still burns', () => {
    const g = atComitia3();
    roads[1]![3](g);
    const s = ok(ok(ok(g, { type: 'chooseScene', choice: 'tabulae-novae' }), { type: 'signContract', index: 0 }), { type: 'setOut' });
    const clock = s.domus.clocks.find((c) => c.id === 'numinet-eclipse')!;
    clock.filled = clock.segments;
    expect(encounterFromRun(catalog, s, archive, 1).rules).toEqual(['archive-fire', 'eclipse']);
  });
});
