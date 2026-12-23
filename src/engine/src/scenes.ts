/**
 * Long scenes and the three Comitia (GDD §4, §10; Honores M2): content (domus/scenes.json) with up to
 * eight lines and one irreversible choice. A Comitia owed (`cursus.comitiaDue`) is the scene
 * `comitia-N`; any other scene waits in `domus.scene`. While one is open the board stays shut.
 */
import { clone } from './clone';
import { shiftAlliance } from './alliances';
import { endingOpen } from './endings';
import { applyEffects, checkCondition } from './events';
import type { GameState, SceneChoice, SceneDef } from './meta';
import { RULES } from './rules';
import type { Catalog, Faction, GameEvent, Id } from './types';

export function currentScene(cat: Catalog, game: GameState): SceneDef | undefined {
  const d = game.domus;
  if (game.run || d.interlude || d.cursus.ended || d.cursus.finished) return undefined;
  const id = d.cursus.comitiaDue ? `comitia-${d.cursus.comitiaDue}` : d.scene;
  return id ? cat.scenes[id] : undefined;
}

/** Why a choice cannot be taken now, or undefined. */
export function sceneChoiceProblem(cat: Catalog, game: GameState, c: SceneChoice): string | undefined {
  for (const e of c.effects) {
    if (e.op !== 'path') continue;
    const def = cat.endings[e.ending]!;
    if (!endingOpen(game, def)) return 'This road is closed';
    if (!def.finalMunus) return 'This road opens in a later build';
  }
  return (c.conditions ?? []).every((x) => checkCondition(game, x)) ? undefined : 'Not open to this house';
}

/** Munera closed since Lustrum I began. */
const muneraDone = (game: GameState) => (game.domus.lustrum - 1) * RULES.muneraPerLustrum + game.domus.cursus.munus;

/** Honores M6: the scene the story owes the house now, oldest first; each one sits once, in its own Lustrum. */
export function storySceneDue(cat: Catalog, game: GameState): SceneDef | undefined {
  const d = game.domus;
  if (d.lustrum < 1 || d.scene || d.cursus.ended || d.cursus.finished) return undefined;
  return Object.values(cat.scenes)
    .filter((x) => x.after !== undefined && !d.flags[`scene-${x.id}`])
    .filter((x) => x.after! <= muneraDone(game) && Math.floor(x.after! / RULES.muneraPerLustrum) + 1 === d.lustrum)
    .filter((x) => (x.conditions ?? []).every((c) => checkCondition(game, c)))
    .sort((a, b) => a.after! - b.after!)[0];
}

export function chooseScene(cat: Catalog, game: GameState, choiceId: Id): { state: GameState; events: GameEvent[] } | string {
  const def = currentScene(cat, game);
  if (!def) return 'No scene is waiting';
  const choice = def.choices.find((c) => c.id === choiceId);
  if (!choice) return 'No such choice';
  const problem = sceneChoiceProblem(cat, game, choice);
  if (problem) return problem;
  const s = clone(game);
  const d = s.domus;
  const events: GameEvent[] = [{ type: 'SceneChosen', payload: { sceneId: def.id, choice: choice.id } }];
  for (const e of choice.effects) {
    if (e.op === 'sellDebt') events.push(...sellDebt(s, e.patron));
    else if (e.op === 'path') d.path = e.ending;
    else if (e.op === 'debtCut') {
      const line = [...d.debt].sort((a, b) => b.principal - a.principal)[0];
      if (line) events.push(...applyEffects(cat, s, [{ op: 'debt', creditor: line.creditor, delta: -Math.min(e.amount, line.principal) }]));
    }
    else events.push(...applyEffects(cat, s, [e]));
  }
  const n = d.cursus.comitiaDue;
  if (n) {
    d.cursus.comitia = { ...d.cursus.comitia, [String(n)]: choice.id };
    d.flags[`comitia${n}-${choice.id}`] = true;
    delete d.cursus.comitiaDue;
    // A house from an older save can owe Comitia II with the last munus already next: III follows at once.
    if (lastRoadDue(s)) d.cursus.comitiaDue = 3;
    events.push({ type: 'ComitiaChosen', payload: { comitia: n, choice: choice.id } });
  } else {
    delete d.scene;
    d.flags[`scene-${def.id}`] = true;
    d.flags[`${def.id}-${choice.id}`] = true;
  }
  return { state: s, events };
}

/** Comitia III sits after the eleventh munus, once Comitia II has (H2). */
export function lastRoadDue(game: GameState): boolean {
  const d = game.domus;
  return d.lustrum === 3 && d.cursus.munus >= RULES.muneraPerLustrum - 1 && !d.path && !!d.cursus.comitia?.['2'];
}

/** Comitia I (campaign L16): one patron buys every line of the debt, at 1.5%, and binds the house to them. */
function sellDebt(s: GameState, patron: Faction): GameEvent[] {
  const d = s.domus;
  const principal = d.debt.reduce((n, l) => n + l.principal, 0);
  d.debt = [{ creditor: patron, principal, rate: RULES.comitiaRate, missed: 0 }];
  // Redesign I3: an Opus finished for this patron's side weighs in their favour.
  const opus = (patron === 'collegia' && d.flags['opus-sextus-protection-done']) || (patron === 'flavia' && d.flags['opus-aurelia-votes-done']);
  return [
    { type: 'DebtSold', payload: { patron, principal, rate: RULES.comitiaRate } },
    shiftAlliance(s, patron, RULES.comitiaAlliance + (opus ? RULES.comitiaOpusAlliance : 0)),
  ];
}
