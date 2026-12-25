import { z } from 'zod';

const tag = z.enum(['blade', 'net', 'med', 'crowd', 'forge', 'shadow']);
const statusId = z.enum(['marked', 'bleed', 'corrupt', 'overclocked', 'taunt', 'weak', 'exposed', 'empowered', 'riposte', 'challenged']);
const effectTo = z
  .enum(['target', 'self', 'allEnemies', 'allAllies', 'otherAllies', 'lowestHpAlly', 'alliesExceptLowestHp', 'nextAlly', 'otherEnemies', 'constructs', 'partner'])
  .optional();

const effectBase = { to: effectTo };
const poison = z.enum(['bleed', 'corrupt']);
export const effectSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('damage'), amount: z.number().int().min(0), hits: z.number().int().min(1).optional(), scar: z.boolean().optional(), killBelowPct: z.number().min(0).max(100).optional(), scale: z.object({ per: z.enum(['selfBlock', 'relieved']), mult: z.number().positive(), max: z.number().int().min(1) }).optional(), ...effectBase }),
  z.object({ op: z.literal('block'), amount: z.number().int().min(0), ...effectBase }),
  z.object({ op: z.literal('heal'), amount: z.number().int().min(0), ...effectBase }),
  z.object({ op: z.literal('delay'), ticks: z.number().int().min(0), ...effectBase }),
  z.object({ op: z.literal('accelerate'), ticks: z.number().int().min(0), ...effectBase }),
  z.object({ op: z.literal('interrupt'), ...effectBase }),
  z.object({ op: z.literal('status'), status: statusId, stacks: z.number().int().min(1), duration: z.number().int().min(1).optional(), ...effectBase }),
  z.object({ op: z.literal('removeStatuses'), statuses: z.array(statusId).min(1), ...effectBase }),
  z.object({ op: z.literal('draw'), count: z.number().int().min(1), ...effectBase }),
  z.object({ op: z.literal('stress'), amount: z.number().int(), ...effectBase }),
  z.object({ op: z.literal('loseHp'), amount: z.number().int().min(0), ...effectBase }),
  z.object({ op: z.literal('revive'), hpPct: z.number().min(1).max(100), ...effectBase }),
  z.object({ op: z.literal('install'), program: z.string(), duration: z.number().int().min(1), ...effectBase }),
  z.object({ op: z.literal('addGlitch'), glitch: z.string(), count: z.number().int().min(1), ...effectBase }),
  z.object({ op: z.literal('clearStatuses'), ...effectBase }),
  z.object({ op: z.literal('alert'), amount: z.number().int(), ...effectBase }),
  z.object({ op: z.literal('purgeGlitches'), ...effectBase }),
  z.object({ op: z.literal('summon'), enemyId: z.string(), count: z.number().int().min(1), hpPct: z.number().int().min(1).max(100).optional(), ...effectBase }),
  z.object({ op: z.literal('clamor'), amount: z.number().int(), ...effectBase }),
  z.object({ op: z.literal('construct'), constructId: z.string(), ...effectBase }),
  z.object({ op: z.literal('loot'), denars: z.number().int().positive(), ...effectBase }),
  z.object({ op: z.literal('rule'), rule: z.string(), duration: z.number().int().min(1), ...effectBase }),
  z.object({ op: z.literal('muster'), ...effectBase }),
  z.object({ op: z.literal('duel'), ...effectBase }),
  z.object({ op: z.literal('collect'), ticks: z.number().int().min(1), amount: z.number().int().min(0), ...effectBase }),
  z.object({ op: z.literal('purify'), ...effectBase }),
  z.object({ op: z.literal('steal'), denars: z.number().int().positive(), ...effectBase }),
  z.object({ op: z.literal('flee'), ...effectBase }),
  z.object({ op: z.literal('raise'), hpPct: z.number().int().min(1).max(100), ...effectBase }),
  z.object({ op: z.literal('echo'), ...effectBase }),
  // Builds B1. A Cue's bonus is made of effects too, hence the getter.
  z.object({ op: z.literal('cue'), tag: tag.optional(), get bonus(): z.ZodArray<z.ZodType> { return z.array(z.lazy(() => effectSchema)).min(1); }, ...effectBase }),
  z.object({ op: z.literal('stance'), stance: z.string(), duration: z.number().int().min(1).optional(), ...effectBase }),
  z.object({ op: z.literal('burst'), statuses: z.array(poison).min(1), how: z.enum(['all', 'tick', 'stack']), times: z.number().int().min(1).optional(), per: z.number().int().min(1).optional(), max: z.number().int().min(1), ...effectBase }),
  z.object({ op: z.literal('spread'), status: poison, pct: z.number().int().min(1).max(100), ...effectBase }),
  z.object({ op: z.literal('choir'), ticks: z.number().int().min(1), ...effectBase }),
  z.object({ op: z.literal('fire'), all: z.boolean().optional(), times: z.number().int().min(1).optional(), ...effectBase }),
  z.object({ op: z.literal('scrap'), all: z.boolean().optional(), blast: z.number().int().min(1).optional(), ...effectBase }),
]);

const comboSchema = z.object({
  when: z.discriminatedUnion('is', [
    z.object({ is: z.literal('targetStatus'), any: z.array(statusId).min(1) }),
    z.object({ is: z.literal('targetDelayed') }),
    z.object({ is: z.literal('targetHurt'), pct: z.number().int().min(1).max(100) }),
    z.object({ is: z.literal('selfHurt'), pct: z.number().int().min(1).max(100) }),
    z.object({ is: z.literal('clamor'), min: z.number().int().min(1).max(20) }),
    z.object({ is: z.literal('program') }),
    z.object({ is: z.literal('heavyIntent') }),
  ]),
  bonus: z.array(effectSchema).min(1),
});
const keyword = z.enum(['ready', 'retain', 'exhaust', 'overheat', 'aoe']);

const classId = z.enum(['gladiator', 'augur', 'medicus', 'faber', 'mimus', 'speculator']);

export const cardSchema = z.object({
  id: z.string().regex(/^[a-z]+\.[a-z0-9-]+$/),
  name: z.string().min(1).max(24),
  classId: z.union([classId, z.literal('neutral')]),
  type: z.enum(['attack', 'skill', 'program', 'implant', 'reaction', 'glitch']),
  cost: z.number().int().min(0).max(4),
  clamorCost: z.number().int().min(1).max(20).optional(),
  target: z.enum(['self', 'ally', 'allyFlatlined', 'enemy', 'allEnemies', 'allAllies', 'none']),
  tags: z.array(tag),
  rarity: z.enum(['common', 'uncommon', 'rare', 'engram']),
  effects: z.array(effectSchema),
  sync: z.object({ tag, withinTicks: z.number().int().min(1), bonus: z.array(effectSchema) }).optional(),
  combo: comboSchema.optional(),
  lootCost: z.number().int().min(1).optional(),
  needs: z.object({ constructs: z.number().int().min(1).max(2).optional(), clamor: z.number().int().min(1).max(20).optional() }).optional(),
  builds: z.array(z.string()).max(2).optional(),
  anchor: z.boolean().optional(),
  pact: z.tuple([classId, classId]).optional(),
  strain: z.number().int().min(0).optional(),
  keywords: z.array(keyword),
  duration: z.number().int().min(1).optional(),
  source: z.enum(['core', 'loadout', 'implant', 'prototype', 'engram', 'system']),
  implantId: z.string().optional(),
  text: z.string().min(1).max(120),
  art: z.string().optional(),
  unplayable: z.boolean().optional(),
  upgrade: z
    .object({
      cost: z.number().int().min(0).max(4).optional(),
      clamorCost: z.number().int().min(1).max(20).optional(),
      strain: z.number().int().min(0).optional(),
      effects: z.array(effectSchema).optional(),
      sync: z.object({ tag, withinTicks: z.number().int().min(1), bonus: z.array(effectSchema) }).optional(),
      combo: comboSchema.optional(),
      keywords: z.array(keyword).optional(),
      duration: z.number().int().min(1).optional(),
      text: z.string().min(1).max(120),
    })
    .optional(),
});

export const intentSchema = z.object({
  id: z.string(),
  name: z.string(),
  label: z.string().max(28),
  kind: z.enum(['attack', 'defend', 'debuff', 'summon', 'special']),
  target: z.enum(['randomAlly', 'lowestHpAlly', 'highestStressAlly', 'nextAlly', 'markedAlly', 'duelAlly', 'fallenAlly', 'allAllies', 'self', 'allEnemies']),
  effects: z.array(effectSchema),
  delay: z.number().int().min(1),
  heavy: z.boolean().optional(),
});

/* Constructs (campaign L19, Faber) */
export const constructSchema = z.object({
  id: z.string().regex(/^[a-z]+\.[a-z0-9-]+$/),
  name: z.string().min(1).max(24),
  hp: z.number().int().min(1),
  every: z.number().int().min(1).optional(),
  effects: z.array(effectSchema).optional(),
  target: z.enum(['weakestEnemy', 'allEnemies', 'lowestHpAlly']).optional(),
  onDeploy: z.array(effectSchema).optional(),
  text: z.string().min(1).max(80),
  art: z.string().optional(),
});

export const enemySchema = z.object({
  id: z.string(),
  name: z.string(),
  shortName: z.string().max(12).optional(),
  elite: z.boolean().optional(),
  faction: z.enum(['cornelia', 'claudia', 'flavia', 'curia', 'legio', 'collegia', 'augurum', 'cults', 'vigiles', 'street', 'numinet']),
  hp: z.number().int().min(1),
  startBlock: z.number().int().min(0).optional(),
  pattern: z.array(z.string()).min(1),
  xp: z.number().int().min(0),
  lootTable: z.string(),
  art: z.string().optional(),
  boss: z.boolean().optional(),
  title: z.string().max(40).optional(),
  phases: z.array(z.object({ belowPct: z.number().int().min(1).max(99), pattern: z.array(z.string()).min(1), line: z.string().optional() })).optional(),
  ward: z.number().int().min(1).max(90).optional(),
  alone: z.object({ pattern: z.array(z.string()).min(1), line: z.string().optional() }).optional(),
  flatlineHeal: z.number().int().min(1).optional(),
  shadeCard: z.string().optional(),
  voiceCards: z.array(z.string()).min(1).optional(),
});

/** Honores M4: rules an enemy imposes on the crew. */
export const fieldRuleSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1).max(24),
  text: z.string().min(1).max(80),
  tagCost: z.object({ tag, amount: z.number().int().min(-1).max(3).refine((n) => n !== 0) }).optional(),
  curfew: z.object({ tempo: z.number().int().min(1), exposedFor: z.number().int().min(1) }).optional(),
  drawLess: z.number().int().min(1).max(3).optional(),
  healPct: z.number().int().min(1).max(99).optional(),
  turnDamage: z.number().int().min(1).max(10).optional(),
  programStrain: z.number().int().min(1).max(5).optional(),
});

const auraFields = {
  triggers: z
    .array(
      z.strictObject({
        on: z.enum(['play', 'delay', 'interrupt', 'spendClamor', 'loot', 'constructLost', 'turnEnd', 'struck', 'heal']),
        by: z.enum(['owner', 'crew']).optional(),
        tag: tag.optional(),
        attack: z.boolean().optional(),
        onAlly: z.boolean().optional(),
        minClamor: z.number().int().min(1).optional(),
        maxTempo: z.number().int().min(0).optional(),
        always: z.boolean().optional(),
        bonus: z.array(effectSchema).optional(),
        effects: z.array(effectSchema).optional(),
      }),
    )
    .optional(),
  keepBlockPct: z.number().int().min(1).max(100).optional(),
  freezes: poison.optional(),
  reliefBlock: z.number().int().min(1).optional(),
  doseRelief: z.number().int().min(1).optional(),
  sparesMark: z.boolean().optional(),
  constructAim: z.number().int().min(0).optional(),
};

/** Builds B1: Stances. */
export const stanceSchema = z.strictObject({
  id: z.string(),
  name: z.string().min(1).max(24),
  text: z.string().min(1).max(120),
  onTake: z.array(effectSchema).optional(),
  ...auraFields,
});

export const programSchema = z.object({
  ...auraFields,
  id: z.string(),
  name: z.string(),
  onAllyTurnStart: z.array(effectSchema).optional(),
  firstEnemyHitReduction: z.number().int().min(1).optional(),
});

export const classSchema = z.object({
  id: classId,
  name: z.string(),
  hp: z.number().int().min(1),
  tempo: z.number().int().min(1),
  numenSlots: z.number().int().min(0),
  tollBonus: z.number().int().min(0).optional(),
  startClamor: z.number().int().min(0).max(20).optional(),
  startConstruct: z.string().optional(),
  sight: z.number().int().min(0).max(3).optional(),
  lootBonus: z.number().min(0).max(1).optional(),
  emergencyExtract: z.boolean().optional(),
  unlockFlag: z.string().optional(),
  stats: z.object({ brawn: z.number(), craft: z.number(), voice: z.number(), streets: z.number(), resolve: z.number() }),
  starterDeck: z.array(z.string()).min(4).max(20),
  art: z.string().optional(),
});

export const conditionSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['affliction', 'virtue']),
  text: z.string(),
});

export const encounterSchema = z.object({
  id: z.string(),
  name: z.string(),
  seed: z.number().int(),
  background: z.string().optional(),
  scriptedScar: z.string().optional(),
  crowdVote: z.object({ unitId: z.string(), every: z.number().int().min(4) }).optional(),
  rules: z.array(z.string()).optional(),
  standingOrders: z.object({ unitId: z.string(), first: z.number().int().min(1), every: z.number().int().min(4), rules: z.array(z.string()).min(1), laws: z.boolean().optional() }).optional(),
  allies: z
    .array(
      z.object({
        unitId: z.string(),
        classId,
        slot: z.number().int().min(1),
        nextAt: z.number().int().min(0),
        hp: z.number().int().optional(),
        stress: z.number().int().optional(),
        level: z.number().int().optional(),
        chromeLoad: z.number().int().optional(),
        deck: z.array(z.string()).optional(),
        openingHand: z.array(z.string()).optional(),
        drawOrder: z.array(z.string()).optional(),
        name: z.string().optional(),
        maxHp: z.number().int().min(1).optional(),
        scars: z.array(z.string()).optional(),
        talents: z.array(z.string()).optional(),
        afflictions: z.array(z.string()).optional(),
        hpPct: z.number().int().min(1).max(100).optional(),
      }),
    )
    .min(1)
    .max(3),
  enemies: z
    .array(
      z.object({
        unitId: z.string(),
        enemyId: z.string(),
        slot: z.number().int().min(1),
        nextAt: z.number().int().min(0),
        hp: z.number().int().optional(),
        patternStart: z.number().int().optional(),
        firstTarget: z.string().optional(),
        firstIntent: z.string().optional(),
      }),
    )
    .min(1)
    .max(4),
});

/* ---------- Meta game (Munus Zero plan, S0) ---------- */

const faction = z.enum(['cornelia', 'claudia', 'flavia', 'curia', 'legio', 'collegia', 'augurum', 'cults', 'vigiles']);

export const characterSeedSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1).max(24),
  classId,
  origin: z.enum(['nexus', 'auctoratus', 'vet', 'starter']),
  traits: z.array(z.string()).optional(),
  hook: z.string().max(80).optional(),
});

export const newGameSchema = z.object({
  gauges: z.object({
    denars: z.number().int().min(0),
    fides: z.number().int().min(0).max(100),
    mens: z.number().int().min(0).max(100),
    dignitas: z.number().int().min(-100).max(100),
    invidia: z.number().int().min(0).max(100),
  }),
  debt: z.array(z.object({ creditor: faction, principal: z.number().int().min(0), rate: z.number().min(0).max(1) })).min(1),
});

const nodeType = z.enum(['combat', 'elite', 'event', 'curio', 'market', 'ferrer', 'latibulum', 'target']);

/** Late-bound: the condition schema is declared with the event cards below. */
const eventConditionSchemaRef = () => z.lazy(() => eventConditionSchema);

export const munusSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['raid', 'retrieval', 'dataRun', 'spectacle', 'culling', 'tutorial', 'boss', 'final']),
  patrons: z.array(faction).min(1).optional(),
  districts: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).min(1).optional(),
  lustra: z.array(z.union([z.literal(1), z.literal(2), z.literal(3)])).optional(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  conditions: z.array(eventConditionSchemaRef()).optional(),
  fee: z.tuple([z.number().int().min(0), z.number().int().min(0)]).refine(([a, b]) => a <= b, 'fee: min ≤ max').optional(),
  risk: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  pitch: z.string().refine((t) => t.trim().split(/\s+/).length <= 14, 'pitch: at most 14 words').optional(),
  /** Authored maps only; generated munera leave it empty. */
  start: z.string().default(''),
  generate: z
    .object({
      acts: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      cols: z.number().int().min(1).max(6),
      lanes: z.tuple([z.number().int().min(1).max(3), z.number().int().min(1).max(3)]).refine(([a, b]) => a <= b, 'lanes: min ≤ max'),
      weights: z.partialRecord(nodeType, z.number().min(0)).optional(),
      pools: z
        .array(z.object({ act: z.union([z.literal(1), z.literal(2), z.literal(3)]), encounters: z.array(z.string()).min(1), elites: z.array(z.string()) }))
        .min(1),
      events: z.array(z.string()),
      curios: z.array(z.string()).optional(),
      rewards: z.array(z.string()),
      target: z.object({ encounter: z.string(), reward: z.string().optional(), label: z.string().max(24).optional() }),
      loot: z.object({
        combat: z.object({ denars: z.number().int().min(0), components: z.number().int().min(0) }),
        elite: z.object({ denars: z.number().int().min(0), components: z.number().int().min(0) }),
        target: z.object({ denars: z.number().int().min(0), components: z.number().int().min(0) }),
      }),
    })
    .optional(),
  party: z.array(z.string()),
  contract: z.object({ denars: z.number().int().min(0), xp: z.number().int().min(0) }),
  background: z.string().optional(),
  deckPreset: z.record(z.string(), z.array(z.object({ replace: z.string(), with: z.string() }))).optional(),
  standIns: z
    .array(z.object({ id: z.string(), classId, name: z.string(), hook: z.string().optional() }))
    .optional(),
  nodes: z
    .array(
      z.object({
        id: z.string(),
        act: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        col: z.number().int().min(0),
        lane: z.number().int().min(0),
        type: nodeType,
        next: z.array(z.string()),
        seed: z.number().int(),
        encounter: z.string().optional(),
        event: z.string().optional(),
        reward: z.string().optional(),
        sealed: z.boolean().optional(),
        label: z.string().max(24).optional(),
        loot: z.object({ denars: z.number().int().min(0), components: z.number().int().min(0) }).optional(),
      }),
    )
    .default([]),
});

/* Event cards (GDD §9.3, §12.6) */
const wordsMax = (n: number) => (t: string) => t.trim().split(/\s+/).length <= n;

export const eventConditionSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.object({ op: z.enum(['gte', 'lte', 'eq']), path: z.string().min(1), value: z.union([z.number(), z.boolean()]) }),
    z.object({ op: z.literal('flag'), key: z.string().min(1), value: z.union([z.boolean(), z.number()]).optional() }),
    z.object({ op: z.enum(['all', 'any']), conds: z.array(eventConditionSchema).min(1) }),
  ]),
);

export const eventEffectSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('gauge'), gauge: z.enum(['denars', 'fides', 'mens', 'dignitas', 'invidia']), delta: z.number().int() }),
  z.object({ op: z.literal('denars'), amount: z.number().int() }),
  z.object({ op: z.literal('flag'), key: z.string().min(1), value: z.union([z.boolean(), z.number()]) }),
  z.object({ op: z.literal('stress'), target: z.enum(['party', 'random']), amount: z.number().int() }),
  z.object({ op: z.literal('hp'), target: z.enum(['party', 'random']), amount: z.number().int() }),
  z.object({ op: z.literal('alert'), delta: z.number().int() }),
  z.object({ op: z.literal('debt'), creditor: faction, delta: z.number().int() }),
  z.object({ op: z.literal('alliance'), faction, delta: z.number().int() }),
  z.object({
    op: z.literal('recruit'),
    classId: z.enum(['gladiator', 'augur', 'medicus', 'faber', 'mimus', 'speculator']),
    name: z.string().min(1).max(32),
    level: z.number().int().min(1).max(6).optional(),
    trait: z.string().optional(),
    origin: z.enum(['nexus', 'auctoratus', 'vet', 'starter']).optional(),
  }),
  z.object({ op: z.literal('clock'), clock: z.string(), delta: z.number().int() }),
  z.object({ op: z.literal('item'), itemId: z.string() }),
  z.object({ op: z.literal('trait'), trait: z.string() }),
  z.object({ op: z.literal('scar'), scar: z.string() }),
]);

const eventChoiceSchema = z.object({
  label: z.string().min(1).refine(wordsMax(4), 'choice label: at most 4 words'),
  effects: z.array(eventEffectSchema),
});

export const eventCardSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  category: z.enum(['domestic', 'political', 'street', 'numinet', 'personal', 'crisis']),
  speaker: z.string().regex(/^[a-z][a-z0-9-]*$/),
  speakerName: z.string().min(1).max(32),
  speakerRole: z.string().max(24).optional(),
  text: z.string().min(1).refine(wordsMax(25), 'event text: at most 25 words'),
  left: eventChoiceSchema,
  right: eventChoiceSchema,
  conditions: z.array(eventConditionSchema),
  weight: z.number().min(0),
  once: z.boolean().optional(),
  scope: z.enum(['run', 'domus', 'scene']).optional(),
  due: z.boolean().optional(),
});

const spokenLine = z.string().min(1).refine(wordsMax(14), 'dialogue: at most 14 words');

/** Endings (GDD §10.4; Honores M1). */
export const endingSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1).max(24),
  text: z.string().refine(wordsMax(14), 'ending text: at most 14 words'),
  requires: z.array(z.object({ label: z.string().min(1).max(40), when: eventConditionSchema, secret: z.boolean().optional() })),
  finalMunus: z.string().optional(),
  epilogue: z
    .object({
      won: z.array(spokenLine).min(1).max(8),
      lost: z.array(spokenLine).min(1).max(8).optional(),
      clients: z.object({ alive: z.array(spokenLine).min(1), scarred: z.array(spokenLine).min(1), dead: z.array(spokenLine).min(1) }),
    })
    .optional(),
});

/** Long scenes and Comitia (Honores M2). */
export const sceneSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  kicker: z.string().max(48),
  title: z.string().max(48),
  speaker: z.string(),
  speakerName: z.string(),
  lines: z.array(spokenLine).min(1).max(8),
  after: z.number().int().min(1).max(11).optional(),
  conditions: z.array(eventConditionSchema).optional(),
  choices: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().refine(wordsMax(4), 'choice label: at most 4 words'),
        note: spokenLine.optional(),
        effects: z.array(z.union([eventEffectSchema, z.object({ op: z.literal('sellDebt'), patron: faction }), z.object({ op: z.literal('debtCut'), amount: z.number().int().positive() }), z.object({ op: z.literal('path'), ending: z.string() })])),
        conditions: z.array(eventConditionSchema).optional(),
      }),
    )
    .min(1)
    .max(5),
});

/* Domus locations (GDD §8.3) */
const interludeEffectSchema = z.union([
  eventEffectSchema,
  z.object({ op: z.literal('stabilize'), flaw: z.boolean().optional() }),
  z.object({ op: z.literal('upgradeCard') }),
  z.object({ op: z.literal('components'), delta: z.number().int() }),
  z.object({ op: z.literal('rate'), delta: z.number().min(-0.1).max(0.1) }),
  z.object({ op: z.literal('deferKalends') }),
  z.object({ op: z.literal('recruits'), count: z.number().int().min(1).max(3), discount: z.number().min(0).max(0.5).optional() }),
  z.object({ op: z.literal('scene') }),
  z.object({ op: z.literal('fitImplant') }),
  z.object({ op: z.literal('removeImplant') }),
  z.object({ op: z.literal('treatScar') }),
  z.object({ op: z.literal('clientScar') }),
  z.object({ op: z.literal('clientStress'), delta: z.number().int() }),
  z.object({ op: z.literal('memoria'), delta: z.number().int() }),
  z.object({ op: z.literal('clientTrait'), trait: z.string() }),
  z.object({ op: z.literal('collectRare') }),
  z.object({ op: z.literal('unpeg') }),
  z.object({ op: z.literal('raiseDead') }),
]);

const locationViewSchema = z.object({
  pin: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
  tagline: z.string().max(60),
  art: z.string(),
  fallback: z.string().optional(),
  host: z.object({ id: z.string(), name: z.string(), portrait: z.string(), line: z.string().refine(wordsMax(14), 'host line: at most 14 words') }).optional(),
});

export const locationSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string(),
  lustrum: z.number().int().min(1).max(3).optional(),
  view: locationViewSchema.optional(),
  actions: z.array(
    z.object({
      id: z.string(),
      name: z.string().refine(wordsMax(4), 'action name: at most 4 words'),
      text: z.string().max(90),
      stat: z.enum(['brawn', 'craft', 'voice', 'streets', 'resolve']).optional(),
      cost: z.object({ components: z.number().int().min(0).optional(), denars: z.number().int().min(0).optional() }).optional(),
      target: z.enum(['prototype', 'card', 'implant', 'fitted', 'scar', 'fallen']).optional(),
      closed: z.string().optional(),
      bandText: z.object({ complication: z.string().max(48), costly: z.string().max(48), success: z.string().max(48), exceptional: z.string().max(48) }).optional(),
      outcomes: z
        .object({
          complication: z.array(interludeEffectSchema),
          costly: z.array(interludeEffectSchema),
          success: z.array(interludeEffectSchema),
          exceptional: z.array(interludeEffectSchema),
        })
        .optional(),
    }),
  ),
});

/* World clocks (GDD §8.4; campaign plan §3.6) */
export const clockSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1).max(32),
  segments: z.union([z.literal(4), z.literal(6), z.literal(8)]),
  kind: z.enum(['story', 'threat']),
  lustrum: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  text: z.string().refine((t) => t.split(/\s+/).length <= 14, 'clock text: at most 14 words'),
});

/** Backpack items (GDD §7.5, §11.5; campaign L6). */
export const itemSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(24),
  kind: z.enum(['consumable', 'votive', 'shard']),
  text: z.string().min(1).max(90),
  art: z.string().optional(),
  stack: z.number().int().min(0).max(10),
  value: z.number().int().min(0).optional(),
  use: z
    .object({ target: z.enum(['self', 'ally', 'allyFlatlined', 'enemy', 'allEnemies', 'allAllies', 'none']), tempo: z.number().int().min(0).max(3), effects: z.array(effectSchema).min(1) })
    .optional(),
  votive: z
    .object({ trigger: z.enum(['munusStart', 'combatStart', 'firstAttack']), effects: z.array(effectSchema), alert: z.number().int().optional(), invidia: z.number().int().optional() })
    .optional(),
});

const curioOutcome = z.object({
  text: z.string().min(1).max(90),
  testerHp: z.number().int().optional(),
  testerStress: z.number().int().optional(),
  partyStress: z.number().int().optional(),
  alert: z.number().int().optional(),
  denars: z.number().int().optional(),
  components: z.number().int().min(0).optional(),
  items: z.array(z.string()).optional(),
});

/** Curios (GDD §7.7; campaign L7). */
export const curioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(28),
  text: z.string().min(1).max(90),
  stat: z.enum(['brawn', 'craft', 'voice', 'streets', 'resolve']),
  digital: z.boolean().optional(),
  art: z.string().optional(),
  complication: curioOutcome,
  costly: curioOutcome,
  success: curioOutcome,
});

/* Implants (GDD §6.5, campaign L12) */
const unitMods = {
  maxHp: z.number().int().optional(),
  startBlock: z.number().int().optional(),
  startAccelerate: z.number().int().optional(),
  bladeBonus: z.number().int().optional(),
  numenSlots: z.object({ amount: z.number().int().min(1), classes: z.array(classId) }).optional(),
  programStrainMult: z.number().positive().optional(),
  itemStressMult: z.number().min(0).optional(),
  sight: z.number().int().optional(),
  startClamor: z.number().int().min(0).optional(),
  blockBonus: z.number().int().min(1).optional(),
  reliefBonus: z.number().int().min(1).optional(),
  delayBonus: z.number().int().min(1).optional(),
  clamorBonus: z.number().int().min(1).optional(),
  lootBonus: z.number().int().min(1).optional(),
  doseEase: z.number().int().min(1).optional(),
  poisonBonus: z.number().int().min(1).optional(),
  programBlock: z.number().int().min(1).optional(),
  reviveBonusPct: z.number().int().min(1).max(100).optional(),
  constructHp: z.number().int().min(1).optional(),
  constructHaste: z.number().int().min(1).optional(),
  fightStart: z.array(z.object({ on: z.enum(['self', 'enemies']), effect: effectSchema })).min(1).optional(),
};

/* Talents (GDD §6.3, campaign L13) */
export const talentSchema = z.object({
  id: z.string().regex(/^[a-z]+\.[a-z0-9-]+$/),
  name: z.string().min(1).max(24),
  classId,
  build: z.string(),
  level: z.union([z.literal(2), z.literal(4), z.literal(6)]),
  text: z.string().min(1),
  stats: z.partialRecord(z.enum(['brawn', 'craft', 'voice', 'streets', 'resolve']), z.number().int()).optional(),
  ...unitMods,
});

export const imagoSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1).max(24),
  branch: z.enum(['gens', 'arma', 'mens']),
  cost: z.number().int().min(1),
  /** C100: houses that must have come before this one. */
  houses: z.number().int().min(1).optional(),
  text: z.string().min(1).max(64),
});

export const implantSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1).max(24),
  slot: z.enum(['eyes', 'arms', 'nerves', 'skin', 'legs', 'organs']),
  kind: z.enum(['ferro', 'aurum']),
  load: z.number().int().min(1).max(5),
  price: z.number().int().min(0),
  text: z.string().min(1),
  cards: z.array(z.string()).optional(),
  dignitas: z.number().int().optional(),
  maxHp: z.number().int().optional(),
  startBlock: z.number().int().optional(),
  startAccelerate: z.number().int().optional(),
  bladeBonus: z.number().int().optional(),
  numenSlots: z.object({ amount: z.number().int().min(1), classes: z.array(classId) }).optional(),
  programStrainMult: z.number().positive().optional(),
  itemStressMult: z.number().min(0).optional(),
  sight: z.number().int().optional(),
});

/* Interlude redesign I2: Opera, multi-success actions (docs/INTERLUDE-REDESIGN.md §3) */
const bandTextSchema = z.object({ complication: z.string().max(48), costly: z.string().max(48), success: z.string().max(48), exceptional: z.string().max(48) });
export const opusSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().refine(wordsMax(4), 'opus name: at most 4 words'),
  place: z.string(),
  stat: z.enum(['brawn', 'craft', 'voice', 'streets', 'resolve']),
  text: z.string().max(110),
  segments: z.number().int().min(3).max(8),
  deadline: z.number().int().min(1).max(4).optional(),
  rival: z.object({ name: z.string(), segments: z.number().int().min(2).max(8), perInterlude: z.number().int().min(1).max(3) }).optional(),
  clock: z.string().optional(),
  oncePerInterlude: z.boolean().optional(),
  conditions: z.array(eventConditionSchema),
  requires: z.object({ opus: z.string(), progress: z.number().int().min(1) }).optional(),
  munusPatron: faction.optional(),
  excludes: z.array(z.string()).optional(),
  lapses: z.boolean().optional(),
  cost: z.object({ complication: z.array(interludeEffectSchema), costly: z.array(interludeEffectSchema) }),
  success: z.array(interludeEffectSchema),
  failure: z.array(interludeEffectSchema),
  thenCard: z.object({ success: z.string().optional(), failure: z.string().optional() }).optional(),
  bandText: bandTextSchema,
  successText: z.string().max(90),
  failureText: z.string().max(90).optional(),
});
