import { buildCatalog, loadEncounter, type EncounterKey } from '@aes/content';
import { createEngine, type EncounterDef } from '@aes/engine';

export const catalog = buildCatalog();
export const engine = createEngine(catalog);
export type Engine = typeof engine;

export function encounterFor(key: EncounterKey, seed?: number): EncounterDef {
  const enc = loadEncounter(key, catalog);
  return seed === undefined ? enc : { ...enc, seed };
}
