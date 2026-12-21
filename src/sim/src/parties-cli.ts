/**
 * `pnpm sim:parties --houses=150 [--bot=heuristic] [--shard=1/2] [--only=gladiator+augur+medicus,...]`: campaign L21 (plan §L21).
 * Every three-class party out of the six classes plays Lustrum I; the table shows munus completed %
 * against the D14 band (70–80) and flags a party more than 10 points under it.
 */
import { buildCatalog, loadNewGame } from '@aes/content';
import type { ClassId } from '@aes/engine';
import type { BotName } from './bots';
import { lustrumStart, playHouse } from './campaign';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const houses = Number(args.houses ?? 150);
const bot = (args.bot ?? 'heuristic') as BotName;
const [shard, shards] = String(args.shard ?? '1/1').split('/').map(Number) as [number, number];
const cat = buildCatalog();
const CLASSES: ClassId[] = ['gladiator', 'augur', 'medicus', 'mimus', 'faber', 'speculator'];
export const BAND = { low: 70, high: 80, floor: 60 };

const parties: ClassId[][] = [];
for (let a = 0; a < CLASSES.length; a++)
  for (let b = a + 1; b < CLASSES.length; b++) for (let c = b + 1; c < CLASSES.length; c++) parties.push([CLASSES[a]!, CLASSES[b]!, CLASSES[c]!]);

const pct = (n: number, d: number) => Math.round((1000 * n) / Math.max(1, d)) / 10;
const rows: Array<Record<string, string | number>> = [];
let under = 0;
const only = args.only ? String(args.only).split(',') : undefined;
parties.forEach((party, k) => {
  if (k % shards !== shard - 1) return;
  if (only && !only.includes(party.join('+'))) return;
  const def = () => {
    const d = loadNewGame(cat);
    d.roster.forEach((c, i) => {
      const cls = party[i];
      if (!cls) return;
      const cd = cat.classes[cls]!;
      Object.assign(c, { classId: cls, stats: { ...cd.stats } });
    });
    return d;
  };
  let munera = 0, success = 0, extracted = 0, boss = 0, bossWon = 0, closed = 0, deaths = 0;
  for (let i = 0; i < houses; i++) {
    const r = playHouse(cat, lustrumStart(cat, def(), 7000 + i), bot, 1 + i);
    if (r.end === 'closed') closed++;
    for (const m of r.munera) {
      munera++;
      if (m.outcome === 'success') success++;
      if (m.outcome === 'extracted') extracted++;
      if (cat.munera[m.munusId]?.kind === 'boss') {
        boss++;
        if (m.outcome === 'success') bossWon++;
      }
      deaths += m.deaths;
    }
  }
  const done = pct(success, munera);
  const flag = done < BAND.floor ? 'UNDER' : done < BAND.low ? 'low' : done > BAND.high ? 'high' : 'ok';
  if (flag === 'UNDER') under++;
  rows.push({
    party: party.join(' + '),
    'munus completed %': done,
    'extracted %': pct(extracted, munera),
    'boss %': pct(bossWon, boss),
    'Lustrum closed %': pct(closed, houses),
    'deaths/munus': Math.round((100 * deaths) / Math.max(1, munera)) / 100,
    band: flag,
  });
  console.log(JSON.stringify(rows[rows.length - 1]));
});
console.log(`\nLustrum I · ${houses} houses per party · bot ${bot} · band ${BAND.low}–${BAND.high}, floor ${BAND.floor}`);
console.table(rows);
if (under) {
  console.log(`${under} part${under === 1 ? 'y' : 'ies'} more than 10 points under the band`);
  process.exitCode = 1;
}
