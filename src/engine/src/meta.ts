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
  /** Campaign L13: talents chosen at levels 2, 4 and 6 (§6.3). */
  talents?: Id[];
  /** Honores M11 (H11): already brought back once from the Catacombs. */
  raised?: boolean;
  /** Campaign L12: implants fitted (§6.5); `pegged` = on the Claudia's pledge, taken back at a missed Kalends. */
  implants?: Array<{ id: Id; kind: 'ferro' | 'aurum'; pegged?: boolean }>;
}

export interface Profile {
  /** Advanced cards unlocked for good, with owned copies. */
  collection: Record<Id, number>;
  /** Stabilized with a Flaw (§8.3, 4–5): copies of these cards give +1 Strain. */
  flawed?: Record<Id, number>;
  /** Cards whose `+` version is unlocked for good (Fabrica Upgrade, or an upgraded Prototype stabilized). */
  upgraded?: Record<Id, boolean>;
  memoria: number;
  /** Campaign L13: Imagines bought with Memoria (§8.6), kept across houses. */
  imagines?: Id[];
  /** Campaign L13: Engrams of the fallen (§6.7): their card plays as + with the Echo flaw. */
  engrams?: Array<{ characterName: string; classId: ClassId; cardId: Id; trait?: Id }>;
  /** Honores M2: endings reached by winning their final munus, kept across houses. */
  endings?: Id[];
  flags: Record<string, boolean | number>;
  lifetime: { munera: number; deaths: number; munusZeroAttempts: number; houses?: number; damnatio?: number };
}

export interface DomusState {
  /** 0 = Munus Zero, before Lustrum I. */
  lustrum: 0 | 1 | 2 | 3;
  gauges: Gauges;
  debt: DebtLine[];
  roster: Character[];
  components: number;
  /** Run cards waiting in the Fabrica until the end of the next Interlude (plan D1). */
  prototypes: Array<{ cardId: Id; ownerId: Id; upgraded?: boolean }>;
  flags: Record<string, boolean | number>;
  seenEvents: Id[];
  /** Between munera (§8): open after every debrief until endInterlude. */
  interlude?: InterludeState;
  /** Interlude redesign I2: Opera (multi-success actions) seen so far, by id. Absent = none yet. */
  opera?: Record<Id, OpusState>;
  /** Where the house stands in the Lustrum cycle (campaign plan §3.2, L0). */
  cursus: CursusState;
  /** World clocks (§8.4): bars of segments that tick on their own or by the house's choices. */
  clocks: Clock[];
  /** Standing with each force, −100..100 (§10.3 × 10, Honores H3). Missing = 0. */
  alliances: Partial<Record<Faction, number>>;
  /** Campaign L13: the fallen, remembered in the Lararium (§6.7). */
  manes?: Array<{ characterId: Id; name: string; classId: ClassId; level: number; lastWords: string; lustrum: number; cardId?: Id }>;
  /** Campaign L10: items found at home, packed into the next munus's backpack. */
  stash?: Id[];
  /** Honores M2: a long scene waiting for its choice (the Comitia live in `cursus.comitiaDue`). */
  scene?: Id;
  /** Honores M2: the ending chosen at Comitia III. */
  path?: Id;
  rng: RngState;
}

/**
 * The Lustrum cycle (campaign plan §3.2). The step is derived, not stored: a run in progress, an
 * Interlude open, or the Domus waiting for the next contract. Only what cannot be derived lives here.
 */
export interface CursusState {
  /** Munera closed in the current Lustrum (0–4); the fourth is the Lustrum's Target. */
  munus: number;
  /** Kalends missed in a row (any payment resets it). Three in a row = Damnatio Memoriae (§9.2, L3). */
  missedInARow: number;
  /** Set when the house falls (Damnatio Memoriae, GDD §11): every action is refused, the profile survives (D2). */
  ended?: { reason: DamnatioReason; lustrum: number; munus: number };
  /** The Comitia owed (I and II at the end of their Lustrum, III before the last munus), until the house chooses. */
  comitiaDue?: number;
  /** Choices made at each Comitia, by number. */
  comitia?: { '1'?: Faction; '2'?: 'law' | 'force' | 'faith' | 'crowd'; '3'?: Id };
  /** Honores M2: the campaign is over. `won` = the final munus was; a lost one ends in Exile (H5). */
  /** `road` = the path taken at Comitia III, when the last munus was lost on it (Honores M16). */
  finished?: { ending: Id; won: boolean; road?: Id };
}

/** Why a house fell: three Kalends missed in a row, or Vendetta (Invidia 100) with Fides under 40 (GDD §11). */
export type DamnatioReason = 'kalends' | 'vendetta';

/** World clock state (§8.4); its name, size and meaning live in content (clocks.json). */
export interface Clock {
  id: Id;
  segments: number;
  filled: number;
  kind: 'story' | 'threat';
}

/** Clock content: player-facing name and what happens when it fills. */
export interface ClockDef {
  id: Id;
  name: string;
  segments: number;
  kind: 'story' | 'threat';
  /** First Lustrum in which it matters (and is shown). */
  lustrum: 1 | 2 | 3;
  /** One line on what fills it (English, ≤ 14 words). */
  text: string;
}

/* ------------------------------------------------------------------ */
/* Interlude (GDD §8; plan §3.6)                                       */
/* ------------------------------------------------------------------ */

export type TesseraQuality = 'healthy' | 'cracked' | 'unstable' | 'burned';

export interface Tessera {
  id: Id;
  /** Client whose die it is, or the house's own (the Lares). */
  ownerId: Id | 'domus';
  value: number;
  quality: TesseraQuality;
  used: boolean;
}

/** Interlude redesign I2 (docs/INTERLUDE-REDESIGN.md §3): a multi-success action with a progress clock. */
export interface OpusDef {
  id: Id;
  /** ≤ 4 words. */
  name: string;
  /** Location id where its card stands. */
  place: Id;
  stat: keyof Stats;
  /** One or two sentences. */
  text: string;
  segments: number;
  /** Interludes it stays open from when it first appears (counting that one); absent = no deadline. */
  deadline?: number;
  /** A threat clock racing it: +perInterlude at each Interlude's end; full = failure. */
  rival?: { name: string; segments: number; perInterlude: number };
  /** Progress lives in this world clock instead (Your Father's Ledger). */
  clock?: Id;
  /** At most one tessera per Interlude. */
  oncePerInterlude?: boolean;
  /** When it appears (Lustrum I on, always). */
  conditions: Condition[];
  /** Appears once another Opus has this much progress. */
  requires?: { opus: Id; progress: number };
  /** A successful munus for this patron adds one segment (Q4, at most +1 per munus). */
  munusPatron?: Faction;
  /** Starting it (first tessera) closes these. */
  excludes?: Id[];
  /** Redesign I4: never started, it just lapses at its deadline (no failure effects, no card). */
  lapses?: boolean;
  /** Paid on a complication or a costly success. */
  cost: { complication: InterludeEffect[]; costly: InterludeEffect[] };
  success: InterludeEffect[];
  failure: InterludeEffect[];
  /** Domus card put on the table when it ends this way (now on success; at the next Interlude on failure). */
  thenCard?: { success?: Id; failure?: Id };
  bandText: Record<TesseraBand, string>;
  successText: string;
  failureText?: string;
}

export interface OpusState {
  status: 'open' | 'done' | 'failed' | 'closed';
  progress: number;
  /** Interludes left before the deadline (this one included). */
  left?: number;
  rival?: number;
  /** A tessera went in this Interlude. */
  investedNow?: boolean;
  started?: boolean;
}

export interface InterludeState {
  tesserae: Tessera[];
  /** Campaign L18 (D6): a class the last munus unlocked, announced in this Interlude. */
  unlocked?: ClassId;
  /** Location actions already resolved (by action id, with repeats). */
  done: Id[];
  kalends: 'due' | 'paid' | 'missed';
  /** Creditors whose interest this Kalends was deferred by Negotiate (4–5). */
  deferred: Faction[];
  /** Last resolution, for the screen. */
  last?: { actionId: Id; characterId: Id; roll: number; stat: number; total: number; band: TesseraBand };
  /** Campaign L10: Domus event cards drawn for this Interlude, answered in order before anything else. */
  events?: Id[];
  /** Campaign L10: the Fortuna token is spent (one per Interlude). */
  fortunaUsed?: boolean;
  /** Campaign L13: the Gambler Imago's free first reroll is spent. */
  fortunaFree?: boolean;
  /** Campaign L11: recruits waiting in the Atrium after a Recruit roll, until hired or the Interlude ends. */
  recruits?: RecruitOffer[];
}

/** One recruit in the Atrium (GDD §6.9). */
export interface RecruitOffer {
  name: string;
  classId: ClassId;
  origin: 'nexus' | 'auctoratus' | 'vet';
  level: number;
  traits: Id[];
  hook: string;
  price: number;
  /** Auctorati: denars due at every Kalends. */
  upkeep?: number;
}

export type TesseraBand = 'complication' | 'costly' | 'success' | 'exceptional';

/** Location data (content/locations.json). Outcomes reuse event effects, plus Fabrica ops. */
export interface LocationDef {
  id: Id;
  name: string;
  /** Honores M11: the place opens with this Lustrum and is not on the map before. */
  lustrum?: number;
  /** Presentation only (Interlude redesign I1): pin on the city panorama (normalized), place art, host. */
  view?: {
    pin: [number, number];
    tagline: string;
    art: string;
    fallback?: string;
    host?: { id: Id; name: string; portrait: string; line: string };
  };
  actions: LocationActionDef[];
}

export interface LocationActionDef {
  id: Id;
  /** ≤ 4 words. */
  name: string;
  text: string;
  stat?: keyof Stats;
  cost?: { components?: number; denars?: number };
  /** Needs a pending Prototype (Stabilize) or a collection card (Upgrade) as target (Fabrica). */
  target?: 'prototype' | 'card' | 'implant' | 'fitted' | 'scar' | 'fallen';
  /** Shown but closed in this build, with the reason. */
  closed?: string;
  /** One line per band for the screen. */
  bandText?: Record<TesseraBand, string>;
  outcomes?: Record<TesseraBand, InterludeEffect[]>;
}

export type InterludeEffect =
  | EventEffect
  /** Fabrica: the targeted Prototype enters the collection (with a Flaw: +1 Strain). */
  | { op: 'stabilize'; flaw?: boolean }
  /** Fabrica (campaign L8): the targeted collection card is upgraded for good. */
  | { op: 'upgradeCard' }
  | { op: 'components'; delta: number }
  /** Tablinum: change the biggest creditor's rate (e.g. −0.005). */
  | { op: 'rate'; delta: number }
  /** Tablinum: the biggest creditor's interest this Kalends goes onto the principal, not missed. */
  | { op: 'deferKalends' }
  /** Atrium (campaign L11): this many recruits wait to be hired, optionally at a discount (0.2 = 20% off). */
  | { op: 'recruits'; count: number; discount?: number }
  /** Atrium (campaign L11): someone asks to be heard; a scene card joins the Interlude's table. */
  | { op: 'scene' }
  /** Valetudinarium (campaign L12): fit the chosen implant on the acting client. */
  | { op: 'fitImplant' }
  /** Valetudinarium: take the chosen implant out of the acting client. */
  | { op: 'removeImplant' }
  /** Valetudinarium: heal the chosen Scar of the acting client. */
  | { op: 'treatScar' }
  /** The acting client gains a random Scar (a botched operation). */
  | { op: 'clientScar' }
  /** The acting client's carried Stress changes. */
  | { op: 'clientStress'; delta: number }
  /** Lararium (campaign L13): Memoria for the house (§8.6). */
  | { op: 'memoria'; delta: number }
  /** Subura (campaign L14): the acting client picks up a trait (e.g. Hooked). */
  | { op: 'clientTrait'; trait: Id }
  /** Redesign I3: the acting client's class rare Prototype joins the collection. */
  | { op: 'collectRare' }
  /** Redesign I3: every implant on the Claudia's pledge is the house's for good. */
  | { op: 'unpeg' }
  /** Catacombs (Honores M11): the chosen fallen client comes back, once. */
  | { op: 'raiseDead' };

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
  /** Curio node content (campaign L7). */
  curio?: Id;
  /** Card offer after the fight (rewards.json). */
  reward?: Id;
  /** Decorative node that cannot be reached (Munus Zero, plan D6). */
  sealed?: boolean;
  /** Short English label under the node. */
  label?: string;
  /** Loot picked up after a won fight here (plan §2, S7). */
  loot?: { denars: number; components: number };
}

export interface MunusDef {
  id: Id;
  name: string;
  kind: 'raid' | 'retrieval' | 'dataRun' | 'spectacle' | 'culling' | 'tutorial' | 'boss' | 'final';
  /** Authored map (Munus Zero); empty when the map is generated. */
  nodes: NodeDef[];
  start: Id;
  /** Generated map (campaign munera). */
  generate?: MapGenDef;
  /** Contract template fields (campaign L2): who offers it, where, for how much. Absent on the Munus Zero. */
  patrons?: Faction[];
  districts?: Id[];
  /** Lustra in which the Publican offers it. */
  lustra?: Array<1 | 2 | 3>;
  /** Honores M0: the Lustrum its fights are tuned for (default 1); a later one makes its enemies tougher. */
  tier?: 1 | 2 | 3;
  conditions?: Condition[];
  /** Fee range in denars; the offer rolls a value in 50s. */
  fee?: [number, number];
  /** Shown as 1–3 marks on the board. */
  risk?: 1 | 2 | 3;
  /** The Publican's line on the board (≤ 14 words). */
  pitch?: string;
  /** Character ids that must go (Munus Zero); empty = player choice (later). */
  party: Id[];
  contract: { denars: number; xp: number };
  background?: string;
  /** Kit the Lares sets on the first attempt (Munus Zero): swaps applied to the run deck only. */
  deckPreset?: Record<Id, Array<{ replace: Id; with: Id }>>;
  /** Munus Zero: who the Publican sends on credit when a client of `party` dies (plan §2.1, D4). */
  standIns?: Array<{ id: Id; classId: ClassId; name: string; hook?: string }>;
}

/**
 * How to generate a munus map (GDD §7.1–7.2; campaign plan §3.3, L1). A munus with `generate` gets a
 * fresh map at startRun, saved in the run (`run.map`), so a save survives content changes.
 */
export interface MapGenDef {
  acts: 1 | 2 | 3;
  /** Choice columns per act, before the act's Latibulum (Cursus D3: 3 + refuge = 4 columns). */
  cols: number;
  /** Nodes per choice column, min and max (2–3, §7.1). */
  lanes: [number, number];
  /** Node weights over RULES.mapWeights (§7.2); 0 turns a type off. */
  weights?: Partial<Record<NodeType, number>>;
  /** Encounters by act; elites for Elite nodes. */
  pools: Array<{ act: 1 | 2 | 3; encounters: Id[]; elites: Id[] }>;
  events: Id[];
  /** Curio pool for curio nodes (campaign L7). */
  curios?: Id[];
  /** Card offers drawn for fights (fixed offers until the rarity pools of L5). */
  rewards: Id[];
  target: { encounter: Id; reward?: Id; label?: string };
  /** Loot per won fight; combat denars scale with the act. */
  loot: Record<'combat' | 'elite' | 'target', { denars: number; components: number }>;
}

/** A generated (or authored) map: nodes, entry nodes, and the refuge that closes each act. */
export interface MapDef {
  nodes: NodeDef[];
  /** Nodes open before the first step. */
  start: Id[];
  acts: Array<{ act: 1 | 2 | 3; latibulum: Id }>;
}

/** A fixed card offer (Munus Zero): each client's bundle is the cards of their class. */
export interface RewardDef {
  id: Id;
  cards: Id[];
}

/* ------------------------------------------------------------------ */
/* Event cards (GDD §9.3, §12.6; plan §4.3)                            */
/* ------------------------------------------------------------------ */

/** Pure test on the game state. `path` reads a number or boolean (e.g. "domus.gauges.fides", "run.alert"). */
export type Condition =
  | { op: 'gte' | 'lte' | 'eq'; path: string; value: number | boolean }
  /** House flag (then profile flag); unset counts as false. `value` defaults to true. */
  | { op: 'flag'; key: string; value?: boolean | number }
  | { op: 'all' | 'any'; conds: Condition[] };

export type EventEffect =
  /** House gauge (§9.1); fides and mens 0–100, invidia 0–100, dignitas −100–100, denars ≥ 0. */
  | { op: 'gauge'; gauge: keyof Gauges; delta: number }
  /** Shorthand for the denars gauge (plan §4.3). */
  | { op: 'denars'; amount: number }
  | { op: 'flag'; key: string; value: boolean | number }
  /** Run only: every living client, or one at random (run RNG). */
  | { op: 'stress'; target: 'party' | 'random'; amount: number }
  | { op: 'hp'; target: 'party' | 'random'; amount: number }
  /** Run only: Vigiles Alert, 0–100. */
  | { op: 'alert'; delta: number }
  /** Principal owed to one creditor. */
  | { op: 'debt'; creditor: Faction; delta: number }
  /** Campaign L10: standing with a faction (−100..100). */
  | { op: 'alliance'; faction: Faction; delta: number }
  /** Campaign L10: a new client joins the roster (named by the card). */
  | { op: 'recruit'; classId: ClassId; name: string; level?: number; trait?: Id; origin?: Character['origin'] }
  /** Campaign L10: move a world clock. */
  | { op: 'clock'; clock: Id; delta: number }
  /** Campaign L10: an item; in a run it goes in the backpack, at home it waits in the stash for the next munus. */
  | { op: 'item'; itemId: Id }
  /** Campaign L10: a trait or a Scar for one client at random (run crew, or active roster at home). */
  | { op: 'trait'; trait: Id }
  | { op: 'scar'; scar: Id };

export interface EventChoice {
  /** ≤ 4 words. */
  label: string;
  effects: EventEffect[];
}

export interface EventCardDef {
  id: Id;
  category: 'domestic' | 'political' | 'street' | 'numinet' | 'personal' | 'crisis';
  /** Speaker name shown on the card, and portrait key (`portrait.<speaker>`). */
  speaker: Id;
  speakerName: string;
  speakerRole?: string;
  /** ≤ 25 words. */
  text: string;
  left: EventChoice;
  right: EventChoice;
  conditions: Condition[];
  weight: number;
  once?: boolean;
  /** Campaign L10: run deck (map event nodes) or Domus deck (drawn at the Interlude). Default run. */
  scope?: 'run' | 'domus' | 'scene';
  /** Interlude redesign I2: put on the table first whenever available (an Opus's consequence). */
  due?: boolean;
}

/** One client's bundle in an offer (C90): one card may be taken from it. */
export interface OfferBundle {
  characterId: Id;
  cards: Id[];
  /** Settled: the card taken. */
  taken?: Id;
}

/** A card offer: a bundle for each living client, settled one by one. */
export interface CardOffer {
  nodeId: Id;
  bundles: OfferBundle[];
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
  /** Event card: pick left or right (GDD §9.3). */
  | { kind: 'event'; nodeId: Id; eventId: Id }
  /** Refuge: one choice (Rest or Calm), or Extract to leave the munus (plan §2, S4). */
  | { kind: 'latibulum'; nodeId: Id }
  /** Curio (GDD §7.7, campaign L7): pick a client to test with their tessera, or walk past; then the result. */
  | { kind: 'curio'; nodeId: Id; curioId: Id; result?: CurioResult }
  /** Backpack full (campaign L6): take the found item (after dropping something) or leave it. */
  | { kind: 'items'; nodeId: Id }
  /** Black Market (campaign L8): stock rolled on entry, bought with the run's denars. */
  | { kind: 'market'; nodeId: Id; stock: MarketOffer[] }
  /** Ferrer (campaign L8): paid patching, one service per client per visit. */
  | { kind: 'ferrer'; nodeId: Id; served: Id[] }
  | { kind: 'debrief'; outcome: 'success' | 'extracted' | 'failed' };

export type LatibulumChoice = 'rest' | 'calm' | 'refine' | 'extract';

/** One line of Black Market stock. `sold` once bought. */
export type MarketOffer = { price: number; sold?: boolean } & (
  | { kind: 'card'; cardId: Id; ownerId: Id }
  | { kind: 'item'; itemId: Id }
  | { kind: 'components'; qty: number }
);

export type FerrerService = 'patch' | 'calm';

export interface RunCard {
  defId: Id;
  origin: 'base' | 'run';
  gainedAt?: Id;
  /** Refined at a Latibulum (campaign L8): plays as its `+` version for the rest of the run. */
  upgraded?: boolean;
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
  /** Campaign L13: cards played in this munus, by base id (the Engram takes the most played). */
  plays?: Record<Id, number>;
}

/** One contract on the Tablinum board (campaign L2): a template with its patron, district and fee rolled. */
export interface ContractOffer {
  munusId: Id;
  patron: Faction;
  district: Id;
  denars: number;
  xp: number;
  risk: 1 | 2 | 3;
  seed: number;
}

export interface RunState {
  munusId: Id;
  seed: number;
  phase: RunPhase;
  /** The contract signed in the Tablinum (fee, patron); absent for the Munus Zero. */
  /** Campaign L13: Imago boons already spent this munus (Legate's first fight, Gladiator's Toll, Physician's Stabilize). */
  boonsUsed?: { legate?: boolean; toll?: boolean; stabilize?: boolean; devotio?: boolean };
  /** Campaign L15: Clamor summed over the munus's fights, and how many fights. */
  clamor?: { total: number; fights: number };
  /** Campaign L13: nodes whose type the Spy Imago revealed in later acts. */
  revealed?: Id[];
  contract?: ContractOffer;
  /** Campaign L20: the Speculator's emergency extraction was used in this munus. */
  emergencyUsed?: boolean;
  /** Generated map, saved with the run (absent for authored munera such as the Munus Zero). */
  map?: MapDef;
  /** Last node entered (start = before the first node). */
  position?: Id;
  visited: Id[];
  alert: number;
  /** Normal fights the Vigiles turned into patrols (elite fight, loot +20%, §7.4 at 60). */
  patrols?: Id[];
  /** Shared backpack (GDD §7.5, campaign L6): 12 slots; Components also take room (10 per slot). */
  backpack?: Array<{ itemId: Id; qty: number }>;
  /** Votives found this munus: passive until it ends (0 slots). */
  votives?: Id[];
  /** Items found with the backpack full, waiting for a choice (first one shown). */
  itemOffers?: Id[];
  /** Clients who spent their tessera this act (GDD §7.7; recharged at a Latibulum). */
  curioUsed?: Id[];
  party: RunMember[];
  /** Loot carried: lost if the party is wiped (§6.8), kept on Extract. */
  denars: number;
  components: number;
  /** Pending card offers, first one shown. */
  offers: CardOffer[];
  /** Builds B0: this munus has already shown the anchors (first offer). */
  anchorsShown?: boolean;
  /** The Lares preset the kit (first Munus Zero attempt): no configuration this run. */
  presetKit?: boolean;
  combat?: CombatState;
  rng: RngState;
}

export type GameAction =
  | { type: 'startRun'; munusId: Id; seed: number }
  /** Tablinum: sign one of the three contracts on the board (Lustrum only). */
  | { type: 'signContract'; index: number }
  /** Honores M2: answer the open scene (a Comitia, a revelation) by choice id. */
  | { type: 'chooseScene'; choice: Id }
  /** Preparation: choose who goes (three active clients, or all of them if fewer). */
  | { type: 'pickParty'; characterIds: Id[] }
  /** Atrium (campaign L11): hire one of the recruits waiting. */
  | { type: 'hire'; index: number }
  /** Atrium (campaign L13): buy an Imago with Memoria. */
  | { type: 'buyImago'; imagoId: Id }
  /** Campaign L13: pick a talent for a client who reached its level. */
  | { type: 'chooseTalent'; characterId: Id; talentId: Id }
  | { type: 'enterNode'; nodeId: Id }
  | { type: 'combat'; action: CombatAction }
  /** After a combat ends: fold its outcome back into the run. */
  | { type: 'collect' }
  /** Campaign L20 (Speculator): leave the munus from any node, once, paid like Extract. */
  | { type: 'emergencyExtract' }
  /** Setup: put a card in a client's base kit at `index` (persists on the character). */
  | { type: 'configureDeck'; characterId: Id; index: number; /** null empties a loadout slot (Honores M3). */ cardId: Id | null }
  /** Setup: a ready-made kit for one build, from the cards the house owns (builds B9). */
  | { type: 'packKit'; characterId: Id; buildId: Id }
  /** Setup done: on to the map. */
  | { type: 'setOut' }
  /** Reward: take a card from a client's bundle in the current offer into their run deck. */
  | { type: 'takeCard'; characterId: Id; cardId: Id; mode: 'add' | 'replace'; replaceIndex?: number }
  /** Reward: leave the bundles not settled yet and close the current offer. */
  | { type: 'skipCard' }
  /** Event card: take the left or the right choice. */
  | { type: 'chooseEvent'; side: 'left' | 'right' }
  /** Refuge choice. Refine is closed in the Munus Zero; Extract ends the run with the loot. */
  | { type: 'latibulum'; choice: LatibulumChoice; characterId?: Id; cardIndex?: number }
  /** Leave a stub node. */
  | { type: 'continue' }
  /** Curio: test it with this client's tessera for the act, or walk past; `continue` leaves after the result. */
  | { type: 'tryCurio'; characterId: Id }
  | { type: 'leaveCurio' }
  /** Black Market: buy one line of stock. Ferrer: one service for one client. Both left with `leaveShop`. */
  | { type: 'buy'; index: number }
  | { type: 'ferrer'; service: FerrerService; characterId: Id }
  | { type: 'leaveShop' }
  /** Backpack (campaign L6): throw one item away (on the map, in a refuge, or with the backpack full). */
  | { type: 'dropItem'; itemId: Id }
  /** Backpack full: take the first found item now that there is room, or leave it. */
  | { type: 'takeItem' }
  | { type: 'leaveItem' }
  /** From the debrief back to the Domus (opens the Interlude). */
  | { type: 'closeRun' }
  /** Campaign L10: answer the first Domus event card of the Interlude. */
  | { type: 'chooseDomusEvent'; side: 'left' | 'right' }
  /** Campaign L10: the Fortuna token (once per Interlude): reroll a tessera, or move it by one. */
  | { type: 'fortuna'; tesseraId: Id; mode: 'reroll' | 'up' | 'down' }
  /** Campaign L10: burn denars or Mens to move a tessera by one. */
  | { type: 'burnTessera'; tesseraId: Id; pay: 'denars' | 'mens'; dir: 1 | -1 }
  /** Interlude: use a tessera on a location action; `characterId` for the house tessera, `prototypeIndex` for the Fabrica. */
  | { type: 'investOpus'; tesseraId: Id; opusId: Id; characterId?: Id }
  | { type: 'assignTessera'; tesseraId: Id; actionId: Id; characterId?: Id; prototypeIndex?: number; cardId?: Id; implantId?: Id; pegged?: boolean; scarId?: Id; fallenId?: Id }
  /** Honores M1 (H4): buy back RULES.payPrincipalStep of one creditor's principal, any time in an Interlude. */
  | { type: 'payPrincipal'; creditor: Faction }
  | { type: 'payKalends' }
  | { type: 'missKalends' }
  | { type: 'endInterlude' };

/** An ending and the road to it (Honores M1–M2, GDD §10.4). */
export interface EndingDef {
  id: Id;
  name: string;
  /** One line, ≤ 14 words. */
  text: string;
  /** Every one must hold. `secret` ones read "?" in the Paths panel until they do (H10). */
  requires: Array<{ label: string; when: Condition; secret?: boolean }>;
  /** Its last munus (kind `final`); absent = not built yet, the road cannot be taken. */
  finalMunus?: Id;
  /** Closing lines, won or lost, and one line per client (`{name}`) by how they came out. */
  epilogue?: { won: string[]; lost?: string[]; clients: Record<'alive' | 'scarred' | 'dead', string[]> };
}

/** A long scene (Honores M2): at most eight lines of 14 words, one to five choices. */
export interface SceneDef {
  id: Id;
  kicker: string;
  title: string;
  speaker: Id;
  speakerName: string;
  lines: string[];
  choices: SceneChoice[];
  /** Honores M6: shows once this many munera of the campaign are behind the house (1–11). Absent: opened by a rule (Comitia). */
  after?: number;
  conditions?: Condition[];
}

export interface SceneChoice {
  id: Id;
  /** ≤ 4 words. */
  label: string;
  /** What it means, ≤ 14 words (a road's line comes from its ending). */
  note?: string;
  effects: SceneEffect[];
  conditions?: Condition[];
}

export type SceneEffect =
  | EventEffect
  /** Comitia I: this patron buys every debt line. */
  | { op: 'sellDebt'; patron: Faction }
  /** Honores M6: this much off the largest debt line. */
  | { op: 'debtCut'; amount: number }
  /** Comitia III: the road to this ending. */
  | { op: 'path'; ending: Id };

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

/** Curio outcome (GDD §7.7, campaign L7). `tester*` hit the client who tried it. */
export interface CurioOutcome {
  text: string;
  testerHp?: number;
  testerStress?: number;
  partyStress?: number;
  alert?: number;
  denars?: number;
  components?: number;
  items?: Id[];
}

/** A Curio: one stat test with a client's tessera (d6 + stat; bands as in the Domus, §8.2). */
export interface CurioDef {
  id: Id;
  name: string;
  /** One or two short sentences shown before the choice. */
  text: string;
  stat: keyof Stats;
  /** Honores M11: runs on the Numinet; harder while the Eclipse lasts. */
  digital?: boolean;
  art?: string;
  complication: CurioOutcome;
  costly: CurioOutcome;
  success: CurioOutcome;
}

export interface CurioResult {
  characterId: Id;
  roll: number;
  stat: number;
  total: number;
  band: TesseraBand;
  text: string;
}
