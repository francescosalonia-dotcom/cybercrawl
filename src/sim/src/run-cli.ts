/**
 * `pnpm sim:run --runs=1000 [--bot=greedy|heuristic] [--attempts=6]`: Munus Zero played as a
 * roguelite (D13). Reports, per attempt number, how many houses reached it and how many completed it.
 */
import { newGame } from '@aes/engine';
import { buildCatalog, loadNewGame } from '@aes/content';
import type { BotName } from './bots';
import { playCampaign } from './run';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const runs = Number(args.runs ?? 1000);
const attempts = Number(args.attempts ?? 6);
const bots = (args.bot ? [args.bot] : ['greedy', 'heuristic']) as BotName[];
const cat = buildCatalog();

console.log(`Munus Zero · ${runs} houses per bot · D13 target: 65–70% on the first attempt, rising after`);
for (const bot of bots) {
  const byAttempt = new Map<number, { reached: number; success: number; extracted: number; failed: number; stalled: number; deaths: number }>();
  for (let i = 0; i < runs; i++) {
    const rows = playCampaign(cat, newGame(cat, loadNewGame(cat), 4000 + i), bot, 1 + i, attempts);
    for (const r of rows) {
      const b = byAttempt.get(r.attempt) ?? { reached: 0, success: 0, extracted: 0, failed: 0, stalled: 0, deaths: 0 };
      b.reached++;
      b[r.outcome]++;
      b.deaths += r.deaths;
      byAttempt.set(r.attempt, b);
    }
  }
  console.log(`\nbot: ${bot}`);
  console.table(
    [...byAttempt.entries()].map(([attempt, b]) => ({
      attempt,
      reached: b.reached,
      'completed %': Math.round((1000 * b.success) / b.reached) / 10,
      'failed %': Math.round((1000 * b.failed) / b.reached) / 10,
      'extracted %': Math.round((1000 * b.extracted) / b.reached) / 10,
      stalled: b.stalled,
      'deaths/run': Math.round((100 * b.deaths) / b.reached) / 100,
    })),
  );
}
