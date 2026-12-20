/** Print the opening scenario turn by turn (human-readable replay of tests/scenarios/opening.json). */
import { buildCatalog, loadEncounter } from '@aes/content';
import { createEngine, type CombatAction, type CombatState, type GameEvent } from '@aes/engine';

const cat = buildCatalog();
const eng = createEngine(cat);
let { state, events } = eng.start(loadEncounter('subura-opening', cat));
const card = (s: CombatState, unit: string, name: string) =>
  s.units[unit]!.deck!.hand.find((i) => cat.cards[s.cards[i]!.defId]!.name === name)!;
const log = (evs: GameEvent[]) =>
  evs
    .filter((e) => !['CardsDrawn', 'IntentSelected', 'TurnStarted'].includes(e.type))
    .forEach((e) => console.log(`  t${e.payload.tick} ${e.type} ${JSON.stringify({ ...e.payload, tick: undefined })}`));
log(events);
const script: Array<[string, CombatAction | ((s: CombatState) => CombatAction)]> = [
  ['A Ping → E2', (s) => ({ type: 'playCard', cardId: card(s, 'augur', 'Ping'), targetId: 'enforcer' })],
  ['A Somnus → E2', (s) => ({ type: 'playCard', cardId: card(s, 'augur', 'Somnus'), targetId: 'enforcer' })],
  ['A Mercurius → M', (s) => ({ type: 'playCard', cardId: card(s, 'augur', 'Mercurius'), targetId: 'medicus' })],
  ['A end turn', { type: 'endTurn' }],
  ['G Execute → E2', (s) => ({ type: 'playCard', cardId: card(s, 'gladiator', 'Execute'), targetId: 'enforcer' })],
  ['G Gladius Thrust → E2', (s) => ({ type: 'playCard', cardId: card(s, 'gladiator', 'Gladius Thrust'), targetId: 'enforcer' })],
  ['G end turn', { type: 'endTurn' }],
  ['M Scalpel → E1', (s) => ({ type: 'playCard', cardId: card(s, 'medicus', 'Scalpel'), targetId: 'cutter' })],
  ['M end turn', { type: 'endTurn' }],
  ['E1 resolves', { type: 'advance' }],
];
for (const [label, a] of script) {
  console.log(`> ${label}`);
  ({ state, events } = eng.reduce(state, typeof a === 'function' ? a(state) : a));
  log(events);
}
console.log('Timeline:', eng.timeline(state).map((e) => `${e.unitId}@${e.tick}${e.certainty === 'estimate' ? '~' : ''}`).join(' · '));
