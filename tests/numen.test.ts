/** Honores M15 (C97): Vettius Maior speaks with the house's dead, whether it has none, one or twenty. */
import { loadNewGame } from '@aes/content';
import { contractOffers, effectiveCost, encounterFromRun, intentLabel, newGame, reduceGame, RULES, type CombatState, type EncounterDef, type GameAction, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play, step } from './support';

const def = catalog.encounters['deep-net-vettius']! as EncounterDef;
const OLD = catalog.enemies['numen-vettius']!.voiceCards!;
const hand = (s: CombatState, unit: string, defId: string): CombatState => {
  const c = structuredClone(s);
  c.cards['t1'] = { id: 't1', defId, ownerId: unit };
  c.units[unit]!.deck!.hand.push('t1');
  return c;
};
const sturdy = (s: CombatState): CombatState => {
  const c = structuredClone(s);
  for (const u of Object.values(c.units)) if (u.side === 'ally') Object.assign(u, { hp: 9999, maxHp: 9999 });
  return c;
};
const pass = (s: CombatState, stop: (s: CombatState) => boolean, max = 300): CombatState => {
  let cur = s;
  for (let i = 0; i < max && !cur.result && !stop(cur); i++) cur = step(cur, cur.active ? { type: 'endTurn' } : { type: 'advance' }).state;
  return cur;
};
const ok = (g: GameState, a: GameAction): GameState => {
  const r = reduceGame(catalog, g, a);
  expect(r.events[0]?.type, JSON.stringify(r.events[0]?.payload)).not.toBe('ActionRejected');
  return r.state;
};
const POOL = Object.values(catalog.cards).filter((c) => c.type === 'attack' && c.classId !== 'neutral' && !c.baseId);
/** A house on the road to Apotheosis with this many dead, inside The Dive. */
function dive(dead: number): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 3;
  Object.assign(g.domus.cursus, { munus: 3, comitia: { '1': 'flavia', '2': 'faith' }, comitiaDue: 3 });
  g.domus.alliances.augurum = 60;
  g.domus.gauges.mens = 40;
  Object.assign(g.domus.flags, { 'comitia2-faith': true, numen_pact: true, lares_truth: true });
  g.domus.manes = Array.from({ length: dead }, (_, i) => ({ characterId: `m${i}`, name: `Dead${i} Vettius`, classId: 'gladiator', level: 1, cause: 'test', lastWords: '…', lustrum: 1, munus: 1, cardId: POOL[i]!.id })) as never;
  const s = ok(g, { type: 'chooseScene', choice: 'apotheosis' });
  expect(contractOffers(catalog, s).map((o) => o.munusId)).toEqual(['the-dive']);
  return ok(ok(s, { type: 'signContract', index: 0 }), { type: 'setOut' });
}
const fight = (dead: number) => engine.start(encounterFromRun(catalog, dive(dead), def, 7)).state;
const boss = (s: CombatState) => s.units.vettius!;

describe('Vettius Maior (Honores M15)', () => {
  it('with no dead he speaks with the oldest Vettii; with one, that one first; with twenty, the latest six', () => {
    expect(boss(fight(0)).voices).toEqual(OLD.slice(0, 3).map((cardId) => ({ cardId })));
    expect(boss(fight(1)).voices).toEqual([{ name: 'Dead0', cardId: POOL[0]!.id }, { cardId: OLD[0] }, { cardId: OLD[1] }]);
    expect(boss(fight(20)).voices!.map((v) => v.name)).toEqual(['Dead19', 'Dead18', 'Dead17', 'Dead16', 'Dead15', 'Dead14']);
    expect(boss(fight(20)).voices).toHaveLength(RULES.voicesMax);
    // He keeps his own name: he is not a Shade.
    expect(boss(fight(1)).name).toBe('Vettius Maior');
  });

  it.each([0, 1, 20])('with %i dead each Echo plays the next voice, and the label names its card', (dead) => {
    let s = sturdy(fight(dead));
    const voices = boss(s).voices!;
    for (let k = 0; k < voices.length + 1; k++) {
      s = pass(s, (x) => boss(x).intent!.intentId === 'numen.voice');
      const now = voices[k % voices.length]!;
      expect(boss(s).shade).toEqual(now);
      expect(intentLabel(catalog, s, 'numen.voice', 'vettius').startsWith(catalog.cards[now.cardId]!.name)).toBe(true);
      expect(intentLabel(catalog, s, 'numen.voice', 'vettius', 1).startsWith(catalog.cards[voices[(k + 1) % voices.length]!.cardId]!.name)).toBe(true);
      s = pass(s, (x) => boss(x).intent!.intentId !== 'numen.voice');
    }
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('below half HP he calls the family: Shades of the next dead in turn', () => {
    const s = sturdy(fight(3));
    boss(s).hp = Math.floor(boss(s).maxHp / 2) + 1;
    const hit = play(hand(s, s.active!.unitId, 'gladiator.gladius-thrust'), s.active!.unitId, 'gladiator.gladius-thrust', 'vettius');
    expect(boss(hit).intent!.intentId).toBe('numen.family');
    const at = boss(hit).voice!;
    const v = boss(hit).voices!;
    const called = Object.values(pass(hit, (x) => Object.values(x.units).some((u) => u.defId === 'engram-shade')).units).filter((u) => u.defId === 'engram-shade');
    expect(called.map((u) => u.shade)).toEqual([v[(at + 1) % 3], v[(at + 2) % 3]]);
    // With no dead of its own, the house meets nameless Shades.
    const none = sturdy(fight(0));
    boss(none).intent = { intentId: 'numen.family', patternIndex: 0 };
    const plain = Object.values(pass(none, (x) => Object.values(x.units).some((u) => u.defId === 'engram-shade')).units).filter((u) => u.defId === 'engram-shade');
    expect(plain.map((u) => u.name)).toEqual(['Engram Shade', 'Engram Shade']);
  });

  it('in the deep net Net cards cost 1 less, never under 1', () => {
    const s = fight(0);
    const free = { ...s, rules: [] };
    for (const id of ['augur.ping', 'augur.somnus', 'gladiator.gladius-thrust']) {
      const card = catalog.cards[id]!;
      const u = Object.values(s.units).find((x) => x.side === 'ally')!;
      const before = effectiveCost(free, u, card);
      expect(effectiveCost(s, u, card), id).toBe(card.tags.includes('net') ? Math.max(1, before - 1) : before);
    }
  });

  it('winning The Dive ends in Apotheosis', () => {
    const s = dive(1);
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const won = ok(s, { type: 'closeRun' });
    expect(won.domus.cursus.finished).toEqual({ ending: 'apotheosis', won: true });
  });
});
