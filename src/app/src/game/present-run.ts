/** Adapter: run state → map, stub and debrief view models. Pure; no rules here. */
import { munusOf, nodeOf, reachableNodes, type Catalog, type GameState, type NodeType } from '@aes/engine';

export const NODE_LABEL: Record<NodeType, string> = {
  combat: 'FIGHT',
  elite: 'ELITE',
  event: 'EVENT',
  curio: 'CURIO',
  market: 'MARKET',
  ferrer: 'FERRER',
  latibulum: 'REFUGE',
  target: 'TARGET',
};

export interface MapNodeVM {
  id: string;
  x: number;
  y: number;
  type: NodeType;
  kind: string;
  label?: string;
  state: 'visited' | 'current' | 'reachable' | 'ahead' | 'sealed';
}

export interface PartyVM {
  id: string;
  name: string;
  className: string;
  hp: number;
  maxHp: number;
  stress: number;
  dead: boolean;
  scars: string[];
}

export interface MapVM {
  name: string;
  alert: number;
  nodes: MapNodeVM[];
  edges: Array<{ from: MapNodeVM; to: MapNodeVM; dashed: boolean; walked: boolean }>;
  party: PartyVM[];
  background?: string;
}

const X0 = 230;
const DX = 290;
const Y0 = 250;
const DY = 190;

export function buildParty(cat: Catalog, g: GameState): PartyVM[] {
  const run = g.run;
  if (!run) return [];
  return run.party.map((m) => {
    const ch = g.domus.roster.find((c) => c.id === m.characterId);
    return {
      id: m.characterId,
      name: ch?.name ?? m.characterId,
      className: cat.classes[ch?.classId ?? '']?.name ?? '',
      hp: m.hp,
      maxHp: m.maxHp,
      stress: m.stress,
      dead: !!m.dead,
      scars: m.scars.map((s) => s.replace(/-/g, ' ')),
    };
  });
}

export function buildMapView(cat: Catalog, g: GameState): MapVM {
  const run = g.run!;
  const m = munusOf(cat, run);
  const reach = new Set(reachableNodes(cat, run));
  const nodes: MapNodeVM[] = m.nodes.map((n) => ({
    id: n.id,
    x: X0 + (n.col - 1) * DX,
    y: Y0 + n.lane * DY,
    type: n.type,
    kind: NODE_LABEL[n.type],
    ...(n.label ? { label: n.label } : {}),
    state: n.sealed
      ? 'sealed'
      : run.position === n.id
        ? 'current'
        : run.visited.includes(n.id)
          ? 'visited'
          : reach.has(n.id)
            ? 'reachable'
            : 'ahead',
  }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: MapVM['edges'] = [];
  for (const n of m.nodes) {
    const from = byId.get(n.id)!;
    for (const nx of n.next) {
      const to = byId.get(nx)!;
      edges.push({ from, to, dashed: false, walked: run.visited.includes(nx) });
    }
  }
  // Sealed branches hang off the main path node one column to their left (plan D6).
  for (const n of m.nodes.filter((x) => x.sealed)) {
    const from = nodes.find((x) => x.state !== 'sealed' && byId.get(n.id)!.x - x.x === DX && Math.abs(x.y - byId.get(n.id)!.y) === DY);
    if (from) edges.push({ from, to: byId.get(n.id)!, dashed: true, walked: false });
  }
  return {
    name: m.name,
    alert: run.alert,
    nodes,
    edges,
    party: buildParty(cat, g),
    ...(m.background ? { background: m.background } : {}),
  };
}

export function stubNode(cat: Catalog, g: GameState) {
  const run = g.run!;
  if (run.phase.kind !== 'stub') return undefined;
  const n = nodeOf(munusOf(cat, run), run.phase.nodeId)!;
  return { kind: NODE_LABEL[n.type], label: n.label ?? NODE_LABEL[n.type], type: n.type };
}
