/**
 * Core types for the AES ALIENUM combat engine.
 * Derived from GDD v0.1 §12.2–12.3, extended where the prototype needed more
 * (every extension is listed in docs/DECISIONS.md).
 *
 * Rules: everything in CombatState is plain serialisable data
 * (no classes, functions or cycles) so it can go through JSON.stringify.
 */

import type { EndingDef, SceneDef, MunusDef, RewardDef, EventCardDef, LocationDef, ClockDef, CurioDef, OpusDef } from './meta';

export type Id = string;
export type Tick = number;
export type ClassId = 'gladiator' | 'augur' | 'medicus' | 'faber' | 'mimus' | 'speculator';
/** `forge` (Faber) and `shadow` (Speculator) joined with the class builds (BUILDS-PLAN B0). */
export type Tag = 'blade' | 'net' | 'med' | 'crowd' | 'forge' | 'shadow';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'engram';
/** GDD §5.4 statuses. `empowered` is an extension for Pharmakon Overdose (+50% damage). */
export type StatusId =
  | 'marked'
  | 'bleed'
  | 'corrupt'
  | 'overclocked'
  | 'taunt'
  | 'weak'
  | 'exposed'
  | 'empowered'
  /** Honores M4: attack cards against this unit deal N back. */
  | 'riposte'
  /** Honores M4: a duellist fights only this client, and hits it harder. */
  | 'challenged';
export type Faction = 'cornelia' | 'claudia' | 'flavia' | 'curia' | 'legio' | 'collegia' | 'augurum' | 'cults' | 'vigiles';

export interface RngState {
  seed: number;
  cursor: number;
}

/** Who a card asks the player to pick. `none` = no choice (self-resolving selectors). */
export type CardTarget = 'self' | 'ally' | 'allyFlatlined' | 'enemy' | 'allEnemies' | 'allAllies' | 'none';

/**
 * Optional redirect of a single effect. Default `target` = the chosen target
 * (or the caster when the card targets `self`).
 */
export type EffectTo =
  | 'target'
  | 'self'
  | 'allEnemies'
  | 'allAllies'
  | 'otherAllies'
  | 'lowestHpAlly'
  | 'alliesExceptLowestHp'
  /** Builds B1: the client who acts next (never the caster); the enemies other than the target; the crew's constructs. */
  | 'nextAlly'
  | 'otherEnemies'
  | 'constructs'
  /** Builds B10: the other client of a Foedus. */
  | 'partner';

export type Effect = (
  | { op: 'damage'; amount: number; hits?: number; killBelowPct?: number; scar?: boolean; /** Builds B1: a growing amount, always capped. */ scale?: DamageScale }
  | { op: 'block'; amount: number }
  | { op: 'heal'; amount: number }
  | { op: 'delay'; ticks: number }
  | { op: 'accelerate'; ticks: number }
  | { op: 'interrupt' }
  | { op: 'status'; status: StatusId; stacks: number; duration?: Tick }
  | { op: 'removeStatuses'; statuses: StatusId[] }
  | { op: 'draw'; count: number }
  | { op: 'stress'; amount: number } // negative = relief
  | { op: 'loseHp'; amount: number }
  | { op: 'revive'; hpPct: number }
  | { op: 'install'; program: Id; duration: Tick }
  | { op: 'addGlitch'; glitch: Id; count: number }
  | { op: 'clearStatuses' }
  | { op: 'alert'; amount: number }
  /** Remove every Glitch card from the target's deck, hand and discard for this fight (Cooling Gel, §11.5). */
  | { op: 'purgeGlitches' }
  /** Campaign L16: new enemies join the fight (Brutus Kael's Call Gladiators). */
  | { op: 'summon'; enemyId: Id; count: number; hpPct?: number }
  /** Campaign L18 (Mimus): raise or lower the crowd's Clamor. */
  | { op: 'clamor'; amount: number }
  /** Campaign L19 (Faber): put a construct on the field, on the allies' side. */
  | { op: 'construct'; constructId: Id }
  /** Campaign L20 (Speculator): denars pocketed in the fight, carried into the run's loot. */
  | { op: 'loot'; denars: number }
  /** Honores M4: an enemy imposes a rule on the crew for N ticks (rules.json). */
  | { op: 'rule'; rule: Id; duration: Tick }
  /** Honores M4: every other enemy acts on the next tick. */
  | { op: 'muster' }
  /** Honores M4: the enemy challenges its target to a duel. */
  | { op: 'duel' }
  /** Honores M9: on a Flatlined client the Toll comes N ticks sooner; on anyone still up, plain damage. */
  | { op: 'collect'; ticks: Tick; amount: number }
  /** Honores M9: strips Block and shuts down the programs of the targets. */
  | { op: 'purify' }
  /** Honores M9: the enemy pockets denars of the run; they come back if it falls before it flees. */
  | { op: 'steal'; denars: number }
  /** Honores M9: the enemy leaves the fight with what it stole. */
  | { op: 'flee' }
  /** Honores M9: the last fallen enemy gets up again, once per enemy. */
  | { op: 'raise'; hpPct: number }
  /** Honores M9: an Engram Shade plays the card of the dead client it wears. */
  | { op: 'echo' }
  /** Builds B1: readies an ally's next card that fits; one Cue per client, the last one stands. */
  | { op: 'cue'; tag?: Tag; bonus: Effect[] }
  /** Builds B1: the caster takes a Stance (one at a time) for N ticks. */
  | { op: 'stance'; stance: Id; duration?: Tick }
  /** Builds B1: Bleed or Corrupt deals its damage now. `all` = everything left, `tick` = N ticks of it, `stack` = `per` damage a stack. */
  | { op: 'burst'; statuses: Array<'bleed' | 'corrupt'>; how: 'all' | 'tick' | 'stack'; times?: number; per?: number; max: number }
  /** Builds B1: copies this share of the target's stacks (rounded up) to the affected enemies. */
  | { op: 'spread'; status: 'bleed' | 'corrupt'; pct: number }
  /** Builds B1: the caster's Programs last longer and their turn-start effects run now on the whole crew. */
  | { op: 'choir'; ticks: Tick }
  /** Builds B1: the strongest construct (or all of them) acts now; its own schedule does not move. */
  | { op: 'fire'; all?: boolean; times?: number }
  /** Builds B1: takes the weakest construct (or all of them) apart; each may blast every enemy. */
  | { op: 'scrap'; all?: boolean; blast?: number }
) & { to?: EffectTo };

/** Builds B1: what a growing damage counts. `relieved` = Stress this card has taken off so far. */
export interface DamageScale {
  per: 'selfBlock' | 'relieved';
  mult: number;
  max: number;
}

/** Builds B1: a condition on public information, checked as the card is played. */
export type ComboCondition =
  | { is: 'targetStatus'; any: StatusId[] }
  /** The target was Delayed within the last RULES.delayDiminishWindow ticks. */
  | { is: 'targetDelayed' }
  | { is: 'targetHurt'; pct: number }
  | { is: 'selfHurt'; pct: number }
  | { is: 'clamor'; min: number }
  | { is: 'program' }
  | { is: 'heavyIntent' };

export interface ComboClause {
  when: ComboCondition;
  bonus: Effect[];
}

export interface SyncClause {
  tag: Tag;
  withinTicks: Tick;
  bonus: Effect[];
}

/** `ready` (builds B1): starts the fight in the opening hand. */
export type Keyword = 'ready' | 'retain' | 'exhaust' | 'overheat' | 'aoe';

export interface CardDef {
  id: Id;
  name: string;
  classId: ClassId | 'neutral';
  type: 'attack' | 'skill' | 'program' | 'implant' | 'reaction' | 'glitch';
  cost: number;
  /** Campaign L18 (Mimus): Clamor spent on top of the Tempo; unplayable below it. */
  clamorCost?: number;
  target: CardTarget;
  tags: Tag[];
  rarity: Rarity;
  effects: Effect[];
  sync?: SyncClause;
  /** Builds B1: a bonus when the condition holds. */
  combo?: ComboClause;
  /** Builds B1: denars pocketed in this fight that the card spends; unplayable below them. */
  lootCost?: number;
  /** Builds B1: what must be on the field to play the card at all. */
  needs?: { constructs?: number; clamor?: number };
  /** Builds B0: the builds of its class this card belongs to (none = neutral, two = a bridge). */
  builds?: Id[];
  /** Builds B3: the card that defines its build. */
  anchor?: boolean;
  /** Builds B10 (Foedus): the two classes it binds. Either may hold it; it needs the other on their feet. */
  pact?: [ClassId, ClassId];
  strain?: number;
  keywords: Keyword[];
  duration?: Tick;
  source: 'core' | 'loadout' | 'implant' | 'prototype' | 'engram' | 'system';
  implantId?: Id;
  /** Short rules text shown on the card (English, voice rules §3). */
  text: string;
  /** Art key resolved by the asset manifest; never a path. */
  art?: string;
  unplayable?: boolean;
  /** The `+` version (campaign L8): fields that change, with its own text. */
  upgrade?: CardUpgrade;
  /** Set on a generated `+` card: the id of the card it upgrades. */
  baseId?: Id;
}

/** What a card's `+` version changes (Refine, Fabrica Upgrade). Missing fields stay as the base card. */
export interface CardUpgrade {
  cost?: number;
  clamorCost?: number;
  strain?: number;
  effects?: Effect[];
  sync?: SyncClause;
  combo?: ComboClause;
  keywords?: Keyword[];
  duration?: Tick;
  text: string;
}

export type IntentTargetRule =
  | 'randomAlly'
  | 'lowestHpAlly'
  | 'highestStressAlly'
  /** Honores M4: the client who acts next; the most Marked one; the one in a duel with this enemy. */
  | 'nextAlly'
  | 'markedAlly'
  | 'duelAlly'
  /** Honores M9: the Flatlined client whose Toll is closest; with nobody down, the one with the lowest HP. */
  | 'fallenAlly'
  | 'allAllies'
  | 'self'
  | 'allEnemies';

export interface IntentDef {
  id: Id;
  name: string;
  kind: 'attack' | 'defend' | 'debuff' | 'summon' | 'special';
  target: IntentTargetRule;
  effects: Effect[];
  /** Ticks until the next intent after this one resolves (GDD §5.5). */
  delay: Tick;
  heavy?: boolean;
  /** Short English label for the intent badge, e.g. "Riot Baton 12". */
  label: string;
}

/** Campaign L19: an allied construct (Faber). No deck, no Stress, no Flatline: at 0 HP it is scrap. */
export interface ConstructDef {
  id: Id;
  name: string;
  hp: number;
  /** Acts every N ticks; absent = never acts (a decoy). */
  every?: Tick;
  effects?: Effect[];
  target?: 'weakestEnemy' | 'allEnemies' | 'lowestHpAlly';
  /** Applied to the construct itself when it lands (a decoy's Taunt). */
  onDeploy?: Effect[];
  /** One-line rules text (English). */
  text: string;
  art?: string;
}

export interface EnemyDef {
  id: Id;
  name: string;
  /** Short label for tight UI (timeline). */
  shortName?: string;
  /** Presentation + run layer: elite enemy (GDD §5.9 elite band). */
  elite?: boolean;
  faction: Faction | 'street' | 'numinet';
  hp: number;
  startBlock?: number;
  pattern: Id[];
  xp: number;
  lootTable: Id;
  art?: string;
  /** Campaign L16: a boss (the crowd votes on it, UI shows its bar). */
  boss?: boolean;
  /** What the caption says under a boss's name when it walks in (E6). */
  title?: string;
  /** Campaign L16: below this share of max HP the enemy switches to a new pattern, starting from its first intent. */
  phases?: Array<{ belowPct: number; pattern: Id[]; line?: string }>;
  /** Honores M14: while another enemy stands, hits on this one deal this much less (%). Bleed and Corrupt do not care. */
  ward?: number;
  /** Honores M14: once no other enemy stands, it takes this pattern at once. */
  alone?: { pattern: Id[]; line?: string };
  /** Honores M9: heals this much whenever a client Flatlines (Acolyte of Dis). */
  flatlineHeal?: number;
  /** Honores M9: wears one of the house's dead; this card is played when the house has none. */
  shadeCard?: Id;
  /** Honores M15: speaks with the house's dead, one card each, in turn; these fill in for the dead it does not have. */
  voiceCards?: Id[];
}

/** Honores M4: a rule an enemy imposes on the crew (Writ Server, Lucan's Standing Orders, Edicts). */
export interface FieldRuleDef {
  id: Id;
  name: string;
  text: string;
  /** Cards with this tag cost this much more Tempo. Below 0 they cost less, never under 1 (Honores M15). */
  tagCost?: { tag: Tag; amount: number };
  /** Honores M7 (Curfew): a client who ends a turn having spent more Tempo than this is Exposed. */
  curfew?: { tempo: number; exposedFor: number };
  /** Honores M7 (Silence): every new hand draws this many cards less. */
  drawLess?: number;
  /** Honores M13 (Law of Wounds): the crew's healing is worth this share. */
  healPct?: number;
  /** Honores M13 (the burning archive): whoever starts a turn, on either side, takes this much. Block stops it. */
  turnDamage?: number;
  /** Honores M11 (Eclipse): every program gives this much more Strain. */
  programStrain?: number;
}

/** A rule in force now: its def copied in, so the state stays self-contained. */
export interface FieldRule extends FieldRuleDef {
  /** The enemy that imposed it: the rule falls with it. */
  sourceId?: Id;
  expiresAt?: Tick;
}

/**
 * Builds B1: when something happens, a Stance or a Program answers. Once per ally turn unless
 * `always`; an answer never sets off another one.
 */
export interface TriggerDef {
  on: 'play' | 'delay' | 'interrupt' | 'spendClamor' | 'loot' | 'constructLost' | 'turnEnd' | 'struck' | 'heal';
  /** Whose deed counts: the owner's (default) or any ally's. */
  by?: 'owner' | 'crew';
  /** `play` only: the card's tag, an attack, a card aimed at an ally. */
  tag?: Tag;
  attack?: boolean;
  onAlly?: boolean;
  minClamor?: number;
  /** `turnEnd` only: the turn spent at most this much Tempo. */
  maxTempo?: number;
  always?: boolean;
  /** `play` only: added to the card itself, before it resolves. */
  bonus?: Effect[];
  /** Run after the deed on whoever it touched (`self` = the owner). */
  effects?: Effect[];
}

/** Builds B1: what a Stance or a Program does while it lasts. */
export interface AuraDef {
  triggers?: TriggerDef[];
  /** The owner keeps this share of its Block when a turn starts. */
  keepBlockPct?: number;
  /** This status stops fading on enemies. */
  freezes?: 'bleed' | 'corrupt';
  /** Once per turn: Stress the owner's card takes off becomes Block, up to this much per client. */
  reliefBlock?: number;
  /** Once per turn: a card of the owner gives another ally this much less Stress. */
  doseRelief?: number;
  /** Once per ally turn: Marked used by the crew is not spent. */
  sparesMark?: boolean;
  /** The owner's constructs go for a Marked enemy and hit this much harder. */
  constructAim?: number;
}

/** Builds B1: a Stance, one per client, for a few ticks. */
export interface StanceDef extends AuraDef {
  id: Id;
  name: string;
  text: string;
  /** Applied to the owner as the Stance is taken. */
  onTake?: Effect[];
}

export interface ProgramDef extends AuraDef {
  id: Id;
  name: string;
  /** Effects applied to each ally at the start of that ally's turn. */
  onAllyTurnStart?: Effect[];
  /** Damage reduction on the first enemy attack hit against each ally. */
  firstEnemyHitReduction?: number;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  hp: number;
  stats: { brawn: number; craft: number; voice: number; streets: number; resolve: number };
  tempo: number;
  numenSlots: number;
  /** +N ticks to every party Toll while this unit is up (Medicus: Triage Eye). */
  tollBonus?: number;
  /** Campaign L18 passive (Mimus, Stage Presence): every fight with this unit starts at this much more Clamor. */
  startClamor?: number;
  /** Campaign L19 passive (Faber, Field Rig): every fight with this unit starts with this construct deployed. */
  startConstruct?: Id;
  /** Campaign L20 passive (Speculator, Long Eye): the crew sees this many intents ahead while this unit is up. */
  sight?: number;
  /** Campaign L20 passive (Speculator, Light Fingers): node loot × (1 + this) while this client is alive in the run. */
  lootBonus?: number;
  /** Campaign L20: once per munus, this class can pull the crew out from any node, paid like Extract. */
  emergencyExtract?: boolean;
  /** Campaign L18 (D6): the class joins the recruits only once this profile flag is set. */
  unlockFlag?: string;
  starterDeck: Id[];
  art?: string;
}

export interface AfflictionDef {
  id: Id;
  name: string;
  kind: 'affliction' | 'virtue';
  text: string;
}

export interface Catalog {
  cards: Record<Id, CardDef>;
  intents: Record<Id, IntentDef>;
  enemies: Record<Id, EnemyDef>;
  /** Campaign L19: Faber constructs. */
  constructs: Record<Id, ConstructDef>;
  programs: Record<Id, ProgramDef>;
  /** Builds B1: Stances by id. */
  stances: Record<Id, StanceDef>;
  /** Honores M4: rules enemies can impose. */
  rules: Record<Id, FieldRuleDef>;
  classes: Record<string, ClassDef>;
  conditions: Record<Id, AfflictionDef>;
  scars: Id[];
  /** Encounters by id (single combats and run nodes). */
  encounters: Record<Id, EncounterDef>;
  /** Munera (run maps) by id. */
  munera: Record<Id, MunusDef>;
  /** Card offers by id. */
  rewards: Record<Id, RewardDef>;
  /** Event cards by id (GDD §9.3). */
  events: Record<Id, EventCardDef>;
  /** Domus locations by id (GDD §8.3). */
  locations: Record<Id, LocationDef>;
  /** World clocks by id (GDD §8.4). */
  clocks: Record<Id, ClockDef>;
  /** Interlude redesign I2: Opera by id. */
  opera: Record<Id, OpusDef>;
  /** Honores M1: the endings and their requirements (GDD §10.4). */
  endings: Record<Id, EndingDef>;
  /** Honores M2: long scenes and Comitia by id. */
  scenes: Record<Id, SceneDef>;
  /** Recruit traits (GDD §6.9, campaign L11): good or bad for recruit rolls, stat changes applied once on gain. */
  traits: Record<Id, { id: Id; name: string; text: string; polarity: 'good' | 'bad'; stats?: Partial<Record<'brawn' | 'craft' | 'voice' | 'streets' | 'resolve', number>> }>;
  /** Campaign L13: class talents (§6.3), same mod fields as implants. */
  talents: Record<Id, TalentDef>;
  /** Campaign L13: the Imagines (§8.6). `houses` (C100) = how many houses must have come before this one. */
  imagines: Record<Id, { id: Id; name: string; branch: 'gens' | 'arma' | 'mens'; cost: number; houses?: number; text: string }>;
  /** Campaign L13: last words of the fallen, by class. */
  lastWords: Record<string, string[]>;
  /** Campaign L12: the six implants of GDD §6.5. */
  implants: Record<Id, ImplantDef>;
  /** Campaign L11: names and hooks for Atrium recruits. */
  recruits: { names: string[]; hooks: Record<string, string[]> };
  /** Backpack items by id (GDD §7.5, §11.5; campaign L6). */
  items: Record<Id, ItemDef>;
  /** Curios by id (GDD §7.7; campaign L7). */
  curios: Record<Id, CurioDef>;
}

/** When a Votive acts (campaign L6): at munus start, at each fight's start, on the first attack of a fight. */
export type VotiveTrigger = 'munusStart' | 'combatStart' | 'firstAttack';

/** A backpack item (GDD §7.5, §11.5). Consumables are used in fights for Tempo; Votives act on their own. */
export interface ItemDef {
  id: Id;
  name: string;
  kind: 'consumable' | 'votive' | 'shard';
  text: string;
  art?: string;
  /** How many fit in one slot (consumables 3, shards 1; Votives take no slot). */
  stack: number;
  /** Shards: denars when the crew brings them home. */
  value?: number;
  /** Consumables: used in the acting ally's turn. */
  use?: { target: CardTarget; tempo: number; effects: Effect[] };
  /** Votives: what they do and when. Effects use the same ops as cards; `stress`/`heal` hit the whole crew at munusStart. */
  votive?: { trigger: VotiveTrigger; effects: Effect[]; alert?: number; invidia?: number };
}

/* ------------------------------------------------------------------ */
/* Encounter setup                                                    */
/* ------------------------------------------------------------------ */

export interface EncounterAlly {
  unitId: Id;
  classId: ClassId;
  slot: number;
  nextAt: Tick;
  hp?: number;
  stress?: number;
  level?: number;
  chromeLoad?: number;
  /** Card def ids; overrides the class starter deck. */
  deck?: Id[];
  /** Card def ids for the first hand (scripted openings). */
  openingHand?: Id[];
  /** Card def ids put on top of the draw pile, in this order (piloted fights); the rest is shuffled. */
  drawOrder?: Id[];
  /** Run layer: display name, max HP, scars and afflictions carried from the run. */
  name?: string;
  maxHp?: number;
  scars?: Id[];
  afflictions?: Id[];
  /** Run only: enter at most this share of max HP (Munus Zero node 5). */
  hpPct?: number;
  /** Cards stabilized with a Flaw (§8.3): +1 Strain when played. */
  flawed?: Id[];
  /** Campaign L11: the client's Resolve (traits included) instead of the class's. */
  resolve?: number;
  /** Campaign L11: traits that act in combat (Cold). */
  traits?: Id[];
  /** Campaign L12: implants fitted (their combat mods are read from the catalog). */
  implants?: Id[];
  /** Campaign L13: talents chosen (same mod fields as implants). */
  talents?: Id[];
  /** Campaign L13: Engram cards with the Echo flaw (a Glitch may follow when played). */
  echo?: Id[];
  /** C100: the deck is a full build (`fullBuild` in deck.ts); some Imagines ask for it. */
  fullBuild?: boolean;
}

export interface EncounterEnemy {
  unitId: Id;
  enemyId: Id;
  slot: number;
  nextAt: Tick;
  hp?: number;
  /** Index into the pattern of the first intent. */
  patternStart?: number;
  /** Pin the first intent's target (scenario replays). */
  firstTarget?: Id;
  /** Honores M9: the dead client an Engram Shade wears (set by the run layer from the Manes). */
  shade?: { name: string; cardId?: Id };
  /** Honores M15: the dead the Numen speaks with (set by the run layer from the Manes). */
  voices?: Array<{ name: string; cardId?: Id }>;
  /** Scripted first intent, outside the pattern; the pattern then starts at patternStart (Munus Zero node 5). */
  firstIntent?: Id;
}

export interface EncounterDef {
  id: Id;
  name: string;
  seed: number;
  allies: EncounterAlly[];
  enemies: EncounterEnemy[];
  background?: string;
  /** The first Scar of this fight is this one instead of a roll (Munus Zero node 5, plan §3.4). */
  scriptedScar?: Id;
  /** Run layer (L6): consumables carried in and Votives in effect. */
  items?: Array<{ itemId: Id; qty: number }>;
  votives?: Id[];
  /** Campaign L13: once-per-munus boons from the Imagines (Legate, Gladiator, Physician). */
  boons?: CombatBoons;
  /** Campaign L16: the crowd votes on this enemy every N ticks. */
  crowdVote?: { unitId: Id; every: number };
  /** Honores M7: this enemy proclaims a rule (Standing Order) at tick `first`, then every `every` ticks, in rotation. */
  standingOrders?: { unitId: Id; first: number; every: number; rules: Id[]; /** Honores M13 (the Senator): laws add up and never expire, until his heavy is interrupted. */ laws?: boolean };
  /** Honores M11: rules in force from the first tick to the last (the Eclipse); no enemy owns them. */
  rules?: Id[];
  /** Honores M0: enemy HP and damage multiplier (contracts replayed in a later Lustrum). Absent = 1. */
  enemyScale?: number;
}

/** Imago boons a fight starts with (GDD §8.6, campaign L13). */
export interface CombatBoons {
  /** Legate: +Tempo on every ally turn of this fight. */
  tempo?: number;
  /** Gladiator: the first Flatline of the munus gets this much more Toll (spent when used). */
  toll?: number;
  /** Physician: one Stabilize costs 0 (spent when used). */
  freeStabilize?: boolean;
  /** Devotio (§9.1, L14): the first Flatline of the munus is stabilized at once (spent when used). */
  devotio?: boolean;
  /** C100, every fight. Tribune: Block at the start. */
  startBlock?: number;
  /** Choragus (clients with a full build): extra damage on an attack that sets off a Combo, Sync or Cue. */
  comboDamage?: number;
  /** Pontifex (full build): Block for the client who sets one off. */
  comboBlock?: number;
  /** Primipilus (full build): extra damage on every hit of the client's cards. */
  hitDamage?: number;
}

/* ------------------------------------------------------------------ */
/* Combat state (§12.3)                                               */
/* ------------------------------------------------------------------ */

export interface Status {
  id: StatusId;
  stacks: number;
  expiresAt?: Tick;
}

export interface DeckState {
  draw: Id[];
  hand: Id[];
  discard: Id[];
  exhausted: Id[];
}

export interface CardInstance {
  id: Id;
  defId: Id;
  ownerId: Id;
}

export interface InstalledProgram {
  programId: Id;
  ownerId: Id;
  expiresAt: Tick;
  /** Allies already protected once (Janus Gate). */
  spentOn: Id[];
  /** Builds B1: the turn each once-per-turn part last answered in. */
  spent?: Record<string, number>;
}

/** Builds B1: the card an ally has been readied for. */
export interface CueState {
  tag?: Tag;
  bonus: Effect[];
  fromId: Id;
  cardId: Id;
}

export interface EnemyIntentState {
  intentId: Id;
  patternIndex: number;
  targetId?: Id;
}

export interface Unit {
  id: Id;
  side: 'ally' | 'enemy';
  defId: Id; // class id or enemy id
  name: string;
  slot: number;
  hp: number;
  maxHp: number;
  block: number;
  stress: number;
  statuses: Status[];
  nextAt: Tick;
  level: number;
  chromeLoad: number;
  resolveStat: number;
  dead?: boolean;
  flatline?: { tollAt: Tick };
  furor?: { turnsLeft: number };
  afflictions: Id[];
  virtues: Id[];
  /** Card defs that carry a Flaw (+1 Strain). */
  /** Campaign L13: Engram cards with the Echo flaw. */
  echo?: Id[];
  /** C100: this client fights with a full build. */
  fullBuild?: boolean;
  /** Campaign L13: talents with combat mods. */
  talents?: Id[];
  /** Campaign L13: cards played this fight, by base card id (for the Engram). */
  plays?: Record<Id, number>;
  /** Campaign L19: an allied construct; acts every `actsEvery` ticks on its own (absent = never). */
  construct?: boolean;
  /** Builds B1: who deployed it. */
  builtBy?: Id;
  actsEvery?: Tick;
  /** Campaign L12: implants fitted on this ally. */
  implants?: Id[];
  /** Campaign L11: traits that act in combat (Cold: 10% less Stress). */
  traits?: Id[];
  flawed?: Id[];
  scars: Id[];
  /** Resolve thresholds already crossed this combat. */
  resolveStepsCrossed: number;
  deck?: DeckState;
  /** Tempo committed to reactions since this unit's last turn. */
  reactionDebt: number;
  intent?: EnemyIntentState;
  /** Campaign L16: the pattern of the enemy's current phase (default: its def's), and which phase. */
  pattern?: Id[];
  phase?: number;
  /** Honores M14: its guards fell and it already fights alone. */
  alone?: boolean;
  lastDelayedAt?: Tick;
  /** Builds B1. */
  cue?: CueState;
  stance?: { id: Id; expiresAt?: Tick; spent?: Record<string, number> };
  /** Honores M4: the client this duellist has challenged. */
  duel?: Id;
  /** Honores M9: the card an Engram Shade plays, and whose it was. */
  shade?: { name?: string; cardId: Id };
  /** Honores M15: every voice of the Numen and which one speaks now (`shade` holds it). */
  voices?: Array<{ name?: string; cardId: Id }>;
  voice?: number;
  /** Honores M9: denars in this enemy's pocket; it left the fight with them; it already got up once. */
  stolen?: number;
  fled?: boolean;
  raised?: boolean;
  diedAt?: Tick;
  /** Scripted opening hand already in place: skip the next turn-start draw. */
  openingHandPending?: boolean;
}

export interface PlayRecord {
  unitId: Id;
  cardId: Id;
  tick: Tick;
  tags: Tag[];
}

export interface ActiveTurn {
  unitId: Id;
  tempoMax: number;
  tempoLeft: number;
  tempoSpent: number;
  /** Accelerate the active unit received during its own turn; applied at end of turn. */
  selfAccelerate: number;
  cardsPlayed: number;
}

export interface CombatState {
  version: 1;
  encounterId: Id;
  tick: Tick;
  units: Record<Id, Unit>;
  cards: Record<Id, CardInstance>;
  programs: InstalledProgram[];
  /** Honores M4: rules in force on the crew. Absent = none. */
  rules?: FieldRule[];
  active?: ActiveTurn;
  recentPlays: PlayRecord[];
  rng: RngState;
  alert: number;
  result?: 'victory' | 'defeat';
  /** Monotonic counter used for new card instance ids (glitches). */
  serial: number;
  /** Turn counter for logs/analytics. */
  turn: number;
  /** Scripted Scar not yet given (EncounterDef.scriptedScar). */
  /** Campaign L13: Imago boons still unspent in this fight. */
  boons?: CombatBoons;
  /** Clamor (campaign L15, D7): the crowd's favour this fight, 0–20. */
  clamor?: number;
  /** Campaign L20: denars pocketed during this fight (op loot), added to the run at collect. Below 0: a Bone Broker got away (Honores M9). */
  loot?: number;
  /** Campaign L16: the crowd votes on a boss every `every` ticks (GDD §11.4). */
  crowd?: { unitId: Id; every: number; nextAt: number };
  /** Honores M7: the Prefect's Standing Orders; `index` is the next one in the rotation. */
  orders?: { unitId: Id; every: number; nextAt: number; rules: Id[]; index: number; laws?: boolean };
  scriptedScar?: Id;
  /** Honores M0: enemy HP and damage multiplier. Absent = 1. */
  enemyScale?: number;
  /** Consumables carried in the backpack (campaign L6): used with `useItem`, handed back to the run after the fight. */
  items?: Array<{ itemId: Id; qty: number }>;
  /** Votives active in this fight (their combat triggers). */
  votives?: Id[];
  /** Allies that already made their first attack this fight (Votive firstAttack). */
  attacked?: Id[];
}

export type CombatAction =
  | { type: 'playCard'; cardId: Id; targetId?: Id }
  | { type: 'playReaction'; unitId: Id; cardId: Id; targetId?: Id }
  | { type: 'endTurn' }
  /** Use a consumable from the backpack in the acting ally's turn (campaign L6). */
  | { type: 'useItem'; itemId: Id; targetId?: Id }
  /** Resolve the next non-player timeline entry (enemy intent or Toll). Extension, see DECISIONS. */
  | { type: 'advance' };

export interface GameEvent {
  type: string;
  payload: Record<string, unknown>;
}

export interface ReduceResult {
  state: CombatState;
  events: GameEvent[];
}

/** An implant (GDD §6.5, campaign L12). Combat mods are fields the engine reads, not free effects. */
/** Combat mods shared by implants and talents (campaign L12–L13). */
export interface UnitMods {
  maxHp?: number;
  startBlock?: number;
  startAccelerate?: number;
  /** Extra damage on cards tagged blade. */
  bladeBonus?: number;
  /** Extra Numen slot, only for these classes. */
  numenSlots?: { amount: number; classes: ClassId[] };
  /** Strain multiplier on Program cards (rounded up). */
  programStrainMult?: number;
  /** Stress multiplier on consumables used by or on this unit. */
  itemStressMult?: number;
  /** Intents seen ahead for every enemy. */
  sight?: number;
  /** Campaign L18: Clamor at the start of every fight. */
  startClamor?: number;
  /** Honores M3 capstones: extra amount on the unit's own cards (never on items, Votives or constructs). */
  blockBonus?: number;
  reliefBonus?: number;
  delayBonus?: number;
  clamorBonus?: number;
  /** Builds B9: extra denars on the unit's loot cards, and less Stress on the Doses it gives. */
  lootBonus?: number;
  doseEase?: number;
  /** Extra Bleed and Corrupt put on enemies. */
  poisonBonus?: number;
  /** Block for every standing ally when the unit installs a Program. */
  programBlock?: number;
  /** Extra share of max HP when the unit revives an ally. */
  reviveBonusPct?: number;
  /** Constructs the unit deploys: extra max HP, and ticks off their cadence. */
  constructHp?: number;
  constructHaste?: number;
  /** Effects at the start of every fight, on itself or on every enemy. */
  fightStart?: Array<{ on: 'self' | 'enemies'; effect: Effect }>;
}

/** A class talent (GDD §6.3, campaign L13): chosen at level 2, 4 or 6 (capstone, Honores M3) among three of the same tier, one per build. */
export interface TalentDef extends UnitMods {
  id: Id;
  name: string;
  classId: ClassId;
  /** The build it serves (builds B9): each build has one talent per tier. */
  build: Id;
  level: 2 | 4 | 6;
  text: string;
  stats?: Partial<Record<'brawn' | 'craft' | 'voice' | 'streets' | 'resolve', number>>;
}

export interface ImplantDef extends UnitMods {
  id: Id;
  name: string;
  slot: 'eyes' | 'arms' | 'nerves' | 'skin' | 'legs' | 'organs';
  kind: 'ferro' | 'aurum';
  load: number;
  price: number;
  text: string;
  /** Implant cards added to every fight, outside the deck limit. */
  cards?: Id[];
  /** Dignitas once, when fitted (Aurum). */
  dignitas?: number;
}
