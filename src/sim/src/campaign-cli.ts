/**
 * `pnpm sim:campaign --houses=500 [--bot=greedy|heuristic] [--swap=augur:mimus]`: houses played through Lustrum I
 * (`--swap` changes a starting client's class, L18)
 * (campaign plan §5). v0 (L3): Lustrum closed or Damnatio, deaths, Kalends, denars after Kalends.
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
const houses = Number(args.houses ?? 500);
const bots = (args.bot ? [args.bot] : ['greedy', 'heuristic']) as BotName[];
const cat = buildCatalog();
// L18: `--swap=augur:mimus` starts every house with a client of another class (bands per party).
const swaps = String(args.swap ?? '').split(',').filter(Boolean).map((x) => x.split(':') as [ClassId, ClassId]);
const def = () => {
  const d = loadNewGame(cat);
  for (const [from, to] of swaps) for (const c of d.roster) if (c.classId === from) c.classId = to;
  return d;
};
const pct = (n: number, d: number) => Math.round((1000 * n) / Math.max(1, d)) / 10;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};

console.log(`Lustrum I · ${houses} houses per bot${swaps.length ? ` · party ${swaps.map((x) => x.join('→')).join(', ')}` : ''} · target: Lustrum closed without Damnatio in 45–55% (C76)`);
let failed = false;
const rows: Array<Record<string, number | string>> = [];
for (const bot of bots) {
  const ends = { closed: 0, damnatio: 0, stalled: 0 };
  let munera = 0, success = 0, extracted = 0, boss = 0, bossWon = 0, wipes = 0, deaths = 0, missed = 0, anyMissed = 0, trios = 0;
  const denars: number[] = [];
  const fellAt = new Map<number, number>();
  const errors: string[] = [];
  const opera = new Map<string, { done: number; failed: number }>();
  for (let i = 0; i < houses; i++) {
    const r = playHouse(cat, lustrumStart(cat, def(), 7000 + i), bot, 1 + i);
    ends[r.end]++;
    errors.push(...r.errors.map((e) => `house ${i}: ${e}`));
    if (r.end === 'damnatio') fellAt.set(r.munera.length, (fellAt.get(r.munera.length) ?? 0) + 1);
    if (r.munera.some((m) => m.kalends === 'missed')) anyMissed++;
    for (const [id, how] of Object.entries(r.opera)) {
      const o = opera.get(id) ?? { done: 0, failed: 0 };
      o[how]++;
      opera.set(id, o);
    }
    for (const m of r.munera) {
      munera++;
      if (m.outcome === 'success') success++;
      if (m.outcome === 'extracted') extracted++;
      if (cat.munera[m.munusId]?.kind === 'boss') {
        boss++;
        if (m.outcome === 'success') bossWon++;
      }
      if (m.outcome === 'failed') wipes++;
      deaths += m.deaths;
      if (m.kalends === 'missed') missed++;
      if (m.starterTrio) trios++;
      denars.push(m.denarsAfterKalends);
    }
  }
  console.log(`\nbot: ${bot}`);
  const row = {
    'Lustrum closed %': pct(ends.closed, houses),
    'Damnatio %': pct(ends.damnatio, houses),
    stalled: ends.stalled,
    'munus completed %': pct(success, munera),
    'munus extracted %': pct(extracted, munera),
    'boss munus completed %': pct(bossWon, boss),
    'wipe every N munera': wipes ? Math.round((10 * munera) / wipes) / 10 : '-',
    'deaths per munus': Math.round((100 * deaths) / Math.max(1, munera)) / 100,
    'houses with a missed Kalends %': pct(anyMissed, houses),
    'Kalends missed %': pct(missed, munera),
    'Starter Trios': trios,
    'median denars after Kalends': median(denars),
  };
  rows.push(row);
  console.table(row);
  // Redesign I4: how often each Opus ends, per house (the rest are still open, closed by a rival, or never seen).
  console.table(Object.fromEntries(Object.keys(cat.opera).map((id) => [id, { 'done %': pct(opera.get(id)?.done ?? 0, houses), 'failed %': pct(opera.get(id)?.failed ?? 0, houses) }])));
  if (fellAt.size) console.log('Damnatio after munus:', Object.fromEntries([...fellAt.entries()].sort((a, b) => a[0] - b[0])));
  if (errors.length || ends.stalled) {
    failed = true;
    console.log(`errors (${errors.length}):`, errors.slice(0, 10));
  }
}
// D14 is judged on the mean of the two bots for house outcomes, on the heuristic bot for what happens
// inside a munus (DECISIONS C62: the greedy bot cannot survive a three-act map).
if (rows.length === 2) {
  const [g, h] = rows as [Record<string, number>, Record<string, number>];
  const mean = (k: string) => Math.round(((Number(g[k]) + Number(h[k])) / 2) * 10) / 10;
  console.log('\nD14 check');
  console.table({
    'Lustrum closed % (mean)': { value: mean('Lustrum closed %'), band: '45–55' },
    'houses with a missed Kalends % (mean)': { value: mean('houses with a missed Kalends %'), band: '30–40' },
    'median denars after Kalends (mean)': { value: mean('median denars after Kalends'), band: '200–1200' },
    'munus completed % (heuristic)': { value: h['munus completed %'], band: '70–80' },
    'boss munus completed % (heuristic)': { value: h['boss munus completed %'], band: '50–60' },
    'deaths per munus (heuristic)': { value: h['deaths per munus'], band: '~0.5' },
    'wipe every N munera (heuristic)': { value: h['wipe every N munera'], band: '6–8' },
  });
}
if (failed) process.exit(1);
