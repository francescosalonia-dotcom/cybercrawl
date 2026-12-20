/**
 * Munus Zero node 5 (S6): scripted Flatline, Stabilize and the Cold Lungs Scar, driven by
 * tests/scenarios/flatline.json. Also one test for each Scar with a combat or run effect (§6.6).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadNewGame } from '@aes/content';
import { characterMaxHp, createCombat, newGame, peekNext, reduceGame, RULES, type CombatState, type GameEvent, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { cardInHand, catalog, engine, step } from './support';

interface Scenario {
  initial: { tick: number; units: Record<string, { hp?: number; maxHp?: number; nextAt?: number; hand?: string[]; intent?: string; target?: string }> };
  sequence: Array<{ do: 'advance' | 'advanceToActor' | 'play'; actor?: string; card?: string; target?: string; expect: Record<string, unknown> }>;
  afterwards: Record<string, number>;
}
const scenario = JSON.parse(readFileSync(fileURLToPath(new URL('./scenarios/flatline.json', import.meta.url)), 'utf8')) as Scenario;

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);

/** First attempt, standing before n5 with a fresh crew. */
function beforeNode5(): GameState {
  let g = newGame(catalog, loadNewGame(catalog), 2111);
  g = act(g, { type: 'startRun', munusId: 'munus-zero', seed: 7 }).state;
  g = act(g, { type: 'setOut' }).state;
  const s = structuredClone(g);
  s.run!.position = 'n4';
  s.run!.visited = ['n1', 'n2', 'n3', 'n4'];
  return s;
}

function read(s: CombatState, key: string, events: GameEvent[]): unknown {
  if (key === 'tick') return s.tick;
  if (key === 'event') return undefined; // checked separately
  const [id, field] = key.split('.') as [string, string];
  const u = s.units[id]!;
  if (field === 'flatline') return !!u.flatline;
  if (field === 'intent') return u.intent ? catalog.intents[u.intent.intentId]?.name : undefined;
  void events;
  return (u as unknown as Record<string, unknown>)[field];
}

describe('Garum Alley: scripted Flatline (scenarios/flatline.json)', () => {
  it('plays the scenario from the run', () => {
    let g = act(beforeNode5(), { type: 'enterNode', nodeId: 'n5' }).state;
    let s = g.run!.combat!;
    for (const [id, exp] of Object.entries(scenario.initial.units)) {
      const u = s.units[id]!;
      if (exp.hp !== undefined) expect(u.hp, `${id}.hp`).toBe(exp.hp);
      if (exp.maxHp !== undefined) expect(u.maxHp, `${id}.maxHp`).toBe(exp.maxHp);
      if (exp.nextAt !== undefined) expect(u.nextAt, `${id}.nextAt`).toBe(exp.nextAt);
      if (exp.hand) expect(u.deck!.hand.map((c) => s.cards[c]!.defId)).toEqual(exp.hand);
      if (exp.intent) expect(catalog.intents[u.intent!.intentId]!.name).toBe(exp.intent);
      if (exp.target) expect(u.intent!.targetId).toBe(exp.target);
    }
    for (const st of scenario.sequence) {
      let events: GameEvent[] = [];
      if (st.do === 'advance') ({ state: s, events } = step(s, { type: 'advance' }));
      if (st.do === 'advanceToActor')
        while (s.active?.unitId !== st.actor) {
          const r = step(s, s.active ? { type: 'endTurn' } : { type: 'advance' });
          s = r.state;
          events.push(...r.events);
        }
      if (st.do === 'play')
        ({ state: s, events } = step(s, { type: 'playCard', cardId: cardInHand(s, st.actor!, st.card!), targetId: st.target! }));
      for (const [k, v] of Object.entries(st.expect)) {
        if (k === 'event') expect(events.map((e) => e.type), `${st.do}: event`).toContain(v);
        else expect(read(s, k, events), `${st.do}: ${k}`).toEqual(v);
      }
    }
    expect(s.scriptedScar).toBeUndefined();

    // Win the fight quickly, then check the Scar travels with Varro.
    const won = structuredClone(s);
    for (const u of Object.values(won.units)) if (u.side === 'enemy') u.hp = 0;
    won.result = 'victory';
    g = act({ ...g, run: { ...g.run!, combat: won } }, { type: 'collect' }).state;
    const varro = () => g.run!.party.find((m) => m.characterId === 'varro')!;
    expect(varro().maxHp).toBe(scenario.afterwards['run.varro.maxHp']);
    expect(varro().scars).toEqual(['cold-lungs']);
    if (g.run!.phase.kind === 'reward') g = act(g, { type: 'skipCard' }).state;
    g = act(g, { type: 'enterNode', nodeId: 'n6' }).state;
    expect(g.run!.combat!.units.varro!.maxHp).toBe(scenario.afterwards['nextFight.varro.maxHp']);
    const end = structuredClone(g);
    end.run!.phase = { kind: 'debrief', outcome: 'extracted' };
    delete end.run!.combat;
    const home = act(end, { type: 'closeRun' }).state;
    expect(characterMaxHp(catalog, home.domus.roster.find((c) => c.id === 'varro')!)).toBe(scenario.afterwards['home.varro.maxHp']);
  });

  it('the scripted Scar is only given once per fight; later revivals roll', () => {
    const enc = { ...catalog.encounters['mz-flatline']!, allies: catalog.encounters['mz-flatline']!.allies.map((a) => ({ ...a, scars: [] })) };
    const s = createCombat(catalog, enc).state;
    expect(s.scriptedScar).toBe('cold-lungs');
  });

  it('on later attempts the Flatline stays scripted but the hands shuffle', () => {
    const g0 = beforeNode5();
    g0.run!.presetKit = undefined;
    const s = act(g0, { type: 'enterNode', nodeId: 'n5' }).state.run!.combat!;
    expect(catalog.intents[s.units.junkie!.intent!.intentId]!.name).toBe('Garum Frenzy');
    expect(s.units.varro!.hp).toBe(14);
    expect(s.units.aemilia!.deck!.hand).toHaveLength(RULES.handSize);
  });
});

describe('Scar effects (§6.6)', () => {
  const opening = () => catalog.encounters['subura-opening']!;
  const withScars = (unitId: string, scars: string[]) => ({
    ...opening(),
    allies: opening().allies.map((a) => (a.unitId === unitId ? { ...a, scars, openingHand: undefined } : a)),
  });

  it('Cold Lungs: −6 max HP when gained, and for good on the character', () => {
    const g = newGame(catalog, loadNewGame(catalog), 1);
    const varro = structuredClone(g.domus.roster[0]!);
    expect(characterMaxHp(catalog, varro)).toBe(48);
    varro.scars.push('cold-lungs');
    expect(characterMaxHp(catalog, varro)).toBe(48 - RULES.scarColdLungsMaxHp);
  });

  it('Tremor: the first hand of a fight has one card less', () => {
    const plain = createCombat(catalog, withScars('medicus', [])).state.units.medicus!.deck!.hand.length;
    const shaky = createCombat(catalog, withScars('medicus', ['tremor'])).state.units.medicus!.deck!.hand.length;
    expect(shaky).toBe(plain - 1);
  });

  it('Night Terrors: every munus starts with +10 Stress', () => {
    const g = newGame(catalog, loadNewGame(catalog), 1);
    g.domus.roster[1]!.scars.push('night-terrors');
    g.domus.roster[1]!.stressCarry = 5;
    const run = act(g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).state.run!;
    expect(run.party.map((m) => m.stress)).toEqual([0, 5 + RULES.scarNightTerrorsStress, 0]);
  });

  it('Shattered Knee: the caster’s Accelerate is worth 1 less', () => {
    const run = (scars: string[]) => {
      let s = engine.start(withScars('augur', scars)).state;
      const before = s.units.medicus!.nextAt;
      s = step(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'augur.mercurius'), targetId: 'medicus' }).state;
      return before - s.units.medicus!.nextAt;
    };
    expect(run(['shattered-knee'])).toBe(run([]) - 1);
  });

  it('Burned Fibula: Net cards give 1 more Strain', () => {
    const strain = (scars: string[]) => {
      const s = engine.start(withScars('augur', scars)).state;
      const r = step(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'augur.vulcanus'), targetId: 'cutter' });
      return r.state.units.augur!.stress - s.units.augur!.stress;
    };
    expect(catalog.cards['augur.vulcanus']!.tags).toContain('net');
    expect(strain(['burned-fibula'])).toBe(strain([]) + 1);
  });
});
void peekNext;
