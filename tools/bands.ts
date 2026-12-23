/** GDD §5.9 bands for every encounter of a Lustrum (mean of greedy and heuristic). `pnpm bands [--lustrum=2] [--runs=100] [--filter=l2-]` */
import { buildCatalog, loadEncounter, type EncounterKey } from '@aes/content';
import { simulate } from '../src/sim/src/runner';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const runs = Number(arg('runs') ?? 100);
const filter = arg('filter') ?? '';
const lustrum = arg('lustrum') ?? '1';
// Lustrum II encounters start with p (Praetor) and carry their own level 4 sample crew (Honores M4).
// Lustrum III encounters start with c (Consul), with a level 5 crew (Honores M9).
const ids = lustrum === '3' ? /^(c[123]|ce)-/ : lustrum === '2' ? /^(p[123]|pe)-/ : /^(l[123]|e)-/;
const cat = buildCatalog();
const rows: Array<Record<string, string | number>> = [];
for (const id of Object.keys(cat.encounters).filter((k) => ids.test(k) && k.includes(filter))) {
  const enc = loadEncounter(id as EncounterKey, cat);
  const r = (['greedy', 'heuristic'] as const).map((b) => simulate(cat, enc, b, runs));
  const ticks = (r[0]!.avgTicks + r[1]!.avgTicks) / 2;
  const hp = (r[0]!.avgHpLossPct + r[1]!.avgHpLossPct) / 2;
  const elite = /^[pc]?e-/.test(id);
  const [t0, t1, h0, h1] = elite ? [24, 30, 45, 60] : [14, 20, 25, 35];
  const ok = ticks >= t0 - 1 && ticks <= t1 + 1 && hp >= h0 - 2 && hp <= h1 + 2;
  rows.push({ id, ticks: +ticks.toFixed(1), hp: +hp.toFixed(1), win: +((r[0]!.winRate + r[1]!.winRate) / 2).toFixed(0), band: ok ? 'ok' : `${t0}-${t1}t ${h0}-${h1}%` });
}
console.table(rows);
