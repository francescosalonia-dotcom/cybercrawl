import { clone } from './clone';
import { AFFLICTIONS, VIRTUES } from './conditions';
import { auras, comboHolds, cueFits, fresh, syncHolds, triggerFits, type HeldAura } from './combo';
import { nextFloat, pick, rollD6, shuffle } from './rng';
import { RULES } from './rules';
import type {
  AuraDef,
  TriggerDef,
  ConstructDef,
  CardDef,
  ClassId,
  UnitMods,
  ItemDef,
  Catalog,
  CombatAction,
  CombatState,
  Effect,
  EncounterDef,
  FieldRule,
  FieldRuleDef,
  GameEvent,
  Id,
  IntentDef,
  ReduceResult,
  StatusId,
  Unit,
} from './types';

/* ================================================================== */
/* Context helpers                                                    */
/* ================================================================== */

interface Ctx {
  s: CombatState;
  cat: Catalog;
  ev: GameEvent[];
  /** Builds B1: an aura is answering; its own effects set off no other. */
  quiet?: boolean;
  /** Builds B1: Stress taken off by the card being played. */
  relieved?: number;
}

function emit(c: Ctx, type: string, payload: Record<string, unknown> = {}): void {
  c.ev.push({ type, payload: { tick: c.s.tick, ...payload } });
}


export function isUp(u: Unit | undefined): u is Unit {
  return !!u && !u.dead && !u.flatline && u.hp > 0;
}

export function alliesOf(s: CombatState): Unit[] {
  return Object.values(s.units)
    .filter((u) => u.side === 'ally')
    .sort((a, b) => a.slot - b.slot);
}

export function enemiesOf(s: CombatState): Unit[] {
  return Object.values(s.units)
    .filter((u) => u.side === 'enemy')
    .sort((a, b) => a.slot - b.slot);
}

export function getStatus(u: Unit, id: StatusId) {
  return u.statuses.find((st) => st.id === id);
}

function hasStatus(u: Unit, id: StatusId): boolean {
  const st = getStatus(u, id);
  return !!st && st.stacks > 0;
}

function unit(c: Ctx, id: Id | undefined): Unit | undefined {
  return id ? c.s.units[id] : undefined;
}

function cardDef(c: Ctx, instanceId: Id): CardDef {
  const inst = c.s.cards[instanceId];
  if (!inst) throw new Error(`Unknown card instance ${instanceId}`);
  const def = c.cat.cards[inst.defId];
  if (!def) throw new Error(`Unknown card def ${inst.defId}`);
  return def;
}

function intentDef(cat: Catalog, id: Id): IntentDef {
  const d = cat.intents[id];
  if (!d) throw new Error(`Unknown intent ${id}`);
  return d;
}

/* ================================================================== */
/* Setup                                                              */
/* ================================================================== */

/** Piloted draws: move the named cards (first match each) to the top of the pile, in order. */
function stackTop(s: CombatState, pile: Id[], order: Id[] | undefined): Id[] {
  if (!order?.length) return pile;
  const rest = pile.slice();
  const top: Id[] = [];
  for (const defId of order) {
    const i = rest.findIndex((iid) => s.cards[iid]?.defId === defId);
    if (i >= 0) top.push(rest.splice(i, 1)[0] as Id);
  }
  return [...top, ...rest];
}

export function createCombat(cat: Catalog, enc: EncounterDef): ReduceResult {
  const s: CombatState = {
    version: 1,
    encounterId: enc.id,
    tick: 0,
    units: {},
    cards: {},
    programs: [],
    recentPlays: [],
    clamor: 0,
    rng: { seed: enc.seed >>> 0, cursor: 0 },
    alert: 0,
    serial: 0,
    turn: 0,
    ...(enc.scriptedScar ? { scriptedScar: enc.scriptedScar } : {}),
    ...(enc.enemyScale && enc.enemyScale !== 1 ? { enemyScale: enc.enemyScale } : {}),
    ...(enc.boons ? { boons: { ...enc.boons } } : {}),
    ...(enc.items?.length ? { items: enc.items.map((i) => ({ ...i })) } : {}),
    ...(enc.votives?.length ? { votives: [...enc.votives] } : {}),
  };
  const c: Ctx = { s, cat, ev: [] };

  for (const a of enc.allies) {
    const cls = cat.classes[a.classId];
    if (!cls) throw new Error(`Unknown class ${a.classId}`);
    const deckDefs = a.deck ?? cls.starterDeck;
    const instances: Id[] = deckDefs.map((defId, i) => {
      if (!cat.cards[defId]) throw new Error(`Unknown card ${defId} in deck of ${a.unitId}`);
      const id = `${a.unitId}.c${i}`;
      s.cards[id] = { id, defId, ownerId: a.unitId };
      return id;
    });
    const hand: Id[] = [];
    const pool = instances.slice();
    for (const defId of a.openingHand ?? []) {
      const idx = pool.findIndex((iid) => s.cards[iid]?.defId === defId);
      if (idx >= 0) {
        hand.push(pool.splice(idx, 1)[0] as Id);
      } else {
        const id = `${a.unitId}.x${s.serial++}`;
        s.cards[id] = { id, defId, ownerId: a.unitId };
        hand.push(id);
      }
    }
    s.units[a.unitId] = {
      id: a.unitId,
      side: 'ally',
      defId: a.classId,
      name: a.name ?? cls.name,
      slot: a.slot,
      hp: a.hp ?? a.maxHp ?? cls.hp,
      maxHp: a.maxHp ?? cls.hp,
      // Subdermal Lorica (§6.5, L12): every fight starts with Block.
      block: modSum(cat, a, 'startBlock') + (enc.boons?.startBlock ?? 0),
      stress: a.stress ?? 0,
      statuses: [],
      // Mercurial Calves (§6.5, L12): Accelerate on itself at combat start.
      nextAt: Math.max(0, a.nextAt - modSum(cat, a, 'startAccelerate')),
      level: a.level ?? 1,
      chromeLoad: a.chromeLoad ?? 0,
      resolveStat: a.resolve ?? cls.stats.resolve,
      afflictions: [...(a.afflictions ?? [])],
      virtues: [],
      scars: [...(a.scars ?? [])],
      ...(a.flawed?.length ? { flawed: [...a.flawed] } : {}),
      ...(a.traits?.length ? { traits: [...a.traits] } : {}),
      ...(a.implants?.length ? { implants: [...a.implants] } : {}),
      ...(a.talents?.length ? { talents: [...a.talents] } : {}),
      ...(a.echo?.length ? { echo: [...a.echo] } : {}),
      ...(a.fullBuild ? { fullBuild: true } : {}),
      resolveStepsCrossed: 0,
      reactionDebt: 0,
      deck: { draw: stackTop(s, shuffle(s.rng, pool), a.drawOrder), hand, discard: [], exhausted: [] },
      ...(a.openingHand ? { openingHandPending: true } : {}),
    };
    // Hands are always visible ahead of time (DECISIONS C18): without a scripted
    // opening hand, every ally draws its first hand at combat start.
    const deck = s.units[a.unitId]!.deck!;
    // Tremor (§6.6): the first hand of each fight is one card short.
    if (!a.openingHand) {
      const size = RULES.handSize - (a.scars?.includes('tremor') ? 1 : 0);
      // Ready (builds B1): these cards are in the first hand, whatever the shuffle says.
      const ready = deck.draw.filter((iid) => cardDef(c, iid).keywords.includes('ready')).slice(0, size);
      deck.draw = deck.draw.filter((iid) => !ready.includes(iid));
      deck.hand.push(...ready, ...deck.draw.splice(0, size - ready.length));
    }
  }

  // Campaign L19: Field Rig (Faber passive): the fight opens with a construct already out.
  for (const a of enc.allies) {
    const id = cat.classes[a.classId]?.startConstruct;
    if (id) deployConstruct(c, s.units[a.unitId], id);
  }
  // Campaign L18: Stage Presence (Mimus passive) and talents start the crowd warm.
  const warm = enc.allies.reduce((n, a) => n + (cat.classes[a.classId]?.startClamor ?? 0) + modSum(cat, a, 'startClamor'), 0);
  if (warm > 0) s.clamor = Math.min(RULES.clamorMax, warm);
  for (const e of enc.enemies) s.units[e.unitId] = makeEnemy(cat, e, enc.enemyScale);
  // Campaign L16: the crowd votes on the boss every N ticks.
  if (enc.crowdVote) s.crowd = { unitId: enc.crowdVote.unitId, every: enc.crowdVote.every, nextAt: enc.crowdVote.every };
  if (enc.standingOrders) {
    const { unitId, every, first, rules, laws } = enc.standingOrders;
    s.orders = { unitId, every, nextAt: first, rules: [...rules], index: 0, ...(laws ? { laws } : {}) };
  }
  for (const id of enc.rules ?? []) if (cat.rules[id]) (s.rules ??= []).push(clone(cat.rules[id]!));
  emit(c, 'CombatStarted', { encounterId: enc.id });
  // Votives (campaign L6): combatStart effects, each ally as caster and target.
  for (const vid of s.votives ?? []) {
    const v = cat.items[vid]?.votive;
    if (v?.trigger !== 'combatStart') continue;
    emit(c, 'VotiveTriggered', { itemId: vid, trigger: 'combatStart' });
    for (const u of Object.values(s.units).filter((x) => x.side === 'ally'))
      for (const eff of v.effects) applyEffectTo(c, u, [u], eff, { isAttack: false, furor: false });
  }
  // Honores M3: capstones that open the fight (Taunt, or a status on every enemy).
  for (const a of enc.allies) {
    const u = s.units[a.unitId]!;
    for (const fx of modsOf(cat, a).flatMap((m) => m.fightStart ?? []))
      applyEffectTo(c, u, fx.on === 'self' ? [u] : enemiesOf(s).filter(isUp), fx.effect, {});
  }
  // Choose first-intent targets after every unit exists.
  for (const e of enc.enemies) {
    const u = s.units[e.unitId] as Unit;
    selectIntentTarget(c, u, e.firstTarget);
  }
  proceed(c);
  return { state: s, events: c.ev };
}

/* ================================================================== */
/* Public reducer                                                     */
/* ================================================================== */

export function reduce(cat: Catalog, state: CombatState, action: CombatAction): ReduceResult {
  const c: Ctx = { s: clone(state), cat, ev: [] };
  const reject = (reason: string): ReduceResult => ({
    state,
    events: [{ type: 'ActionRejected', payload: { tick: state.tick, action, reason } }],
  });
  if (c.s.result) return reject('Combat is over');

  switch (action.type) {
    case 'playCard': {
      const a = c.s.active;
      if (!a) return reject('No unit is acting');
      const check = cardPlayability(cat, state, action.cardId);
      if (!check.playable) return reject(check.reason ?? 'Card cannot be played');
      if (check.needsTarget && (!action.targetId || !check.targets.includes(action.targetId))) {
        return reject('Invalid target');
      }
      playCardInternal(c, a.unitId, action.cardId, action.targetId, { asReaction: false });
      break;
    }
    case 'playReaction': {
      const check = cardPlayability(cat, state, action.cardId, { asReaction: true, unitId: action.unitId });
      if (!check.playable) return reject(check.reason ?? 'Reaction cannot be played');
      if (check.needsTarget && (!action.targetId || !check.targets.includes(action.targetId))) {
        return reject('Invalid target');
      }
      const asReaction = c.s.active?.unitId !== action.unitId;
      playCardInternal(c, action.unitId, action.cardId, action.targetId, { asReaction });
      break;
    }
    case 'useItem': {
      const check = itemUsability(cat, state, action.itemId);
      if (!check.playable) return reject(check.reason ?? 'Cannot use that now');
      if (check.needsTarget && (!action.targetId || !check.targets.includes(action.targetId))) return reject('Invalid target');
      useItemInternal(c, action.itemId, action.targetId);
      break;
    }
    case 'endTurn': {
      if (!c.s.active) return reject('No unit is acting');
      endTurnInternal(c);
      break;
    }
    case 'advance': {
      if (c.s.active) return reject('A player unit is acting');
      const next = peekNext(c.s);
      if (!next) return reject('Nothing to advance');
      if (next.kind === 'enemy') enemyTurn(c, c.s.units[next.unitId] as Unit);
      else if (next.kind === 'toll') tollReached(c, c.s.units[next.unitId] as Unit);
      else if (next.kind === 'vote') crowdVote(c);
      else if (next.kind === 'order') proclaim(c);
      else if (next.kind === 'construct') constructTurn(c, c.s.units[next.unitId] as Unit);
      break;
    }
    default:
      return reject('Unknown action');
  }
  proceed(c);
  return { state: c.s, events: c.ev };
}

/* ================================================================== */
/* Timeline                                                           */
/* ================================================================== */

export interface NextEntry {
  kind: 'ally' | 'construct' | 'enemy' | 'toll' | 'vote' | 'order';
  unitId: Id;
  tick: number;
}

const KIND_ORDER = { ally: 0, construct: 1, enemy: 2, toll: 3, vote: 4, order: 5 } as const;

export function compareEntries(
  a: { kind: NextEntry['kind']; tick: number; slot: number },
  b: { kind: NextEntry['kind']; tick: number; slot: number },
): number {
  return a.tick - b.tick || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.slot - b.slot;
}

/** The next timeline entry (§5.1: lowest nextAt; ties → allies by slot, then enemies, then Tolls). */
export function peekNext(s: CombatState): NextEntry | undefined {
  const items: Array<NextEntry & { slot: number }> = [];
  for (const u of Object.values(s.units)) {
    if (u.dead) continue;
    if (u.flatline) items.push({ kind: 'toll', unitId: u.id, tick: u.flatline.tollAt, slot: u.slot });
    else if (u.construct) {
      // L19: a construct acts on its own clock; a decoy never does.
      if (u.hp > 0 && u.actsEvery) items.push({ kind: 'construct', unitId: u.id, tick: u.nextAt, slot: u.slot });
    } else if (u.hp > 0) items.push({ kind: u.side, unitId: u.id, tick: u.nextAt, slot: u.slot });
  }
  // L16: the crowd's vote is an entry of its own on the timeline.
  if (s.crowd && s.units[s.crowd.unitId] && isUp(s.units[s.crowd.unitId]!)) items.push({ kind: 'vote', unitId: s.crowd.unitId, tick: s.crowd.nextAt, slot: 99 });
  if (s.orders && s.units[s.orders.unitId] && isUp(s.units[s.orders.unitId]!)) items.push({ kind: 'order', unitId: s.orders.unitId, tick: s.orders.nextAt, slot: 99 });
  items.sort(compareEntries);
  const first = items[0];
  return first ? { kind: first.kind, unitId: first.unitId, tick: first.tick } : undefined;
}

/** Auto-start ally turns; stop on enemy/Toll entries (they need an explicit `advance`). */
function proceed(c: Ctx): void {
  for (let guard = 0; guard < 50; guard++) {
    if (c.s.result || c.s.active) return;
    const next = peekNext(c.s);
    if (!next || next.kind !== 'ally') return;
    startAllyTurn(c, c.s.units[next.unitId] as Unit);
  }
}

/** Drops the imposed rules that match (time is up, or their enemy fell). */
function endRules(c: Ctx, over: (r: FieldRule) => boolean): void {
  if (!c.s.rules) return;
  const gone = c.s.rules.filter(over);
  if (!gone.length) return;
  c.s.rules = c.s.rules.filter((r) => !over(r));
  if (!c.s.rules.length) delete c.s.rules;
  for (const r of gone) emit(c, 'RuleEnded', { rule: r.id, name: r.name });
}

/** No duration: the rule holds until its enemy falls (or, for a law, is interrupted). */
function imposeRule(c: Ctx, src: Unit | undefined, ruleId: Id, duration?: number): void {
  const def = c.cat.rules[ruleId];
  if (!def) return;
  const until = duration === undefined ? {} : { expiresAt: c.s.tick + duration };
  c.s.rules = [...(c.s.rules ?? []).filter((r) => r.id !== def.id), { ...clone(def), ...(src ? { sourceId: src.id } : {}), ...until }];
  emit(c, 'RuleImposed', { rule: def.id, name: def.name, text: def.text, unitId: src?.id, ...until });
}

/** The Standing Order an enemy proclaims next, if it still stands. */
export function nextOrder(cat: Catalog, s: CombatState): FieldRuleDef | undefined {
  const o = s.orders;
  return o && s.units[o.unitId] && isUp(s.units[o.unitId]!) ? cat.rules[o.rules[o.index % o.rules.length]!] : undefined;
}

/** Honores M7: the Prefect proclaims a Standing Order; it holds until the next one. The Senator's laws (M13) stay and add up. */
function proclaim(c: Ctx): void {
  const o = c.s.orders!;
  setTick(c, o.nextAt);
  const src = c.s.units[o.unitId];
  if (!src || !isUp(src)) {
    delete c.s.orders;
    return;
  }
  imposeRule(c, src, o.rules[o.index % o.rules.length]!, o.laws ? undefined : o.every);
  o.index += 1;
  o.nextAt += o.every;
}

/** Interrupting his heavy gesture: the order in force (or every law) falls; with none in force, the next one is never read. */
function silenceOrders(c: Ctx, t: Unit): void {
  const o = c.s.orders;
  if (!o || o.unitId !== t.id) return;
  if (c.s.rules?.some((r) => r.sourceId === t.id)) {
    endRules(c, (r) => r.sourceId === t.id);
    return;
  }
  const skipped = c.cat.rules[o.rules[o.index % o.rules.length]!];
  o.index += 1;
  o.nextAt += o.every;
  emit(c, 'OrderCancelled', { unitId: t.id, rule: skipped?.id, name: skipped?.name, nextAt: o.nextAt });
}

function setTick(c: Ctx, t: number): void {
  if (t <= c.s.tick) return;
  c.s.tick = t;
  for (const u of Object.values(c.s.units)) {
    const expired = u.statuses.filter((st) => st.expiresAt !== undefined && st.expiresAt <= t);
    if (expired.length) {
      u.statuses = u.statuses.filter((st) => !(st.expiresAt !== undefined && st.expiresAt <= t));
      for (const st of expired) emit(c, 'StatusExpired', { unitId: u.id, status: st.id });
    }
  }
  const keep = c.s.programs.filter((p) => p.expiresAt > t);
  for (const p of c.s.programs) {
    if (p.expiresAt <= t) emit(c, 'ProgramExpired', { programId: p.programId, ownerId: p.ownerId });
  }
  c.s.programs = keep;
  for (const u of Object.values(c.s.units))
    if (u.stance?.expiresAt !== undefined && u.stance.expiresAt <= t) {
      emit(c, 'StanceEnded', { unitId: u.id, stance: u.stance.id });
      delete u.stance;
    }
  endRules(c, (r) => r.expiresAt !== undefined && r.expiresAt <= t);
  c.s.recentPlays = c.s.recentPlays.filter((p) => t - p.tick <= RULES.recentPlaysWindow);
}

/* ================================================================== */
/* Turns                                                              */
/* ================================================================== */

function tickDots(c: Ctx, u: Unit): void {
  // Honores M13: the archive burns for both sides.
  for (const r of c.s.rules ?? []) if (r.turnDamage && isUp(u)) applyRawDamage(c, undefined, u, r.turnDamage, { ignoreBlock: false, cause: 'fire' });
  if (!isUp(u) || c.s.result) return;
  // Black Liver (builds B4): a Program can stop a poison from fading on enemies.
  const frozen = u.side === 'enemy' ? auras(c.cat, c.s).map((h) => h.def.freezes) : [];
  const bleed = getStatus(u, 'bleed');
  if (bleed && bleed.stacks > 0) {
    const amount = bleed.stacks;
    applyRawDamage(c, undefined, u, amount, { ignoreBlock: false, cause: 'bleed' });
    if (!frozen.includes('bleed')) bleed.stacks -= 1;
    if (bleed.stacks <= 0) u.statuses = u.statuses.filter((st) => st !== bleed);
  }
  if (!isUp(u)) return;
  const corrupt = getStatus(u, 'corrupt');
  if (corrupt && corrupt.stacks > 0) {
    const amount = corrupt.stacks;
    applyRawDamage(c, undefined, u, amount, { ignoreBlock: true, cause: 'corrupt' });
    if (!frozen.includes('corrupt')) corrupt.stacks -= 1;
    if (corrupt.stacks <= 0) u.statuses = u.statuses.filter((st) => st !== corrupt);
  }
}

function startAllyTurn(c: Ctx, u: Unit): void {
  setTick(c, u.nextAt);
  c.s.turn += 1;
  tickDots(c, u);
  if (!isUp(u) || c.s.result) return;
  if (u.block > 0) {
    // Hold the Sand (builds B3): the Stance keeps a share of it.
    const kept = Math.floor((u.block * (stanceOf(c, u)?.keepBlockPct ?? 0)) / 100);
    if (kept < u.block) emit(c, 'BlockExpired', { unitId: u.id, amount: u.block - kept });
    u.block = kept;
  }
  for (const p of c.s.programs) {
    const def = c.cat.programs[p.programId];
    for (const eff of def?.onAllyTurnStart ?? []) applyEffectTo(c, unit(c, p.ownerId), [u], eff, {});
  }
  if (u.virtues.includes('iron')) gainBlock(c, u, RULES.ironBlock);

  const cls = c.cat.classes[u.defId];
  // Legate Imago (§8.6, L13): the first fight of each munus gives +Tempo.
  const base = (cls?.tempo ?? RULES.baseTempo) + (c.s.boons?.tempo ?? 0);
  const tempoMax = u.reactionDebt > 0 ? Math.max(RULES.reactionMinBudget, base - u.reactionDebt) : base;
  u.reactionDebt = 0;
  c.s.active = { unitId: u.id, tempoMax, tempoLeft: tempoMax, tempoSpent: 0, selfAccelerate: 0, cardsPlayed: 0 };
  emit(c, 'TurnStarted', { unitId: u.id, tempo: tempoMax });

  // The hand was drawn at the end of the previous turn (or at combat start), so
  // allies can plan with it. Draw now only if it is empty (e.g. back from Flatline).
  if (u.openingHandPending) {
    delete u.openingHandPending;
    emit(c, 'CardsDrawn', { unitId: u.id, count: u.deck?.hand.length ?? 0, scripted: true });
  } else if (u.deck && u.deck.hand.length === 0) {
    drawCards(c, u, handDrawCount(u));
  }
  if (u.furor) runFuror(c, u);
}

function endTurnInternal(c: Ctx): void {
  const a = c.s.active;
  if (!a) return;
  const u = c.s.units[a.unitId] as Unit;
  const earliest = c.s.tick + 1;
  u.nextAt = Math.max(earliest, c.s.tick + RULES.returnBase + a.tempoSpent - a.selfAccelerate);
  if (u.deck) {
    const keep: Id[] = [];
    for (const id of u.deck.hand) {
      const def = cardDef(c, id);
      if (def.keywords.includes('retain') || def.type === 'reaction') keep.push(id);
      else u.deck.discard.push(id);
    }
    u.deck.hand = keep;
  }
  c.s.active = undefined;
  // Honores M7: the Curfew catches whoever did too much this turn.
  for (const r of c.s.rules ?? []) if (r.curfew && a.tempoSpent > r.curfew.tempo && isUp(u)) addStatus(c, u, 'exposed', 1, r.curfew.exposedFor);
  emit(c, 'TurnEnded', { unitId: u.id, tempoSpent: a.tempoSpent, nextAt: u.nextAt });
  if (isUp(u)) answer(c, 'turnEnd', u, [u], { tempoSpent: a.tempoSpent });
  // Discard, then draw the next hand right away: it stays visible until the unit acts again.
  if (u.deck && !u.flatline && !u.dead) drawCards(c, u, handDrawCount(u, c.s.rules));
  if (u.furor) {
    u.furor.turnsLeft -= 1;
    if (u.furor.turnsLeft <= 0) {
      u.furor = undefined;
      u.stress = RULES.furorStressAfter;
      u.resolveStepsCrossed = resolveStepsFor(u, u.stress);
      emit(c, 'FurorEnded', { unitId: u.id, stress: u.stress });
      rollScar(c, u);
    }
  }
}

function enemyTurn(c: Ctx, u: Unit): void {
  setTick(c, u.nextAt);
  tickDots(c, u);
  if (!isUp(u) || c.s.result) return;
  if (u.block > 0) {
    emit(c, 'BlockExpired', { unitId: u.id, amount: u.block });
    u.block = 0;
  }
  const intent = u.intent;
  if (!intent) return;
  const def = intentDef(c.cat, intent.intentId);
  const targets = resolveIntentTargets(c, u, def);
  emit(c, 'IntentResolved', { unitId: u.id, intentId: def.id, targets: targets.map((t) => t.id) });
  for (const eff of def.effects) {
    if (c.s.result || !isUp(u)) break;
    applyEffectTo(c, u, eff.to === 'self' ? [u] : targets, eff, { fromEnemy: true, isAttack: def.kind === 'attack' });
  }
  if (!isUp(u) || c.s.result) return;
  const pat = patternOf(c.cat, u);
  const len = pat.length || 1;
  const idx = (intent.patternIndex + 1) % len;
  u.intent = { intentId: pat[idx] ?? def.id, patternIndex: idx };
  u.nextAt = c.s.tick + def.delay;
  selectIntentTarget(c, u);
}

function tollReached(c: Ctx, u: Unit): void {
  if (!u.flatline) return;
  setTick(c, u.flatline.tollAt);
  u.flatline = undefined;
  u.dead = true;
  emit(c, 'UnitDied', { unitId: u.id });
  checkEnd(c);
}

/* ================================================================== */
/* Enemy targeting                                                    */
/* ================================================================== */

function upAllies(c: Ctx): Unit[] {
  return alliesOf(c.s).filter(isUp);
}

function taunter(c: Ctx): Unit | undefined {
  return upAllies(c).find((a) => hasStatus(a, 'taunt'));
}

function pickByRule(c: Ctx, rule: IntentDef['target']): Unit | undefined {
  const allies = upAllies(c);
  if (!allies.length) return undefined;
  const t = taunter(c);
  if (t) return t;
  switch (rule) {
    case 'lowestHpAlly':
      return allies.slice().sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
    case 'highestStressAlly':
      return allies.slice().sort((a, b) => b.stress - a.stress || a.slot - b.slot)[0];
    case 'fallenAlly':
      return fallenAlly(c) ?? pickByRule(c, 'lowestHpAlly');
    case 'nextAlly':
      return allies.slice().sort((a, b) => a.nextAt - b.nextAt || a.slot - b.slot)[0];
    case 'markedAlly': {
      const marked = allies.filter((a) => hasStatus(a, 'marked')).sort((a, b) => (getStatus(b, 'marked')?.stacks ?? 0) - (getStatus(a, 'marked')?.stacks ?? 0) || a.slot - b.slot)[0];
      return marked ?? pick(c.s.rng, allies);
    }
    case 'randomAlly':
    default:
      return pick(c.s.rng, allies);
  }
}

/** The Flatlined client whose Toll is closest (Honores M9). */
function fallenAlly(c: Ctx): Unit | undefined {
  return alliesOf(c.s).filter((a) => a.flatline && !a.dead).sort((a, b) => a.flatline!.tollAt - b.flatline!.tollAt || a.slot - b.slot)[0];
}

/** Someone went down or got up: enemies that hunt the fallen look again (Honores M9). */
function retargetFallen(c: Ctx): void {
  if (c.s.result) return;
  for (const e of enemiesOf(c.s)) if (isUp(e) && e.intent && intentDef(c.cat, e.intent.intentId).target === 'fallenAlly') selectIntentTarget(c, e);
}

function isSingleAllyRule(rule: IntentDef['target']): boolean {
  return rule !== 'allAllies' && rule !== 'allEnemies' && rule !== 'self';
}

/** The client this enemy is duelling, while the challenge holds (Honores M4). */
function duelTarget(c: Ctx, u: Unit): Unit | undefined {
  const t = unit(c, u.duel);
  return t && isUp(t) && hasStatus(t, 'challenged') ? t : undefined;
}

function selectIntentTarget(c: Ctx, u: Unit, pinned?: Id): void {
  if (!u.intent) return;
  const def = intentDef(c.cat, u.intent.intentId);
  if (isSingleAllyRule(def.target)) {
    const pinnedUnit = unit(c, pinned);
    const foe = def.target === 'duelAlly' ? duelTarget(c, u) : undefined;
    const fallen = def.target === 'fallenAlly' ? fallenAlly(c) : undefined;
    const target = fallen ? fallen : isUp(pinnedUnit) ? pinnedUnit : foe && !taunter(c) ? foe : pickByRule(c, def.target);
    if (target) u.intent.targetId = target.id;
    else delete u.intent.targetId;
  } else {
    delete u.intent.targetId;
  }
  emit(c, 'IntentSelected', {
    unitId: u.id,
    intentId: def.id,
    targetId: u.intent.targetId,
    resolveAt: u.nextAt,
    heavy: !!def.heavy,
  });
}

function resolveIntentTargets(c: Ctx, u: Unit, def: IntentDef): Unit[] {
  switch (def.target) {
    case 'self':
      return [u];
    case 'allAllies':
      return upAllies(c);
    case 'allEnemies':
      return enemiesOf(c.s).filter(isUp);
    default: {
      // A client on the ground cannot be covered by a Taunt.
      const fallen = def.target === 'fallenAlly' ? fallenAlly(c) : undefined;
      if (fallen) return [fallen];
      const t = taunter(c);
      if (t) return [t];
      const chosen = unit(c, u.intent?.targetId);
      if (isUp(chosen)) return [chosen];
      const re = pickByRule(c, def.target);
      return re ? [re] : [];
    }
  }
}

/* ================================================================== */
/* Cards                                                              */
/* ================================================================== */

export interface Playability {
  playable: boolean;
  reason?: string;
  cost: number;
  needsTarget: boolean;
  targets: Id[];
}

function validTargets(s: CombatState, caster: Unit, def: CardDef): { needsTarget: boolean; targets: Id[] } {
  const allies = alliesOf(s);
  const enemies = enemiesOf(s).filter(isUp);
  switch (def.target) {
    case 'enemy': {
      let list = enemies;
      if (caster.afflictions.includes('bloodthirsty') && list.length) {
        const min = Math.min(...list.map((e) => e.hp));
        list = list.filter((e) => e.hp === min);
      }
      return { needsTarget: true, targets: list.map((e) => e.id) };
    }
    case 'ally':
      return { needsTarget: true, targets: allies.filter(isUp).map((a) => a.id) };
    case 'allyFlatlined':
      return { needsTarget: true, targets: allies.filter((a) => !a.dead && !!a.flatline).map((a) => a.id) };
    case 'allEnemies':
      return { needsTarget: false, targets: enemies.map((e) => e.id) };
    case 'allAllies':
      return { needsTarget: false, targets: allies.filter(isUp).map((a) => a.id) };
    default:
      return { needsTarget: false, targets: [caster.id] };
  }
}

export function effectiveCost(s: CombatState, caster: Unit, def: CardDef): number {
  if (caster.virtues.includes('surge')) return 0;
  // Physician Imago (§8.6, L13): one Stabilize per munus costs nothing.
  if (s.boons?.freeStabilize && (def.baseId ?? def.id) === 'medicus.stabilize') return 0;
  let cost = def.cost;
  if (hasStatus(caster, 'overclocked')) cost -= 1;
  if (caster.afflictions.includes('reckless')) cost -= 1;
  const base = Math.max(0, cost);
  // A rule that makes cards cheaper never brings them under 1 (Honores M15).
  return Math.max(Math.min(base, 1), base + ruleSurcharge(s, def));
}

/** Extra Tempo a card costs under the rules in force (Honores M4). */
export function ruleSurcharge(s: CombatState, def: CardDef): number {
  return (s.rules ?? []).reduce((n, r) => n + (r.tagCost && def.tags.includes(r.tagCost.tag) ? r.tagCost.amount : 0), 0);
}

function givesBlock(def: CardDef): boolean {
  return def.effects.some((e) => e.op === 'block');
}

/**
 * Whether a card can be played now, at what cost, and on whom.
 * Pure query: never mutates the state. Reasons are player-facing English.
 */
/** Can the acting ally use this consumable now (campaign L6)? Same shape as card playability. */
export function itemUsability(cat: Catalog, s: CombatState, itemId: Id): Playability {
  const def = cat.items[itemId];
  const use = def?.use;
  const no = (reason: string): Playability => ({ playable: false, reason, cost: use?.tempo ?? 0, needsTarget: false, targets: [] });
  if (!def || !use) return no('Not a consumable');
  if (s.result) return no('Combat is over');
  if (!(s.items ?? []).some((i) => i.itemId === itemId && i.qty > 0)) return no('None left in the backpack');
  const a = s.active;
  const caster = a ? s.units[a.unitId] : undefined;
  if (!a || !caster) return no('No ally is acting');
  if (use.tempo > a.tempoLeft) return no(`Not enough Tempo (${use.tempo} needed, ${a.tempoLeft} left)`);
  const pseudo = itemCard(def);
  const { needsTarget, targets } = validTargets(s, caster, pseudo);
  if (use.target === 'allyFlatlined' && targets.length === 0) return no('No ally in Flatline');
  if (needsTarget && targets.length === 0) return no('No valid target');
  return { playable: true, cost: use.tempo, needsTarget, targets };
}

/** A consumable seen as a card, so targeting and effects reuse the card rules. */
function itemCard(def: ItemDef): CardDef {
  return {
    id: def.id,
    name: def.name,
    classId: 'neutral',
    type: 'skill',
    cost: def.use?.tempo ?? 0,
    target: def.use?.target ?? 'none',
    tags: [],
    rarity: 'common',
    effects: def.use?.effects ?? [],
    keywords: [],
    source: 'system',
    text: def.text,
  };
}

function useItemInternal(c: Ctx, itemId: Id, targetId: Id | undefined): void {
  const def = c.cat.items[itemId]!;
  const a = c.s.active!;
  const u = c.s.units[a.unitId] as Unit;
  const tempo = def.use!.tempo;
  a.tempoLeft -= tempo;
  a.tempoSpent += tempo;
  const slot = c.s.items!.find((i) => i.itemId === itemId)!;
  slot.qty -= 1;
  c.s.items = c.s.items!.filter((i) => i.qty > 0);
  emit(c, 'ItemUsed', { unitId: u.id, itemId, targetId, tempo, tempoLeft: a.tempoLeft });
  const pseudo = itemCard(def);
  for (const eff of pseudo.effects) {
    if (c.s.result) break;
    applyEffectTo(c, u, resolveEffectTargets(c, u, targetId, pseudo, eff), eff, { isAttack: false, furor: false, fromItem: true });
  }
}

export function cardPlayability(
  cat: Catalog,
  s: CombatState,
  cardId: Id,
  opts: { asReaction?: boolean; unitId?: Id } = {},
): Playability {
  const inst = s.cards[cardId];
  const def = inst ? cat.cards[inst.defId] : undefined;
  const no = (reason: string, cost = def?.cost ?? 0): Playability => ({
    playable: false,
    reason,
    cost,
    needsTarget: false,
    targets: [],
  });
  if (!inst || !def) return no('Unknown card');
  if (s.result) return no('Combat is over');
  const ownerId = opts.unitId ?? inst.ownerId;
  const caster = s.units[ownerId];
  if (!caster || inst.ownerId !== ownerId) return no('Not this unit’s card');
  if (!caster.deck?.hand.includes(cardId)) return no('Not in hand');
  if (caster.flatline) return no('In Flatline');
  if (!isUp(caster)) return no('Out of the fight');

  const isActive = s.active?.unitId === caster.id;
  const outOfTurn = !isActive;
  if (outOfTurn) {
    if (!opts.asReaction || def.type !== 'reaction') return no('Not this unit’s turn');
  }
  if (def.unplayable || def.type === 'glitch') {
    if (def.unplayable) return no('Glitch: unplayable');
  }
  const cost = effectiveCost(s, caster, def);
  if (isActive && s.active && cost > s.active.tempoLeft) {
    return no(`Not enough Tempo (${cost} needed, ${s.active.tempoLeft} left)`, cost);
  }
  if (def.effects.some((e) => e.op === 'construct') && constructsUp(s) >= RULES.maxConstructs) return no(`Constructs full (${RULES.maxConstructs} out)`, cost);
  if (def.clamorCost && (s.clamor ?? 0) < def.clamorCost) return no(`Not enough Clamor (${def.clamorCost} needed, ${s.clamor ?? 0} now)`, cost);
  if (def.pact && !partnerOf(s, caster, def)) return no(`Needs the ${cat.classes[def.pact.find((id) => id !== caster.defId)!]?.name ?? 'other client'} standing`, cost);
  if (def.lootCost && (s.loot ?? 0) < def.lootCost) return no(`Not enough pocketed (${def.lootCost} needed, ${Math.max(0, s.loot ?? 0)} now)`, cost);
  if (def.needs?.clamor && (s.clamor ?? 0) < def.needs.clamor) return no(`The crowd is too quiet (${def.needs.clamor} Clamor needed, ${s.clamor ?? 0} now)`, cost);
  if (def.needs?.constructs && constructsUp(s) < def.needs.constructs) return no(def.needs.constructs > 1 ? `Needs ${def.needs.constructs} constructs out` : 'No construct out', cost);
  if (def.effects.some((e) => e.op === 'fire') && !shooters(cat, s).length) return no('No construct can act', cost);
  if (caster.afflictions.includes('fatalist') && givesBlock(def)) return no('Fatalist: no Block cards', cost);
  const install = def.effects.find((e) => e.op === 'install');
  if (install) {
    // Pythia Fibula (§6.5, L12): one more Numen slot for the classes it fits.
    const extra = modsOf(cat, caster).reduce((n, m) => n + (m.numenSlots && m.numenSlots.classes.includes(caster.defId as ClassId) ? m.numenSlots.amount : 0), 0);
    const slots = (cat.classes[caster.defId]?.numenSlots ?? 0) + extra;
    const used = s.programs.filter((p) => p.ownerId === caster.id).length;
    if (slots === 0) return no('No Numen slots', cost);
    if (used >= slots) return no(`Numen slots full (${used}/${slots})`, cost);
  }
  const { needsTarget, targets } = validTargets(s, caster, def);
  if (def.target === 'allyFlatlined' && targets.length === 0) return no('No ally in Flatline', cost);
  if (needsTarget && targets.length === 0) return no('No valid target', cost);
  if (def.target === 'allEnemies' && targets.length === 0) return no('No valid target', cost);
  return { playable: true, cost, needsTarget, targets };
}

/** Cards drawn for a new hand (§5.2), adjusted by Rattled / Lucid at the moment of drawing. */
function handDrawCount(u: Unit, rules?: FieldRule[]): number {
  let n: number = RULES.handSize;
  if (u.afflictions.includes('rattled')) n -= 1;
  if (u.virtues.includes('lucid')) n += 1;
  for (const r of rules ?? []) n -= r.drawLess ?? 0;
  return Math.max(1, n);
}

function drawCards(c: Ctx, u: Unit, n: number): void {
  const d = u.deck;
  if (!d) return;
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (d.draw.length === 0) {
      if (d.discard.length === 0) break;
      d.draw = shuffle(c.s.rng, d.discard);
      d.discard = [];
      emit(c, 'DeckReshuffled', { unitId: u.id, count: d.draw.length });
    }
    const id = d.draw.shift();
    if (id) {
      d.hand.push(id);
      drawn++;
    }
  }
  emit(c, 'CardsDrawn', { unitId: u.id, count: drawn });
}

function playCardInternal(
  c: Ctx,
  unitId: Id,
  cardId: Id,
  targetId: Id | undefined,
  opts: { asReaction: boolean; furorForced?: boolean },
): void {
  const u = c.s.units[unitId] as Unit;
  const def = cardDef(c, cardId);
  const cost = effectiveCost(c.s, u, def);
  const a = c.s.active;

  // Pay.
  if (opts.asReaction) {
    u.reactionDebt += cost;
  } else if (a) {
    a.tempoLeft -= cost;
    a.tempoSpent += cost;
    a.cardsPlayed += 1;
  }
  if (cost < def.cost + ruleSurcharge(c.s, def) || u.virtues.includes('surge')) {
    const oc = getStatus(u, 'overclocked');
    if (oc) u.statuses = u.statuses.filter((st) => st !== oc);
    if (u.virtues.includes('surge')) u.virtues = u.virtues.filter((v) => v !== 'surge');
  }
  if (u.deck) u.deck.hand = u.deck.hand.filter((id) => id !== cardId);

  emit(c, 'CardPlayed', {
    unitId,
    cardId,
    defId: def.id,
    targetId,
    cost,
    reaction: opts.asReaction,
    tempoLeft: a && !opts.asReaction ? a.tempoLeft : undefined,
  });
  // Campaign L18: a Mimus card spends the crowd's Clamor as it is played.
  if (def.clamorCost) {
    changeClamor(c, -def.clamorCost, 'spent');
    answer(c, 'spendClamor', u, [u], { def });
  }
  // Builds B8: the Fence pays with what this fight has put in the crew's pockets.
  if (def.lootCost) {
    c.s.loot = (c.s.loot ?? 0) - def.lootCost;
    emit(c, 'LootSpent', { unitId, denars: def.lootCost, total: c.s.loot });
  }

  // Burned Fibula (§6.6): Net cards give 1 more Strain.
  // Pythia Fibula (L12): Program Strain ×1.5, rounded up.
  const progMult = def.type === 'program' ? modsOf(c.cat, u).reduce((m, x) => m * (x.programStrainMult ?? 1), 1) : 1;
  const strain =
    Math.ceil((def.strain ?? 0) * progMult) +
    (def.tags.includes('net') && u.scars.includes('burned-fibula') ? 1 : 0) +
    (u.flawed?.includes(def.baseId ?? def.id) ? 1 : 0) +
    (def.type === 'program' ? (c.s.rules ?? []).reduce((n, r) => n + (r.programStrain ?? 0), 0) : 0);
  if (strain) changeStress(c, u, strain, 'strain');

  // Sync (§5.3): another ally played a card with the tag within the window.
  let effects: Effect[] = def.effects.map((e) => ({ ...e }));
  // Builds B1: the combo is read before anything the card does.
  const combo = def.combo && comboHolds(c.cat, c.s, unitId, def, targetId) ? def.combo : undefined;
  let lit = !!combo;
  if (def.sync && syncHolds(c.s, unitId, def)) {
    lit = true;
    emit(c, 'SyncTriggered', { unitId, cardId, tag: def.sync.tag });
    changeClamor(c, RULES.clamorSync + (u.traits?.includes('showman') ? RULES.clamorShowman : 0), 'sync');
    effects = mergeBonus(effects, def.sync.bonus);
  }
  if (combo) {
    emit(c, 'ComboTriggered', { unitId, cardId, targetId, when: combo.when.is });
    effects = mergeBonus(effects, combo.bonus);
  }
  // Builds B1: the Cue another client left for this card.
  if (u.cue && cueFits(u.cue, def)) {
    emit(c, 'CueTriggered', { unitId, cardId, fromId: u.cue.fromId, by: u.cue.cardId });
    effects = mergeBonus(effects, u.cue.bonus);
    delete u.cue;
    lit = true;
  }
  // Choragus and Pontifex Imagines (C100): in a full build, a card that goes off gives more.
  if (lit && u.fullBuild) {
    const { comboDamage = 0, comboBlock = 0 } = c.s.boons ?? {};
    const hit = def.type === 'attack' && comboDamage ? effects.find((e) => e.op === 'damage') : undefined;
    if (hit?.op === 'damage') hit.amount += comboDamage;
    if (comboBlock) effects.push({ op: 'block', amount: comboBlock, to: 'self' });
  }
  // Builds B1: Stances and Programs that add to the card itself.
  for (const h of auras(c.cat, c.s))
    h.def.triggers?.forEach((t, i) => {
      if (t.on !== 'play' || !t.bonus || !triggerFits(c.s, h, t, unitId, { def }) || !(t.always || useOnce(c, h, `t${i}`))) return;
      emit(c, 'AuraAnswered', { aura: h.id, unitId: h.owner.id, actorId: unitId, on: 'play' });
      effects = mergeBonus(effects, t.bonus);
    });

  // Votives (campaign L6): the first attack of the fight carries the firstAttack effects.
  if (def.type === 'attack' && !c.s.attacked?.length && c.s.votives?.length) {
    for (const vid of c.s.votives) {
      const v = c.cat.items[vid]?.votive;
      if (v?.trigger !== 'firstAttack') continue;
      emit(c, 'VotiveTriggered', { itemId: vid, trigger: 'firstAttack', unitId });
      effects = mergeBonus(effects, v.effects);
    }
  }
  if (def.type === 'attack') c.s.attacked = [...(c.s.attacked ?? []), unitId];

  const targetsAlly = def.target === 'ally' || def.target === 'allyFlatlined';
  let fizzled = false;
  if (targetsAlly && u.afflictions.includes('paranoid') && nextFloat(c.s.rng) < 1 / 3) {
    fizzled = true;
    emit(c, 'CardFizzled', { unitId, cardId, reason: 'paranoid' });
  }

  c.relieved = 0;
  if (!fizzled) {
    const struck = new Set<Unit>();
    for (const eff of effects) {
      if (c.s.result) break;
      const targets = resolveEffectTargets(c, u, targetId, def, eff);
      applyEffectTo(c, u, targets, eff, {
        isAttack: def.type === 'attack',
        furor: !!u.furor,
        tags: def.tags,
        fromCard: true,
        chosenId: targetId,
        cardId: def.id,
      });
      if (!eff.to || eff.to === 'target') for (const t of targets) struck.add(t);
    }
    if (!c.s.result) answer(c, 'play', u, [...struck], { def });
  }

  c.s.recentPlays.push({ unitId, cardId: def.id, tick: c.s.tick, tags: def.tags.slice() });
  // Campaign L13: count plays by base card for the Engram; the free Stabilize is spent.
  if (u.side === 'ally') (u.plays ??= {})[def.baseId ?? def.id] = (u.plays[def.baseId ?? def.id] ?? 0) + 1;
  if (c.s.boons?.freeStabilize && (def.baseId ?? def.id) === 'medicus.stabilize') delete c.s.boons.freeStabilize;
  // Echo (§6.7, L13): an Engram card may drag a Glitch in after it.
  if (u.echo?.includes(def.baseId ?? def.id) && nextFloat(c.s.rng) * 100 < RULES.echoGlitchPct) {
    emit(c, 'EchoGlitch', { unitId, cardId: def.id });
    addGlitch(c, u, 'glitch.static', 1);
  }

  // Card destination.
  if (u.deck) {
    if (def.keywords.includes('exhaust') || def.type === 'glitch') u.deck.exhausted.push(cardId);
    else u.deck.discard.push(cardId);
  }
  if (def.keywords.includes('overheat')) addGlitch(c, u, 'glitch.static', 1);

  if (u.afflictions.includes('abusive')) {
    const others = upAllies(c).filter((x) => x.id !== u.id);
    const victim = pick(c.s.rng, others);
    if (victim) changeStress(c, victim, RULES.abusiveStress, 'abusive');
  }
  if (u.afflictions.includes('reckless') && def.type === 'attack' && isUp(u)) {
    applyRawDamage(c, u, u, RULES.recklessSelfDamage, { ignoreBlock: true, cause: 'reckless' });
  }
  checkEnd(c);
}

function mergeBonus(base: Effect[], bonus: Effect[]): Effect[] {
  const out = base.map((e) => ({ ...e })) as Effect[];
  for (const b of bonus) {
    if (b.op === 'damage') {
      const d = out.find((e) => e.op === 'damage' && e.to === b.to);
      if (d && d.op === 'damage') {
        d.amount += b.amount;
        continue;
      }
    }
    if (b.op === 'block') {
      const d = out.find((e) => e.op === 'block' && e.to === b.to);
      if (d && d.op === 'block') {
        d.amount += b.amount;
        continue;
      }
    }
    out.push({ ...b });
  }
  return out;
}

/** Builds B10: who stands on the other side of a Foedus (with two of that class, whoever acts next). */
function partnerOf(s: CombatState, caster: Unit, def: CardDef): Unit | undefined {
  const other = def.pact?.find((id) => id !== caster.defId);
  return Object.values(s.units)
    .filter((u) => u.side === 'ally' && isUp(u) && !u.construct && u.id !== caster.id && u.defId === other)
    .sort((a, b) => a.nextAt - b.nextAt || a.slot - b.slot)[0];
}

function resolveEffectTargets(c: Ctx, caster: Unit, chosen: Id | undefined, def: CardDef, eff: Effect): Unit[] {
  const allies = upAllies(c);
  const to = eff.to ?? 'target';
  if (eff.op === 'draw' || eff.op === 'install' || eff.op === 'addGlitch' || eff.op === 'alert' || eff.op === 'clamor' || eff.op === 'construct' || eff.op === 'loot' || eff.op === 'stance' || eff.op === 'choir' || eff.op === 'fire' || eff.op === 'scrap') return [caster];
  switch (to) {
    case 'self':
      return [caster];
    case 'allEnemies':
      return enemiesOf(c.s).filter(isUp);
    case 'allAllies':
      return allies;
    case 'otherAllies':
      return allies.filter((a) => a.id !== caster.id);
    case 'lowestHpAlly': {
      const l = allies.slice().sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
      return l ? [l] : [];
    }
    case 'alliesExceptLowestHp': {
      const l = allies.slice().sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
      return allies.filter((a) => a !== l);
    }
    case 'nextAlly':
      return nextAlly(c, caster);
    case 'otherEnemies':
      return enemiesOf(c.s).filter((e) => isUp(e) && e.id !== chosen);
    case 'constructs':
      return allies.filter((a) => a.construct);
    case 'partner': {
      const p = partnerOf(c.s, caster, def);
      return p ? [p] : [];
    }
    default:
      break;
  }
  switch (def.target) {
    case 'self':
    case 'none':
      return [caster];
    case 'allEnemies':
      return enemiesOf(c.s).filter(isUp);
    case 'allAllies':
      return allies;
    default: {
      const t = unit(c, chosen);
      return t ? [t] : [];
    }
  }
}

/* ================================================================== */
/* Effects                                                            */
/* ================================================================== */

interface EffectMeta {
  fromEnemy?: boolean;
  isAttack?: boolean;
  furor?: boolean;
  /** Campaign L12: the card's tags (Mantis Blades on blade cards). */
  tags?: string[];
  /** Campaign L12: a consumable is the source (Garum Filter). */
  fromItem?: boolean;
  /** Honores M3: a card in the source's hand (capstone bonuses count only here). */
  fromCard?: boolean;
  cardId?: Id;
  /** Builds B1: the unit the player picked (Spread the Rot copies from it). */
  chosenId?: Id;
}

function applyEffectTo(c: Ctx, src: Unit | undefined, targets: Unit[], eff: Effect, meta: EffectMeta): void {
  const bonus = (key: NumericMod): number => (meta.fromCard && src ? modSum(c.cat, src, key) : 0);
  switch (eff.op) {
    case 'damage': {
      const amount = eff.amount + (eff.scale ? Math.min(eff.scale.max, Math.floor(eff.scale.mult * (eff.scale.per === 'relieved' ? (c.relieved ?? 0) : (src?.block ?? 0)))) : 0);
      for (const t of targets) {
        const hits = eff.hits ?? 1;
        const hpBefore = t.hp;
        for (let h = 0; h < hits && isUp(t) && !c.s.result; h++) dealHit(c, src, t, amount, meta);
        if (eff.killBelowPct !== undefined && isUp(t) && t.hp < (t.maxHp * eff.killBelowPct) / 100) {
          emit(c, 'Executed', { unitId: t.id, threshold: eff.killBelowPct });
          t.hp = 0;
          onZeroHp(c, t);
        }
        // Honores M9 (Vivisector): a blow that draws blood leaves a Scar. A Flatline gives its own.
        if (eff.scar && isUp(t) && t.hp < hpBefore && !c.s.result) rollScar(c, t);
        // Riposte (Honores M4): once per attack effect, whatever the number of hits.
        const back = getStatus(t, 'riposte')?.stacks ?? 0;
        if (back && meta.fromCard && meta.isAttack && src && isUp(src) && isUp(t) && !c.s.result) applyRawDamage(c, t, src, scaledDamage(c.s, back), { ignoreBlock: false, cause: 'riposte' });
        // Builds B3: a client with Riposte hands an enemy's blow back, unscaled.
        if (back && meta.fromEnemy && meta.isAttack && t.side === 'ally' && src && isUp(src) && isUp(t) && !c.s.result) applyRawDamage(c, t, src, back, { ignoreBlock: false, cause: 'riposte' });
      }
      if (meta.fromEnemy && meta.isAttack && src && targets[0]?.side === 'ally') answer(c, 'struck', targets[0], [src]);
      break;
    }
    case 'block':
      for (const t of targets) if (isUp(t)) gainBlock(c, t, eff.amount + bonus('blockBonus'));
      break;
    case 'heal':
      for (const t of targets) {
        if (!isUp(t)) continue;
        const before = t.hp;
        const share = t.side === 'ally' ? (c.s.rules ?? []).reduce((n, r) => (n * (r.healPct ?? 100)) / 100, 1) : 1;
        t.hp = Math.min(t.maxHp, t.hp + Math.floor(eff.amount * share));
        emit(c, 'Healed', { unitId: t.id, amount: t.hp - before, hpAfter: t.hp });
      }
      if (meta.fromCard) answer(c, 'heal', src, targets);
      break;
    case 'delay':
      for (const t of targets) if (isUp(t)) delayUnit(c, t, eff.ticks + (t.side === 'enemy' ? bonus('delayBonus') : 0));
      if (meta.fromCard) answer(c, 'delay', src, targets.filter((t) => t.side === 'enemy'));
      break;
    case 'accelerate':
      // Shattered Knee (§6.6): the caster's Accelerate is worth 1 less.
      for (const t of targets) if (isUp(t)) accelerateUnit(c, t, Math.max(0, eff.ticks - (src?.scars.includes('shattered-knee') ? 1 : 0)));
      break;
    case 'interrupt':
      {
        const stopped = targets.filter((t) => isUp(t) && interruptUnit(c, t));
        if (stopped.length && meta.fromCard) answer(c, 'interrupt', src, stopped);
      }
      break;
    case 'status':
      for (const t of targets) if (isUp(t)) addStatus(c, t, eff.status, eff.stacks + (t.side === 'enemy' && (eff.status === 'bleed' || eff.status === 'corrupt') ? bonus('poisonBonus') : 0), eff.duration);
      break;
    case 'removeStatuses':
      for (const t of targets) {
        const removed = t.statuses.filter((st) => eff.statuses.includes(st.id));
        t.statuses = t.statuses.filter((st) => !eff.statuses.includes(st.id));
        for (const st of removed) emit(c, 'StatusRemoved', { unitId: t.id, status: st.id });
      }
      break;
    case 'clearStatuses':
      for (const t of targets) {
        for (const st of t.statuses) emit(c, 'StatusRemoved', { unitId: t.id, status: st.id });
        t.statuses = [];
      }
      break;
    case 'draw':
      for (const t of targets) drawCards(c, t, eff.count);
      break;
    case 'stress': {
      const held = meta.fromCard && src && !c.quiet ? auras(c.cat, c.s).filter((h) => h.owner.id === src.id) : [];
      const dose = eff.amount > 0 && targets.some((t) => t.id !== src?.id) ? held.find((h) => h.def.doseRelief && fresh(c.s, h, 'dose')) : undefined;
      if (dose) useOnce(c, dose, 'dose');
      const cover = eff.amount < 0 ? held.find((h) => h.def.reliefBlock && fresh(c.s, h, 'relief')) : undefined;
      for (const t of targets) {
        if (t.dead) continue;
        const was = t.stress;
        // Garum Filter (§6.5, L12): Stress from consumables is halved.
        const mult = meta.fromItem && eff.amount > 0 ? modsOf(c.cat, t).reduce((m, x) => m * (x.itemStressMult ?? 1), 1) : 1;
        // Builds B9: Aliptes Measure eases every Dose, on top of the first one eased by the Stance.
        const ease = eff.amount > 0 && t.id !== src?.id ? bonus('doseEase') + (dose?.def.doseRelief ?? 0) : 0;
        const eased = ease ? Math.max(0, eff.amount - ease) : eff.amount;
        changeStress(c, t, Math.floor(eased * mult) - (eff.amount < 0 ? bonus('reliefBonus') : 0), 'effect');
        const off = Math.max(0, was - t.stress);
        if (eff.amount < 0) c.relieved = (c.relieved ?? 0) + off;
        // Held Note (builds B6): what the voice takes off turns into Block.
        if (cover && off && isUp(t)) {
          if (fresh(c.s, cover, 'relief')) useOnce(c, cover, 'relief');
          gainBlock(c, t, Math.min(off, cover.def.reliefBlock!));
        }
      }
      break;
    }
    case 'loseHp':
      for (const t of targets) if (isUp(t)) applyRawDamage(c, src, t, eff.amount, { ignoreBlock: true, cause: 'self' });
      break;
    case 'revive':
      for (const t of targets) if (t.flatline && !t.dead) revive(c, t, eff.hpPct + bonus('reviveBonusPct'));
      break;
    case 'summon':
      summonEnemies(c, src, eff.enemyId, eff.count, eff.hpPct);
      break;
    case 'purgeGlitches':
      for (const t of targets) {
        const d = t.deck;
        if (!d) continue;
        const isGlitch = (iid: Id) => c.cat.cards[c.s.cards[iid]?.defId ?? '']?.type === 'glitch';
        const n = [...d.draw, ...d.hand, ...d.discard].filter(isGlitch).length;
        d.draw = d.draw.filter((x) => !isGlitch(x));
        d.hand = d.hand.filter((x) => !isGlitch(x));
        d.discard = d.discard.filter((x) => !isGlitch(x));
        emit(c, 'GlitchesPurged', { unitId: t.id, count: n });
      }
      break;
    case 'install': {
      const owner = targets[0];
      if (!owner) break;
      c.s.programs.push({
        programId: eff.program,
        ownerId: owner.id,
        expiresAt: c.s.tick + eff.duration,
        spentOn: [],
      });
      emit(c, 'ProgramInstalled', { programId: eff.program, ownerId: owner.id, expiresAt: c.s.tick + eff.duration });
      // §6.2 Numen Slots: "every install gives Strain", in addition to the card's own Strain (A11).
      if (RULES.programInstallStrain > 0) changeStress(c, owner, RULES.programInstallStrain, 'strain');
      const cover = bonus('programBlock');
      if (cover) for (const a of upAllies(c)) gainBlock(c, a, cover);
      break;
    }
    case 'addGlitch':
      for (const t of targets) addGlitch(c, t, eff.glitch, eff.count);
      break;
    case 'alert':
      c.s.alert += eff.amount;
      emit(c, 'AlertRaised', { amount: eff.amount, alert: c.s.alert });
      break;
    case 'clamor':
      changeClamor(c, eff.amount + (eff.amount > 0 ? bonus('clamorBonus') : 0), 'card');
      break;
    case 'construct':
      deployConstruct(c, src, eff.constructId);
      break;
    case 'loot': {
      const denars = eff.denars + bonus('lootBonus');
      c.s.loot = (c.s.loot ?? 0) + denars;
      emit(c, 'LootPocketed', { unitId: src?.id, denars, total: c.s.loot });
      if (meta.fromCard && src) answer(c, 'loot', src, [src]);
      break;
    }
    case 'rule':
      imposeRule(c, src, eff.rule, eff.duration);
      break;
    case 'muster':
      for (const e of enemiesOf(c.s)) if (isUp(e) && e.id !== src?.id) e.nextAt = Math.min(e.nextAt, c.s.tick + 1);
      emit(c, 'Mustered', { unitId: src?.id, tick: c.s.tick + 1 });
      break;
    case 'duel': {
      const t = targets.find(isUp);
      if (!t || !src) break;
      endDuel(c, src);
      src.duel = t.id;
      if (!hasStatus(t, 'challenged')) addStatus(c, t, 'challenged', 1);
      break;
    }
    case 'collect':
      for (const t of targets) {
        if (t.flatline && !t.dead) {
          // Never at once: the crew always sees it coming one tick ahead.
          const at = Math.max(c.s.tick + 1, t.flatline.tollAt - eff.ticks);
          emit(c, 'TollHastened', { unitId: t.id, by: src?.id, ticks: t.flatline.tollAt - at, tollAt: at });
          t.flatline = { ...t.flatline, tollAt: at };
        } else if (isUp(t)) dealHit(c, src, t, eff.amount, meta);
      }
      break;
    case 'purify':
      for (const t of targets) {
        const block = t.block;
        t.block = 0;
        const gone = c.s.programs.filter((p) => p.ownerId === t.id);
        c.s.programs = c.s.programs.filter((p) => p.ownerId !== t.id);
        if (block || gone.length) emit(c, 'Purified', { unitId: t.id, block, programs: gone.map((p) => p.programId) });
      }
      break;
    case 'steal':
      if (!src) break;
      src.stolen = (src.stolen ?? 0) + eff.denars;
      emit(c, 'LootStolen', { unitId: src.id, denars: eff.denars, total: src.stolen });
      break;
    case 'flee':
      if (!src || !isUp(src)) break;
      c.s.loot = (c.s.loot ?? 0) - (src.stolen ?? 0);
      emit(c, 'EnemyFled', { unitId: src.id, denars: src.stolen ?? 0 });
      Object.assign(src, { dead: true, fled: true, block: 0, statuses: [] });
      delete src.intent;
      endDuel(c, src);
      endRules(c, (r) => r.sourceId === src.id);
      checkAlone(c);
      checkEnd(c);
      break;
    case 'raise':
      raiseFallen(c, src, eff.hpPct);
      break;
    case 'echo':
      playShade(c, src, targets, meta);
      break;
    case 'cue':
      for (const t of targets) {
        if (!isUp(t) || t.side !== 'ally' || t.construct) continue;
        t.cue = { ...(eff.tag ? { tag: eff.tag } : {}), bonus: clone(eff.bonus), fromId: src?.id ?? t.id, cardId: meta.cardId ?? '' };
        emit(c, 'CueSet', { unitId: t.id, fromId: src?.id, tag: eff.tag });
      }
      break;
    case 'stance': {
      const def = c.cat.stances[eff.stance];
      if (!def || !src) break;
      // It holds until another replaces it, a Flatline or the end of the fight, unless the card says for how long.
      src.stance = { id: def.id, ...(eff.duration ? { expiresAt: c.s.tick + eff.duration } : {}) };
      emit(c, 'StanceTaken', { unitId: src.id, stance: def.id, expiresAt: src.stance.expiresAt });
      for (const e of def.onTake ?? []) applyEffectTo(c, src, [src], e, {});
      break;
    }
    case 'burst':
      for (const t of targets) burst(c, t, eff);
      break;
    case 'spread': {
      const from = meta.chosenId ? c.s.units[meta.chosenId] : undefined;
      const stacks = Math.ceil((((from && getStatus(from, eff.status)?.stacks) || 0) * eff.pct) / 100);
      if (stacks) for (const t of targets) if (isUp(t)) addStatus(c, t, eff.status, stacks);
      break;
    }
    case 'choir':
      for (const p of c.s.programs.filter((x) => x.ownerId === src?.id)) {
        p.expiresAt += eff.ticks;
        emit(c, 'ProgramExtended', { programId: p.programId, ownerId: p.ownerId, expiresAt: p.expiresAt });
        for (const a of upAllies(c).filter((x) => !x.construct)) for (const e of c.cat.programs[p.programId]?.onAllyTurnStart ?? []) applyEffectTo(c, src, [a], e, {});
      }
      break;
    case 'fire': {
      const line = shooters(c.cat, c.s);
      for (const u of eff.all ? line : line.slice(0, 1)) for (let n = 0; n < (eff.times ?? 1) && !c.s.result; n++) constructActs(c, u);
      break;
    }
    case 'scrap': {
      const line = Object.values(c.s.units)
        .filter((u) => u.construct && isUp(u))
        .sort((a, b) => constructWorth(c.cat, a) - constructWorth(c.cat, b) || a.hp - b.hp);
      for (const u of eff.all ? line : line.slice(0, 1)) {
        loseConstruct(c, u, true);
        if (eff.blast && !c.s.result) applyEffectTo(c, src, enemiesOf(c.s).filter(isUp), { op: 'damage', amount: eff.blast }, { isAttack: true });
      }
      break;
    }
  }
}

/* ================================================================== */
/* Builds B1: Stances, Programs that answer, bursts, constructs on call */
/* ================================================================== */

function stanceOf(c: Ctx, u: Unit): AuraDef | undefined {
  return u.stance ? c.cat.stances[u.stance.id] : undefined;
}

/** Marks a once-per-turn part of an aura as used; false when it already was. */
function useOnce(c: Ctx, h: HeldAura, key: string): boolean {
  if (!fresh(c.s, h, key)) return false;
  h.mem.spent = { ...h.mem.spent, [key]: c.s.turn };
  return true;
}

/** Every Stance and Program with something to say about what `actor` just did to `targets`. */
function answer(c: Ctx, on: TriggerDef['on'], actor: Unit | undefined, targets: Unit[], info: { def?: CardDef; tempoSpent?: number } = {}): void {
  if (c.quiet || !actor || actor.side !== 'ally' || !targets.length || c.s.result) return;
  c.quiet = true;
  for (const h of auras(c.cat, c.s))
    h.def.triggers?.forEach((t, i) => {
      if (t.on !== on || !t.effects || !triggerFits(c.s, h, t, actor.id, info) || !(t.always || useOnce(c, h, `t${i}`))) return;
      emit(c, 'AuraAnswered', { aura: h.id, unitId: h.owner.id, actorId: actor.id, on });
      for (const eff of t.effects) {
        if (c.s.result) break;
        const to = eff.to === 'self' ? [h.owner] : eff.to === 'nextAlly' ? nextAlly(c, actor) : targets;
        applyEffectTo(c, actor, to, eff, { isAttack: info.def?.type === 'attack', ...(info.def ? { tags: info.def.tags } : {}) });
      }
    });
  c.quiet = false;
}

/** The client who acts next, the caster aside. */
function nextAlly(c: Ctx, caster: Unit): Unit[] {
  return upAllies(c)
    .filter((a) => !a.construct && a.id !== caster.id)
    .sort((a, b) => a.nextAt - b.nextAt || a.slot - b.slot)
    .slice(0, 1);
}

function burst(c: Ctx, t: Unit, eff: Extract<Effect, { op: 'burst' }>): void {
  let left = eff.max;
  for (const id of eff.statuses) {
    const st = getStatus(t, id);
    if (!st || !isUp(t)) continue;
    let dmg = 0;
    if (eff.how === 'tick') {
      for (let n = 0; n < (eff.times ?? 1) && st.stacks > 0; n++) dmg += st.stacks--;
    } else {
      dmg = eff.how === 'all' ? (st.stacks * (st.stacks + 1)) / 2 : st.stacks * (eff.per ?? 1);
      st.stacks = 0;
    }
    if (st.stacks <= 0) t.statuses = t.statuses.filter((x) => x !== st);
    dmg = Math.min(dmg, left);
    left -= dmg;
    if (dmg > 0) applyRawDamage(c, undefined, t, dmg, { ignoreBlock: id === 'corrupt', cause: id });
  }
}

/** How much a construct does when it acts: orders which one fires first and which one is scrap. */
function constructWorth(cat: Catalog, u: Unit): number {
  return (cat.constructs[u.defId]?.effects ?? []).reduce((n, e) => n + (e.op === 'damage' ? 2 * e.amount * (e.hits ?? 1) : e.op === 'heal' ? e.amount : 0), 0);
}

/** Constructs that can act, the strongest first. */
function shooters(cat: Catalog, s: CombatState): Unit[] {
  return Object.values(s.units)
    .filter((u) => u.construct && isUp(u) && !!cat.constructs[u.defId]?.effects?.length)
    .sort((a, b) => constructWorth(cat, b) - constructWorth(cat, a) || b.hp - a.hp);
}

function loseConstruct(c: Ctx, u: Unit, scrapped = false): void {
  // L19: a construct is scrap at 0 HP: no Flatline, no Toll, no Stress for the crew.
  Object.assign(u, { dead: true, hp: 0, block: 0, statuses: [] });
  emit(c, 'ConstructDestroyed', { unitId: u.id, ...(scrapped ? { scrapped } : {}) });
  const builder = u.builtBy ? c.s.units[u.builtBy] : undefined;
  if (isUp(builder)) answer(c, 'constructLost', builder, [builder]);
}

/** Hierophant of Dis (Honores M9): the last enemy that fell gets up, once each; elites and bosses stay down. */
function raiseFallen(c: Ctx, src: Unit | undefined, hpPct: number): void {
  if (enemiesOf(c.s).filter(isUp).length >= RULES.maxEnemies) return;
  const u = Object.values(c.s.units)
    .filter((e) => e.side === 'enemy' && e.dead && !e.fled && !e.raised && e.id !== src?.id && !c.cat.enemies[e.defId]?.elite && !c.cat.enemies[e.defId]?.boss)
    .sort((a, b) => (b.diedAt ?? 0) - (a.diedAt ?? 0) || a.slot - b.slot)[0];
  if (!u) return;
  delete u.dead;
  delete u.stolen;
  delete u.pattern;
  delete u.phase;
  u.raised = true;
  u.hp = Math.max(1, Math.floor((u.maxHp * hpPct) / 100));
  u.nextAt = c.s.tick + RULES.summonDelay;
  u.intent = { intentId: c.cat.enemies[u.defId]!.pattern[0]!, patternIndex: 0 };
  emit(c, 'EnemyRaised', { unitId: u.id, by: src?.id, hp: u.hp });
  selectIntentTarget(c, u);
}

/**
 * What a client's card does in the hands of its Engram Shade (Honores M9): the harm goes to the target,
 * the care stays with the Shade, damage at `RULES.shadeDamage` (cards are priced for three hits a turn).
 */
export function shadeEffects(cat: Catalog, cardId: Id): { harm: Effect[]; self: Effect[] } {
  const harm: Effect[] = [];
  const self: Effect[] = [];
  const HURTS: StatusId[] = ['marked', 'bleed', 'corrupt', 'weak', 'exposed'];
  for (const e of cat.cards[cardId]?.effects ?? []) {
    if (e.op === 'damage') harm.push({ op: 'damage', amount: Math.round(e.amount * RULES.shadeDamage), ...(e.hits ? { hits: e.hits } : {}) });
    else if (e.op === 'status' && HURTS.includes(e.status)) harm.push({ op: 'status', status: e.status, stacks: e.stacks, ...(e.duration ? { duration: e.duration } : {}) });
    else if (e.op === 'delay') harm.push({ op: 'delay', ticks: e.ticks });
    else if (e.op === 'interrupt') harm.push({ op: 'delay', ticks: 2 });
    else if (e.op === 'block' || e.op === 'heal') self.push({ op: e.op, amount: e.amount });
  }
  // A card with no blow in it still comes with the Shade's own touch.
  if (!harm.some((e) => e.op === 'damage')) harm.unshift({ op: 'damage', amount: RULES.shadeTouch });
  return { harm, self };
}

function playShade(c: Ctx, src: Unit | undefined, targets: Unit[], meta: EffectMeta): void {
  if (!src?.shade) return;
  const { harm, self } = shadeEffects(c.cat, src.shade.cardId);
  emit(c, 'ShadePlayed', { unitId: src.id, cardId: src.shade.cardId, ...(src.shade.name ? { name: src.shade.name } : {}) });
  for (const e of harm) if (!c.s.result && isUp(src)) applyEffectTo(c, src, targets, e, meta);
  for (const e of self) if (!c.s.result && isUp(src)) applyEffectTo(c, src, [src], e, meta);
  // Honores M15: the next of the dead speaks at the next Echo.
  if (src.voices?.length) {
    src.voice = ((src.voice ?? 0) + 1) % src.voices.length;
    src.shade = { ...src.voices[src.voice]! };
  }
}

/** The challenge ends when the duellist falls or picks someone else (Honores M4). */
function endDuel(c: Ctx, u: Unit): void {
  const id = u.duel;
  if (!id) return;
  delete u.duel;
  const t = c.s.units[id];
  if (t && !enemiesOf(c.s).some((e) => isUp(e) && e.duel === id)) t.statuses = t.statuses.filter((st) => st.id !== 'challenged');
}

function gainBlock(c: Ctx, t: Unit, amount: number): void {
  t.block += amount;
  emit(c, 'BlockGained', { unitId: t.id, amount, block: t.block });
}

/** An enemy hit's printed damage in this fight (Honores M0: contracts replayed in a later Lustrum hit harder). */
export function scaledDamage(s: CombatState, amount: number): number {
  return Math.round(amount * (s.enemyScale ?? 1));
}

/** An intent's label with the damage it really deals in this fight. */
export function intentLabel(cat: Catalog, s: CombatState, intentId: Id, unitId?: Id, /** Echoes this enemy plays before that one (Honores M15). */ echoes = 0): string {
  const def = cat.intents[intentId];
  if (!def) return intentId;
  // Honores M9: a Shade shows the card it is about to play.
  const who = unitId ? s.units[unitId] : undefined;
  const shade = who?.voices?.length ? who.voices[((who.voice ?? 0) + echoes) % who.voices.length] : who?.shade;
  if (shade && def.effects.some((e) => e.op === 'echo')) {
    const blow = shadeEffects(cat, shade.cardId).harm.find((e) => e.op === 'damage');
    const n = blow?.op === 'damage' ? ` ${scaledDamage(s, blow.amount)}${blow.hits && blow.hits > 1 ? `×${blow.hits}` : ''}` : '';
    return `${cat.cards[shade.cardId]?.name ?? 'Echo'}${n}`;
  }
  const hit = def.effects.find((e) => e.op === 'damage' || e.op === 'collect');
  if (!hit || (hit.op !== 'damage' && hit.op !== 'collect') || (s.enemyScale ?? 1) === 1) return def.label;
  return def.label.replace(new RegExp(`(?<!\\d)${hit.amount}(?!\\d)`), String(scaledDamage(s, hit.amount)));
}

/**
 * Damage pipeline (documented in DECISIONS):
 * base (enemies: × enemyScale, rounded; Honores M0) (+ Focused) + Marked → × Weak/Empowered/Furor/Exposed → floor → Janus Gate → Block → HP.
 */
function dealHit(c: Ctx, src: Unit | undefined, t: Unit, base: number, meta: EffectMeta): void {
  let dmg = meta.fromEnemy ? scaledDamage(c.s, base) : base;
  // Mantis Blades (§6.5, L12): blade cards hit harder.
  if (src && meta.tags?.includes('blade')) dmg += modSum(c.cat, src, 'bladeBonus');
  if (src?.virtues.includes('focused')) dmg += RULES.focusedBonus;
  // Primipilus Imago (C100).
  if (src?.fullBuild && meta.fromCard && t.side === 'enemy') dmg += c.s.boons?.hitDamage ?? 0;
  const marked = getStatus(t, 'marked');
  if (marked && marked.stacks > 0) {
    dmg += RULES.markedBonus;
    // Paper Trail (builds B8): the first Marked of an ally turn is not spent.
    const spare = src?.side === 'ally' && t.side === 'enemy' ? auras(c.cat, c.s).find((h) => h.def.sparesMark && fresh(c.s, h, 'mark')) : undefined;
    if (spare) useOnce(c, spare, 'mark');
    else marked.stacks -= 1;
    if (marked.stacks <= 0) t.statuses = t.statuses.filter((st) => st !== marked);
  }
  // A duel (Honores M4): the duellist hits its client harder.
  if (src?.duel === t.id && hasStatus(t, 'challenged')) dmg += scaledDamage(c.s, RULES.duelBonus);
  let mult = 1;
  if (src && hasStatus(src, 'weak')) mult *= RULES.weakMultiplier;
  if (src && hasStatus(src, 'empowered')) mult *= RULES.empoweredMultiplier;
  if (meta.furor) mult *= RULES.furorDamageMultiplier;
  if (hasStatus(t, 'exposed')) mult *= RULES.exposedMultiplier;
  dmg = Math.floor(dmg * mult);
  // Honores M14: the guards step in front of whoever they protect.
  const ward = wardOf(c.cat, c.s, t);
  if (ward) {
    const kept = Math.floor((dmg * (100 - ward)) / 100);
    if (kept < dmg) emit(c, 'Warded', { unitId: t.id, amount: dmg - kept });
    dmg = kept;
  }
  if (meta.fromEnemy && t.side === 'ally') {
    for (const p of c.s.programs) {
      const red = c.cat.programs[p.programId]?.firstEnemyHitReduction;
      if (red && !p.spentOn.includes(t.id)) {
        p.spentOn.push(t.id);
        const prevented = Math.min(dmg, red);
        dmg -= prevented;
        emit(c, 'DamagePrevented', { unitId: t.id, amount: prevented, programId: p.programId });
      }
    }
  }
  applyRawDamage(c, src, t, dmg, { ignoreBlock: false, cause: 'hit' });
}

function applyRawDamage(
  c: Ctx,
  src: Unit | undefined,
  t: Unit,
  amount: number,
  opts: { ignoreBlock: boolean; cause: string },
): void {
  if (!isUp(t)) return;
  let blocked = 0;
  if (!opts.ignoreBlock && t.block > 0) {
    blocked = Math.min(t.block, amount);
    t.block -= blocked;
  }
  const hpLoss = amount - blocked;
  t.hp = Math.max(0, t.hp - hpLoss);
  emit(c, 'DamageDealt', {
    sourceId: src?.id,
    targetId: t.id,
    amount,
    blocked,
    hpLoss,
    hpAfter: t.hp,
    cause: opts.cause,
  });
  if (t.hp <= 0) onZeroHp(c, t);
  else if (t.side === 'enemy') checkPhase(c, t);
}

function onZeroHp(c: Ctx, t: Unit): void {
  if (t.construct) {
    loseConstruct(c, t);
  } else if (t.side === 'enemy') {
    t.dead = true;
    t.block = 0;
    t.statuses = [];
    delete t.intent;
    t.diedAt = c.s.tick;
    emit(c, 'EnemyKilled', { unitId: t.id });
    if (t.stolen) {
      emit(c, 'LootRecovered', { unitId: t.id, denars: t.stolen });
      delete t.stolen;
    }
    endDuel(c, t);
    endRules(c, (r) => r.sourceId === t.id);
    changeClamor(c, RULES.clamorKill, 'kill');
    checkAlone(c);
  } else {
    flatline(c, t);
  }
  checkEnd(c);
}

function flatline(c: Ctx, u: Unit): void {
  if (u.flatline || u.dead) return;
  const others = upAllies(c).filter((a) => a.id !== u.id);
  const bonus = others.reduce((m, a) => Math.max(m, c.cat.classes[a.defId]?.tollBonus ?? 0), 0);
  u.hp = 0;
  u.block = 0;
  u.statuses = [];
  delete u.cue;
  delete u.stance;
  // Gladiator Imago (§8.6, L13): the first Flatline of the munus holds on longer.
  const boon = c.s.boons?.toll ?? 0;
  if (boon) delete c.s.boons!.toll;
  u.flatline = { tollAt: c.s.tick + RULES.tollBase + bonus + boon };
  if (u.deck) {
    u.deck.discard.push(...u.deck.hand);
    u.deck.hand = [];
  }
  if (c.s.active?.unitId === u.id) {
    c.s.active = undefined;
    emit(c, 'TurnEnded', { unitId: u.id, flatlined: true });
  }
  emit(c, 'UnitFlatlined', { unitId: u.id, tollAt: u.flatline.tollAt });
  for (const a of others) changeStress(c, a, RULES.flatlineAllyStress, 'flatline');
  // Honores M9: the Acolytes of Dis feed on it.
  for (const e of enemiesOf(c.s)) {
    const heal = c.cat.enemies[e.defId]?.flatlineHeal;
    if (heal && isUp(e)) applyEffectTo(c, e, [e], { op: 'heal', amount: heal }, {});
  }
  retargetFallen(c);
  // Devotio (§9.1, L14): a loyal house drags its first fallen back up at once.
  if (u.side === 'ally' && c.s.boons?.devotio) {
    delete c.s.boons.devotio;
    emit(c, 'DevotioStabilized', { unitId: u.id });
    revive(c, u, RULES.devotioReviveHp);
  }
}

function revive(c: Ctx, u: Unit, pct: number): void {
  u.flatline = undefined;
  u.hp = Math.max(1, Math.floor((u.maxHp * pct) / 100));
  u.nextAt = c.s.tick + RULES.reviveReturn;
  emit(c, 'UnitStabilized', { unitId: u.id, hp: u.hp, nextAt: u.nextAt });
  changeStress(c, u, RULES.reviveStress, 'revive');
  retargetFallen(c);
  rollScar(c, u);
}

function rollScar(c: Ctx, u: Unit): void {
  const scripted = c.s.scriptedScar && !u.scars.includes(c.s.scriptedScar) ? c.s.scriptedScar : undefined;
  const scar = scripted ?? pick(c.s.rng, c.cat.scars.filter((s) => !u.scars.includes(s)));
  if (scripted) delete c.s.scriptedScar;
  if (scar) {
    u.scars.push(scar);
    emit(c, 'ScarRolled', { unitId: u.id, scar, scripted: !!scripted });
    applyScarOnGain(c, u, scar);
  }
}

/** Scars that change a unit at once (§6.6). The others act where their rule applies. */
function applyScarOnGain(c: Ctx, u: Unit, scar: Id): void {
  if (scar === 'cold-lungs') {
    u.maxHp = Math.max(1, u.maxHp - RULES.scarColdLungsMaxHp);
    u.hp = Math.min(u.hp, u.maxHp);
    emit(c, 'MaxHpChanged', { unitId: u.id, delta: -RULES.scarColdLungsMaxHp, maxHp: u.maxHp });
  }
}

function addStatus(c: Ctx, t: Unit, id: StatusId, stacks: number, duration?: number): void {
  const existing = getStatus(t, id);
  const expiresAt = duration !== undefined ? c.s.tick + duration : undefined;
  if (existing) {
    existing.stacks += duration !== undefined ? 0 : stacks;
    if (duration !== undefined) {
      existing.stacks = Math.max(existing.stacks, stacks);
      existing.expiresAt = Math.max(existing.expiresAt ?? 0, expiresAt ?? 0);
    }
  } else {
    t.statuses.push(expiresAt !== undefined ? { id, stacks, expiresAt } : { id, stacks });
  }
  emit(c, 'StatusApplied', { unitId: t.id, status: id, stacks: getStatus(t, id)?.stacks, expiresAt });
}

function delayUnit(c: Ctx, t: Unit, ticks: number): void {
  let n = ticks;
  let diminished = false;
  if (t.lastDelayedAt !== undefined && c.s.tick - t.lastDelayedAt <= RULES.delayDiminishWindow) {
    n = Math.floor(ticks / 2);
    diminished = true;
  }
  t.lastDelayedAt = c.s.tick;
  t.nextAt += n;
  emit(c, 'Delayed', { unitId: t.id, ticks: n, diminished, nextAt: t.nextAt });
  if (t.side === 'enemy' && n > 0) changeClamor(c, RULES.clamorDelay, 'delay');
}

/** Clamor (D7, campaign L15): the crowd's favour, clamped to 0..clamorMax. */
function changeClamor(c: Ctx, delta: number, cause: string): void {
  const before = c.s.clamor ?? 0;
  const after = Math.max(0, Math.min(RULES.clamorMax, before + delta));
  if (after === before) return;
  c.s.clamor = after;
  emit(c, 'ClamorChanged', { delta: after - before, clamor: after, cause });
}

function accelerateUnit(c: Ctx, t: Unit, ticks: number): void {
  if (c.s.active?.unitId === t.id) {
    c.s.active.selfAccelerate += ticks;
    emit(c, 'Accelerated', { unitId: t.id, ticks, pendingSelf: true });
    return;
  }
  const before = t.nextAt;
  t.nextAt = Math.max(c.s.tick + 1, t.nextAt - ticks);
  emit(c, 'Accelerated', { unitId: t.id, ticks: before - t.nextAt, nextAt: t.nextAt });
}

function interruptUnit(c: Ctx, t: Unit): boolean {
  if (t.side !== 'enemy' || !t.intent) return false;
  const cur = intentDef(c.cat, t.intent.intentId);
  if (!cur.heavy) {
    emit(c, 'InterruptIgnored', { unitId: t.id, intentId: cur.id });
    return false;
  }
  const pat = patternOf(c.cat, t);
  const len = pat.length || 1;
  const idx = (t.intent.patternIndex + 1) % len;
  const nextId = pat[idx] ?? cur.id;
  const next = intentDef(c.cat, nextId);
  t.intent = { intentId: nextId, patternIndex: idx };
  // §5.8: the replacement intent runs after its own delay, counted from now.
  t.nextAt = c.s.tick + next.delay;
  emit(c, 'IntentInterrupted', { unitId: t.id, cancelled: cur.id, next: nextId, resolveAt: t.nextAt });
  const actor = c.s.active ? c.s.units[c.s.active.unitId] : undefined;
  changeClamor(c, RULES.clamorInterrupt + (actor?.traits?.includes('showman') ? RULES.clamorShowman : 0), 'interrupt');
  silenceOrders(c, t);
  selectIntentTarget(c, t);
  return true;
}

function addGlitch(c: Ctx, u: Unit, glitch: Id, count: number): void {
  if (!u.deck || !c.cat.cards[glitch]) return;
  for (let i = 0; i < count; i++) {
    const id = `${u.id}.g${c.s.serial++}`;
    c.s.cards[id] = { id, defId: glitch, ownerId: u.id };
    u.deck.discard.push(id);
    emit(c, 'GlitchAdded', { unitId: u.id, cardId: id });
  }
}

/* ================================================================== */
/* Stress, Resolve, Furor (§5.6)                                      */
/* ================================================================== */

export function resolveThreshold(u: Unit): number {
  return Math.max(
    RULES.resolveMin,
    RULES.resolveBase - RULES.resolvePerLoad * u.chromeLoad + RULES.resolvePerLevel * u.level,
  );
}

function resolveStepsFor(u: Unit, stress: number): number {
  const t = resolveThreshold(u);
  if (stress < t) return 0;
  return 1 + Math.floor((Math.min(stress, RULES.stressMax - 1) - t) / RULES.resolveStep);
}

function changeStress(c: Ctx, u: Unit, amount: number, cause: string): void {
  if (u.side !== 'ally' || u.dead || u.construct) return;
  if (amount > 0 && u.virtues.includes('stoic')) {
    emit(c, 'StressIgnored', { unitId: u.id, amount, cause });
    return;
  }
  // Cold (§6.9): takes 10% less Stress, rounded in the client's favour.
  if (amount > 0 && u.traits?.includes('cold')) amount = Math.floor(amount * (1 - RULES.traitColdStressCut));
  const before = u.stress;
  u.stress = Math.max(0, Math.min(RULES.stressMax, u.stress + amount));
  if (u.stress === before) return;
  emit(c, 'StressChanged', { unitId: u.id, delta: u.stress - before, stress: u.stress, cause });
  if (amount <= 0) return;
  if (u.stress >= RULES.stressMax) {
    if (!u.furor) {
      u.furor = { turnsLeft: RULES.furorTurns };
      emit(c, 'FurorStarted', { unitId: u.id });
      changeClamor(c, RULES.clamorFuror, 'furor');
    }
    return;
  }
  const steps = resolveStepsFor(u, u.stress);
  while (u.resolveStepsCrossed < steps) {
    u.resolveStepsCrossed += 1;
    resolveCheck(c, u);
  }
}

function resolveCheck(c: Ctx, u: Unit): void {
  const roll = rollD6(c.s.rng);
  const total = roll + u.resolveStat;
  if (total <= 3) {
    const pool = AFFLICTIONS.filter((a) => !u.afflictions.includes(a));
    const a = pick(c.s.rng, pool);
    if (a) u.afflictions.push(a);
    emit(c, 'ResolveCheck', { unitId: u.id, roll, total, outcome: 'affliction', condition: a });
  } else if (total <= 5) {
    emit(c, 'ResolveCheck', { unitId: u.id, roll, total, outcome: 'steady' });
    u.stress = Math.max(0, u.stress - RULES.steadyRelief);
    emit(c, 'StressChanged', { unitId: u.id, delta: -RULES.steadyRelief, stress: u.stress, cause: 'steady' });
  } else {
    const pool = VIRTUES.filter((v) => !u.virtues.includes(v));
    const v = pick(c.s.rng, pool);
    if (v) u.virtues.push(v);
    emit(c, 'ResolveCheck', { unitId: u.id, roll, total, outcome: 'virtue', condition: v });
    if (v === 'inspiring') {
      for (const a of upAllies(c)) if (a.id !== u.id) changeStress(c, a, -RULES.inspiringRelief, 'inspiring');
    }
  }
}

/** Furor (§5.6): AI plays the strongest playable card, 20% chance to hit an ally. */
function runFuror(c: Ctx, u: Unit): void {
  emit(c, 'FurorTurn', { unitId: u.id, turnsLeft: u.furor?.turnsLeft });
  for (let guard = 0; guard < 12; guard++) {
    if (c.s.result || c.s.active?.unitId !== u.id || !u.deck) break;
    const options = u.deck.hand
      .map((id) => ({ id, def: cardDef(c, id), p: cardPlayability(c.cat, c.s, id) }))
      .filter((o) => o.p.playable)
      .sort((a, b) => b.p.cost - a.p.cost || (a.def.type === 'attack' ? -1 : 1));
    const best = options[0];
    if (!best) break;
    let target: Id | undefined;
    if (best.p.needsTarget) {
      if (best.def.target === 'enemy' && nextFloat(c.s.rng) < RULES.furorFriendlyFireChance) {
        target = pick(c.s.rng, upAllies(c).filter((a) => a.id !== u.id))?.id ?? pick(c.s.rng, best.p.targets);
        emit(c, 'FurorFriendlyFire', { unitId: u.id, targetId: target });
      } else {
        target = pick(c.s.rng, best.p.targets);
      }
    }
    playCardInternal(c, u.id, best.id, target, { asReaction: false, furorForced: true });
  }
  if (c.s.active?.unitId === u.id) endTurnInternal(c);
}

/* ================================================================== */
/* End conditions                                                     */
/* ================================================================== */

function checkEnd(c: Ctx): void {
  if (c.s.result) return;
  const enemies = enemiesOf(c.s);
  const allies = alliesOf(c.s);
  let result: CombatState['result'];
  if (enemies.every((e) => !isUp(e))) result = 'victory';
  else if (allies.filter((a) => !a.construct).every((a) => !isUp(a))) result = 'defeat';
  if (result) {
    c.s.result = result;
    c.s.active = undefined;
    emit(c, 'CombatEnded', { result });
  }
}

type NumericMod = { [K in keyof UnitMods]-?: NonNullable<UnitMods[K]> extends number ? K : never }[keyof UnitMods];

/** Combat mods of a unit: its implants (L12) and talents (L13). */
function modsOf(cat: Catalog, u: { implants?: readonly Id[]; talents?: readonly Id[] }): UnitMods[] {
  const all: Array<UnitMods | undefined> = [...(u.implants ?? []).map((id) => cat.implants[id]), ...(u.talents ?? []).map((id) => cat.talents[id])];
  return all.filter((m): m is UnitMods => !!m);
}

/** Sum of a numeric mod field over a unit's implants and talents. */
function modSum(cat: Catalog, u: { implants?: readonly Id[]; talents?: readonly Id[] }, key: NumericMod): number {
  return modsOf(cat, u).reduce((n, m) => n + (m[key] ?? 0), 0);
}

/** The next `n` intents of an enemy's pattern after the current one (Argus Optics, L12). Deterministic. */
export function upcomingIntents(cat: Catalog, s: CombatState, unitId: Id, n: number): Id[] {
  const u = s.units[unitId];
  if (!u?.intent || !cat.enemies[u.defId] || n <= 0) return [];
  const pat = patternOf(cat, u);
  const out: Id[] = [];
  for (let k = 1; k <= n; k++) out.push(pat[(u.intent.patternIndex + k) % pat.length]!);
  return out;
}

/** How far ahead the crew sees (Argus Optics) and whether a Blind Eye hides the farthest enemy (§6.5–6.6, L12). */
export function crewSight(cat: Catalog, s: CombatState): { ahead: number; hideFar: boolean } {
  const allies = Object.values(s.units).filter((u) => u.side === 'ally' && !u.dead);
  return {
    // Long Eye (L20): the Speculator's class sight counts like Argus Optics while they stand.
    ahead: Math.max(0, ...allies.map((u) => modSum(cat, u, 'sight') + (u.flatline || u.construct ? 0 : (cat.classes[u.defId]?.sight ?? 0)))),
    hideFar: allies.some((u) => u.scars.includes('blind-eye')),
  };
}

/** Honores M15: the Numen's voices: the latest of the dead, then the oldest Vettii until there are enough. */
function voicesOf(def: { voiceCards?: Id[] }, dead: EncounterDef['enemies'][number]['voices'] = []): Array<{ name?: string; cardId: Id }> {
  const old = def.voiceCards ?? [];
  if (!old.length) return [];
  const out: Array<{ name?: string; cardId: Id }> = dead.slice(0, RULES.voicesMax).map((v, i) => ({ name: v.name, cardId: v.cardId ?? old[i % old.length]! }));
  for (let i = 0; out.length < RULES.voicesMin; i++) out.push({ cardId: old[i % old.length]! });
  return out;
}

/** An enemy unit from its encounter entry (also used by `summon`, L16). */
function makeEnemy(cat: Catalog, e: EncounterDef['enemies'][number], scale = 1): Unit {
  const def = cat.enemies[e.enemyId];
  if (!def) throw new Error(`Unknown enemy ${e.enemyId}`);
  const start = (e.patternStart ?? 0) % def.pattern.length;
  // A scripted first intent sits before the pattern: the next one is pattern[start].
  const patternIndex = e.firstIntent ? (start - 1 + def.pattern.length) % def.pattern.length : start;
  const voices = voicesOf(def, e.voices);
  return {
      id: e.unitId,
      side: 'enemy',
      defId: def.id,
      name: e.shade && def.shadeCard ? `Shade of ${e.shade.name}` : def.name,
      slot: e.slot,
      hp: Math.round((e.hp ?? def.hp) * scale),
      maxHp: Math.round(def.hp * scale),
      block: def.startBlock ?? 0,
      stress: 0,
      statuses: [],
      nextAt: e.nextAt,
      level: 1,
      chromeLoad: 0,
      resolveStat: 0,
      afflictions: [],
      virtues: [],
      scars: [],
      resolveStepsCrossed: 0,
      reactionDebt: 0,
      intent: { intentId: e.firstIntent ?? (def.pattern[patternIndex] as Id), patternIndex },
      ...(def.shadeCard ? { shade: { ...(e.shade ? { name: e.shade.name } : {}), cardId: e.shade?.cardId ?? def.shadeCard } } : {}),
      ...(voices.length ? { voices, voice: 0, shade: { ...voices[0]! } } : {}),
  };
}

/** The pattern an enemy follows now: its phase's (L16) or its def's. */
export function patternOf(cat: Catalog, u: Unit): Id[] {
  return u.pattern ?? cat.enemies[u.defId]?.pattern ?? [];
}

/** Boss phases (L16): below a share of max HP the enemy takes its next phase's pattern at once. */
function checkPhase(c: Ctx, u: Unit): void {
  const phases = c.cat.enemies[u.defId]?.phases;
  if (!phases?.length || !isUp(u)) return;
  const done = u.phase ?? 0;
  const next = phases[done];
  if (!next || u.hp * 100 >= u.maxHp * next.belowPct) return;
  u.phase = done + 1;
  u.pattern = next.pattern.slice();
  u.intent = { intentId: next.pattern[0]!, patternIndex: 0 };
  emit(c, 'BossPhase', { unitId: u.id, phase: u.phase, intentId: next.pattern[0], line: next.line });
  selectIntentTarget(c, u);
  checkPhase(c, u);
}

/** Honores M14: share of a hit an enemy's guards take off now (0 = nobody covers it). */
export function wardOf(cat: Catalog, s: CombatState, u: Unit): number {
  const ward = u.side === 'enemy' ? cat.enemies[u.defId]?.ward : undefined;
  return ward && enemiesOf(s).some((e) => e.id !== u.id && isUp(e)) ? ward : 0;
}

/** Honores M14: the last guard is gone, the one they covered draws its own sword. */
function checkAlone(c: Ctx): void {
  const up = enemiesOf(c.s).filter(isUp);
  const u = up[0];
  const next = u && up.length === 1 && !u.alone ? c.cat.enemies[u.defId]?.alone : undefined;
  if (!u || !next) return;
  u.alone = true;
  u.pattern = next.pattern.slice();
  u.intent = { intentId: next.pattern[0]!, patternIndex: 0 };
  emit(c, 'BossPhase', { unitId: u.id, phase: 'alone', intentId: next.pattern[0], line: next.line });
  selectIntentTarget(c, u);
}

/** Summon (L16): new enemies join after the last slot, acting two ticks from now. */
function summonEnemies(c: Ctx, src: Unit | undefined, enemyId: Id, count: number, hpPct?: number): void {
  const def = c.cat.enemies[enemyId];
  if (!def) return;
  for (let k = 0; k < count; k++) {
    if (enemiesOf(c.s).filter(isUp).length >= RULES.maxEnemies) break;
    const slot = Math.max(0, ...Object.values(c.s.units).filter((x) => x.side === 'enemy').map((x) => x.slot)) + 1;
    const id = `${src?.id ?? 'summon'}-s${slot}`;
    // Honores M15: the Shades the Numen calls are the dead it speaks with, the next in turn first.
    const heard = def.shadeCard ? src?.voices : undefined;
    const v = heard?.[((src?.voice ?? 0) + 1 + k) % heard.length];
    const u = makeEnemy(c.cat, { unitId: id, enemyId, slot, nextAt: c.s.tick + RULES.summonDelay + k, ...(v?.name ? { shade: { name: v.name, cardId: v.cardId } } : {}) }, c.s.enemyScale);
    if (hpPct !== undefined) u.hp = Math.max(1, Math.floor((u.maxHp * hpPct) / 100));
    c.s.units[id] = u;
    emit(c, 'EnemySummoned', { unitId: id, enemyId, by: src?.id });
    selectIntentTarget(c, u);
  }
}

/** The crowd votes (GDD §11.4, D7): loud enough, the boss is held back; quiet, it is cheered on. */
function crowdVote(c: Ctx): void {
  const cr = c.s.crowd!;
  setTick(c, cr.nextAt);
  const boss = c.s.units[cr.unitId];
  if (!boss || !isUp(boss)) {
    delete c.s.crowd;
    return;
  }
  const clamor = c.s.clamor ?? 0;
  if (clamor >= RULES.crowdThreshold) {
    // Thumbs Down: the crowd's favour is spent on it.
    boss.nextAt += RULES.crowdDelay;
    c.s.clamor = clamor - RULES.crowdThreshold;
    emit(c, 'CrowdVoted', { vote: 'down', tick: c.s.tick, unitId: boss.id, clamor, delay: RULES.crowdDelay, nextAt: boss.nextAt });
  } else {
    const before = boss.hp;
    boss.hp = Math.min(boss.maxHp, boss.hp + RULES.crowdHeal);
    addStatus(c, boss, 'overclocked', 1);
    emit(c, 'CrowdVoted', { vote: 'up', tick: c.s.tick, unitId: boss.id, clamor, heal: boss.hp - before });
  }
  cr.nextAt += cr.every;
}

/* ================================================================== */
/* Constructs (campaign L19, Faber)                                   */
/* ================================================================== */

/** Constructs standing on the field now. */
export function constructsUp(s: CombatState): number {
  return Object.values(s.units).filter((u) => u.construct && isUp(u)).length;
}

function deployConstruct(c: Ctx, src: Unit | undefined, constructId: Id): void {
  const def = c.cat.constructs[constructId];
  if (!def) throw new Error(`Unknown construct ${constructId}`);
  if (constructsUp(c.s) >= RULES.maxConstructs) {
    emit(c, 'ConstructRefused', { constructId, reason: 'full' });
    return;
  }
  const used = new Set(Object.values(c.s.units).filter((u) => u.side === 'ally').map((u) => u.slot));
  let slot = RULES.constructSlotFrom;
  while (used.has(slot)) slot++;
  const id = `${constructId.split('.').pop()}${c.s.serial++}`;
  // Honores M3: the Machinator capstone builds them sturdier and quicker.
  const hp = def.hp + (src ? modSum(c.cat, src, 'constructHp') : 0);
  const every = def.every ? Math.max(1, def.every - (src ? modSum(c.cat, src, 'constructHaste') : 0)) : undefined;
  const u: Unit = {
    id,
    side: 'ally',
    defId: constructId,
    name: def.name,
    slot,
    hp,
    maxHp: hp,
    block: 0,
    stress: 0,
    statuses: [],
    nextAt: c.s.tick + (every ?? 0),
    level: 1,
    chromeLoad: 0,
    resolveStat: 0,
    afflictions: [],
    virtues: [],
    scars: [],
    resolveStepsCrossed: 0,
    reactionDebt: 0,
    construct: true,
    ...(src ? { builtBy: src.id } : {}),
    ...(every ? { actsEvery: every } : {}),
  };
  c.s.units[id] = u;
  emit(c, 'ConstructDeployed', { unitId: id, constructId, ownerId: src?.id, nextAt: every ? u.nextAt : undefined });
  for (const eff of def.onDeploy ?? []) applyEffectTo(c, u, [u], eff, {});
}

/** Range Table (builds B7): the builder's Stance aims its constructs. */
const aimOf = (c: Ctx, u: Unit): number | undefined => (u.builtBy && c.s.units[u.builtBy] ? stanceOf(c, c.s.units[u.builtBy]!)?.constructAim : undefined);

function constructTargets(c: Ctx, u: Unit, def: ConstructDef): Unit[] {
  switch (def.target) {
    case 'allEnemies':
      return enemiesOf(c.s).filter(isUp);
    case 'lowestHpAlly': {
      const crew = upAllies(c).filter((a) => !a.construct && a.hp < a.maxHp);
      const l = crew.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.slot - b.slot)[0];
      return l ? [l] : [];
    }
    case 'weakestEnemy':
    default: {
      const up = enemiesOf(c.s).filter(isUp);
      const marked = aimOf(c, u) === undefined ? [] : up.filter((x) => hasStatus(x, 'marked'));
      const e = (marked.length ? marked : up).sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
      return e ? [e] : [];
    }
  }
}

function constructTurn(c: Ctx, u: Unit): void {
  setTick(c, u.nextAt);
  tickDots(c, u);
  if (!isUp(u) || c.s.result) return;
  if (u.block > 0) {
    emit(c, 'BlockExpired', { unitId: u.id, amount: u.block });
    u.block = 0;
  }
  constructActs(c, u);
  if (isUp(u)) u.nextAt = c.s.tick + (u.actsEvery ?? 1);
}

/** What the construct does when it acts, on its own tick or on call (Fire Order). */
function constructActs(c: Ctx, u: Unit): void {
  const def = c.cat.constructs[u.defId]!;
  const aim = aimOf(c, u) ?? 0;
  const targets = constructTargets(c, u, def);
  emit(c, 'ConstructActed', { unitId: u.id, targets: targets.map((t) => t.id) });
  const isAttack = (def.effects ?? []).some((e) => e.op === 'damage');
  for (const eff of def.effects ?? []) {
    if (c.s.result) break;
    applyEffectTo(c, u, targets, eff.op === 'damage' ? { ...eff, amount: eff.amount + aim } : eff, { isAttack });
  }
}
