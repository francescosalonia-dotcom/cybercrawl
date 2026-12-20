/**
 * Regression test driven by tests/scenarios/opening.json (GDD §5.8).
 * The file is read as data: aliases (A, G, M, E1, E2) and card names are mapped,
 * every "expect" key is checked against the engine state.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ALIAS, catalog, play, readKey, startOpening, step } from './support';
import { peekNext, type CombatState } from '@aes/engine';

interface Scenario {
  initial: { tick: number; tempo: number; units: Array<Record<string, unknown>> };
  alternativeFromInitial: { actor: string; plays: [string, string][]; endTurn: boolean; expect: Record<string, unknown> };
  sequence: Array<{
    tick: number;
    actor: string;
    plays?: [string, string][];
    endTurn?: boolean;
    automatic?: string;
    target?: string;
    expect?: Record<string, unknown>;
    expectBeforeEnemy?: Record<string, unknown>;
  }>;
}

const scenario = JSON.parse(
  readFileSync(fileURLToPath(new URL('./scenarios/opening.json', import.meta.url)), 'utf8'),
) as Scenario;

function checkAll(s: CombatState, exp: Record<string, unknown> | undefined, label: string, skip: string[] = []) {
  for (const [k, v] of Object.entries(exp ?? {})) {
    if (skip.includes(k)) continue;
    expect(readKey(s, k), `${label}: ${k}`).toEqual(v);
  }
}

function runPlays(s: CombatState, actor: string, plays: [string, string][]): CombatState {
  let st = s;
  for (const [card, target] of plays) st = play(st, ALIAS[actor] as string, card, ALIAS[target] ?? target);
  return st;
}

describe('opening scenario (GDD §5.8)', () => {
  it('matches the initial snapshot', () => {
    const { state } = startOpening();
    expect(state.tick).toBe(scenario.initial.tick);
    expect(state.active?.tempoMax).toBe(scenario.initial.tempo);
    for (const u of scenario.initial.units) {
      const id = ALIAS[u.id as string] as string;
      const unit = state.units[id];
      expect(unit, id).toBeDefined();
      expect(unit?.name).toBe(u.name);
      expect(unit?.hp).toBe(u.hp);
      expect(unit?.nextAt).toBe(u.nextAt);
      if (u.slot) expect(unit?.slot).toBe(u.slot);
      if (u.hand) {
        const names = (unit?.deck?.hand ?? []).map((iid) => catalog.cards[state.cards[iid]!.defId]!.name);
        expect(names).toEqual(u.hand);
      }
      if (u.intent) expect(catalog.intents[unit!.intent!.intentId]!.name).toBe(u.intent);
      if (u.heavy) expect(catalog.intents[unit!.intent!.intentId]!.heavy).toBe(true);
      if (u.target) expect(unit?.intent?.targetId).toBe(ALIAS[u.target as string]);
      expect(unit?.stress).toBe(0);
      expect(unit?.block).toBe(0);
    }
    expect(state.active?.unitId).toBe('augur');
  });

  it('alternative: Somnus alone then end turn', () => {
    const alt = scenario.alternativeFromInitial;
    let s = startOpening().state;
    s = runPlays(s, alt.actor, alt.plays);
    s = step(s, { type: 'endTurn' }).state;
    checkAll(s, alt.expect, 'alternative');
  });

  it('replays the full opening sequence', () => {
    let s = startOpening().state;
    for (const [i, st] of scenario.sequence.entries()) {
      const label = `step ${i} (${st.actor} @${st.tick})`;
      if (st.automatic) {
        expect(peekNext(s)?.tick, `${label} scheduled tick`).toBe(st.tick);
        const enemyId = ALIAS[st.actor] as string;
        const enemy = s.units[enemyId]!;
        expect(catalog.intents[enemy.intent!.intentId]!.name, `${label} intent`).toBe(st.automatic);
        if (st.target) expect(enemy.intent?.targetId).toBe(ALIAS[st.target]);
        // Not active: the engine waits for an explicit advance on enemy entries.
        expect(s.active).toBeUndefined();
        s = step(s, { type: 'advance' }).state;
        // After the enemy resolves, the next ally may already be acting.
        if (st.expect && 'nextTick' in st.expect) expect(s.tick).toBe(st.expect.nextTick);
        checkAll(s, st.expect, label);
        continue;
      }
      expect(s.tick, `${label} tick`).toBe(st.tick);
      expect(s.active?.unitId, `${label} actor`).toBe(ALIAS[st.actor]);
      s = runPlays(s, st.actor, st.plays ?? []);
      checkAll(s, Object.fromEntries(Object.entries(st.expect ?? {}).filter(([k]) => k.endsWith('BeforeEnd'))), label);
      if (st.endTurn) s = step(s, { type: 'endTurn' }).state;
      checkAll(s, st.expectBeforeEnemy, `${label} before enemy`);
      checkAll(s, st.expect, label, Object.keys(st.expect ?? {}).filter((k) => k.endsWith('BeforeEnd')));
    }
  });

  it('is deterministic: same seed and actions give the same state', () => {
    const run = () => {
      let s = startOpening().state;
      s = runPlays(s, 'A', [['Ping', 'E2'], ['Somnus', 'E2'], ['Mercurius', 'M']]);
      s = step(s, { type: 'endTurn' }).state;
      s = runPlays(s, 'G', [['Execute', 'E2'], ['Gladius Thrust', 'E2']]);
      s = step(s, { type: 'endTurn' }).state;
      return JSON.stringify(s);
    };
    expect(run()).toEqual(run());
  });
});
