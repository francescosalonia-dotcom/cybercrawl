import { loadNewGame, sentences, tutorial } from '@aes/content';
import { newGame, reduceGame, type GameAction, type GameState } from '@aes/engine';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lessonFits, nextLesson, sceneOf, spokenText, type SceneContext } from '../src/app/src/game/guide';
import { guideSelector } from '../src/app/src/game/guide-targets';
import { catalog } from './support';

const none = new Set<string>();
const fresh = () => newGame(catalog, loadNewGame(catalog), 5);
const play = (g: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => reduceGame(catalog, s, a).state, g);
const start: GameAction = { type: 'startRun', munusId: 'munus-zero', seed: 9 };
const ctxOf = (g: GameState, extra = {}) => sceneOf({ game: g, ...(g.run?.combat ? { combat: g.run.combat } : {}), ...extra });
const lessonAt = (g: GameState, seen: string[] = []) => nextLesson(tutorial, ctxOf(g)!, new Set(seen), none)?.id;

describe('first-run tutorial (C75)', () => {
  it('every target, event, node, card and unit named by a lesson exists', () => {
    const src = readdirSync('src/engine/src').map((f) => readFileSync(`src/engine/src/${f}`, 'utf8')).join('\n');
    const nodes = catalog.munera['munus-zero']!.nodes.map((n) => n.id);
    expect(new Set(tutorial.map((l) => l.id)).size).toBe(tutorial.length);
    for (const l of tutorial) {
      if (l.on) expect(src).toContain(`'${l.on}'`);
      if (l.node) expect(nodes).toContain(l.node);
      if (l.after && l.after !== 'start') expect(nodes).toContain(l.after);
      if (l.active) expect(catalog.classes[l.active as 'augur']).toBeDefined();
      if (l.hand) expect(catalog.cards[l.hand]).toBeDefined();
      if (l.place) expect(catalog.locations[l.place]).toBeDefined();
      for (const s of l.steps) {
        const targets = [s.target, s.until?.startsWith('see:') ? s.until.slice(4) : undefined].filter((t): t is string => !!t);
        for (const t of targets) {
          expect(guideSelector(t), `${l.id}: ${t}`).toBeDefined();
          const [kind, id] = t.split(':');
          if (kind === 'card') expect(catalog.cards[id!], t).toBeDefined();
          if (kind === 'unit') expect(catalog.encounters[catalog.munera['munus-zero']!.nodes.find((n) => n.id === l.node)!.encounter!]!.enemies.map((e) => e.unitId)).toContain(id);
        }
        if (s.until && !s.until.startsWith('see:')) expect(src).toContain(`'${s.until}'`);
      }
    }
  });

  it('keeps the voice: sentences of 14 words at most, four per step', () => {
    for (const l of tutorial)
      for (const s of l.steps) {
        expect(sentences(s.text).length).toBeLessThanOrEqual(4);
        for (const t of sentences(s.text)) expect(t.split(/\s+/).length).toBeLessThanOrEqual(14);
      }
  });

  it('follows the first run: house, kit, map, piloted fight, acting client', () => {
    let g = fresh();
    expect(lessonAt(g)).toBe('domus');
    g = play(g, start);
    expect(lessonAt(g)).toBe('kit');
    g = play(g, { type: 'setOut' });
    expect(lessonAt(g)).toBe('map');
    g = play(g, { type: 'enterNode', nodeId: 'n1' });
    expect(lessonAt(g)).toBe('n1-augur');
    expect(lessonAt(g, ['n1-augur'])).toBeUndefined();
    g = play(g, { type: 'combat', action: { type: 'endTurn' } });
    expect(lessonAt(g, ['n1-augur'])).toBe('n1-gladiator');
  });

  it('a later attempt only gets what was not given, and its own kit lesson', () => {
    const g = fresh();
    g.profile.lifetime.munusZeroAttempts = 1;
    expect(lessonAt(g)).toBe('domus-again');
    const kit = play(g, start);
    expect(lessonAt(kit)).toBe('kit-own');
    // Hands are shuffled: nothing that names a scripted card.
    const n1 = play(kit, { type: 'setOut' }, { type: 'enterNode', nodeId: 'n1' });
    expect(lessonAt(n1)).not.toBe('n1-augur');
  });

  it('is silent once the Munus Zero is behind, except on its closing screen', () => {
    const g = fresh();
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = 1;
    expect(ctxOf(g)).toBeUndefined();
    expect(ctxOf(g, { finale: 'munus-zero' })?.scene).toBe('finale');
    expect(ctxOf(g, { finale: 'lustrum' })).toBeUndefined();
  });

  it('event lessons wait for their event; a Flatline opens its own', () => {
    const base: SceneContext = { scene: 'combat', node: 'n2', first: true, piloted: true, active: 'gladiator', hand: [], flatline: false, settled: false, names: {} };
    const seen = new Set(['n2-gladiator']);
    expect(nextLesson(tutorial, base, seen, none)).toBeUndefined();
    expect(nextLesson(tutorial, base, seen, new Set(['ResolveCheck']))?.id).toBe('resolve');
    expect(nextLesson(tutorial, { ...base, flatline: true }, seen, none)?.id).toBe('flatline');
    expect(lessonFits(tutorial.find((l) => l.id === 'program')!, { ...base, active: 'augur', hand: ['augur.janus-gate'] })).toBe(true);
  });

  it('builds B9: past the Munus Zero only the two build lessons, once each', () => {
    const g = fresh();
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = 1;
    const base = { first: false, piloted: false, hand: [], flatline: false, settled: false, names: {}, campaign: true };
    const at = (ctx: object, seen: string[] = [], heard: string[] = []) => nextLesson(tutorial, { ...base, scene: 'reward' as const, ...ctx }, new Set(seen), new Set(heard))?.id;
    expect(at({ scene: 'reward', anchor: true })).toBe('build-anchor');
    expect(at({ scene: 'reward', anchor: true }, ['build-anchor'])).toBeUndefined();
    expect(at({ scene: 'reward', anchor: false })).toBeUndefined();
    expect(at({ scene: 'combat' }, [], ['ResolveCheck'])).toBeUndefined();
    expect(at({ scene: 'combat' }, [], ['CueSet'])).toBe('build-cue');
  });

  it('names the crew that is really there, stand-ins included', () => {
    const g = play(fresh(), start);
    expect(spokenText('{gladiator} and {augur}', ctxOf(g)!.names)).toBe('Varro and Iunia');
  });
});
