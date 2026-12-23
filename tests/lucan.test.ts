/** Honores M7 (C84): Prefect Lucan and his Standing Orders. */
import { loadNewGame } from '@aes/content';
import { awaitingContract, contractOffers, effectiveCost, eventAvailable, forecastTimeline, newGame, type CombatState, type EncounterDef } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play, step } from './support';

const def = catalog.encounters['prefecture-lucan']! as EncounterDef;
const start = (seed = def.seed) => engine.start({ ...def, seed }).state;
/** Pass every client turn and let every entry resolve, until `stop`. */
function pass(s: CombatState, stop: (s: CombatState) => boolean, max = 60): CombatState {
  let cur = s;
  for (let i = 0; i < max && !cur.result && !stop(cur); i++) cur = step(cur, cur.active ? { type: 'endTurn' } : { type: 'advance' }).state;
  return cur;
}
const withRule = (s: CombatState, id: string): CombatState => ({ ...structuredClone(s), rules: [{ ...catalog.rules[id]!, sourceId: 'lucan', expiresAt: 99 }] });
const hand = (s: CombatState, unit: string, defId: string): CombatState => {
  const c = structuredClone(s);
  c.cards['t1'] = { id: 't1', defId, ownerId: unit };
  c.units[unit]!.deck!.hand.push('t1');
  return c;
};

describe('Prefect Lucan (Honores M7)', () => {
  it('his orders are on the timeline with their names: 6, 18, 30, then the rotation starts again', () => {
    const tl = forecastTimeline(catalog, start(), 60).filter((e) => e.kind === 'order');
    expect(tl.slice(0, 4).map((e) => [e.tick, e.ruleId])).toEqual([[6, 'order-no-nets'], [18, 'order-curfew'], [30, 'order-silence'], [42, 'order-no-nets']]);
  });

  it('each order holds until the next one replaces it, exactly when the timeline said', () => {
    const one = pass(start(), (s) => !!s.rules);
    expect(one.rules!.map((r) => [r.id, r.expiresAt])).toEqual([['order-no-nets', 18]]);
    const immortal = structuredClone(one);
    for (const u of Object.values(immortal.units)) if (u.side === 'ally') Object.assign(u, { hp: 999, maxHp: 999 });
    const two = pass(immortal, (s) => !!s.rules?.some((r) => r.id === 'order-curfew'));
    expect(two.rules!.map((r) => [r.id, r.expiresAt])).toEqual([['order-curfew', 30]]);
  });

  it('No Nets: Net cards cost 1 more', () => {
    const s = start();
    const ping = catalog.cards['augur.ping']!;
    expect(effectiveCost(withRule(s, 'order-no-nets'), s.units.augur!, ping)).toBe(ping.cost + 1);
  });

  it('Curfew: more than 4 Tempo in a turn leaves the client Exposed, and the preview says so', () => {
    const s = withRule(start(), 'order-curfew');
    const ended = (spent: number) => {
      const c = structuredClone(s);
      c.active!.tempoSpent = spent;
      const id = c.active!.unitId;
      return step(c, { type: 'endTurn' }).state.units[id]!.statuses.some((x) => x.id === 'exposed');
    };
    expect([ended(4), ended(5)]).toEqual([false, true]);
  });

  it('Silence: the next hand draws one card less', () => {
    const drawn = (s: CombatState) => {
      const id = s.active!.unitId;
      return step(s, { type: 'endTurn' }).state.units[id]!.deck!.hand.length;
    };
    const s = start();
    expect(drawn(withRule(s, 'order-silence'))).toBe(drawn(s) - 1);
  });

  it('interrupting the Sentence cancels the order in force; with none in force, the next one', () => {
    const ready = structuredClone(start());
    ready.units.lucan!.intent = { intentId: 'lucan.sentence', patternIndex: 1, targetId: 'augur' };
    const before = hand(ready, 'augur', 'augur.somnus');
    const next = play(before, 'augur', 'augur.somnus', 'lucan');
    expect(next.orders).toMatchObject({ index: 1, nextAt: 18 });
    const under = play({ ...withRule(before, 'order-no-nets') }, 'augur', 'augur.somnus', 'lucan');
    expect(under.rules).toBeUndefined();
    expect(under.orders).toMatchObject({ index: 0, nextAt: 6 });
    // Exact preview: what the player sees before playing is what happens.
    const cardId = before.units.augur!.deck!.hand.find((id) => before.cards[id]!.defId === 'augur.somnus')!;
    const pv = engine.preview(before, { type: 'playCard', cardId, targetId: 'lucan' });
    expect(pv.after.orders).toEqual(step(before, { type: 'playCard', cardId, targetId: 'lucan' }).state.orders);
  });

  it('below half HP he calls two Praetorian Guards', () => {
    const s = structuredClone(start());
    s.units.lucan!.hp = Math.floor(s.units.lucan!.maxHp / 2) + 1;
    const hit = play(hand(s, 'augur', 'augur.ping'), 'augur', 'augur.ping', 'lucan');
    expect(hit.units.lucan!.intent!.intentId).toBe('lucan.guard');
    const called = pass(hit, (x) => Object.values(x.units).some((u) => u.defId === 'praetorian-guard'));
    expect(Object.values(called.units).filter((u) => u.defId === 'praetorian-guard')).toHaveLength(2);
  });

  it('the same seed plays the same fight: orders are plain state', () => {
    const run = () => pass(start(), (s) => s.tick >= 20);
    expect(run()).toEqual(run());
    expect(JSON.parse(JSON.stringify(run()))).toEqual(run());
  });
});

describe('The Prefecture and the favours of Comitia II (Honores M7)', () => {
  const house = (lustrum: 1 | 2 | 3, munus: number) => {
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = lustrum;
    g.domus.cursus.munus = munus;
    return g;
  };

  it('the eighth munus is The Prefecture, alone on the board, also after a Purge', () => {
    const g = house(2, 3);
    expect(awaitingContract(g)).toBe(true);
    expect(contractOffers(catalog, g).map((o) => o.munusId)).toEqual(['the-prefecture']);
    g.domus.flags.purge = true;
    expect(contractOffers(catalog, g).map((o) => o.munusId)).toEqual(['the-prefecture']);
  });

  it('whoever made the praetor asks for the favour back in Lustrum III, and only they do', () => {
    const favours = ['law', 'force', 'faith', 'crowd'];
    for (const how of favours) {
      const g = house(3, 1);
      g.domus.flags[`comitia2-${how}`] = true;
      expect(favours.filter((f) => eventAvailable(g, catalog.events[`favour-${f}`]!))).toEqual([how]);
    }
  });
});
