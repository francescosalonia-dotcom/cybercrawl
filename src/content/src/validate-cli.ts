import { buildCatalog, loadEncounter, rawEncounters, type EncounterKey } from './index';

const cat = buildCatalog();
for (const k of Object.keys(rawEncounters) as EncounterKey[]) loadEncounter(k, cat);
console.log(
  `Content OK: ${Object.keys(cat.cards).length} cards, ${Object.keys(cat.enemies).length} enemies, ` +
    `${Object.keys(cat.intents).length} intents, ${Object.keys(rawEncounters).length} encounters.`,
);
