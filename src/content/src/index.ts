import type { Catalog, ClockDef, EndingDef, SceneDef, OpusDef, CurioDef, ImplantDef, TalentDef, EncounterDef, ItemDef, EventCardDef, LocationDef, MunusDef, NewGameDef } from '@aes/engine';
import { z } from 'zod';
import augurCards from './data/cards/augur.json';
import gladiatorCards from './data/cards/gladiator.json';
import medicusCards from './data/cards/medicus.json';
import mimusCards from './data/cards/mimus.json';
import faberCards from './data/cards/faber.json';
import speculatorCards from './data/cards/speculator.json';
import foedusCards from './data/cards/foedus.json';
import constructsData from './data/constructs.json';
import systemCards from './data/cards/system.json';
import implantCards from './data/cards/implant.json';
import implantsData from './data/implants.json';
import talentsData from './data/talents.json';
import imaginesData from './data/imagines.json';
import lastWordsData from './data/last-words.json';
import classes from './data/classes.json';
import conditions from './data/conditions.json';
import enemies from './data/enemies.json';
import suburaCrowd from './data/encounters/subura-crowd.json';
import suburaOpening from './data/encounters/subura-opening.json';
import vigilesOptio from './data/encounters/vigiles-optio.json';
import mzCutter from './data/encounters/mz-cutter.json';
import mzFlatline from './data/encounters/mz-flatline.json';
import lustrum2Encounters from './data/encounters/lustrum-2.json';
import lustrum3Encounters from './data/encounters/lustrum-3.json';
import fieldRules from './data/rules.json';
import mzTarget from './data/encounters/mz-target.json';
import lustrum1Encounters from './data/encounters/lustrum-1.json';
import munusZero from './data/munera/munus-zero.json';
import streetJob from './data/munera/street-job.json';
import ostiaRetrieval from './data/munera/ostia-retrieval.json';
import suburaCulling from './data/munera/subura-culling.json';
import ostiaDataRun from './data/munera/ostia-data-run.json';
import suburaSpectacle from './data/munera/subura-spectacle.json';
import ludusGate from './data/munera/ludus-gate.json';
import theLudus from './data/munera/the-ludus.json';
import thePrefecture from './data/munera/the-prefecture.json';
import bossEncounters from './data/encounters/bosses.json';
import itemsData from './data/items.json';
import curiosData from './data/curios.json';
import rewards from './data/rewards.json';
import runEvents from './data/events/run.json';
import domusEvents from './data/events/domus.json';
import traits from './data/traits.json';
import scenes from './data/events/scenes.json';
import recruitsData from './data/recruits.json';
import locationsData from './data/domus/locations.json';
import clocksData from './data/domus/clocks.json';
import operaData from './data/domus/opera.json';
import longScenes from './data/domus/scenes.json';
import lastGate from './data/munera/last-gate.json';
import consulSeat from './data/munera/consul-seat.json';
import burningLedgers from './data/munera/burning-ledgers.json';
import purpleNight from './data/munera/purple-night.json';
import theDive from './data/munera/the-dive.json';
import endingsData from './data/endings.json';
import campusRaid from './data/munera/campus-raid.json';
import campusSpectacle from './data/munera/campus-spectacle.json';
import hillsRetrieval from './data/munera/hills-retrieval.json';
import hillsDataRun from './data/munera/hills-data-run.json';
import hillsCulling from './data/munera/hills-culling.json';
import hillsSpectacle from './data/munera/hills-spectacle.json';
import hillsRaid from './data/munera/hills-raid.json';
import catacombRetrieval from './data/munera/catacomb-retrieval.json';
import tiberCulling from './data/munera/tiber-culling.json';
import tiberDataRun from './data/munera/tiber-data-run.json';
import laresData from './data/munera/lares.json';
import tutorialData from './data/munera/tutorial.json';
import intents from './data/intents.json';
import programs from './data/programs.json';
import stances from './data/stances.json';
import buildsData from './data/builds.json';
import glossaryData from './data/glossary.json';
import scars from './data/scars.json';
import scarTextsData from './data/scar-texts.json';
import newGameData from './data/domus/new-game.json';
import startingRoster from './data/characters/starting-roster.json';
import {
  cardSchema,
  implantSchema,
  talentSchema,
  imagoSchema,
  clockSchema,
  opusSchema,
  itemSchema,
  curioSchema,
  characterSeedSchema,
  newGameSchema,
  classSchema,
  conditionSchema,
  encounterSchema,
  enemySchema,
  constructSchema,
  endingSchema,
  sceneSchema,
  eventCardSchema,
  locationSchema,
  intentSchema,
  munusSchema,
  programSchema,
  stanceSchema,
  fieldRuleSchema,
} from './schema';

export * from './schema';

function byId<T extends { id: string }>(items: T[], kind: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const it of items) {
    if (out[it.id]) throw new Error(`Duplicate ${kind} id: ${it.id}`);
    out[it.id] = it;
  }
  return out;
}

/** Parse + cross-reference every content file. Throws with a readable message on the first problem. */
export function buildCatalog(): Catalog {
  const problems0: string[] = [];
  const cards = withUpgrades(byId(z.array(cardSchema).parse([...gladiatorCards, ...augurCards, ...medicusCards, ...mimusCards, ...faberCards, ...speculatorCards, ...foedusCards, ...systemCards, ...implantCards]), 'card'));
  const cat: Catalog = {
    cards: cards as Catalog['cards'],
    intents: byId(z.array(intentSchema).parse(intents), 'intent') as Catalog['intents'],
    enemies: byId(z.array(enemySchema).parse(enemies), 'enemy') as Catalog['enemies'],
    constructs: byId(z.array(constructSchema).parse(constructsData), 'construct') as Catalog['constructs'],
    programs: byId(z.array(programSchema).parse(programs), 'program') as Catalog['programs'],
    stances: byId(z.array(stanceSchema).parse(stances), 'stance') as Catalog['stances'],
    rules: byId(z.array(fieldRuleSchema).parse(fieldRules), 'rule') as Catalog['rules'],
    classes: byId(z.array(classSchema).parse(classes), 'class') as Catalog['classes'],
    conditions: byId(z.array(conditionSchema).parse(conditions), 'condition'),
    scars: z.array(z.string()).parse(scars),
    encounters: {},
    munera: {},
    rewards: byId(z.array(z.object({ id: z.string(), cards: z.array(z.string()).min(1).max(9) })).parse(rewards), 'reward'),
    events: byId(
      z.array(eventCardSchema).parse([
        ...runEvents,
        ...(domusEvents as unknown[]).map((e) => ({ ...(e as object), scope: 'domus' })),
        ...(scenes as unknown[]).map((e) => ({ ...(e as object), scope: 'scene' })),
      ]) as EventCardDef[],
      'event',
    ),
    traits: byId(
      z
        .array(
          z.object({
            id: z.string(),
            name: z.string(),
            text: z.string(),
            polarity: z.enum(['good', 'bad']),
            stats: z.partialRecord(z.enum(['brawn', 'craft', 'voice', 'streets', 'resolve']), z.number().int()).optional(),
          }),
        )
        .parse(traits),
      'trait',
    ) as Catalog['traits'],
    recruits: z.object({ names: z.array(z.string()).min(10), hooks: z.record(z.string(), z.array(z.string()).min(1)) }).parse(recruitsData),
    locations: byId(z.array(locationSchema).parse(locationsData) as LocationDef[], 'location'),
    clocks: byId(z.array(clockSchema).parse(clocksData) as ClockDef[], 'clock'),
    opera: byId(z.array(opusSchema).parse(operaData) as OpusDef[], 'opus'),
    endings: byId(z.array(endingSchema).parse(endingsData) as EndingDef[], 'ending'),
    scenes: byId(z.array(sceneSchema).parse(longScenes) as SceneDef[], 'scene'),
    items: byId(z.array(itemSchema).parse(itemsData) as ItemDef[], 'item'),
    curios: byId(z.array(curioSchema).parse(curiosData) as CurioDef[], 'curio'),
    implants: byId(z.array(implantSchema).parse(implantsData) as ImplantDef[], 'implant'),
    talents: byId(z.array(talentSchema).parse(talentsData) as TalentDef[], 'talent'),
    imagines: byId(z.array(imagoSchema).parse(imaginesData), 'imago'),
    lastWords: z.record(z.string(), z.array(z.string().max(60)).min(1)).parse(lastWordsData),
  };
  // Redesign I2: every Opus names a place, clocks, Opera and cards that exist.
  for (const o of Object.values(cat.opera)) {
    if (!cat.locations[o.place]) problems0.push(`opus ${o.id}: unknown place ${o.place}`);
    if (o.clock && !cat.clocks[o.clock]) problems0.push(`opus ${o.id}: unknown clock ${o.clock}`);
    if (o.clock && cat.clocks[o.clock]?.segments !== o.segments) problems0.push(`opus ${o.id}: segments differ from its clock`);
    for (const x of [...(o.excludes ?? []), ...(o.requires ? [o.requires.opus] : [])]) if (!cat.opera[x]) problems0.push(`opus ${o.id}: unknown opus ${x}`);
    for (const c of [o.thenCard?.success, o.thenCard?.failure]) if (c && !cat.events[c]) problems0.push(`opus ${o.id}: unknown card ${c}`);
  }
  // Honores M6: a story scene never lands on a Comitia (munera 4 and 8).
  for (const sc of Object.values(cat.scenes)) if (sc.after !== undefined && sc.after % 4 === 0) problems0.push(`scene ${sc.id}: munus ${sc.after} belongs to a Comitia`);
  // Campaign L10: every event effect names things that exist.
  for (const ev of Object.values(cat.events))
    for (const e of [...ev.left.effects, ...ev.right.effects]) {
      const bad =
        (e.op === 'trait' && !cat.traits[e.trait]) ||
        (e.op === 'recruit' && ((e.trait && !cat.traits[e.trait]) || !cat.classes[e.classId])) ||
        (e.op === 'scar' && !cat.scars.includes(e.scar)) ||
        (e.op === 'item' && !cat.items[e.itemId]) ||
        (e.op === 'clock' && !cat.clocks[e.clock]);
      if (bad) problems0.push(`event ${ev.id}: bad ${e.op} effect`);
    }
  for (const c of Object.values(cat.cards)) for (const e of c.effects) if (e.op === 'construct' && !cat.constructs[e.constructId]) problems0.push(`card ${c.id}: unknown construct ${e.constructId}`);
  for (const cl of Object.values(cat.classes)) if (cl.startConstruct && !cat.constructs[cl.startConstruct]) problems0.push(`class ${cl.id}: unknown construct ${cl.startConstruct}`);
  for (const im of Object.values(cat.implants)) for (const id of im.cards ?? []) if (cat.cards[id]?.source !== 'implant') problems0.push(`implant ${im.id}: bad card ${id}`);
  for (const c of Object.values(cat.curios))
    for (const o of [c.complication, c.costly, c.success]) for (const it of o.items ?? []) if (!cat.items[it]) problems0.push(`curio ${c.id}: unknown item ${it}`);
  for (const r of Object.values(cat.rewards))
    for (const id of r.cards) if (!cat.cards[id]) problems0.push(`reward ${r.id}: unknown card ${id}`);
  for (const it of Object.values(cat.intents))
    for (const e of it.effects) {
      if (e.op === 'rule' && !cat.rules[e.rule]) problems0.push(`intent ${it.id}: unknown rule ${e.rule}`);
      if (e.op === 'summon' && !cat.enemies[e.enemyId]) problems0.push(`intent ${it.id}: unknown enemy ${e.enemyId}`);
    }
  const problems: string[] = [...problems0];
  for (const e of Object.values(cat.enemies))
    if (e.shadeCard && !cat.cards[e.shadeCard]) problems.push(`enemy ${e.id}: unknown shade card ${e.shadeCard}`);
  for (const e of Object.values(cat.enemies))
    for (const v of e.voiceCards ?? []) if (!cat.cards[v]) problems.push(`enemy ${e.id}: unknown voice card ${v}`);
  for (const e of Object.values(cat.enemies))
    for (const p of e.pattern) if (!cat.intents[p]) problems.push(`enemy ${e.id}: unknown intent ${p}`);
  for (const c of Object.values(cat.classes))
    for (const d of c.starterDeck) if (!cat.cards[d]) problems.push(`class ${c.id}: unknown card ${d}`);
  for (const c of Object.values(cat.cards))
    for (const e of c.effects) {
      if (e.op === 'install' && !cat.programs[e.program]) problems.push(`card ${c.id}: unknown program ${e.program}`);
      if (e.op === 'stance' && !cat.stances[e.stance]) problems.push(`card ${c.id}: unknown stance ${e.stance}`);
      if (e.op === 'addGlitch' && !cat.cards[e.glitch]) problems.push(`card ${c.id}: unknown glitch ${e.glitch}`);
    }
  for (const c of Object.values(cat.cards))
    for (const b of c.builds ?? []) if (builds[b]?.classId !== c.classId) problems.push(`card ${c.id}: unknown build ${b}`);
  if (problems.length) throw new Error(`Content errors:\n- ${problems.join('\n- ')}`);
  for (const raw of Object.values(rawEncounters)) {
    const enc = parseEncounter(raw, cat);
    if (cat.encounters[enc.id]) throw new Error(`Duplicate encounter id: ${enc.id}`);
    cat.encounters[enc.id] = enc;
  }
  for (const raw of [munusZero, streetJob, ostiaRetrieval, suburaCulling, ostiaDataRun, suburaSpectacle, campusRaid, campusSpectacle, hillsRetrieval, hillsDataRun, hillsCulling, tiberDataRun, tiberCulling, catacombRetrieval, hillsRaid, hillsSpectacle, ludusGate, theLudus, thePrefecture, lastGate, consulSeat, burningLedgers, purpleNight, theDive]) {
    const m = munusSchema.parse(raw) as MunusDef;
    if (cat.munera[m.id]) throw new Error(`Duplicate munus id: ${m.id}`);
    if (m.generate) {
      const g = m.generate;
      const encs = [...g.pools.flatMap((p) => [...p.encounters, ...p.elites]), g.target.encounter];
      for (const e of encs) if (!cat.encounters[e]) throw new Error(`munus ${m.id}: unknown encounter ${e}`);
      for (const e of g.events) if (!cat.events[e]) throw new Error(`munus ${m.id}: unknown event ${e}`);
      for (const c of g.curios ?? []) if (!cat.curios[c]) throw new Error(`munus ${m.id}: unknown curio ${c}`);
      for (const r of [...g.rewards, ...(g.target.reward ? [g.target.reward] : [])]) if (!cat.rewards[r]) throw new Error(`munus ${m.id}: unknown reward ${r}`);
      for (let a = 1; a <= g.acts; a++) if (!g.pools.some((p) => p.act === a)) throw new Error(`munus ${m.id}: no encounter pool for act ${a}`);
      if (m.nodes.length) throw new Error(`munus ${m.id}: generated munera have no authored nodes`);
      if (!m.patrons?.length || !m.fee || !m.pitch) throw new Error(`munus ${m.id}: a contract needs patrons, fee and pitch`);
      cat.munera[m.id] = m;
      continue;
    }
    const ids = new Set(m.nodes.map((n) => n.id));
    if (!ids.has(m.start)) throw new Error(`munus ${m.id}: unknown start ${m.start}`);
    for (const n of m.nodes) {
      for (const nx of n.next) if (!ids.has(nx)) throw new Error(`munus ${m.id}: node ${n.id} → unknown ${nx}`);
      if (n.reward && !cat.rewards[n.reward]) throw new Error(`munus ${m.id}: node ${n.id} unknown reward ${n.reward}`);
      if (n.event && !cat.events[n.event]) throw new Error(`munus ${m.id}: node ${n.id} unknown event ${n.event}`);
      if (n.encounter && !cat.encounters[n.encounter]) throw new Error(`munus ${m.id}: node ${n.id} unknown encounter ${n.encounter}`);
      if (!n.sealed && ['combat', 'elite', 'target'].includes(n.type) && !n.encounter)
        throw new Error(`munus ${m.id}: combat node ${n.id} has no encounter`);
    }
    cat.munera[m.id] = m;
  }
  // Honores M2: a road that can be taken has its final munus and its epilogue; scenes name real roads.
  for (const e of Object.values(cat.endings)) {
    if (!!e.finalMunus !== !!e.epilogue) throw new Error(`ending ${e.id}: a final munus needs an epilogue, and the other way round`);
    if (e.finalMunus && cat.munera[e.finalMunus]?.kind !== 'final') throw new Error(`ending ${e.id}: ${e.finalMunus} is not a final munus`);
  }
  for (const sc of Object.values(cat.scenes))
    for (const c of sc.choices) for (const e of c.effects) if (e.op === 'path' && !cat.endings[e.ending]) throw new Error(`scene ${sc.id}: unknown ending ${e.ending}`);
  return cat;
}

export function parseEncounter(raw: unknown, cat: Catalog): EncounterDef {
  const enc = encounterSchema.parse(raw) as EncounterDef;
  for (const a of enc.allies) {
    if (!cat.classes[a.classId]) throw new Error(`encounter ${enc.id}: unknown class ${a.classId}`);
    for (const d of [...(a.deck ?? []), ...(a.openingHand ?? []), ...(a.drawOrder ?? [])])
      if (!cat.cards[d]) throw new Error(`encounter ${enc.id}: unknown card ${d}`);
  }
  for (const e of enc.enemies) {
    if (!cat.enemies[e.enemyId]) throw new Error(`encounter ${enc.id}: unknown enemy ${e.enemyId}`);
    if (e.firstIntent && !cat.intents[e.firstIntent]) throw new Error(`encounter ${enc.id}: unknown intent ${e.firstIntent}`);
  }
  for (const r of [...(enc.standingOrders?.rules ?? []), ...(enc.rules ?? [])]) if (!cat.rules[r]) throw new Error(`encounter ${enc.id}: unknown rule ${r}`);
  if (enc.scriptedScar && !cat.scars.includes(enc.scriptedScar)) throw new Error(`encounter ${enc.id}: unknown scar ${enc.scriptedScar}`);
  return enc;
}

export const rawEncounters = {
  'subura-opening': suburaOpening,
  'vigiles-optio': vigilesOptio,
  'subura-crowd': suburaCrowd,
  'mz-cutter': mzCutter,
  'mz-flatline': mzFlatline,
  'mz-target': mzTarget,
  // Lustrum I pools (campaign L9): one file, keyed by id.
  ...(Object.fromEntries(lustrum1Encounters.map((e) => [e.id, e])) as Record<string, unknown>),
  ...(Object.fromEntries(lustrum2Encounters.map((e) => [e.id, e])) as Record<string, unknown>),
  ...(Object.fromEntries(lustrum3Encounters.map((e) => [e.id, e])) as Record<string, unknown>),
  ...(Object.fromEntries(bossEncounters.map((e) => [e.id, e])) as Record<string, unknown>),
} as const;
export type EncounterKey = keyof typeof rawEncounters;

export function loadEncounter(key: EncounterKey, cat: Catalog): EncounterDef {
  return parseEncounter(rawEncounters[key], cat);
}

/** The three builds of each class (docs/BUILDS-PLAN.md §3): names and one line on how each plays. */
export interface BuildDef {
  id: string;
  name: string;
  classId: string;
  text: string;
}
export const builds: Record<string, BuildDef> = byId(
  z.array(z.strictObject({ id: z.string(), name: z.string().max(16), classId: z.string(), text: z.string().max(80) })).parse(buildsData),
  'build',
);

export interface GlossaryEntry {
  id: string;
  name: string;
  text: string;
}

/** Player-facing keyword explanations (English), used by tooltips. */
export const glossary: Record<string, GlossaryEntry> = byId(
  z.array(z.object({ id: z.string(), name: z.string(), text: z.string().max(160) })).parse(glossaryData),
  'glossary',
);

/** Starting house (GDD §9.1–9.2) and roster (plan D15, provisional names), cross-checked against the catalog. */
export function loadNewGame(cat: Catalog): NewGameDef {
  const base = newGameSchema.parse(newGameData);
  const roster = z.array(characterSeedSchema).min(1).max(5).parse(startingRoster);
  for (const c of roster) if (!cat.classes[c.classId]) throw new Error(`starting roster: unknown class ${c.classId}`);
  byId(roster, 'character');
  return { ...base, roster } as NewGameDef;
}

/** Lares lines (plan §3.5): presentation only, matched against domain events by app/game/guide.ts. */
export interface LaresLine {
  id: string;
  on: string;
  node?: string;
  match?: Record<string, string | number | boolean>;
  lte?: Record<string, number>;
  gte?: Record<string, number>;
  text: string;
}

const laresSchema = z.array(
  z.object({
    id: z.string(),
    on: z.string(),
    node: z.string().optional(),
    match: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    lte: z.record(z.string(), z.number()).optional(),
    gte: z.record(z.string(), z.number()).optional(),
    // Voice rules: dialogue ≤ 14 words.
    text: z.string().refine((t) => t.split(/\s+/).length <= 14, 'Lares line over 14 words'),
  }),
);
export const laresLines: LaresLine[] = laresSchema.parse(laresData);

/** Screens the tutorial knows about (app/game/guide.ts derives the current one from the game state). */
export const TUTORIAL_SCENES = ['domus', 'kit', 'map', 'combat', 'reward', 'refuge', 'event', 'debrief', 'city', 'place', 'finale'] as const;
export type TutorialScene = (typeof TUTORIAL_SCENES)[number];

export interface TutorialStep {
  /** What the Lares says; `{gladiator}`, `{augur}` and `{medicus}` become the client's first name. */
  text: string;
  /** Component to light up: a key of app/game/guide-targets.ts, `card:<id>` or `unit:<id>`. A missing one skips the step. */
  target?: string;
  /** Hands the controls to the player until a domain event fires, or until `see:<target>` is on screen. */
  until?: string;
  /** Top-left corner of the panel on the 1920×1080 stage, when the automatic place would be in the way. */
  at?: [number, number];
}

/** First-run lesson (DECISIONS C75): opens by itself, once, when every condition fits the screen. */
export interface TutorialLesson {
  id: string;
  scene: TutorialScene;
  /** Combat node, or the last node visited on the map ("start" = none yet). */
  node?: string;
  after?: string;
  /** First Munus Zero attempt / scripted hands. */
  first?: boolean;
  piloted?: boolean;
  /** Class of the acting client, a card in their hand, an ally in Flatline. */
  active?: string;
  hand?: string;
  flatline?: boolean;
  /** Domain event that must have fired on this screen. */
  on?: string;
  outcome?: string;
  place?: string;
  settled?: boolean;
  /** Given past the Munus Zero instead of during it (builds B9). */
  campaign?: boolean;
  /** Reward: a build anchor is on offer. */
  anchor?: boolean;
  steps: TutorialStep[];
}

/** Voice rules: sentences of ≤ 14 words, at most four per step. */
export const sentences = (t: string): string[] => t.split(/(?<=[.?!])\s+/);
const spoken = z
  .string()
  .refine((t) => sentences(t).every((s) => s.split(/\s+/).length <= 14), 'Tutorial sentence over 14 words')
  .refine((t) => sentences(t).length <= 4, 'Tutorial step over 4 sentences');

const tutorialSchema = z.array(
  z.strictObject({
    id: z.string(),
    scene: z.enum(TUTORIAL_SCENES),
    node: z.string().optional(),
    after: z.string().optional(),
    first: z.boolean().optional(),
    piloted: z.boolean().optional(),
    active: z.string().optional(),
    hand: z.string().optional(),
    flatline: z.boolean().optional(),
    on: z.string().optional(),
    outcome: z.string().optional(),
    place: z.string().optional(),
    settled: z.boolean().optional(),
    campaign: z.boolean().optional(),
    anchor: z.boolean().optional(),
    steps: z
      .array(z.strictObject({ text: spoken, target: z.string().optional(), until: z.string().optional(), at: z.tuple([z.number(), z.number()]).optional() }))
      .min(1),
  }),
);
export const tutorial: TutorialLesson[] = tutorialSchema.parse(tutorialData);

/** One line per Scar for tooltips (GDD §6.6). Every Scar in scars.json must have one. */
export const scarTexts: Record<string, string> = z.record(z.string(), z.string().max(60)).parse(scarTextsData);
for (const id of scars) if (!scarTexts[id]) throw new Error(`scar-texts.json: missing ${id}`);

/** Campaign L8: every card with an `upgrade` also gets its `+` version as a card of its own (`<id>+`). */
function withUpgrades<T extends { id: string; name: string; upgrade?: Record<string, unknown> & { text: string } }>(cards: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = { ...cards };
  for (const c of Object.values(cards)) {
    if (!c.upgrade) continue;
    const { upgrade, ...base } = c;
    out[`${c.id}+`] = { ...base, ...upgrade, id: `${c.id}+`, name: `${c.name}+`, baseId: c.id } as unknown as T;
  }
  return out;
}

for (const t of talentSchema.array().parse(talentsData)) if (builds[t.build]?.classId !== t.classId) throw new Error(`talent ${t.id}: unknown build ${t.build}`);

/** A deck already on its build: one copy of each Core card, the anchor (Ready) and the build's own cards, bridges last. */
export function buildDeck(cat: Catalog, buildId: string, size = 10): string[] {
  const classId = builds[buildId]?.classId;
  const core = [...new Set(Object.values(cat.classes).find((c) => c.id === classId)?.starterDeck ?? [])];
  const own = Object.values(cat.cards)
    .filter((c) => !c.baseId && c.builds?.includes(buildId))
    .sort((a, b) => Number(!!b.anchor) - Number(!!a.anchor) || a.builds!.length - b.builds!.length);
  return [...core, ...own.map((c) => (c.anchor ? `${c.id}+` : c.id))].slice(0, size);
}
