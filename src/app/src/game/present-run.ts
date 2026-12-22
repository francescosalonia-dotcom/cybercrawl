/** Adapter: run state → map, stub and debrief view models. Pure; no rules here. */
import { standingLine } from './present-contracts';
import { scarTexts } from '@aes/content';
import { RULES, alertTier, emergencyExtractor, lockdown, mapOf, munusOf, nodeOf, reachableNodes, reduceGame, runPayout, runStanding, type Catalog, type GameState, type LatibulumChoice, type NodeType, refinable, upgradedId } from '@aes/engine';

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
  /** Type not shown yet (a later act of a generated map, Cursus D5). */
  hidden?: boolean;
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

/** §7.4 what the current Alert tier does, in a few words (campaign L4). */
const ALERT_NOTE: Record<number, string> = {
  0: 'Quiet streets',
  30: 'Reinforcements join street fights',
  60: 'Patrols: elites more likely, loot +20%',
  90: 'Cohorts out: rarer Prototypes',
  100: 'LOCKDOWN: straight to the Target, no way out',
};

export function alertNote(alert: number): string {
  const bonus = Math.floor(alert / 20) * 10;
  return `${ALERT_NOTE[alertTier(alert)]}${bonus ? ` · loot +${bonus}%` : ''}`;
}

export interface MapVM {
  name: string;
  alert: number;
  alertNote: string;
  lockdown: boolean;
  loot: { denars: number; components: number };
  /** Campaign L20: the Speculator's emergency extraction, while it is still unused in this munus. */
  emergency?: { who: string; line: string };
  nodes: MapNodeVM[];
  edges: Array<{ from: MapNodeVM; to: MapNodeVM; dashed: boolean; walked: boolean }>;
  party: PartyVM[];
  background?: string;
  /** Generated maps: the three acts as bands, the current one lit. */
  acts?: Array<{ act: number; name: string; x0: number; x1: number; current: boolean }>;
  wide?: boolean;
}

const ACT_NAME = ['', 'APPROACH', 'INFILTRATION', 'EXTRACTION'];

const X0 = 230;
const DX = 290;
const Y0 = 250;
const DY = 190;

function emergencyVM(cat: Catalog, g: GameState): { emergency?: MapVM['emergency'] } {
  const run = g.run;
  const who = run ? emergencyExtractor(cat, g, run) : undefined;
  if (!run?.contract || !who) return {};
  const name = g.domus.roster.find((c) => c.id === who)?.name ?? 'The Speculator';
  return { emergency: { who: name, line: `${name} knows a way out, once. Go home now with what you carry and ${Math.round(run.contract.denars * RULES.extractFeePct)} of the fee.` } };
}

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
  const map = mapOf(cat, run);
  const reach = new Set(reachableNodes(cat, run));
  // Generated maps are wider: fit every column between the margins.
  const maxCol = Math.max(...map.nodes.map((n) => n.col));
  const wide = !!run.map;
  const x0 = wide ? 110 : X0;
  const dx = wide ? Math.min(DX, (1920 - 2 * 110) / Math.max(1, maxCol - 1)) : DX;
  const y0 = wide ? 290 : Y0;
  const dy = wide ? 165 : DY;
  // Cursus D5: node types show only in the current act (the act of the last node entered).
  const currentAct = nodeOf(map, run.position)?.act ?? 1;
  // Spy Imago (L13): revealed nodes show their type ahead of time.
  const revealed = new Set(run.revealed ?? []);
  const veiled = (n: (typeof map.nodes)[number]) => wide && n.act > currentAct && n.type !== 'latibulum' && n.type !== 'target' && !revealed.has(n.id);
  const nodes: MapNodeVM[] = map.nodes.map((n) => ({
    id: n.id,
    x: x0 + (n.col - 1) * dx,
    y: y0 + n.lane * dy,
    type: n.type,
    kind: veiled(n) ? '?' : NODE_LABEL[n.type],
    ...(veiled(n) ? { hidden: true } : {}),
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
  for (const n of map.nodes) {
    const from = byId.get(n.id)!;
    for (const nx of n.next) {
      const to = byId.get(nx)!;
      edges.push({ from, to, dashed: false, walked: run.visited.includes(nx) });
    }
  }
  // Sealed branches hang off the main path node one column to their left (plan D6).
  for (const n of map.nodes.filter((x) => x.sealed)) {
    const from = nodes.find((x) => x.state !== 'sealed' && byId.get(n.id)!.x - x.x === DX && Math.abs(x.y - byId.get(n.id)!.y) === DY);
    if (from) edges.push({ from, to: byId.get(n.id)!, dashed: true, walked: false });
  }
  return {
    name: m.name,
    alert: run.alert,
    alertNote: alertNote(run.alert),
    lockdown: lockdown(run),
    loot: { denars: run.denars, components: run.components },
    ...emergencyVM(cat, g),
    nodes,
    edges,
    party: buildParty(cat, g),
    ...(m.background ? { background: m.background } : {}),
    ...(wide
      ? {
          wide,
          acts: map.acts.map(({ act }) => {
            const cols = map.nodes.filter((n) => n.act === act && n.type !== 'target').map((n) => n.col);
            return { act, name: ACT_NAME[act] ?? `ACT ${act}`, x0: x0 + (Math.min(...cols) - 1.5) * dx, x1: x0 + (Math.max(...cols) - 0.5) * dx, current: act === currentAct };
          }),
        }
      : {}),
  };
}

export function stubNode(cat: Catalog, g: GameState) {
  const run = g.run!;
  if (run.phase.kind !== 'stub') return undefined;
  const n = nodeOf(mapOf(cat, run), run.phase.nodeId)!;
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
  alertNote: string;
  options: RefugeOptionVM[];
  party: PartyVM[];
  denars: number;
  /** Run cards a Refine can improve (campaign L8), with the `+` text. */
  refine: RefineCardVM[];
}

export interface RefineCardVM {
  characterId: string;
  cardIndex: number;
  owner: string;
  name: string;
  text: string;
  upName: string;
  upText: string;
}

/** Refuge choices with their outcome previewed by the engine (rule 6: preview on a copy). */
export function buildRefuge(cat: Catalog, g: GameState): RefugeVM | undefined {
  const run = g.run;
  if (run?.phase.kind !== 'latibulum') return undefined;
  const node = nodeOf(mapOf(cat, run), run.phase.nodeId)!;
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
  const refineCards: RefineCardVM[] = run.party
    .filter((p) => !p.dead)
    .flatMap((p) => {
      const owner = g.domus.roster.find((c) => c.id === p.characterId)?.name.split(' ')[0] ?? p.characterId;
      return p.deck.flatMap((c, cardIndex) => {
        if (!refinable(cat, g, c)) return [];
        const base = cat.cards[c.defId]!;
        const up = cat.cards[upgradedId(cat, c.defId)!]!;
        return [{ characterId: p.characterId, cardIndex, owner, name: base.name, text: base.text, upName: up.name, upText: up.text }];
      });
    })
    // One line per card kind per client: copies refine the same way.
    .filter((c, i, all) => all.findIndex((x) => x.characterId === c.characterId && x.name === c.name) === i);
  const first = refineCards[0];
  const refine = reduceGame(cat, g, first ? { type: 'latibulum', choice: 'refine', characterId: first.characterId, cardIndex: first.cardIndex } : { type: 'latibulum', choice: 'refine' });
  const refineClosed =
    refine.events[0]?.type === 'ActionRejected' ? (first ? String(refine.events[0].payload.reason) : 'Nothing left to refine') : undefined;
  return {
    label: node.label ?? NODE_LABEL.latibulum,
    alert: run.alert,
    alertNote: alertNote(run.alert),
    denars: run.denars,
    party: buildParty(cat, g),
    refine: refineClosed ? [] : refineCards,
    options: [
      { choice: 'rest', title: 'REST', line: 'Sleep on the cots. Wounds close a little.', effects: effects('rest') },
      { choice: 'calm', title: 'CALM', line: 'Lamp low, door barred. Heads clear, the street forgets.', effects: effects('calm') },
      {
        choice: 'refine',
        title: 'REFINE',
        line: 'Rework one card at the bench. It plays as + until the munus ends.',
        effects: [],
        ...(refineClosed ? { closed: refineClosed } : {}),
      },
      { choice: 'extract', title: 'EXTRACT', line: g.run?.contract ? `Go home with what you carry and ${Math.round(g.run.contract.denars * RULES.extractFeePct)} of the fee. The patron will remember.` : 'Go home now with what you carry. No fee.', effects: [], ...(lockdown(run) ? { closed: 'Lockdown: the Vigiles hold every exit' } : munusOf(cat, run).kind === 'final' ? { closed: 'No way back from the last munus' } : {}) },
    ],
  };
}

export interface DebriefVM {
  outcome: 'success' | 'extracted' | 'failed';
  fee: number;
  feeXp: number;
  /** Campaign L15: mean Clamor of the munus, and the Spectacle bonus inside the fee. */
  clamor?: { mean: number; bonus: number };
  /** Honores M1: standing gained and lost with the forces (empty when nothing moves). */
  standing: string;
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
    ...(pay.clamor ? { clamor: pay.clamor } : {}),
    feeXp: pay.outcome === 'success' ? (g.run!.contract?.xp ?? munusOf(cat, g.run!).contract.xp) : 0,
    loot: pay.loot,
    standing: g.domus.lustrum > 0 && munusOf(cat, g.run!).kind !== 'final' ? standingLine(runStanding(g.run)) : '',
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
