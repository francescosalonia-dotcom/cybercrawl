import type { Catalog, EncounterDef, NewGameDef } from '@aes/engine';
import { z } from 'zod';
import augurCards from './data/cards/augur.json';
import gladiatorCards from './data/cards/gladiator.json';
import medicusCards from './data/cards/medicus.json';
import systemCards from './data/cards/system.json';
import classes from './data/classes.json';
import conditions from './data/conditions.json';
import enemies from './data/enemies.json';
import suburaCrowd from './data/encounters/subura-crowd.json';
import suburaOpening from './data/encounters/subura-opening.json';
import vigilesOptio from './data/encounters/vigiles-optio.json';
import intents from './data/intents.json';
import programs from './data/programs.json';
import glossaryData from './data/glossary.json';
import scars from './data/scars.json';
import newGameData from './data/domus/new-game.json';
import startingRoster from './data/characters/starting-roster.json';
import {
  cardSchema,
  characterSeedSchema,
  newGameSchema,
  classSchema,
  conditionSchema,
  encounterSchema,
  enemySchema,
  intentSchema,
  programSchema,
} from './schema';

export * from './schema';

function byId<T extends { id: string }>(items: T[], kind: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const it of items) {
    if (out[it.id]) throw new Error(`Duplicate ${kind} id: ${it.id}`);
    out[it.id] = it;
  }
  return out;
}

/** Parse + cross-reference every content file. Throws with a readable message on the first problem. */
export function buildCatalog(): Catalog {
  const cards = byId(z.array(cardSchema).parse([...gladiatorCards, ...augurCards, ...medicusCards, ...systemCards]), 'card');
  const cat: Catalog = {
    cards: cards as Catalog['cards'],
    intents: byId(z.array(intentSchema).parse(intents), 'intent') as Catalog['intents'],
    enemies: byId(z.array(enemySchema).parse(enemies), 'enemy') as Catalog['enemies'],
    programs: byId(z.array(programSchema).parse(programs), 'program') as Catalog['programs'],
    classes: byId(z.array(classSchema).parse(classes), 'class') as Catalog['classes'],
    conditions: byId(z.array(conditionSchema).parse(conditions), 'condition'),
    scars: z.array(z.string()).parse(scars),
  };
  const problems: string[] = [];
  for (const e of Object.values(cat.enemies))
    for (const p of e.pattern) if (!cat.intents[p]) problems.push(`enemy ${e.id}: unknown intent ${p}`);
  for (const c of Object.values(cat.classes))
    for (const d of c.starterDeck) if (!cat.cards[d]) problems.push(`class ${c.id}: unknown card ${d}`);
  for (const c of Object.values(cat.cards))
    for (const e of c.effects) {
      if (e.op === 'install' && !cat.programs[e.program]) problems.push(`card ${c.id}: unknown program ${e.program}`);
      if (e.op === 'addGlitch' && !cat.cards[e.glitch]) problems.push(`card ${c.id}: unknown glitch ${e.glitch}`);
    }
  if (problems.length) throw new Error(`Content errors:\n- ${problems.join('\n- ')}`);
  return cat;
}

export function parseEncounter(raw: unknown, cat: Catalog): EncounterDef {
  const enc = encounterSchema.parse(raw) as EncounterDef;
  for (const a of enc.allies) {
    if (!cat.classes[a.classId]) throw new Error(`encounter ${enc.id}: unknown class ${a.classId}`);
    for (const d of [...(a.deck ?? []), ...(a.openingHand ?? [])])
      if (!cat.cards[d]) throw new Error(`encounter ${enc.id}: unknown card ${d}`);
  }
  for (const e of enc.enemies) if (!cat.enemies[e.enemyId]) throw new Error(`encounter ${enc.id}: unknown enemy ${e.enemyId}`);
  return enc;
}

export const rawEncounters = { 'subura-opening': suburaOpening, 'vigiles-optio': vigilesOptio, 'subura-crowd': suburaCrowd } as const;
export type EncounterKey = keyof typeof rawEncounters;

export function loadEncounter(key: EncounterKey, cat: Catalog): EncounterDef {
  return parseEncounter(rawEncounters[key], cat);
}

export interface GlossaryEntry {
  id: string;
  name: string;
  text: string;
}

/** Player-facing keyword explanations (English), used by tooltips. */
export const glossary: Record<string, GlossaryEntry> = byId(
  z.array(z.object({ id: z.string(), name: z.string(), text: z.string().max(160) })).parse(glossaryData),
  'glossary',
);

/** Starting house (GDD §9.1–9.2) and roster (plan D15, provisional names), cross-checked against the catalog. */
export function loadNewGame(cat: Catalog): NewGameDef {
  const base = newGameSchema.parse(newGameData);
  const roster = z.array(characterSeedSchema).min(1).max(5).parse(startingRoster);
  for (const c of roster) if (!cat.classes[c.classId]) throw new Error(`starting roster: unknown class ${c.classId}`);
  byId(roster, 'character');
  return { ...base, roster } as NewGameDef;
}
