/** Adapter: run state → map, stub and debrief view models. Pure; no rules here. */
import { scarTexts } from '@aes/content';
import { munusOf, nodeOf, reachableNodes, reduceGame, runPayout, type Catalog, type GameState, type LatibulumChoice, type NodeType } from '@aes/engine';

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
  scars: Array<{ id: string; name: string; text: string }>;
  afflictions: string[];
}

export interface MapVM {
  name: string;
  alert: number;
  loot: { denars: number; components: number };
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
      scars: m.scars.map((s) => ({ id: s, name: s.replace(/-/g, ' '), text: scarTexts[s] ?? '' })),
      afflictions: m.afflictions.map((a) => a.replace(/-/g, ' ')),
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
    loot: { denars: run.denars, components: run.components },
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

export interface RefugeOptionVM {
  choice: LatibulumChoice;
  title: string;
  line: string;
  /** Per client effect if chosen, from the engine on a copy (e.g. "+19 HP"). */
  effects: Array<{ id: string; text: string }>;
  closed?: string;
}

export interface RefugeVM {
  label: string;
  alert: number;
  options: RefugeOptionVM[];
  party: PartyVM[];
  denars: number;
}

/** Refuge choices with their outcome previewed by the engine (rule 6: preview on a copy). */
export function buildRefuge(cat: Catalog, g: GameState): RefugeVM | undefined {
  const run = g.run;
  if (run?.phase.kind !== 'latibulum') return undefined;
  const m = munusOf(cat, run);
  const node = nodeOf(m, run.phase.nodeId)!;
  const effects = (choice: LatibulumChoice) => {
    const after = reduceGame(cat, g, { type: 'latibulum', choice }).state.run;
    if (!after) return [];
    const out: RefugeOptionVM['effects'] = [];
    for (const p of run.party) {
      if (p.dead) continue;
      const q = after.party.find((x) => x.characterId === p.characterId)!;
      const name = g.domus.roster.find((c) => c.id === p.characterId)?.name.split(' ')[0] ?? p.characterId;
      if (choice === 'rest') out.push({ id: p.characterId, text: q.hp > p.hp ? `${name} +${q.hp - p.hp} HP` : `${name} already whole` });
      if (choice === 'calm') out.push({ id: p.characterId, text: q.stress < p.stress ? `${name} ${q.stress - p.stress} Stress` : `${name} already calm` });
    }
    if (choice === 'calm') out.push({ id: 'alert', text: `Alert ${after.alert - run.alert}` });
    return out;
  };
  const refine = reduceGame(cat, g, { type: 'latibulum', choice: 'refine' });
  const refineClosed = refine.events[0]?.type === 'ActionRejected' ? String(refine.events[0].payload.reason) : undefined;
  return {
    label: node.label ?? NODE_LABEL.latibulum,
    alert: run.alert,
    denars: run.denars,
    party: buildParty(cat, g),
    options: [
      { choice: 'rest', title: 'REST', line: 'Sleep on the cots. Wounds close a little.', effects: effects('rest') },
      { choice: 'calm', title: 'CALM', line: 'Lamp low, door barred. Heads clear, the street forgets.', effects: effects('calm') },
      {
        choice: 'refine',
        title: 'REFINE',
        line: 'Rework a card at the bench.',
        effects: [],
        ...(refineClosed ? { closed: refineClosed } : {}),
      },
      { choice: 'extract', title: 'EXTRACT', line: 'Go home now with what you carry. No fee.', effects: [] },
    ],
  };
}

export interface DebriefVM {
  outcome: 'success' | 'extracted' | 'failed';
  fee: number;
  feeXp: number;
  loot: { denars: number; components: number };
  clients: Array<{ id: string; name: string; xp: number; levelUp?: number; dead: boolean }>;
  prototypes: Array<{ name: string; owner: string }>;
  party: PartyVM[];
}

/** Debrief from the engine's own payout (the same numbers closeRun will apply). */
export function buildDebrief(cat: Catalog, g: GameState): DebriefVM | undefined {
  const pay = runPayout(cat, g);
  if (!pay) return undefined;
  const first = (id: string) => g.domus.roster.find((c) => c.id === id)?.name.split(' ')[0] ?? id;
  return {
    outcome: pay.outcome,
    fee: pay.fee,
    feeXp: pay.outcome === 'success' ? munusOf(cat, g.run!).contract.xp : 0,
    loot: pay.loot,
    clients: pay.clients.map((c) => ({
      id: c.characterId,
      name: first(c.characterId),
      xp: c.xp,
      ...(c.levelAfter > c.levelBefore ? { levelUp: c.levelAfter } : {}),
      dead: c.dead,
    })),
    prototypes: pay.prototypes.map((p) => ({ name: cat.cards[p.cardId]?.name ?? p.cardId, owner: first(p.ownerId) })),
    party: buildParty(cat, g),
  };
}
