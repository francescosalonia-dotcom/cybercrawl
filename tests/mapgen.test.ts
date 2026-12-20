import { generateMap, type MapDef, type MapGenDef, type NodeDef } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const job = catalog.munera['street-job']!.generate!;
/** §7.2 weights untouched: every node type can appear. */
const open: MapGenDef = { ...job, weights: {} };

const SEEDS = 10_000;
const FIGHT = new Set(['combat', 'elite']);

function index(m: MapDef) {
  return new Map(m.nodes.map((n) => [n.id, n]));
}

function choiceColumns(m: MapDef, act: number): NodeDef[][] {
  const cols = [...new Set(m.nodes.filter((n) => n.act === act && n.type !== 'latibulum' && n.type !== 'target').map((n) => n.col))].sort((a, b) => a - b);
  return cols.map((c) => m.nodes.filter((n) => n.col === c));
}

/** Every start → Target path, as node lists. */
function paths(m: MapDef): NodeDef[][] {
  const by = index(m);
  const out: NodeDef[][] = [];
  const walk = (n: NodeDef, acc: NodeDef[]) => (n.next.length ? n.next.forEach((x) => walk(by.get(x)!, [...acc, n])) : out.push([...acc, n]));
  m.start.forEach((s) => walk(by.get(s)!, []));
  return out;
}

function check(m: MapDef, def: MapGenDef): string | undefined {
  const by = index(m);
  const target = m.nodes.filter((n) => n.type === 'target');
  if (target.length !== 1 || target[0]!.next.length) return 'one Target, last';
  // Reachability both ways.
  const seen = new Set<string>();
  const stack = [...m.start];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...by.get(id)!.next);
  }
  if (seen.size !== m.nodes.length) return 'unreachable node';
  for (const n of m.nodes) if (n.type !== 'target' && n.next.length === 0) return `dead end ${n.id}`;
  // Edges go one column right and never cross.
  for (const n of m.nodes) for (const x of n.next) if (by.get(x)!.col !== n.col + 1) return `edge skips a column ${n.id}`;
  const edges = m.nodes.flatMap((n) => n.next.map((x) => [n, by.get(x)!] as const));
  for (const [a, b] of edges)
    for (const [c, d] of edges)
      if (a.col === c.col && a.lane < c.lane && b.lane > d.lane) return `crossing ${a.id}→${b.id} / ${c.id}→${d.id}`;
  for (let act = 1; act <= def.acts; act++) {
    const cols = choiceColumns(m, act);
    if (cols.length !== def.cols) return `act ${act}: ${cols.length} columns`;
    if (cols.some((c) => c.length < def.lanes[0] || c.length > def.lanes[1])) return `act ${act}: lane count`;
    if (cols[0]!.some((n) => n.type !== 'combat')) return `act ${act}: opening column not all fights`;
    const lat = m.nodes.filter((n) => n.act === act && n.type === 'latibulum' && n.col === cols[cols.length - 1]![0]!.col + 1);
    if (lat.length !== 1 || m.acts[act - 1]?.latibulum !== lat[0]!.id) return `act ${act}: refuge`;
    const flat = cols.flat();
    if (act === 1 && flat.some((n) => n.type === 'elite')) return 'Elite in act 1';
    if (flat.filter((n) => n.type === 'market').length > 1) return `act ${act}: two markets`;
    if (def.events.length && !flat.some((n) => n.type === 'event')) return `act ${act}: no event`;
    for (const n of flat) {
      if ((n.type === 'combat' || n.type === 'elite') && !n.encounter) return `${n.id}: no encounter`;
      if (n.type === 'event' && !n.event) return `${n.id}: no event id`;
    }
  }
  for (const p of paths(m)) {
    for (let i = 1; i < p.length; i++) if (p[i]!.type === 'elite' && p[i - 1]!.type === 'elite') return 'two Elites in a row';
    for (let act = 1; act <= def.acts; act++) {
      const fights = p.filter((n) => n.act === act && FIGHT.has(n.type)).length;
      if (fights < 2) return `act ${act}: a path with ${fights} fight(s)`;
    }
  }
  return undefined;
}

describe('Map generator (campaign L1, GDD §7.1–7.2)', () => {
  it(`holds every shape rule on ${SEEDS} seeds, with the street job and with the bare §7.2 weights`, () => {
    for (const def of [job, open])
      for (let seed = 0; seed < SEEDS; seed++) {
        const problem = check(generateMap(def, seed), def);
        if (problem) throw new Error(`seed ${seed}: ${problem}`);
      }
  });

  it('is deterministic: same seed, same map; another seed, another map', () => {
    expect(generateMap(job, 42)).toEqual(generateMap(job, 42));
    expect(JSON.stringify(generateMap(job, 42))).not.toEqual(JSON.stringify(generateMap(job, 43)));
  });

  it('Cursus D3: 3 acts of 3 choice columns and a refuge, then the Target (13 steps on every path)', () => {
    const m = generateMap(job, 7);
    for (const p of paths(m)) expect(p).toHaveLength(13);
    expect(m.acts.map((a) => a.act)).toEqual([1, 2, 3]);
  });

  it('§7.2 weights still shape the draw: every type appears and fights stay the most common choice node', () => {
    const count: Record<string, number> = {};
    let total = 0;
    for (let seed = 0; seed < 2000; seed++)
      for (const n of generateMap(open, seed).nodes) {
        // Drawn nodes only: opening columns are fights by rule, refuges and the Target by shape.
        if (n.type === 'target' || /refuge$/.test(n.id) || /c1l/.test(n.id)) continue;
        count[n.type] = (count[n.type] ?? 0) + 1;
        total++;
      }
    for (const t of ['combat', 'elite', 'event', 'curio', 'market', 'ferrer', 'latibulum']) expect(count[t] ?? 0).toBeGreaterThan(0);
    const share = (t: string) => (count[t] ?? 0) / total;
    expect(share('combat')).toBeGreaterThan(0.45);
    expect(share('combat')).toBeLessThan(0.65);
    expect(share('event')).toBeGreaterThan(0.1);
  });
});
