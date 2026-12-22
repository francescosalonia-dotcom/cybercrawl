/**
 * `pnpm sim:career --players=400 [--bot=greedy|mixed|heuristic] [--houses=4] [--jobs=4]`: whole careers from
 * the Munus Zero, house after house on the same profile, until Lustrum I closes (DECISIONS C76).
 * Target: the middling player (`mixed`) closes the first house about half the time, later ones more often.
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildCatalog, loadNewGame } from '@aes/content';
import type { BotName } from './bots';
import { playCareer } from './campaign';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const players = Number(args.players ?? 300);
const houses = Number(args.houses ?? 4);
const bots = (args.bot ? [args.bot] : ['greedy', 'mixed', 'heuristic']) as BotName[];

interface Row {
  bot: BotName;
  house: number;
  end: string;
  won: number;
  munera: number;
  bossWon: boolean;
  deaths: number;
  missed: number;
  reason: string;
  cards: number;
  imagines: number;
  errors: string[];
}

if (args.worker) {
  const [k, n] = args.worker.split('/').map(Number) as [number, number];
  const cat = buildCatalog();
  const rows: Row[] = [];
  for (const bot of bots)
    for (let i = k; i < players; i += n)
      for (const r of playCareer(cat, loadNewGame(cat), bot, 1 + i, houses))
        rows.push({
          bot,
          house: r.house,
          end: r.end,
          won: r.munera.filter((m) => m.outcome === 'success').length,
          munera: r.munera.length,
          bossWon: r.munera.some((m) => cat.munera[m.munusId]?.kind === 'boss' && m.outcome === 'success'),
          deaths: r.munera.reduce((s, m) => s + m.deaths, 0),
          missed: r.munera.filter((m) => m.kalends === 'missed').length,
          reason: r.game.domus.cursus.ended?.reason ?? '',
          cards: Object.values(r.game.profile.collection).reduce((s, c) => s + c, 0),
          imagines: r.game.profile.imagines?.length ?? 0,
          errors: r.errors,
        });
  process.stdout.write(JSON.stringify(rows));
} else {
  const jobs = Number(args.jobs ?? cpus().length);
  const run = (k: number) =>
    new Promise<Row[]>((ok, ko) => {
      const p = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), `--worker=${k}/${jobs}`], { stdio: ['ignore', 'pipe', 'inherit'] });
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.on('close', (code) => (code === 0 ? ok(JSON.parse(out) as Row[]) : ko(new Error(`worker ${k} exited ${code}`))));
    });
  const rows = (await Promise.all(Array.from({ length: jobs }, (_, k) => run(k)))).flat();
  const r1 = (n: number) => Math.round(n * 10) / 10;
  console.log(`Lustrum I by attempt · ${players} players per bot · target: mixed ~50% on the first house, rising after`);
  const closed: Record<string, number[]> = {};
  for (const bot of bots) {
    const table = [];
    for (let h = 1; h <= houses; h++) {
      const at = rows.filter((r) => r.bot === bot && r.house === h);
      if (!at.length) break;
      const avg = (f: (r: Row) => number) => Math.round((100 * at.reduce((s, r) => s + f(r), 0)) / at.length) / 100;
      const share = (f: (r: Row) => boolean) => r1((100 * at.filter(f).length) / at.length);
      (closed[bot] ??= []).push(share((r) => r.end === 'closed'));
      table.push({
        house: h,
        played: at.length,
        'closed %': share((r) => r.end === 'closed'),
        'boss won %': share((r) => r.bossWon),
        'munera won': avg((r) => r.won),
        deaths: avg((r) => r.deaths),
        'Kalends missed': avg((r) => r.missed),
        cards: avg((r) => r.cards),
        imagines: avg((r) => r.imagines),
        'fell to Vendetta %': share((r) => r.reason === 'vendetta'),
      });
    }
    console.log(`\nbot: ${bot}`);
    console.table(table);
  }
  console.log('\nclosed % by house:');
  for (const bot of bots) console.log(`  ${bot}: ${(closed[bot] ?? []).join(' → ')}`);
  const errors = rows.flatMap((r) => r.errors);
  if (errors.length || rows.some((r) => r.end === 'stalled')) {
    console.log(`errors (${errors.length}):`, errors.slice(0, 10));
    process.exitCode = 1;
  }
}
