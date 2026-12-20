/**
 * Meta-game state above a single combat (GDD §12.4, §12.7; docs/MUNUS-ZERO-PLAN.md §3–4).
 *
 * GameState = profile (permanent across runs) + domus (the house) + run (a munus in progress, from S1).
 * Same rules as CombatState: plain serialisable JSON, no classes, functions or cycles.
 */
import type { ClassId, CombatAction, CombatState, Faction, Id, RngState } from './types';

export interface Stats {
  brawn: number;
  craft: number;
  voice: number;
  streets: number;
  resolve: number;
}

/** §9.1 house gauges. */
export interface Gauges {
  denars: number;
  fides: number;
  mens: number;
  dignitas: number;
  invidia: number;
}

/** §9.2 one creditor line. `rate` is the interest per Kalends (0.02 = 2%). */
export interface DebtLine {
  creditor: Faction;
  principal: number;
  rate: number;
  /** Consecutive missed Kalends. */
  missed: number;
}

export interface Character {
  id: Id;
  name: string;
  classId: ClassId;
  level: number;
  xp: number;
  stats: Stats;
  traits: Id[];
  scars: Id[];
  /** Base kit: 8 cards, 2 copies of each Core, with the swaps chosen at run start (DECISIONS E). */
  baseDeck: Id[];
  status: 'active' | 'bench' | 'convalescent' | 'dead' | 'gone';
  origin: 'nexus' | 'auctoratus' | 'vet' | 'starter';
  /** Stress at the end of the last munus. */
  stressCarry: number;
  afflictions: Id[];
  /** One-line hook shown in the roster (English). */
  hook?: string;
}

export interface Profile {
  /** Advanced cards unlocked for good, with owned copies. */
  collection: Record<Id, number>;
  memoria: number;
  flags: Record<string, boolean | number>;
  lifetime: { munera: number; deaths: number; munusZeroAttempts: number };
}

export interface DomusState {
  /** 0 = Munus Zero, before Lustrum I. */
  lustrum: 0 | 1 | 2 | 3;
  gauges: Gauges;
  debt: DebtLine[];
  roster: Character[];
  components: number;
  /** Run cards waiting in the Fabrica until the end of the next Interlude (plan D1). */
  prototypes: Array<{ cardId: Id; ownerId: Id }>;
  flags: Record<string, boolean | number>;
  seenEvents: Id[];
  rng: RngState;
}

export interface GameState {
  /** Shape version of GameState itself (save migrations are keyed on SaveFile.version). */
  version: 1;
  /** Seed the whole game was started from (debug, bug reports). */
  seed: number;
  profile: Profile;
  domus: DomusState;
  /** A munus in progress (§12.5). */
  run?: RunState;
}

/* ------------------------------------------------------------------ */
/* Munus: map and run (plan §3.2–3.4, §4.2)                           */
/* ------------------------------------------------------------------ */

export type NodeType = 'combat' | 'elite' | 'event' | 'curio' | 'market' | 'ferrer' | 'latibulum' | 'target';

export interface NodeDef {
  id: Id;
  act: 1 | 2 | 3;
  /** Column (left → right) and lane (top → bottom) on the map. */
  col: number;
  lane: number;
  type: NodeType;
  next: Id[];
  seed: number;
  encounter?: Id;
  event?: Id;
  /** Card offer after the fight (rewards.json). */
  reward?: Id;
  /** Decorative node that cannot be reached (Munus Zero, plan D6). */
  sealed?: boolean;
  /** Short English label under the node. */
  label?: string;
}

export interface MunusDef {
  id: Id;
  name: string;
  kind: 'raid' | 'retrieval' | 'dataRun' | 'spectacle' | 'culling' | 'tutorial';
  nodes: NodeDef[];
  start: Id;
  /** Character ids that must go (Munus Zero); empty = player choice (later). */
  party: Id[];
  contract: { denars: number; xp: number };
  background?: string;
  /** Kit the Lares sets on the first attempt (Munus Zero): swaps applied to the run deck only. */
  deckPreset?: Record<Id, Array<{ replace: Id; with: Id }>>;
}

/** A fixed card offer (later: pools by rarity, §7.6). */
export interface RewardDef {
  id: Id;
  cards: Id[];
}

export interface CardOffer {
  nodeId: Id;
  cards: Id[];
}

export type RunPhase =
  /** Before the first node: run-start deck configuration (DECISIONS E, D2). */
  | { kind: 'setup' }
  | { kind: 'map' }
  /** Card offers after a fight: add, replace or leave (D3). */
  | { kind: 'reward'; nodeId: Id }
  | { kind: 'combat'; nodeId: Id }
  /** Node type not built yet: shown as a stub, then back to the map. */
  | { kind: 'stub'; nodeId: Id }
  /** Refuge: one choice (Rest or Calm), or Extract to leave the munus (plan §2, S4). */
  | { kind: 'latibulum'; nodeId: Id }
  | { kind: 'debrief'; outcome: 'success' | 'extracted' | 'failed' };

export type LatibulumChoice = 'rest' | 'calm' | 'refine' | 'extract';

export interface RunCard {
  defId: Id;
  origin: 'base' | 'run';
  gainedAt?: Id;
}

export interface RunMember {
  characterId: Id;
  hp: number;
  maxHp: number;
  stress: number;
  scars: Id[];
  afflictions: Id[];
  dead?: boolean;
  /** Run deck: copy of the base kit plus cards gained in the run (DECISIONS E). */
  deck: RunCard[];
  xpEarned: number;
}

export interface RunState {
  munusId: Id;
  seed: number;
  phase: RunPhase;
  /** Last node entered (start = before the first node). */
  position?: Id;
  visited: Id[];
  alert: number;
  party: RunMember[];
  denars: number;
  /** Pending card offers, first one shown. */
  offers: CardOffer[];
  /** The Lares preset the kit (first Munus Zero attempt): no configuration this run. */
  presetKit?: boolean;
  combat?: CombatState;
  rng: RngState;
}

export type GameAction =
  | { type: 'startRun'; munusId: Id; seed: number }
  | { type: 'enterNode'; nodeId: Id }
  | { type: 'combat'; action: CombatAction }
  /** After a combat ends: fold its outcome back into the run. */
  | { type: 'collect' }
  /** Setup: put a card in a client's base kit at `index` (persists on the character). */
  | { type: 'configureDeck'; characterId: Id; index: number; cardId: Id }
  /** Setup done: on to the map. */
  | { type: 'setOut' }
  /** Reward: take a card from the current offer into its owner's run deck. */
  | { type: 'takeCard'; cardId: Id; mode: 'add' | 'replace'; replaceIndex?: number }
  /** Reward: leave the current offer. */
  | { type: 'skipCard' }
  /** Refuge choice. Refine is closed in the Munus Zero; Extract ends the run with the loot. */
  | { type: 'latibulum'; choice: LatibulumChoice }
  /** Leave a stub node. */
  | { type: 'continue' }
  /** From the debrief back to the Domus. */
  | { type: 'closeRun' };

/* ------------------------------------------------------------------ */
/* Content that seeds a new game                                      */
/* ------------------------------------------------------------------ */

export interface CharacterSeed {
  id: Id;
  name: string;
  classId: ClassId;
  origin: Character['origin'];
  traits?: Id[];
  hook?: string;
}

export interface NewGameDef {
  gauges: Gauges;
  debt: Array<Omit<DebtLine, 'missed'>>;
  roster: CharacterSeed[];
}
