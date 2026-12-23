import { loadNewGame } from '@aes/content';
import { awaitingContract, contractOffers, currentScene, newGame, rebuildHouse, reduceGame, sceneChoiceProblem, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { buildEpilogue } from '../src/app/src/game/present-scene';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]): GameState => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(`${a.type}: ${String(r.events[0].payload.reason)}`);
  return r.state;
};
const house = (lustrum: 1 | 2 | 3, munus = 0): GameState => {
  const g = newGame(catalog, loadNewGame(catalog), 11);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = lustrum;
  g.domus.cursus.munus = munus;
  g.domus.gauges.denars = 50_000;
  return g;
};
const closeContract = (g: GameState, outcome: 'success' | 'failed'): GameState => {
  const s = ok(g, { type: 'signContract', index: 0 });
  s.run!.phase = { kind: 'debrief', outcome };
  return ok(s, { type: 'closeRun' });
};
const interlude = (start: GameState): GameState => {
  let g = structuredClone(start);
  delete g.domus.interlude!.events;
  g = ok(g, { type: 'payKalends' });
  return ok(g, { type: 'endInterlude' });
};
const atComitia3 = (): GameState => {
  const g = house(3, 3);
  g.domus.cursus.comitia = { '1': 'collegia', '2': 'crowd' };
  g.domus.cursus.comitiaDue = 3;
  return g;
};

describe('Scenes, Comitia and endings (Honores M2)', () => {
  it('a house walks from Lustrum II to its ending with no dead end', () => {
    let g = house(2);
    const seen: string[] = [];
    for (let k = 0; k < 20 && !g.domus.cursus.finished; k++) {
      const scene = currentScene(catalog, g);
      if (scene) {
        seen.push(scene.id);
        expect(awaitingContract(g)).toBe(false);
        expect(contractOffers(catalog, g)).toEqual([]);
        g = ok(g, { type: 'chooseScene', choice: scene.choices.find((c) => !sceneChoiceProblem(catalog, g, c))!.id });
        continue;
      }
      g = closeContract(g, 'success');
      if (g.domus.interlude) g = interlude(g);
    }
    expect(seen).toEqual(['sluices', 'grandfathers-transfer', 'ledger-page', 'comitia-2', 'quintillas-engram', 'lares-truth', 'comitia-3']);
    expect(g.domus.cursus.finished).toEqual({ ending: 'exile', won: true });
    expect(g.profile.endings).toEqual(['exile']);
    expect(g.domus.interlude).toBeUndefined();
    expect(reduceGame(catalog, g, { type: 'signContract', index: 0 }).events[0]!.type).toBe('ActionRejected');
    // The next house keeps the ending in the profile.
    expect(rebuildHouse(catalog, loadNewGame(catalog), g, 5).profile.endings).toEqual(['exile']);
  });

  it('Comitia II: each way up binds the house to its force and leaves its flag', () => {
    const g = house(3);
    g.domus.cursus.comitiaDue = 2;
    const pick = (choice: string) => ok(g, { type: 'chooseScene', choice }).domus;
    const law = pick('law');
    expect(law.alliances).toEqual({ curia: 20 });
    expect(law.gauges.dignitas - g.domus.gauges.dignitas).toBe(10);
    expect(law.gauges.denars - g.domus.gauges.denars).toBe(-500);
    expect(law.flags['comitia2-law']).toBe(true);
    expect(law.cursus.comitia).toEqual({ '2': 'law' });
    expect(pick('force').alliances).toEqual({ legio: 20 });
    expect(pick('faith').alliances).toEqual({ augurum: 20 });
    expect(pick('crowd').alliances).toEqual({ collegia: 20 });
    expect(reduceGame(catalog, g, { type: 'chooseScene', choice: 'nope' }).events[0]!.type).toBe('ActionRejected');
  });

  it('Comitia III: a road opens only with its requirements and its final munus; the board then holds that munus alone', () => {
    const g = atComitia3();
    const choices = currentScene(catalog, g)!.choices;
    expect(choices.filter((c) => !sceneChoiceProblem(catalog, g, c)).map((c) => c.id)).toEqual(['exile']);
    expect(reduceGame(catalog, g, { type: 'chooseScene', choice: 'consul' }).events[0]!.type).toBe('ActionRejected');
    const s = ok(g, { type: 'chooseScene', choice: 'exile' });
    expect(contractOffers(catalog, s).map((o) => o.munusId)).toEqual(['last-gate']);
  });

  it('H5: no Extract in the final munus, and a wipe there is Exile without the ending in the profile', () => {
    const s = ok(ok(ok(atComitia3(), { type: 'chooseScene', choice: 'exile' }), { type: 'signContract', index: 0 }), { type: 'setOut' });
    const refuge = s.run!.map!.nodes.find((n) => n.type === 'latibulum')!;
    s.run!.position = refuge.id;
    s.run!.phase = { kind: 'latibulum', nodeId: refuge.id };
    expect(reduceGame(catalog, s, { type: 'latibulum', choice: 'extract' }).events[0]!.type).toBe('ActionRejected');
    s.run!.phase = { kind: 'debrief', outcome: 'failed' };
    const lost = ok(s, { type: 'closeRun' });
    expect(lost.domus.cursus.finished).toEqual({ ending: 'exile', won: false });
    expect(lost.profile.endings).toBeUndefined();
  });

  it('M16: a final lost on another road is still Exile, but the epilogue tells the road that was lost', () => {
    const s = ok(ok(ok(atComitia3(), { type: 'chooseScene', choice: 'exile' }), { type: 'signContract', index: 0 }), { type: 'setOut' });
    s.domus.path = 'consul';
    s.run!.phase = { kind: 'debrief', outcome: 'failed' };
    const lost = ok(s, { type: 'closeRun' });
    expect(lost.domus.cursus.finished).toEqual({ ending: 'exile', won: false, road: 'consul' });
    const vm = buildEpilogue(catalog, lost)!;
    expect(vm).toMatchObject({ id: 'consul', ending: 'Exile', road: 'Consul', lines: catalog.endings.consul!.epilogue!.lost });
    expect(vm.reached.every((e) => !e.reached)).toBe(true);
  });

  it('M16: in all five endings every client, alive, scarred or dead, gets a line, and the dead their last words', () => {
    expect(Object.keys(catalog.endings)).toHaveLength(5);
    for (const id of Object.keys(catalog.endings)) {
      const g = house(3);
      g.domus.cursus.finished = { ending: id, won: true };
      g.profile.endings = [id];
      const [, scarred, dead] = g.domus.roster;
      scarred!.scars = ['cold-lungs'];
      dead!.status = 'dead';
      g.domus.manes = [{ characterId: dead!.id, name: dead!.name, classId: dead!.classId, level: 4, lastWords: 'Tell them I was on time.', lustrum: 3 }];
      const vm = buildEpilogue(catalog, g)!;
      expect(vm.clients.map((c) => c.fate)).toEqual(['alive', 'scarred', 'dead']);
      expect(vm.clients.every((c) => c.line.length > 0 && !c.line.includes('{name}'))).toBe(true);
      expect(vm.clients[2]!.words).toBe('Tell them I was on time.');
      expect(vm.reached.filter((e) => e.reached).map((e) => e.id)).toEqual([id]);
    }
  });

  it('a house from an older save, past munus 11 without Comitia II, sits II and then III', () => {
    const g = house(3, 3);
    g.domus.cursus.comitiaDue = 2;
    const two = ok(g, { type: 'chooseScene', choice: 'crowd' });
    expect(currentScene(catalog, two)?.id).toBe('comitia-3');
    // Same house, still inside its twelfth munus when the save was made.
    const old = interlude(closeContract({ ...house(3, 2) }, 'success'));
    expect(old.domus.cursus).toMatchObject({ munus: 3, comitiaDue: 2 });
  });
});
