/**
 * `pnpm sim:career --players=400 [--bot=greedy|mixed|heuristic] [--houses=4] [--jobs=4]`: whole careers from
 * the Munus Zero, house after house on the same profile, until Lustrum I closes (DECISIONS C76).
 * Target: the middling player (`mixed`) closes the first house about half the time, later ones more often.
 *
 * `--lustra=3` (C100): the whole campaign, `--houses` houses in a row on the same profile, wins included. Prints, by house, how many win,
 * how many players have won by then, and what a win cost: retreats, lost munera and dead clients. A win with none of
 * them is a clean win, and there should be next to none. `--builds=none` = cards at random instead of a build.
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildCatalog, loadNewGame } from '@aes/content';
import { RULES } from '@aes/engine';
import type { BotName } from './bots';
import { playCareer } from './campaign';
import { BOT_BUILDS } from './run';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split(/=(.*)/s);
    return [k, v ?? 'true'];
  }),
);
const players = Number(args.players ?? 300);
const lustra = Math.max(1, Math.min(3, Number(args.lustra ?? 1))) as 1 | 2 | 3;
const houses = Number(args.houses ?? (lustra === 3 ? 8 : 4));
const bots = (args.bot ? [args.bot] : ['greedy', 'mixed', 'heuristic']) as BotName[];

// Try other rule values without touching the code: --rules='{"enemyScaleByTier":{"1":0.96,"2":1,"3":1}}'
if (args.rules) Object.assign(RULES, JSON.parse(args.rules));
if (args.builds === 'none') for (const c of ['gladiator', 'augur', 'medicus', 'faber', 'mimus', 'speculator'] as const) BOT_BUILDS.want[c] = 'none';

interface Row {
  player: number;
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
  /** C100: munera left early, munera lost, Lustrum reached, and the ending won (if any). */
  extracted: number;
  failed: number;
  lustrum: number;
  ending: string;
  errors: string[];
}

if (args.worker) {
  const [k, n] = args.worker.split('/').map(Number) as [number, number];
  const cat = buildCatalog();
  const rows: Row[] = [];
  for (const bot of bots)
    for (let i = k; i < players; i += n)
      for (const r of playCareer(cat, loadNewGame(cat), bot, 1 + i, houses, lustra))
        rows.push({
          bot,
          player: i,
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
          extracted: r.munera.filter((m) => m.outcome === 'extracted').length,
          failed: r.munera.filter((m) => m.outcome === 'failed').length,
          lustrum: Math.max(0, ...r.munera.map((m) => m.lustrum)),
          ending: r.game.domus.cursus.finished?.won ? r.game.domus.cursus.finished.ending : '',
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
  if (lustra === 3) campaignTables(rows);
  else lustrumTables(rows);
  const errors = rows.flatMap((r) => r.errors);
  if (errors.length || rows.some((r) => r.end === 'stalled')) {
    console.log(`errors (${errors.length}):`, errors.slice(0, 10));
    process.exitCode = 1;
  }
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

function lustrumTables(rows: Row[]): void {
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
}

/** C100: the whole campaign by house. */
function campaignTables(rows: Row[]): void {
  console.log(`Whole campaign by house · ${players} players per bot${args.builds === 'none' ? ' · cards at random' : ''}`);
  for (const bot of bots) {
    const mine = rows.filter((r) => r.bot === bot);
    const table = [];
    for (let h = 1; h <= houses; h++) {
      const at = mine.filter((r) => r.house === h);
      if (!at.length) break;
      const share = (f: (r: Row) => boolean) => r1((100 * at.filter(f).length) / at.length);
      table.push({
        house: h,
        played: at.length,
        'reach II %': share((r) => r.lustrum > 1),
        'reach III %': share((r) => r.lustrum > 2),
        'last munus %': share((r) => r.end === 'closed'),
        'win %': share((r) => !!r.ending),
        'won by now %': r1((100 * new Set(mine.filter((r) => r.house <= h && r.ending).map((r) => r.player)).size) / players),
        imagines: r1(at.reduce((n, r) => n + r.imagines, 0) / at.length),
        cards: r1(at.reduce((n, r) => n + r.cards, 0) / at.length),
      });
    }
    console.log(`\nbot: ${bot}`);
    console.table(table);
    // Each player's first win, and the houses that led to it.
    const wins = mine.filter((r) => r.ending && !mine.some((x) => x.player === r.player && x.house < r.house && x.ending));
    const sum = (rs: Row[], k: 'extracted' | 'failed' | 'deaths') => rs.reduce((n, r) => n + r[k], 0);
    const lost = (r: Row) => r.extracted + r.failed;
    const of = (f: (r: Row) => boolean) => r1((100 * wins.filter(f).length) / Math.max(1, players));
    const careers = wins.map((w) => mine.filter((r) => r.player === w.player && r.house <= w.house));
    console.table({
      '% of players who win without ever losing a munus or a client, first house on': { value: r1((100 * careers.filter((rs) => rs.every((r) => lost(r) === 0 && r.deaths === 0)).length) / Math.max(1, players)) },
      '% of players whose first win has no munus left or lost': { value: of((r) => lost(r) === 0) },
      '% of players whose first win has no client dead': { value: of((r) => r.deaths === 0) },
      '% of players whose first win has neither (clean win)': { value: of((r) => lost(r) === 0 && r.deaths === 0) },
      'winning house: munera left or lost': { value: r1(wins.reduce((n, r) => n + lost(r), 0) / Math.max(1, wins.length)) },
      'winning house: clients dead': { value: r1(sum(wins, 'deaths') / Math.max(1, wins.length)) },
      'to the first win: munera left or lost': { value: r1(careers.reduce((n, rs) => n + sum(rs, 'extracted') + sum(rs, 'failed'), 0) / Math.max(1, wins.length)) },
      'to the first win: clients dead': { value: r1(careers.reduce((n, rs) => n + sum(rs, 'deaths'), 0) / Math.max(1, wins.length)) },
    });
  }
}
