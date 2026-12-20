/**
 * `pnpm sim:campaign --houses=500 [--bot=greedy|heuristic]`: houses played through Lustrum I
 * (campaign plan §5). v0 (L3): Lustrum closed or Damnatio, deaths, Kalends, denars after Kalends.
 */
import { buildCatalog, loadNewGame } from '@aes/content';
import type { BotName } from './bots';
import { lustrumStart, playHouse } from './campaign';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const houses = Number(args.houses ?? 500);
const bots = (args.bot ? [args.bot] : ['greedy', 'heuristic']) as BotName[];
const cat = buildCatalog();
const pct = (n: number, d: number) => Math.round((1000 * n) / Math.max(1, d)) / 10;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};

console.log(`Lustrum I · ${houses} houses per bot · D14 target: Lustrum closed without Damnatio in 55–65%`);
let failed = false;
for (const bot of bots) {
  const ends = { closed: 0, damnatio: 0, stalled: 0 };
  let munera = 0, success = 0, wipes = 0, deaths = 0, missed = 0, anyMissed = 0, trios = 0;
  const denars: number[] = [];
  const fellAt = new Map<number, number>();
  const errors: string[] = [];
  for (let i = 0; i < houses; i++) {
    const r = playHouse(cat, lustrumStart(cat, loadNewGame(cat), 7000 + i), bot, 1 + i);
    ends[r.end]++;
    errors.push(...r.errors.map((e) => `house ${i}: ${e}`));
    if (r.end === 'damnatio') fellAt.set(r.munera.length, (fellAt.get(r.munera.length) ?? 0) + 1);
    if (r.munera.some((m) => m.kalends === 'missed')) anyMissed++;
    for (const m of r.munera) {
      munera++;
      if (m.outcome === 'success') success++;
      if (m.outcome === 'failed') wipes++;
      deaths += m.deaths;
      if (m.kalends === 'missed') missed++;
      if (m.starterTrio) trios++;
      denars.push(m.denarsAfterKalends);
    }
  }
  console.log(`\nbot: ${bot}`);
  console.table({
    'Lustrum closed %': pct(ends.closed, houses),
    'Damnatio %': pct(ends.damnatio, houses),
    stalled: ends.stalled,
    'munus completed %': pct(success, munera),
    'wipe every N munera': wipes ? Math.round((10 * munera) / wipes) / 10 : '-',
    'deaths per munus': Math.round((100 * deaths) / Math.max(1, munera)) / 100,
    'houses with a missed Kalends %': pct(anyMissed, houses),
    'Kalends missed %': pct(missed, munera),
    'Starter Trios': trios,
    'median denars after Kalends': median(denars),
  });
  if (fellAt.size) console.log('Damnatio after munus:', Object.fromEntries([...fellAt.entries()].sort((a, b) => a[0] - b[0])));
  if (errors.length || ends.stalled) {
    failed = true;
    console.log(`errors (${errors.length}):`, errors.slice(0, 10));
  }
}
if (failed) process.exit(1);
