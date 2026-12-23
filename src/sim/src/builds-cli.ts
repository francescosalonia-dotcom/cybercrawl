/**
 * `pnpm sim:builds [--houses=40] [--party=gladiator+augur+medicus] [--all] [--bot=combo] [--lustra=1] [--enemies=1.4] [--jobs=4]`
 * (builds B0, docs/BUILDS-PLAN.md §8): every trio of builds of a party plays Lustrum I; `none` = the same
 * party taking cards at random. `--all` goes through the 20 parties (540 trios). Per build: munera completed;
 * per party: combos between two different clients per fight, and how often a combo card lands its combo.
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildCatalog, builds, loadNewGame } from '@aes/content';
import { RULES, type CardDef, type ClassId, type GameEvent } from '@aes/engine';
import type { BotName } from './bots';
import { lustrumStart, playHouse } from './campaign';
import { BOT_BUILDS } from './run';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? 'true']));
const houses = Number(args.houses ?? 40);
const bot = (args.bot ?? 'combo') as BotName;
const lustra = Number(args.lustra ?? 1) as 1 | 2 | 3;
// A party that wins everything tells builds apart only against tougher enemies: --enemies=1.4.
if (args.enemies) (RULES.enemyScaleByTier as Record<number, number>)[1] = Number(args.enemies);
const CLASSES: ClassId[] = ['gladiator', 'augur', 'medicus', 'mimus', 'faber', 'speculator'];
const parties: ClassId[][] = args.all
  ? CLASSES.flatMap((a, i) => CLASSES.slice(i + 1).flatMap((b, j) => CLASSES.slice(i + j + 2).map((c) => [a, b, c])))
  : String(args.party ?? 'gladiator+augur+medicus').split(',').map((p) => p.split('+') as ClassId[]);
const of = (c: ClassId) => Object.values(builds).filter((b) => b.classId === c).map((b) => b.id);
const jobsList = parties.flatMap((party) => [
  { party, trio: ['none', 'none', 'none'] },
  ...of(party[0]!).flatMap((a) => of(party[1]!).flatMap((b) => of(party[2]!).map((c) => ({ party, trio: [a, b, c] })))),
]);

interface Row {
  party: string;
  trio: string[];
  munera: number;
  won: number;
  closed: number;
  fights: number;
  cross: number;
  tries: number;
  hits: number;
}

/** Combos between two clients: a Sync, a Cue cashed in, or a combo or a Stance answering what a mate did. */
function tally(log: GameEvent[], cards: Record<string, CardDef>, row: Row): void {
  // Who set up what: the statuses, delays and wounds on each unit, by the client whose card did it.
  let setup: Record<string, Set<string>> = {};
  let actor = '';
  const note = (key: string) => actor && (setup[key] ??= new Set()).add(actor);
  for (const e of log) {
    const p = e.payload as Record<string, any>;
    switch (e.type) {
      case 'CombatStarted':
        row.fights++;
        setup = {};
        break;
      case 'CardPlayed': {
        actor = p.unitId;
        const d = cards[p.defId];
        if (d?.combo || d?.sync) row.tries++;
        break;
      }
      case 'TurnEnded':
        actor = '';
        break;
      case 'StatusApplied':
        note(`${p.unitId}.${p.status}`);
        break;
      case 'Delayed':
        note(`${p.unitId}.delay`);
        break;
      case 'ProgramInstalled':
        note('program');
        break;
      case 'SyncTriggered':
        row.hits++;
        row.cross++;
        break;
      case 'CueTriggered':
        if (p.fromId !== p.unitId) row.cross++;
        break;
      case 'AuraAnswered':
        if (p.actorId !== p.unitId) row.cross++;
        break;
      case 'ComboTriggered': {
        row.hits++;
        const when = cards[log.find((x) => x.type === 'CardPlayed' && x.payload.cardId === p.cardId)?.payload.defId as string]?.combo?.when;
        const keys = when?.is === 'targetStatus' ? when.any.map((x) => `${p.targetId}.${x}`) : when?.is === 'targetDelayed' ? [`${p.targetId}.delay`] : when?.is === 'program' ? ['program'] : [];
        if (keys.some((k) => [...(setup[k] ?? [])].some((who) => who !== p.unitId))) row.cross++;
        break;
      }
    }
  }
}

if (args.worker) {
  const [k, n] = args.worker.split('/').map(Number) as [number, number];
  const cat = buildCatalog();
  const rows: Row[] = [];
  jobsList.forEach(({ party, trio }, j) => {
    if (j % n !== k) return;
    BOT_BUILDS.want = Object.fromEntries(party.map((c, i) => [c, trio[i]!]));
    const row: Row = { party: party.join('+'), trio, munera: 0, won: 0, closed: 0, fights: 0, cross: 0, tries: 0, hits: 0 };
    for (let i = 0; i < (trio[0] === 'none' ? houses * 3 : houses); i++) {
      const def = loadNewGame(cat);
      def.roster.forEach((c, x) => party[x] && Object.assign(c, { classId: party[x], stats: { ...cat.classes[party[x]!]!.stats } }));
      const r = playHouse(cat, lustrumStart(cat, def, 7000 + i), bot, 1 + i, lustra, undefined, (log) => tally(log, cat.cards, row));
      if (r.end === 'closed') row.closed++;
      row.munera += r.munera.length;
      row.won += r.munera.filter((m) => m.outcome === 'success').length;
    }
    rows.push(row);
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
  const sum = (rs: Row[], f: (r: Row) => number) => rs.reduce((s, r) => s + f(r), 0);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const won = (rs: Row[]) => r1((100 * sum(rs, (r) => r.won)) / Math.max(1, sum(rs, (r) => r.munera)));
  const built = rows.filter((r) => r.trio[0] !== 'none');
  console.log(`Lustrum I${lustra > 1 ? `–${'I'.repeat(lustra)}` : ''} · ${houses} houses per trio · bot ${bot}${args.enemies ? ` · enemies ×${args.enemies}` : ''}`);
  console.table(
    Object.values(builds)
      .filter((b) => built.some((r) => r.trio.includes(b.id)))
      .map((b) => {
        const rs = built.filter((r) => r.trio.includes(b.id));
        return { class: b.classId, build: b.id, 'munera won %': won(rs) };
      }),
  );
  console.table(
    [...new Set(rows.map((r) => r.party))].map((p) => {
      const rs = built.filter((r) => r.party === p);
      const per = rs.map((r) => won([r])).sort((a, b) => a - b);
      return {
        party: p,
        'random cards %': won(rows.filter((r) => r.party === p && r.trio[0] === 'none')),
        'with builds %': won(rs),
        worst: per[0],
        best: per.at(-1),
        'cross combos/fight': r1(sum(rs, (r) => r.cross) / Math.max(1, sum(rs, (r) => r.fights))),
        'combo cards landed %': r1((100 * sum(rs, (r) => r.hits)) / Math.max(1, sum(rs, (r) => r.tries))),
      };
    }),
  );
  const ranked = [...built].sort((a, b) => won([b]) - won([a]));
  const line = (r: Row) => `${won([r])}% ${r.trio.join(' + ')}`;
  console.log(`best:  ${ranked.slice(0, 5).map(line).join(' · ')}\nworst: ${ranked.slice(-5).map(line).join(' · ')}`);
}
