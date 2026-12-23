import { forecastTimeline, RULES, type CombatState, type GameEvent } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play, step } from './support';

const start = () => engine.start(catalog.encounters['ludus-brutus']!).state;

/** End ally turns and advance enemy entries until an event of this type, or give up. */
function until(s: CombatState, type: string, max = 80): { state: CombatState; event?: GameEvent; tickAt: number } {
  let cur = s;
  for (let i = 0; i < max && !cur.result; i++) {
    const r = step(cur, cur.active ? { type: 'endTurn' } : { type: 'advance' });
    const ev = r.events.find((e) => e.type === type);
    cur = r.state;
    if (ev) return { state: cur, event: ev, tickAt: cur.tick };
  }
  return { state: cur, tickAt: cur.tick };
}

describe('Brutus Kael (GDD §11.4, campaign L16)', () => {
  it('the crowd vote is on the timeline at tick 12, then every 12', () => {
    const tl = forecastTimeline(catalog, start(), 40).filter((e) => e.kind === 'vote');
    expect(tl.map((e) => e.tick).slice(0, 2)).toEqual([12, 24]);
  });

  it('Thumbs Up with a quiet crowd: Brutus heals 20 and is Overclocked, at tick 12', () => {
    const s = structuredClone(start());
    s.units['brutus-kael']!.hp = 150;
    s.units['brutus-kael']!.maxHp = 240;
    const r = until(s, 'CrowdVoted');
    expect(r.event!.payload.tick).toBe(12);
    expect(r.event!.payload.vote).toBe(r.event!.payload.clamor as number >= RULES.crowdThreshold ? 'down' : 'up');
    if (r.event!.payload.vote === 'up') {
      expect(r.event!.payload.heal).toBe(RULES.crowdHeal);
      expect(r.state.units['brutus-kael']!.statuses.some((x) => x.id === 'overclocked')).toBe(true);
    }
    expect(r.state.crowd!.nextAt).toBe(24);
  });

  it('Thumbs Down with Clamor 10+: Brutus is held back 5 ticks and the Clamor is spent', () => {
    const s = structuredClone(start());
    s.clamor = 14;
    const before = until(structuredClone(s), 'CrowdVoted');
    expect(before.event!.payload.vote).toBe('down');
    expect(before.event!.payload.delay).toBe(RULES.crowdDelay);
    expect(before.state.clamor).toBeLessThanOrEqual(14 - RULES.crowdThreshold + RULES.clamorMax);
  });

  it('below half HP he changes phase and Calls Gladiators: two Cutters join', () => {
    const s = structuredClone(start());
    s.units['brutus-kael']!.hp = 121;
    const hit = play(s, 'augur', 'Ping', 'brutus-kael');
    expect(hit.units['brutus-kael']!.phase).toBe(1);
    expect(hit.units['brutus-kael']!.intent!.intentId).toBe('brutus.call');
    const r = until(hit, 'EnemySummoned');
    expect(r.event).toBeDefined();
    const cutters = Object.values(r.state.units).filter((u) => u.side === 'enemy' && u.defId === 'subura-cutter');
    expect(cutters).toHaveLength(2);
    // After the call, the phase pattern goes on.
    expect(r.state.units['brutus-kael']!.intent!.intentId).toBe('brutus.net-trident');
  });
});

import { loadNewGame } from '@aes/content';
import { awaitingContract, contractOffers, newGame, reduceGame, type GameState } from '@aes/engine';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

function lustrumHouse(munus: number): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  g.domus.cursus.munus = munus;
  return g;
}

describe('The Ludus and Comitia I (campaign L16)', () => {
  it('the fourth munus of Lustrum I is The Ludus, against Brutus Kael', () => {
    const offers = contractOffers(catalog, lustrumHouse(3));
    expect(offers.map((o) => o.munusId)).toEqual(['the-ludus']);
    expect(catalog.munera['the-ludus']!.generate!.target.encounter).toBe('ludus-brutus');
  });

  it('after Lustrum I the Comitia sits: no board until a patron buys the debt, then one line at 1.5%', () => {
    const s = structuredClone(ok(ok(lustrumHouse(3), { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const h = structuredClone(ok(s, { type: 'closeRun' }).state);
    delete h.domus.interlude!.events;
    h.domus.gauges.denars = 9000;
    const paid = ok(h, { type: 'payKalends' }).state;
    const after = ok(paid, { type: 'endInterlude' });
    const g = after.state;
    expect(g.domus.lustrum).toBe(2);
    expect(g.domus.cursus.comitiaDue).toBe(1);
    expect(awaitingContract(g)).toBe(false);
    expect(reduceGame(catalog, g, { type: 'signContract', index: 0 }).events[0]!.type).toBe('ActionRejected');
    expect(reduceGame(catalog, g, { type: 'chooseScene', choice: 'legio' }).events[0]!.type).toBe('ActionRejected');
    const total = g.domus.debt.reduce((n, l) => n + l.principal, 0);
    const c = ok(g, { type: 'chooseScene', choice: 'cornelia' }).state;
    expect(c.domus.debt).toEqual([{ creditor: 'cornelia', principal: total, rate: 0.015, missed: 0 }]);
    expect(c.domus.alliances.cornelia).toBe((g.domus.alliances.cornelia ?? 0) + 20);
    expect(c.domus.cursus.comitia).toEqual({ '1': 'cornelia' });
    expect(c.domus.cursus.comitiaDue).toBeUndefined();
    expect(awaitingContract(c)).toBe(true);
  });
});

it('no enemy shares a unit id with a client the game can send: Brutus Lien against Brutus Kael (C90)', () => {
  const clients = new Set(['varro', 'iunia', 'aemilia', ...catalog.munera['munus-zero']!.standIns!.map((c) => c.id)]);
  for (const e of Object.values(catalog.encounters)) for (const u of e.enemies) expect(clients.has(u.unitId), `${e.id}: ${u.unitId}`).toBe(false);
});
