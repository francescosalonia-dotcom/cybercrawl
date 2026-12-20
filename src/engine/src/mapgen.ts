/**
 * Munus map generator (GDD §7.1–7.2; campaign plan §3.3, slice L1). Pure: (def, seed) → MapDef.
 *
 * Shape: `acts` acts; each act has `cols` columns of 2–3 lanes, then one Latibulum where every path
 * meets; after the last act's Latibulum comes the Target. Edges only go to the next column, never
 * cross, and every node is reachable from the start and leads to the Target.
 *
 * Node types follow the weights (§7.2, or the munus's own) under the plan's constraints:
 * the first column of every act is a fight; no Elite in act 1; never two Elites in a row on a path;
 * at most one Black Market per act; at least one Event per act (when the munus has events);
 * every path meets at least two fights per act.
 */
import type { MapDef, MapGenDef, NodeDef, NodeType } from './meta';
import { nextFloat, nextInt, pick } from './rng';
import { RULES } from './rules';
import type { Id, RngState } from './types';

/** Node types the generator may draw for a choice column (Latibulum and Target are placed by shape). */
const DRAWN: NodeType[] = ['combat', 'elite', 'event', 'curio', 'market', 'ferrer', 'latibulum'];

const FIGHTS: NodeType[] = ['combat', 'elite'];

function weightedType(rng: RngState, weights: Partial<Record<NodeType, number>>, allowed: (t: NodeType) => boolean): NodeType {
  const opts = DRAWN.filter((t) => (weights[t] ?? 0) > 0 && allowed(t));
  const total = opts.reduce((n, t) => n + (weights[t] ?? 0), 0);
  if (total <= 0) return 'combat';
  let r = nextFloat(rng) * total;
  for (const t of opts) {
    r -= weights[t] ?? 0;
    if (r < 0) return t;
  }
  return opts[opts.length - 1] ?? 'combat';
}

/**
 * Non-crossing edges between two columns of k and m nodes: a staircase walk from (0,0) to (k-1,m-1)
 * that steps down one side, the other, or both. Every node gets at least one edge each way.
 */
function staircase(rng: RngState, k: number, m: number): Array<[number, number]> {
  const edges: Array<[number, number]> = [[0, 0]];
  let i = 0;
  let j = 0;
  while (i < k - 1 || j < m - 1) {
    const r = nextInt(rng, 3);
    if (i < k - 1 && (j === m - 1 || r === 0)) i++;
    else if (j < m - 1 && (i === k - 1 || r === 1)) j++;
    else {
      i++;
      j++;
    }
    edges.push([i, j]);
  }
  return edges;
}

/** Lane positions on a 0..2 grid, centred: 1 node → 1, 2 → 0.5/1.5, 3 → 0/1/2. */
function lanesFor(n: number): number[] {
  return n === 1 ? [1] : n === 2 ? [0.5, 1.5] : [0, 1, 2];
}

export function generateMap(def: MapGenDef, seed: number): MapDef {
  const rng: RngState = { seed: seed >>> 0, cursor: 0 };
  const weights = { ...RULES.mapWeights, ...(def.weights ?? {}) };
  const nodes: NodeDef[] = [];
  const byId = new Map<Id, NodeDef>();
  const add = (n: NodeDef) => {
    nodes.push(n);
    byId.set(n.id, n);
    return n;
  };
  const nodeSeed = () => nextInt(rng, 0x7fffffff);
  let col = 0;
  let prev: NodeDef[] = [];
  const acts: MapDef['acts'] = [];

  for (let a = 1; a <= def.acts; a++) {
    const act = a as 1 | 2 | 3;
    const columns: NodeDef[][] = [];
    for (let c = 0; c < def.cols; c++) {
      col += 1;
      const [lo, hi] = def.lanes;
      const count = lo + nextInt(rng, hi - lo + 1);
      const lanes = lanesFor(count);
      columns.push(lanes.map((lane, l) => add({ id: `a${act}c${c + 1}l${l + 1}`, act, col, lane, type: 'combat', next: [], seed: nodeSeed() })));
    }
    col += 1;
    const lat = add({ id: `a${act}-refuge`, act, col, lane: 1, type: 'latibulum', next: [], seed: nodeSeed() });
    acts.push({ act, latibulum: lat.id });

    // Wire: previous act's refuge (or nothing) → columns → this refuge.
    const chain = [...(prev.length ? [prev] : []), ...columns, [lat]];
    for (let i = 0; i < chain.length - 1; i++) {
      const from = chain[i]!;
      const to = chain[i + 1]!;
      for (const [x, y] of staircase(rng, from.length, to.length)) {
        const f = from[x]!;
        const t = to[y]!;
        if (!f.next.includes(t.id)) f.next.push(t.id);
      }
    }

    // Types, column by column (parents are typed before children).
    const parents = (n: NodeDef) => nodes.filter((p) => p.next.includes(n.id));
    let markets = 0;
    columns.forEach((column, c) => {
      for (const n of column) {
        if (c === 0) {
          n.type = 'combat';
          continue;
        }
        const ps = parents(n);
        n.type = weightedType(rng, weights, (t) => {
          if (t === 'elite' && (act === 1 || ps.some((p) => p.type === 'elite'))) return false;
          if (t === 'market' && markets >= 1) return false;
          if (t === 'event' && def.events.length === 0) return false;
          return true;
        });
        if (n.type === 'market') markets++;
      }
    });
    // At least one Event per act (the middle column first, never the opening fights).
    if (def.events.length && !columns.flat().some((n) => n.type === 'event')) {
      const spot = pick(rng, columns.slice(1).flat().filter((n) => n.type !== 'elite')) ?? pick(rng, columns.slice(1).flat());
      if (spot) spot.type = 'event';
    }
    // Every path meets at least two fights in the act: walk the paths and turn the last non-fight into a fight.
    const paths: NodeDef[][] = [];
    const inColumns = new Set(columns.flat());
    const walk = (n: NodeDef, acc: NodeDef[]) => {
      const inAct = n.next.map((id) => byId.get(id)!).filter((x) => inColumns.has(x));
      if (!inAct.length) paths.push([...acc, n]);
      else for (const x of inAct) walk(x, [...acc, n]);
    };
    for (const n of columns[0]!) walk(n, []);
    for (const p of paths) {
      if (p.filter((n) => FIGHTS.includes(n.type)).length >= 2) continue;
      const turn = [...p].reverse().find((n) => !FIGHTS.includes(n.type) && n.type !== 'event') ?? [...p].reverse().find((n) => !FIGHTS.includes(n.type));
      if (turn) turn.type = 'combat';
    }
    // Keep one Event per act even after the fight fix.
    if (def.events.length && !columns.flat().some((n) => n.type === 'event')) {
      const spare = columns.slice(1).flat().find((n) => n.type === 'combat' && paths.every((p) => !p.includes(n) || p.filter((x) => FIGHTS.includes(x.type)).length > 2));
      if (spare) spare.type = 'event';
    }
    prev = [lat];
  }

  col += 1;
  const target = add({ id: 'target', act: def.acts as 1 | 2 | 3, col, lane: 1, type: 'target', next: [], seed: nodeSeed() });
  prev[0]!.next.push(target.id);

  // Content of each node.
  for (const n of nodes) {
    const pool = def.pools.find((p) => p.act === n.act) ?? def.pools[def.pools.length - 1];
    const loot = def.loot[n.type === 'elite' ? 'elite' : n.type === 'target' ? 'target' : 'combat'];
    if (n.type === 'combat' || n.type === 'elite') {
      const enc = pick(rng, n.type === 'elite' && pool?.elites.length ? pool.elites : (pool?.encounters ?? []));
      if (enc) n.encounter = enc;
      const reward = pick(rng, def.rewards);
      if (reward) n.reward = reward;
      n.loot = { denars: loot.denars * n.act, components: loot.components };
    } else if (n.type === 'target') {
      n.encounter = def.target.encounter;
      if (def.target.reward) n.reward = def.target.reward;
      if (def.target.label) n.label = def.target.label;
      n.loot = { ...loot };
    } else if (n.type === 'event') {
      const ev = pick(rng, def.events);
      if (ev) n.event = ev;
    } else if (n.type === 'curio' && def.curios?.length) {
      const cu = pick(rng, def.curios);
      if (cu) n.curio = cu;
    }
  }
  return finalize({ nodes, acts });
}

/** The map starts before the first column: `start` lists every first-column node. */
function finalize(m: { nodes: NodeDef[]; acts: MapDef['acts'] }): MapDef {
  const first = m.nodes.filter((n) => n.act === 1 && n.id.startsWith('a1c1'));
  return { nodes: m.nodes, start: first.map((n) => n.id), acts: m.acts };
}
