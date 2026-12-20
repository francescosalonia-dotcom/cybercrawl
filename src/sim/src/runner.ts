import { alliesOf, createEngine, type Catalog, type CombatState, type EncounterDef } from '@aes/engine';
import { BOTS, type BotName } from './bots';
import { nextFloat } from './rand';

export interface CombatReport {
  result: 'victory' | 'defeat' | 'stalled';
  ticks: number;
  actions: number;
  partyHpLossPct: number;
  flatlines: number;
  deaths: number;
}

export function runCombat(cat: Catalog, enc: EncounterDef, bot: BotName, botSeed: number, maxActions = 2000): CombatReport {
  const eng = createEngine(cat);
  const rand = nextFloat(botSeed);
  let { state } = eng.start(enc);
  const start = alliesOf(state).reduce((n, a) => n + a.maxHp, 0);
  let flatlines = 0;
  let actions = 0;
  while (!state.result && actions < maxActions) {
    const action = state.active ? BOTS[bot](state, eng, rand) : ({ type: 'advance' } as const);
    let r = eng.reduce(state, action);
    if (r.events[0]?.type === 'ActionRejected') r = eng.reduce(state, state.active ? { type: 'endTurn' } : { type: 'advance' });
    flatlines += r.events.filter((e) => e.type === 'UnitFlatlined').length;
    state = r.state;
    actions++;
  }
  return summarize(state, start, flatlines, actions);
}

function summarize(s: CombatState, startHp: number, flatlines: number, actions: number): CombatReport {
  const allies = alliesOf(s);
  const hp = allies.reduce((n, a) => n + (a.dead ? 0 : a.hp), 0);
  return {
    result: s.result ?? 'stalled',
    ticks: s.tick,
    actions,
    partyHpLossPct: Math.round((1000 * (startHp - hp)) / startHp) / 10,
    flatlines,
    deaths: allies.filter((a) => a.dead).length,
  };
}

export interface Aggregate {
  bot: BotName;
  runs: number;
  winRate: number;
  avgTicks: number;
  avgHpLossPct: number;
  flatlineRate: number;
  deathRate: number;
  stalled: number;
}

/** Many seeds of the same encounter (opening hands removed so draws vary). */
export function simulate(cat: Catalog, base: EncounterDef, bot: BotName, runs: number): Aggregate {
  const reports: CombatReport[] = [];
  for (let i = 0; i < runs; i++) {
    const enc: EncounterDef = {
      ...base,
      seed: base.seed + i * 7919,
      allies: base.allies.map(({ openingHand: _o, ...a }) => a),
    };
    reports.push(runCombat(cat, enc, bot, 1000 + i));
  }
  const avg = (f: (r: CombatReport) => number) => Math.round((10 * reports.reduce((n, r) => n + f(r), 0)) / runs) / 10;
  return {
    bot,
    runs,
    winRate: avg((r) => (r.result === 'victory' ? 100 : 0)),
    avgTicks: avg((r) => r.ticks),
    avgHpLossPct: avg((r) => r.partyHpLossPct),
    flatlineRate: avg((r) => (r.flatlines > 0 ? 100 : 0)),
    deathRate: avg((r) => (r.deaths > 0 ? 100 : 0)),
    stalled: reports.filter((r) => r.result === 'stalled').length,
  };
}
