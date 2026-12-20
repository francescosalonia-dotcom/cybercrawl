import { buildCatalog, loadEncounter, rawEncounters, type EncounterKey } from '@aes/content';
import { BOTS, type BotName } from './bots';
import { simulate } from './runner';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const runs = Number(args.runs ?? 1000);
const encKey = (args.encounter ?? 'subura-opening') as EncounterKey;
if (!(encKey in rawEncounters)) throw new Error(`Unknown encounter ${encKey}`);
const bots = (args.bot ? [args.bot] : Object.keys(BOTS)) as BotName[];

const cat = buildCatalog();
const enc = loadEncounter(encKey, cat);
console.log(`Encounter ${enc.id} · ${runs} runs per bot · GDD §5.9 target (normal): 14–20 ticks, 25–35% party HP loss`);
console.table(bots.map((b) => simulate(cat, enc, b, runs)));
