import { buildCatalog, loadEncounter, loadNewGame, rawEncounters, type EncounterKey } from './index';

const cat = buildCatalog();
for (const k of Object.keys(rawEncounters) as EncounterKey[]) loadEncounter(k, cat);
const ng = loadNewGame(cat);
console.log(
  `Content OK: ${Object.keys(cat.cards).length} cards, ${Object.keys(cat.enemies).length} enemies, ` +
    `${Object.keys(cat.intents).length} intents, ${Object.keys(rawEncounters).length} encounters, ${Object.keys(cat.events).length} event cards, ${ng.roster.length} starting clients.`,
);
