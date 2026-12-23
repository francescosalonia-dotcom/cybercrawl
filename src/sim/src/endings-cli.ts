/**
 * `pnpm sim:endings --houses=200 [--bot=heuristic] [--goal=consul] [--from=0]` (Honores M12, v0): houses that chase one ending from
 * Lustrum II on, through all three Lustra. For each ending: how many reach Comitia III, how many of those find the road open,
 * and how often each requirement is met then. Target (H9): 40% of the houses that get there. The numbers are tuned in M17.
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
const houses = Number(args.houses ?? 200);
const from = Number(args.from ?? 0);
const bot = (args.bot ?? 'heuristic') as BotName;
const cat = buildCatalog();
const goals = args.goal ? [args.goal] : Object.values(cat.endings).filter((e) => e.requires.length).map((e) => e.id);
const pct = (n: number, d: number) => Math.round((1000 * n) / Math.max(1, d)) / 10;

console.log(`Roads to the endings · ${houses} houses per ending, bot ${bot} · target: open for 40% of the houses at Comitia III (H9)`);
for (const goal of goals) {
  const def = cat.endings[goal];
  if (!def) throw new Error(`Unknown ending ${goal}`);
  let there = 0;
  let open = 0;
  const met = def.requires.map(() => 0);
  for (let i = from; i < from + houses; i++) {
    const r = playHouse(cat, lustrumStart(cat, loadNewGame(cat), 7000 + i), bot, 1 + i, 3, goal);
    if (!r.roads) continue;
    there++;
    if (r.roads.some((x) => x.id === goal && x.open)) open++;
    r.roads.find((x) => x.id === goal)?.met.forEach((ok, k) => ok && met[k]!++);
  }
  console.log(`\n${def.name}: ${pct(there, houses)}% reach Comitia III (${there}), road open for ${pct(open, there)}% of them`);
  console.table(Object.fromEntries(def.requires.map((q, k) => [q.label, { 'met %': pct(met[k]!, there) }])));
}
