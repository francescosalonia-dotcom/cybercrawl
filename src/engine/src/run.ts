/**
 * Run layer (plan §3.2–3.4): a munus as a state machine on `run.phase`, driven by GameActions.
 * reduceGame is pure, like the combat reducer: the input state is never mutated, invalid actions
 * return the same object with an ActionRejected event (DECISIONS C4).
 */
import { clone } from './clone';
import { createCombat, reduce as reduceCombat } from './combat';
import { fullBuild, kitForBuild, kitSwapProblem, takeProblem } from './deck';
import { applyEffects, eventAvailable } from './events';
import { applyInterludeEffects, drawDomusEvents, reduceDomus, startInterlude } from './domus';
import { advanceOpus, openOpera, registerOpera } from './opera';
import { runStanding, shiftAlliance } from './alliances';
import { advanceClock, CLOCK, eclipseOn } from './clocks';
import { ALERT, alertLootMult, lockdown, patrolEncounter, reinforce, startingAlert } from './alert';
import { contractOffers } from './cursus';
import { chooseScene } from './scenes';
import { addFoedus, drawBundles, fixedBundles, offersFor } from './rewards';
import { curioTesters, resolveCurio } from './curio';
import { ferrerPrice, playedId, refinable, rollMarket, upgradedId } from './nodes';
import { addItem, componentRoom, consumablesOf, dropOne, gainItem, hasRoomFor, returnConsumables, rollDrops, shardValue } from './items';
import { characterMaxHp } from './game';
import type { Character, GameAction, GameState, MapDef, MunusDef, NodeDef, RunMember, RunPhase, RunState } from './meta';
import { generateMap } from './mapgen';
import { nextInt, pick } from './rng';
import { chromeLoad, setScars } from './chrome';
import { echoCards, hasImago, memoriaFor, mourn, shadesOf } from './legacy';
import { hasThreshold, interludeThresholds } from './thresholds';
import { RULES } from './rules';
import type { Catalog, ClassId, CombatBoons, CombatState, EncounterAlly, EncounterDef, GameEvent, Id } from './types';

export interface GameReduceResult {
  state: GameState;
  events: GameEvent[];
}

function reject(state: GameState, reason: string): GameReduceResult {
  return { state, events: [{ type: 'ActionRejected', payload: { reason } }] };
}

/** Small deterministic integer hash (FNV-1a over two numbers). */
function mix(a: number, b: number): number {
  let h = 0x811c9dc5;
  for (const n of [a >>> 0, b >>> 0])
    for (let i = 0; i < 4; i++) {
      h ^= (n >>> (i * 8)) & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  return h >>> 0;
}

export function munusOf(cat: Catalog, run: RunState): MunusDef {
  const m = cat.munera[run.munusId];
  if (!m) throw new Error(`Unknown munus ${run.munusId}`);
  return m;
}

export function nodeOf(m: { nodes: NodeDef[] }, id: Id | undefined): NodeDef | undefined {
  return id ? m.nodes.find((n) => n.id === id) : undefined;
}

/** The run's map: the generated one saved in the run, or the munus's authored nodes. */
export function mapOf(cat: Catalog, run: RunState): MapDef {
  if (run.map) return run.map;
  const m = munusOf(cat, run);
  return { nodes: m.nodes, start: [m.start], acts: [] };
}

/** Nodes the party can enter now (empty outside the map phase). */
export function reachableNodes(cat: Catalog, run: RunState): Id[] {
  if (run.phase.kind !== 'map') return [];
  const m = mapOf(cat, run);
  const ids = run.position ? (nodeOf(m, run.position)?.next ?? []) : m.start;
  // §7.4 Lockdown: every road leads to the Target.
  if (lockdown(run)) return m.nodes.filter((n) => n.type === 'target' && !run.visited.includes(n.id)).map((n) => n.id);
  return ids.filter((id) => {
    const n = nodeOf(m, id);
    return n && !n.sealed && !run.visited.includes(id);
  });
}

/* ------------------------------------------------------------------ */
/* Run ↔ combat                                                       */
/* ------------------------------------------------------------------ */

/**
 * Fill an encounter's allies from the run party. Each authored ally is matched to the first unused
 * party member of the same class; its unitId becomes the character id (enemy `firstTarget` pins are
 * remapped). Party members without a matching slot are appended after the authored ones.
 */
export function encounterFromRun(cat: Catalog, game: GameState, enc: EncounterDef, seed: number): EncounterDef {
  const run = game.run;
  if (!run) throw new Error('encounterFromRun: no run');
  const alive = run.party.filter((m) => !m.dead);
  const used = new Set<Id>();
  const idMap = new Map<Id, Id>();
  const allies: EncounterAlly[] = [];
  const toAlly = (m: RunMember, base: Partial<EncounterAlly> & { slot: number; nextAt: number }): EncounterAlly => {
    const ch = game.domus.roster.find((c) => c.id === m.characterId);
    if (!ch) throw new Error(`Run member ${m.characterId} not in roster`);
    return {
      ...base,
      unitId: m.characterId,
      classId: ch.classId,
      level: ch.level,
      name: ch.name.split(' ')[0] ?? ch.name,
      hp: m.hp,
      maxHp: m.maxHp,
      stress: m.stress,
      scars: [...m.scars],
      afflictions: [...m.afflictions],
      // Campaign L12: implant cards join every fight, outside the deck limit; Load lowers the Resolve threshold.
      deck: [...m.deck.map((c) => playedId(cat, game, c)), ...(ch.implants ?? []).flatMap((f) => cat.implants[f.id]?.cards ?? [])],
      ...(flawed(m).length ? { flawed: flawed(m) } : {}),
      resolve: ch.stats.resolve,
      ...(ch.implants?.length ? { implants: ch.implants.map((f) => f.id), chromeLoad: chromeLoad(cat, ch) } : {}),
      ...(ch.traits.some((t) => t === 'cold' || t === 'showman') ? { traits: ch.traits.filter((t) => t === 'cold' || t === 'showman') } : {}),
      ...(ch.talents?.length ? { talents: [...ch.talents] } : {}),
      ...(echo.length ? { echo } : {}),
      ...(fullBuild(cat, m.deck.map((c) => c.defId)) ? { fullBuild: true } : {}),
    };
  };
  const echo = echoCards(game);
  const flawed = (m: RunMember) => Object.keys(game.profile.flawed ?? {}).filter((id) => m.deck.some((c) => c.defId === id));
  for (const a of enc.allies) {
    const m = alive.find((x) => !used.has(x.characterId) && game.domus.roster.find((c) => c.id === x.characterId)?.classId === a.classId);
    if (!m) continue;
    used.add(m.characterId);
    idMap.set(a.unitId, m.characterId);
    const { unitId: _u, classId: _c, deck: _d, hp: _h, stress: _s, level: _l, openingHand, drawOrder, hpPct, talents: _t, ...rest } = a;
    // Scripted hands only while the Lares guides (first Munus Zero attempt, plan §2.1).
    const guided = run.presetKit ? { ...(openingHand ? { openingHand } : {}), ...(drawOrder ? { drawOrder } : {}) } : {};
    const ally = toAlly(m, { ...rest, ...guided });
    // Scripted wound (node 5): enter at most hpPct of max HP, never above the run's own HP.
    if (hpPct !== undefined) ally.hp = Math.min(ally.hp ?? m.hp, Math.max(1, Math.floor((m.maxHp * hpPct) / 100)));
    allies.push(ally);
  }
  let slot = Math.max(0, ...allies.map((a) => a.slot));
  for (const m of alive) {
    if (used.has(m.characterId)) continue;
    slot += 1;
    allies.push(toAlly(m, { slot, nextAt: slot }));
  }
  const items = consumablesOf(cat, run);
  const shades = shadesOf(game);
  // Imago boons (§8.6, L13): once per munus each.
  const used0 = run.boonsUsed ?? {};
  const boons: CombatBoons = {
    ...(hasImago(game, 'legate') && !used0.legate ? { tempo: RULES.legateTempo } : {}),
    ...(hasImago(game, 'gladiator') && !used0.toll ? { toll: RULES.gladiatorToll } : {}),
    ...(hasImago(game, 'physician') && !used0.stabilize ? { freeStabilize: true } : {}),
    // C100: the masks of the fallen houses hold in every fight.
    ...(hasImago(game, 'tribune') ? { startBlock: RULES.tribuneBlock } : {}),
    ...(hasImago(game, 'choragus') ? { comboDamage: RULES.choragusDamage } : {}),
    ...(hasImago(game, 'pontifex') ? { comboBlock: RULES.pontifexBlock } : {}),
    ...(hasImago(game, 'primipilus') ? { hitDamage: RULES.primipilusDamage } : {}),
    // Devotio (§9.1, L14): the first Flatline of the munus is stabilized for free.
    // Redesign I3: Prisca's Bargain (Pignus Vitae) gives the same, once.
    ...(game.domus.lustrum > 0 && (hasThreshold(game, 'devotio') || game.domus.flags.pignus) && !used0.devotio ? { devotio: true } : {}),
  };
  return {
    ...enc,
    seed,
    ...(Object.keys(boons).length ? { boons } : {}),
    ...(eclipseOn(game) ? { rules: [...(enc.rules ?? []), 'eclipse'] } : {}),
    ...(items.length ? { items } : {}),
    ...(run.votives?.length ? { votives: [...run.votives] } : {}),
    allies,
    enemies: enc.enemies.map((e) => {
      // Honores M9: every Engram Shade wears a different dead client, as long as there are any.
      const shade = cat.enemies[e.enemyId]?.shadeCard ? shades.shift() : undefined;
      // Honores M15: the Numen speaks with all of them.
      const voices = cat.enemies[e.enemyId]?.voiceCards ? shadesOf(game) : undefined;
      return { ...e, ...(e.firstTarget ? { firstTarget: idMap.get(e.firstTarget) ?? e.firstTarget } : {}), ...(shade ? { shade } : {}), ...(voices?.length ? { voices } : {}) };
    }),
  };
}

/** Enemy HP and damage multiplier of a munus now: +6% per Lustrum above its tier (Honores M0), times the weight of the tier (M8). */
export function enemyScale(game: GameState, m: MunusDef): number {
  if (m.kind === 'tutorial') return 1;
  // Honores M6: with the sluices open the next munus meets half-drowned enemies.
  const flood = game.domus.flags.flooded ? 1 - RULES.floodedEnemies : 1;
  const tier = m.tier ?? 1;
  return (1 + RULES.enemyScalePerLustrum * Math.max(0, game.domus.lustrum - tier)) * (RULES.enemyScaleByTier[tier] ?? 1) * flood;
}

/** Fold a finished combat back into the run (HP, Stress, scars, afflictions, deaths, Alert, XP). */
function harvestCombat(cat: Catalog, run: RunState, combat: CombatState, game: GameState): void {
  // Imago boons spent in this fight (L13): Legate's is the first fight; the others when used.
  const usedB = (run.boonsUsed ??= {});
  // L15: the crowd remembers every fight of the munus.
  run.clamor = { total: (run.clamor?.total ?? 0) + (combat.clamor ?? 0), fights: (run.clamor?.fights ?? 0) + 1 };
  if (hasImago(game, 'legate')) usedB.legate = true;
  if (hasImago(game, 'gladiator') && !combat.boons?.toll) usedB.toll = true;
  if (hasImago(game, 'physician') && !combat.boons?.freeStabilize) usedB.stabilize = true;
  if (game.domus.lustrum > 0 && (hasThreshold(game, 'devotio') || game.domus.flags.pignus) && !combat.boons?.devotio) usedB.devotio = true;
  const xp = Object.values(combat.units)
    .filter((u) => u.side === 'enemy' && !u.fled && (u.dead || u.hp <= 0))
    .reduce((n, u) => n + (cat.enemies[u.defId]?.xp ?? 0), 0);
  for (const m of run.party) {
    const u = combat.units[m.characterId];
    if (!u || m.dead) continue;
    m.stress = u.stress;
    m.scars = [...u.scars];
    m.afflictions = [...u.afflictions];
    m.maxHp = u.maxHp;
    for (const [id, n] of Object.entries(u.plays ?? {})) (m.plays ??= {})[id] = (m.plays[id] ?? 0) + n;
    if (u.dead || combat.result === 'defeat') {
      m.dead = true;
      m.hp = 0;
      continue;
    }
    if (u.flatline) {
      // Still in Flatline when the street goes quiet: patched up after the fight, as with
      // Stabilize (DECISIONS C25): 20% HP, +15 Stress, one Scar.
      m.hp = Math.max(1, Math.floor(u.maxHp * 0.2));
      m.stress = Math.min(RULES.stressMax, m.stress + RULES.reviveStress);
      const scripted = combat.scriptedScar && !m.scars.includes(combat.scriptedScar) ? combat.scriptedScar : undefined;
      const scar = scripted ?? pick(run.rng, cat.scars.filter((s) => !m.scars.includes(s)));
      if (scripted) delete combat.scriptedScar;
      if (scar) {
        m.scars.push(scar);
        if (scar === 'cold-lungs') {
          m.maxHp = Math.max(1, m.maxHp - RULES.scarColdLungsMaxHp);
          m.hp = Math.min(m.hp, m.maxHp);
        }
      }
    } else {
      m.hp = Math.max(1, u.hp);
    }
    // Matron Imago (C100): the house looks after whoever walks out of a fight.
    if (hasImago(game, 'matron')) m.hp = Math.min(m.maxHp, m.hp + Math.floor(m.maxHp * RULES.matronHealPct));
    m.xpEarned += xp;
  }
  run.alert = Math.max(0, Math.min(100, run.alert + RULES.runAlertPerCombat + combat.alert));
}

/** Light Fingers (L20): the best loot bonus among the living clients of the run. */
export function partyLootBonus(cat: Catalog, game: GameState, run: RunState): number {
  return Math.max(0, ...run.party.filter((p) => !p.dead).map((p) => cat.classes[classOfMember(game, p)]?.lootBonus ?? 0));
}

function classOfMember(game: GameState, p: RunMember): string {
  return game.domus.roster.find((c) => c.id === p.characterId)?.classId ?? '';
}

/** The living client who can call an emergency extraction (L20), if the munus still allows one. */
export function emergencyExtractor(cat: Catalog, game: GameState, run: RunState): Id | undefined {
  // H5: nobody walks out of the final munus.
  if (run.emergencyUsed || !run.contract || munusOf(cat, run).kind === 'final') return undefined;
  return run.party.find((p) => !p.dead && cat.classes[classOfMember(game, p)]?.emergencyExtract)?.characterId;
}

/* ------------------------------------------------------------------ */
/* Reducer                                                            */
/* ------------------------------------------------------------------ */

/** A client as they set out: full HP, Stress carried, base kit (with the Lares' preset on the first attempt). */
function newMember(cat: Catalog, c: Character, preset: MunusDef['deckPreset'], game?: GameState): RunMember {
  // Vestal Imago (§8.6, L13): clients set out calmer.
  const calm = game && hasImago(game, 'vestal') ? RULES.vestalStress : 0;
  const maxHp = characterMaxHp(cat, c) + (game && hasImago(game, 'centurion') ? RULES.centurionHp : 0);
  const deck = c.baseDeck.slice();
  for (const sw of preset?.[c.id] ?? []) {
    const i = deck.indexOf(sw.replace);
    if (i >= 0) deck[i] = sw.with;
  }
  return {
    characterId: c.id,
    hp: maxHp,
    maxHp,
    // Night Terrors (§6.6): every munus starts with more Stress.
    stress: Math.max(0, Math.min(RULES.stressMax, c.stressCarry + (c.scars.includes('night-terrors') ? RULES.scarNightTerrorsStress : 0) + (c.traits.includes('hooked') ? RULES.hookedStress : 0) - calm)),
    scars: [...c.scars],
    afflictions: [],
    deck: deck.map((defId) => ({ defId, origin: 'base' as const })),
    xpEarned: 0,
  };
}

export function startRun(cat: Catalog, game: GameState, munusId: Id, seed: number): GameReduceResult {
  if (game.run) return reject(game, 'A munus is already under way');
  if (game.domus.interlude) return reject(game, 'Finish the Interlude first');
  const m = cat.munera[munusId];
  if (!m) return reject(game, `Unknown munus ${munusId}`);
  const active = game.domus.roster.filter((c) => c.status === 'active');
  const members: Array<(typeof active)[number] | undefined> = [];
  for (const id of m.party.length ? m.party : active.slice(0, 3).map((c) => c.id)) {
    const c = game.domus.roster.find((x) => x.id === id);
    // A dead client of a fixed party is replaced by an active client of the same class (stand-in, D4).
    const pick = c?.status === 'active' ? c : active.find((x) => x.classId === c?.classId && !members.includes(x) && !m.party.includes(x.id));
    if (pick) members.push(pick);
  }
  if (members.length === 0) return reject(game, 'No client can go');
  const s = clone(game);
  const preset = m.kind === 'tutorial' && m.deckPreset && game.profile.lifetime.munusZeroAttempts === 0 ? m.deckPreset : undefined;
  s.run = {
    munusId,
    seed: seed >>> 0,
    phase: { kind: 'setup' },
    ...(m.generate ? { map: generateMap(m.generate, mix(seed, 0x4d4150)) } : {}),
    offers: [],
    ...(preset ? { presetKit: true } : {}),
    visited: [],
    alert: startingAlert(game, m),
    party: members.map((c) => newMember(cat, c!, preset, game)),
    denars: 0,
    components: 0,
    rng: { seed: mix(seed, 0x52554e), cursor: 0 },
  };
  return { state: s, events: [{ type: 'RunStarted', payload: { munusId, party: s.run.party.map((p) => p.characterId) } }] };
}

/** Tablinum (campaign L2): sign a contract from the board; the run starts in its Preparation (setup). */
function signContract(cat: Catalog, game: GameState, index: number): GameReduceResult {
  const offers = contractOffers(cat, game);
  if (!offers.length) return reject(game, 'No contracts on the board');
  const offer = offers[index];
  if (!offer) return reject(game, 'No such contract');
  const res = startRun(cat, game, offer.munusId, offer.seed);
  if (res.state === game) return res;
  res.state.run!.contract = { ...offer };
  // Read the Forumnet (L14): the tip is used up by this board.
  delete res.state.domus.flags.forumnetTip;
  return { state: res.state, events: [{ type: 'ContractSigned', payload: { ...offer } }, ...res.events] };
}

export function reduceGame(cat: Catalog, game: GameState, action: GameAction): GameReduceResult {
  // Damnatio Memoriae (L3): the house is gone; only a new house (rebuildHouse) goes on.
  if (game.domus.cursus.ended) return reject(game, 'The house has fallen');
  if (game.domus.cursus.finished) return reject(game, 'The story of this house is over');
  if (action.type === 'startRun') return startRun(cat, game, action.munusId, action.seed);
  if (action.type === 'signContract') return signContract(cat, game, action.index);
  if (action.type === 'chooseScene') {
    const r = chooseScene(cat, game, action.choice);
    return typeof r === 'string' ? reject(game, r) : r;
  }
  if (
    action.type === 'assignTessera' ||
    action.type === 'investOpus' ||
    action.type === 'payKalends' ||
    action.type === 'payPrincipal' ||
    action.type === 'missKalends' ||
    action.type === 'endInterlude' ||
    action.type === 'chooseDomusEvent' ||
    action.type === 'fortuna' ||
    action.type === 'burnTessera' ||
    action.type === 'hire' ||
    action.type === 'buyImago' ||
    action.type === 'chooseTalent'
  )
    return reduceDomus(cat, game, action);
  const run = game.run;
  if (!run) return reject(game, 'No munus under way');
  const m = munusOf(cat, run);
  const map = mapOf(cat, run);

  switch (action.type) {
    case 'enterNode': {
      if (!reachableNodes(cat, run).includes(action.nodeId)) return reject(game, 'That way is closed');
      const node = nodeOf(map, action.nodeId)!;
      const s = clone(game);
      const r = s.run!;
      r.position = node.id;
      r.visited.push(node.id);
      const events: GameEvent[] = [{ type: 'NodeEntered', payload: { nodeId: node.id, nodeType: node.type } }];
      if ((node.type === 'combat' || node.type === 'elite' || node.type === 'target') && node.encounter) {
        // §7.4: at 60 a normal fight may be a patrol (elite), at 30 it gets a reinforcement.
        const patrol = patrolEncounter(m, node, r.alert);
        const encId = patrol ?? node.encounter;
        const enc = cat.encounters[encId];
        if (!enc) throw new Error(`Node ${node.id}: unknown encounter ${encId}`);
        let def = encounterFromRun(cat, s, enc, mix(r.seed, node.seed));
        const scale = enemyScale(s, m);
        if (scale !== 1) def = { ...def, enemyScale: scale };
        if (patrol) {
          r.patrols = [...(r.patrols ?? []), node.id];
          events.push({ type: 'PatrolMet', payload: { nodeId: node.id, encounter: patrol } });
        } else if (node.type === 'combat' && m.kind !== 'tutorial' && r.alert >= ALERT.reinforce) {
          def = reinforce(cat, def, node.seed);
          events.push({ type: 'ReinforcementArrived', payload: { nodeId: node.id } });
        }
        const started = createCombat(cat, def);
        r.combat = started.state;
        r.phase = { kind: 'combat', nodeId: node.id };
        events.push(...started.events);
      } else if (node.type === 'event' && node.event && cat.events[node.event] && eventAvailable(s, cat.events[node.event]!)) {
        r.phase = { kind: 'event', nodeId: node.id, eventId: node.event };
        events.push({ type: 'EventShown', payload: { nodeId: node.id, eventId: node.event } });
      } else if (node.type === 'curio' && node.curio && cat.curios[node.curio]) {
        r.phase = { kind: 'curio', nodeId: node.id, curioId: node.curio };
        events.push({ type: 'CurioShown', payload: { nodeId: node.id, curioId: node.curio } });
      } else if (node.type === 'latibulum') {
        r.phase = { kind: 'latibulum', nodeId: node.id };
      } else if (node.type === 'market' && m.kind !== 'tutorial') {
        r.phase = { kind: 'market', nodeId: node.id, stock: rollMarket(cat, s, r) };
        events.push({ type: 'MarketOpened', payload: { nodeId: node.id } });
      } else if (node.type === 'ferrer' && m.kind !== 'tutorial') {
        r.phase = { kind: 'ferrer', nodeId: node.id, served: [] };
      } else {
        r.phase = { kind: 'stub', nodeId: node.id };
      }
      return { state: s, events };
    }

    case 'combat': {
      if (run.phase.kind !== 'combat' || !run.combat) return reject(game, 'No fight under way');
      const res = reduceCombat(cat, run.combat, action.action);
      if (res.state === run.combat) return { state: game, events: res.events };
      return { state: { ...game, run: { ...run, combat: res.state } }, events: res.events };
    }

    case 'collect': {
      if (run.phase.kind !== 'combat' || !run.combat?.result) return reject(game, 'The fight is not over');
      const s = clone(game);
      const r = s.run!;
      const node = nodeOf(map, (run.phase as { nodeId: Id }).nodeId)!;
      const result = run.combat.result;
      returnConsumables(cat, r, r.combat!.items);
      harvestCombat(cat, r, r.combat!, game);
      delete r.combat;
      const events: GameEvent[] = [{ type: 'CombatCollected', payload: { nodeId: node.id, result } }];
      if (result === 'defeat') r.phase = { kind: 'debrief', outcome: 'failed' };
      else {
        // L20: denars pocketed in the fight (Pocket the Take...).
        const pocketed = run.combat.loot ?? 0;
        if (pocketed > 0) {
          r.denars += pocketed;
          events.push({ type: 'LootGained', payload: { nodeId: node.id, denars: pocketed, components: 0, pocketed: true } });
        }
        // Honores M9: a Bone Broker got away with it; the run never goes below zero.
        if (pocketed < 0) {
          const lost = Math.min(r.denars, -pocketed);
          r.denars -= lost;
          if (lost) events.push({ type: 'LootLost', payload: { nodeId: node.id, denars: lost } });
        }
        if (node.loot) {
          // §7.4: the risk pays, +10% per 20 Alert; a patrol pays +20% more.
          // The Munus Zero keeps its Gate 2 balance (C49): no Alert bonus there.
          const mult = m.kind === 'tutorial' ? 1 : alertLootMult(r.alert) * (r.patrols?.includes(node.id) ? RULES.alertPatrolLoot : 1) * (1 + partyLootBonus(cat, s, r));
          const found = Math.round(node.loot.components * mult);
          // §7.5: Components take backpack room (10 per slot); what does not fit stays behind.
          const loot = { denars: Math.round(node.loot.denars * mult), components: Math.min(found, componentRoom(cat, r)) };
          r.denars += loot.denars;
          r.components += loot.components;
          events.push({ type: 'LootGained', payload: { nodeId: node.id, ...loot } });
          if (found > loot.components) events.push({ type: 'LootLeft', payload: { nodeId: node.id, components: found - loot.components } });
        }
        if (m.generate) for (const itemId of rollDrops(cat, r, node)) events.push(...gainItem(cat, s, r, itemId));
        // §7.6: generated munera draw by rarity (L5), the Munus Zero is authored; a bundle per living client (C90).
        const { count, rareFirst } = m.generate ? offersFor(node, r, m.kind === 'boss' || m.kind === 'final') : { count: 1, rareFirst: false };
        for (let k = 0; k < count; k++) {
          const bundles = m.generate ? drawBundles(cat, s, r, r.rng, rareFirst && k === 0, !r.anchorsShown && !rareFirst) : fixedBundles(cat, s, r, (node.reward && cat.rewards[node.reward]?.cards) || []);
          if (!bundles.length) continue;
          // Builds B10: Foedera come from elites (and patrols), in the last offer, never over the anchors.
          if (m.generate && k === count - 1 && (node.type === 'elite' || r.patrols?.includes(node.id))) addFoedus(cat, s, r, r.rng, bundles);
          if (m.generate) r.anchorsShown = true;
          r.offers.push({ nodeId: node.id, bundles });
          events.push({ type: 'CardOffered', payload: { nodeId: node.id, bundles: clone(bundles) } });
        }
        r.phase = r.itemOffers?.length ? { kind: 'items', nodeId: node.id } : r.offers.length ? { kind: 'reward', nodeId: node.id } : afterNode(node);
      }
      return { state: s, events };
    }

    case 'configureDeck': {
      if (run.phase.kind !== 'setup') return reject(game, 'The crew has already set out');
      if (run.presetKit) return reject(game, 'The Lares set the kit this time');
      const ch = game.domus.roster.find((c) => c.id === action.characterId);
      if (!ch || !run.party.some((p) => p.characterId === ch.id)) return reject(game, 'Not in this crew');
      const problem = kitSwapProblem(cat, game, ch, action.index, action.cardId);
      if (problem) return reject(game, problem);
      const s = clone(game);
      const sch = s.domus.roster.find((c) => c.id === ch.id)!;
      if (action.cardId === null) sch.baseDeck.splice(action.index, 1);
      else sch.baseDeck[action.index] = action.cardId;
      const mem = s.run!.party.find((p) => p.characterId === ch.id)!;
      mem.deck = sch.baseDeck.map((defId) => ({ defId, origin: 'base' as const }));
      return { state: s, events: [{ type: 'KitConfigured', payload: { characterId: ch.id, index: action.index, cardId: action.cardId } }] };
    }

    // Builds B9: a ready-made kit for one build, from the cards the house owns.
    case 'packKit': {
      if (run.phase.kind !== 'setup') return reject(game, 'The crew has already set out');
      if (run.presetKit) return reject(game, 'The Lares set the kit this time');
      const ch = game.domus.roster.find((c) => c.id === action.characterId);
      if (!ch || !run.party.some((p) => p.characterId === ch.id)) return reject(game, 'Not in this crew');
      const deck = kitForBuild(cat, game, ch, action.buildId);
      const s = clone(game);
      s.domus.roster.find((c) => c.id === ch.id)!.baseDeck = deck;
      s.run!.party.find((p) => p.characterId === ch.id)!.deck = deck.map((defId) => ({ defId, origin: 'base' as const }));
      return { state: s, events: [{ type: 'KitPacked', payload: { characterId: ch.id, buildId: action.buildId } }] };
    }

    case 'pickParty': {
      if (run.phase.kind !== 'setup') return reject(game, 'The crew has already set out');
      if (m.party.length) return reject(game, 'This crew is fixed');
      const ids = [...new Set(action.characterIds)];
      const active = game.domus.roster.filter((c) => c.status === 'active' || c.status === 'bench');
      if (ids.length !== Math.min(3, active.length)) return reject(game, `Pick ${Math.min(3, active.length)} clients`);
      const chosen = ids.map((id) => active.find((c) => c.id === id));
      if (chosen.some((c) => !c)) return reject(game, 'That client cannot go');
      // Devout (§6.9): will not work for the Cults.
      const devout = run.contract?.patron === 'cults' ? chosen.find((c) => c!.traits.includes('devout')) : undefined;
      if (devout) return reject(game, `${devout.name} will not work for the Cults`);
      const s = clone(game);
      s.run!.party = chosen.map((c) => newMember(cat, c!, undefined, game));
      return { state: s, events: [{ type: 'PartyPicked', payload: { party: ids } }] };
    }

    case 'setOut': {
      if (run.phase.kind !== 'setup') return reject(game, 'The crew has already set out');
      // Spy Imago (§8.6, L13): one node type known in each later act.
      if (hasImago(game, 'spy') && run.map && !run.revealed) {
        const s0 = clone(game);
        const r0 = s0.run!;
        r0.revealed = [];
        for (const { act } of r0.map!.acts) {
          if (act === 1) continue;
          const pool = r0.map!.nodes.filter((n) => n.act === act && n.type !== 'latibulum' && n.type !== 'target');
          for (let k = 0; k < RULES.spyRevealsPerAct && pool.length; k++) r0.revealed.push(pool.splice(nextInt(r0.rng, pool.length), 1)[0]!.id);
        }
        return reduceGame(cat, s0, action);
      }
      if (!game.domus.stash?.length) return { state: { ...game, run: { ...run, phase: { kind: 'map' } } }, events: [{ type: 'SetOut', payload: {} }] };
      // Campaign L10: what the house found between munera goes in the backpack (Votives at once; no room, it stays home).
      const s = clone(game);
      const r = s.run!;
      r.phase = { kind: 'map' };
      const events: GameEvent[] = [{ type: 'SetOut', payload: {} }];
      const left: Id[] = [];
      for (const itemId of s.domus.stash!) {
        if (cat.items[itemId]?.kind !== 'votive' && !hasRoomFor(cat, r, itemId)) left.push(itemId);
        else events.push(...gainItem(cat, s, r, itemId));
      }
      if (left.length) s.domus.stash = left;
      else delete s.domus.stash;
      return { state: s, events };
    }

    case 'takeCard':
    case 'skipCard': {
      if (run.phase.kind !== 'reward' || !run.offers[0]) return reject(game, 'Nothing on offer');
      const offer = run.offers[0];
      const s = clone(game);
      const r = s.run!;
      const events: GameEvent[] = [];
      if (action.type === 'takeCard') {
        const bundle = offer.bundles.findIndex((b) => b.characterId === action.characterId);
        if (!offer.bundles[bundle]?.cards.includes(action.cardId)) return reject(game, 'Not on offer');
        if (offer.bundles[bundle]!.taken) return reject(game, 'One card each');
        const owner = run.party.find((p) => p.characterId === action.characterId && !p.dead);
        if (!owner) return reject(game, 'Nobody in the crew can use it');
        const problem = takeProblem(cat, owner, action.cardId, action.mode, action.replaceIndex);
        if (problem) return reject(game, problem);
        const mem = r.party.find((p) => p.characterId === owner.characterId)!;
        const card = { defId: action.cardId, origin: 'run' as const, gainedAt: offer.nodeId };
        let replaced: Id | undefined;
        if (action.mode === 'add') mem.deck.push(card);
        else {
          replaced = mem.deck[action.replaceIndex!]!.defId;
          mem.deck[action.replaceIndex!] = card;
        }
        events.push({ type: 'CardGained', payload: { characterId: mem.characterId, cardId: action.cardId, mode: action.mode, replaced } });
        r.offers[0]!.bundles[bundle]!.taken = action.cardId;
      } else events.push({ type: 'CardLeft', payload: { cards: offer.bundles.filter((b) => !b.taken).flatMap((b) => b.cards) } });
      // The offer closes when every client has a card, or when the rest is left.
      if (action.type === 'skipCard' || r.offers[0]!.bundles.every((b) => b.taken)) r.offers.shift();
      if (r.offers.length === 0) r.phase = afterNode(nodeOf(map, run.phase.nodeId)!);
      return { state: s, events };
    }

    case 'chooseEvent': {
      if (run.phase.kind !== 'event') return reject(game, 'No one is asking');
      const def = cat.events[run.phase.eventId];
      if (!def) throw new Error(`Unknown event ${run.phase.eventId}`);
      const node = nodeOf(map, run.phase.nodeId)!;
      const choice = def[action.side];
      const s = clone(game);
      const applied = applyEffects(cat, s, choice.effects);
      if (!s.domus.seenEvents.includes(def.id)) s.domus.seenEvents.push(def.id);
      s.run!.phase = afterNode(node);
      return {
        state: s,
        events: [{ type: 'EventChosen', payload: { nodeId: node.id, eventId: def.id, side: action.side, label: choice.label } }, ...applied],
      };
    }

    case 'emergencyExtract': {
      // L20 (Speculator): once per munus, out from any node, even in Lockdown; paid like Extract.
      if (!run.contract) return reject(game, 'Only a contract can be walked away from');
      if (run.phase.kind === 'combat' || run.phase.kind === 'debrief') return reject(game, 'Not in the middle of a fight');
      const who = emergencyExtractor(cat, game, run);
      if (!who) return reject(game, 'Nobody in the crew knows a way out');
      return {
        state: { ...game, run: { ...run, phase: { kind: 'debrief', outcome: 'extracted' }, emergencyUsed: true } },
        events: [{ type: 'RunExtracted', payload: { nodeId: run.position, denars: run.denars, emergency: true, characterId: who } }],
      };
    }

    case 'latibulum': {
      if (run.phase.kind !== 'latibulum') return reject(game, 'No refuge here');
      const node = nodeOf(map, run.phase.nodeId)!;
      const choice = action.choice;
      if (choice === 'refine') {
        if (m.kind === 'tutorial') return reject(game, 'No workbench down here yet');
        const mem = run.party.find((x) => x.characterId === action.characterId && !x.dead);
        const card = mem && action.cardIndex !== undefined ? mem.deck[action.cardIndex] : undefined;
        if (!card) return reject(game, 'Pick a card to refine');
        if (!refinable(cat, game, card)) return reject(game, 'That card cannot be refined further');
      }
      if (choice === 'extract') {
        if (lockdown(run)) return reject(game, 'Lockdown: the Vigiles hold every exit');
        if (m.kind === 'final') return reject(game, 'There is no way back from the last munus');
        return {
          state: { ...game, run: { ...run, phase: { kind: 'debrief', outcome: 'extracted' } } },
          events: [{ type: 'RunExtracted', payload: { nodeId: node.id, denars: run.denars } }],
        };
      }
      const s = clone(game);
      const r = s.run!;
      // §7.7: a night in a refuge recharges every client's Curio tessera.
      delete r.curioUsed;
      const changes: Array<{ characterId: Id; hp: number; stress: number }> = [];
      if (choice === 'refine') {
        // §7.7 (L8): Refine takes the night; one card plays as its `+` for the rest of the run.
        const card = r.party.find((x) => x.characterId === action.characterId)!.deck[action.cardIndex!]!;
        card.upgraded = true;
        r.phase = afterNode(node);
        return {
          state: s,
          events: [{ type: 'CardRefined', payload: { nodeId: node.id, characterId: action.characterId, cardId: card.defId, upgradedId: upgradedId(cat, card.defId) } }],
        };
      }
      for (const mem of r.party) {
        if (mem.dead) continue;
        const before = { hp: mem.hp, stress: mem.stress };
        if (choice === 'rest') mem.hp = Math.min(mem.maxHp, mem.hp + Math.floor(mem.maxHp * (run.contract ? RULES.latibulumRestPctContract : RULES.latibulumRestPct)));
        else mem.stress = Math.max(0, mem.stress - RULES.latibulumCalmStress);
        changes.push({ characterId: mem.characterId, hp: mem.hp - before.hp, stress: mem.stress - before.stress });
      }
      const alertBefore = r.alert;
      if (choice === 'calm') r.alert = Math.max(0, r.alert - RULES.latibulumCalmAlert);
      r.phase = afterNode(node);
      return {
        state: s,
        events: [{ type: 'RefugeUsed', payload: { nodeId: node.id, choice, changes, alert: r.alert - alertBefore } }],
      };
    }

    case 'tryCurio':
    case 'leaveCurio': {
      if (run.phase.kind !== 'curio' || run.phase.result) return reject(game, 'No Curio here');
      const node = nodeOf(map, run.phase.nodeId)!;
      if (action.type === 'leaveCurio') {
        return { state: { ...game, run: { ...run, phase: afterNode(node) } }, events: [{ type: 'CurioLeft', payload: { nodeId: node.id } }] };
      }
      if (!curioTesters(game).includes(action.characterId)) return reject(game, 'That client has no tessera left this act');
      const s = clone(game);
      const r = s.run!;
      const { result, events } = resolveCurio(cat, s, cat.curios[run.phase.curioId]!, action.characterId);
      r.phase = { kind: 'curio', nodeId: node.id, curioId: run.phase.curioId, result };
      return { state: s, events };
    }

    case 'buy': {
      if (run.phase.kind !== 'market') return reject(game, 'No market here');
      const offer = run.phase.stock[action.index];
      if (!offer || offer.sold) return reject(game, 'Not for sale');
      if (offer.price > run.denars) return reject(game, `Not enough denars: ${offer.price} asked`);
      if (offer.kind === 'item' && !hasRoomFor(cat, run, offer.itemId)) return reject(game, 'No room in the backpack');
      if (offer.kind === 'components' && componentRoom(cat, run) < offer.qty) return reject(game, 'No room in the backpack');
      if (offer.kind === 'card' && !run.party.some((x) => x.characterId === offer.ownerId && !x.dead)) return reject(game, 'Nobody to carry it');
      const s = clone(game);
      const r = s.run!;
      const ph = r.phase as Extract<RunState['phase'], { kind: 'market' }>;
      ph.stock[action.index]!.sold = true;
      r.denars -= offer.price;
      if (offer.kind === 'card') r.party.find((x) => x.characterId === offer.ownerId)!.deck.push({ defId: offer.cardId, origin: 'run', gainedAt: ph.nodeId });
      else if (offer.kind === 'item') addItem(r, offer.itemId);
      else r.components += offer.qty;
      return { state: s, events: [{ type: 'Bought', payload: { nodeId: ph.nodeId, index: action.index, price: offer.price, kind: offer.kind } }] };
    }

    case 'ferrer': {
      if (run.phase.kind !== 'ferrer') return reject(game, 'No ferrer here');
      const mem = run.party.find((x) => x.characterId === action.characterId && !x.dead);
      if (!mem) return reject(game, 'That client cannot be patched');
      if (run.phase.served.includes(mem.characterId)) return reject(game, 'One job per client');
      const price = ferrerPrice(game, action.service);
      if (price > run.denars) return reject(game, `Not enough denars: ${price} asked`);
      const s = clone(game);
      const r = s.run!;
      const ph = r.phase as Extract<RunState['phase'], { kind: 'ferrer' }>;
      const sm = r.party.find((x) => x.characterId === mem.characterId)!;
      const before = { hp: sm.hp, stress: sm.stress };
      if (action.service === 'patch') sm.hp = Math.min(sm.maxHp, sm.hp + Math.ceil(sm.maxHp * RULES.ferrerPatchPct));
      else sm.stress = Math.max(0, sm.stress - RULES.ferrerCalmStress);
      ph.served.push(sm.characterId);
      r.denars -= price;
      return {
        state: s,
        events: [
          { type: 'FerrerServed', payload: { characterId: sm.characterId, service: action.service, price, hp: sm.hp - before.hp, stress: sm.stress - before.stress } },
        ],
      };
    }

    case 'leaveShop': {
      if (run.phase.kind !== 'market' && run.phase.kind !== 'ferrer') return reject(game, 'Nothing to leave');
      const node = nodeOf(map, run.phase.nodeId)!;
      return { state: { ...game, run: { ...run, phase: afterNode(node) } }, events: [{ type: 'NodeLeft', payload: { nodeId: node.id } }] };
    }

    case 'dropItem': {
      if (!['map', 'latibulum', 'items', 'reward', 'market'].includes(run.phase.kind)) return reject(game, 'Not now');
      const s = clone(game);
      if (!dropOne(s.run!, action.itemId)) return reject(game, 'Not in the backpack');
      return { state: s, events: [{ type: 'ItemDropped', payload: { itemId: action.itemId } }] };
    }

    case 'takeItem':
    case 'leaveItem': {
      if (run.phase.kind !== 'items' || !run.itemOffers?.length) return reject(game, 'Nothing found');
      const itemId = run.itemOffers[0]!;
      if (action.type === 'takeItem' && !hasRoomFor(cat, run, itemId)) return reject(game, 'The backpack is full: drop something first');
      const s = clone(game);
      const r = s.run!;
      if (action.type === 'takeItem') addItem(r, itemId);
      r.itemOffers = r.itemOffers!.slice(1);
      const node = nodeOf(map, run.phase.nodeId)!;
      if (!r.itemOffers.length) r.phase = r.offers.length ? { kind: 'reward', nodeId: node.id } : afterNode(node);
      return { state: s, events: [{ type: action.type === 'takeItem' ? 'ItemGained' : 'ItemLeft', payload: { itemId } }] };
    }

    case 'continue': {
      if (run.phase.kind !== 'stub' && !(run.phase.kind === 'curio' && run.phase.result)) return reject(game, 'Nothing to leave');
      const node = nodeOf(map, run.phase.nodeId)!;
      // A Curio's find that did not fit the backpack waits for a choice once the result is read.
      const phase: RunPhase = run.itemOffers?.length ? { kind: 'items', nodeId: node.id } : afterNode(node);
      return { state: { ...game, run: { ...run, phase } }, events: [{ type: 'NodeLeft', payload: { nodeId: node.id } }] };
    }

    case 'closeRun': {
      if (run.phase.kind !== 'debrief') return reject(game, 'The munus is not over');
      return closeRun(cat, game, run.phase.outcome);
    }
  }
}

/** Where the run goes once a node is done. */
function afterNode(node: NodeDef): RunState['phase'] {
  return node.type === 'target' || node.next.length === 0 ? { kind: 'debrief', outcome: 'success' } : { kind: 'map' };
}

/** §6.8 party wiped: what the house loses. PROVISIONAL values from the GDD table. */
const WIPE = { denarsPct: 0.15, fides: -20, mens: -15, invidia: 10 };

function clampGauge(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export interface RunPayout {
  outcome: 'success' | 'extracted' | 'failed';
  /** Contract fee (success only), with the Spectacle bonus. */
  fee: number;
  /** Campaign L15: mean Clamor of the munus and the Spectacle bonus inside `fee`. */
  clamor?: { mean: number; bonus: number };
  /** Loot carried home (success and extracted; lost on a wipe, §6.8). */
  loot: { denars: number; components: number };
  /** Per living client: XP earned (kills + contract on success) and level after. */
  clients: Array<{ characterId: Id; xp: number; levelBefore: number; levelAfter: number; dead: boolean }>;
  /** Run cards of living clients: they wait in the Fabrica as Prototypes (plan §4.4, D1). */
  prototypes: Array<{ cardId: Id; ownerId: Id; upgraded?: boolean }>;
}

export function levelFor(xp: number): number {
  return RULES.levelXp.filter((t) => xp >= t).length;
}

/** What closing the run in its debrief phase gives the house. Pure; the debrief screen shows it. */
/** Mean Clamor over the munus's fights (L15), 0 with none. */
export function meanClamor(run: RunState): number {
  return run.clamor?.fights ? run.clamor.total / run.clamor.fights : 0;
}

/** Spectacle munera pay more for a loud crowd (D7): +5% of the fee per point of mean Clamor above 8. */
export function spectacleBonus(fee: number, mean: number): number {
  return Math.round(fee * RULES.spectacleClamorPct * Math.max(0, Math.floor(mean) - RULES.spectacleClamorFrom));
}

export function runPayout(cat: Catalog, game: GameState): RunPayout | undefined {
  const run = game.run;
  if (run?.phase.kind !== 'debrief') return undefined;
  const outcome = run.phase.outcome;
  const m = munusOf(cat, run);
  const kept = outcome !== 'failed';
  const fullFee = run.contract?.denars ?? m.contract.denars;
  // §7.9: walking out at a refuge pays 40% of a contract (the Munus Zero pays nothing for it, C33).
  const fee = outcome === 'success' ? fullFee : outcome === 'extracted' && run.contract ? Math.round(fullFee * RULES.extractFeePct) : 0;
  const contractXp = run.contract?.xp ?? m.contract.xp;
  const clamor = meanClamor(run);
  const bonus = m.kind === 'spectacle' && outcome === 'success' ? spectacleBonus(fee, clamor) : 0;
  return {
    outcome,
    fee: fee + bonus,
    ...(run.clamor?.fights ? { clamor: { mean: Math.round(clamor * 10) / 10, bonus } } : {}),
    // Shards are sold at home (campaign L6): their value joins the loot denars.
    loot: kept ? { denars: run.denars + shardValue(cat, run), components: run.components } : { denars: 0, components: 0 },
    clients: run.party.map((mem) => {
      const ch = game.domus.roster.find((c) => c.id === mem.characterId);
      // Censor Imago (C100): clients learn faster.
      const earned = mem.dead ? 0 : mem.xpEarned + (outcome === 'success' ? contractXp : 0);
      const xp = hasImago(game, 'censor') ? Math.round(earned * (1 + RULES.censorXpPct)) : earned;
      const before = ch?.level ?? 1;
      return { characterId: mem.characterId, xp, levelBefore: before, levelAfter: Math.max(before, levelFor((ch?.xp ?? 0) + xp)), dead: !!mem.dead };
    }),
    prototypes: kept
      ? run.party.filter((mem) => !mem.dead).flatMap((mem) => mem.deck.filter((c) => c.origin === 'run' && !cat.cards[c.defId]?.pact).map((c) => ({ cardId: c.defId, ownerId: mem.characterId, ...(c.upgraded ? { upgraded: true } : {}) })))
      : [],
  };
}

function closeRun(cat: Catalog, game: GameState, outcome: 'success' | 'extracted' | 'failed'): GameReduceResult {
  const pay = runPayout(cat, game)!;
  const s = clone(game);
  const run = s.run!;
  const m = munusOf(cat, run);
  const d = s.domus;
  const events: GameEvent[] = [];
  const fallen: number[] = [];
  const newScars: Id[] = [];
  for (const mem of run.party) {
    const ch = d.roster.find((c) => c.id === mem.characterId);
    if (!ch) continue;
    if (!mem.dead && mem.scars.some((sc) => !ch.scars.includes(sc))) newScars.push(ch.id);
    if (mem.dead) {
      ch.status = 'dead';
      s.profile.lifetime.deaths += 1;
      // §6.7: Manes, Engram and mourning; the fallen's level counts in Memoria.
      fallen.push(ch.level);
      events.push(...mourn(cat, s, ch, mem, run.rng));
      continue;
    }
    ch.stressCarry = mem.stress;
    // L12: Scar stat effects, and the fourth Scar breaks the client (§6.6).
    events.push(...setScars(ch, mem.scars));
    ch.afflictions = [];
    const cl = pay.clients.find((x) => x.characterId === ch.id)!;
    ch.xp += cl.xp;
    if (cl.levelAfter > ch.level) {
      ch.level = cl.levelAfter;
      events.push({ type: 'LevelUp', payload: { characterId: ch.id, level: ch.level } });
    }
  }
  const denars = pay.fee + pay.loot.denars;
  d.gauges.denars += denars;
  d.components += pay.loot.components;
  d.prototypes.push(...pay.prototypes);
  // Votives with a price (Pretz Badge): paid when the munus ends.
  for (const vid of run.votives ?? []) {
    const inv = cat.items[vid]?.votive?.invidia;
    if (inv) d.gauges.invidia = clampGauge(d.gauges.invidia + inv, 0, 100);
  }
  if (outcome === 'extracted' && run.contract) {
    // §7.9: the patron remembers a job left half done.
    d.gauges.dignitas = clampGauge(d.gauges.dignitas + RULES.extractDignitas, -100, 100);
    d.gauges.invidia = clampGauge(d.gauges.invidia + RULES.extractInvidia, 0, 100);
  }
  // Honores M1: the patron remembers a job done (and so does its rival) or left half done.
  if (d.lustrum > 0 && m.kind !== 'final') for (const c of runStanding(run)) events.push(shiftAlliance(s, c.faction, c.delta));
  if (outcome === 'failed') {
    d.gauges.denars = Math.floor(d.gauges.denars * (1 - WIPE.denarsPct));
    d.gauges.fides = clampGauge(d.gauges.fides + WIPE.fides, 0, 100);
    d.gauges.mens = clampGauge(d.gauges.mens + WIPE.mens, 0, 100);
    d.gauges.invidia = clampGauge(d.gauges.invidia + WIPE.invidia, 0, 100);
  }
  // §6.7: mourning, Fides −8 for each death; Memoria for the munus (§8.6).
  // A wipe's own Fides hit (§6.8) already carries the grief: mourning does not stack on it (C58).
  if (fallen.length && outcome !== 'failed') d.gauges.fides = clampGauge(d.gauges.fides + RULES.mourningFides * fallen.length, 0, 100);
  const memoria = memoriaFor(outcome, m.kind === 'boss' || m.kind === 'final', fallen);
  s.profile.memoria += memoria;
  events.push({ type: 'MemoriaGained', payload: { memoria, total: s.profile.memoria } });
  // Snitch (§6.9): someone in the crew talks; the Vigiles hear of it.
  const snitchEvents: GameEvent[] = [];
  for (const mem of run.party) {
    const ch = d.roster.find((c) => c.id === mem.characterId);
    if (!ch?.traits.includes('snitch') || nextInt(run.rng, 100) >= RULES.traitSnitchPct) continue;
    d.gauges.invidia = clampGauge(d.gauges.invidia + RULES.traitSnitchInvidia, 0, 100);
    snitchEvents.push({ type: 'SnitchTalked', payload: { characterId: ch.id, invidia: RULES.traitSnitchInvidia } });
  }
  s.profile.lifetime.munera += 1;
  // Redesign I3: Prisca's pledge is spent once its free stabilization was used in this munus.
  if (run.boonsUsed?.devotio && d.flags.pignus && !hasThreshold(game, 'devotio')) delete d.flags.pignus;
  if (m.kind === 'tutorial') {
    s.profile.lifetime.munusZeroAttempts += 1;
    if (outcome === 'success') s.profile.flags.munusZeroDone = true;
  } else if (d.lustrum > 0) {
    // Every munus of a Lustrum counts, won, extracted or lost (§7.9, §6.8).
    d.cursus.munus += 1;
  }
  // §8.4 (Honores M11): every Data Run completed from Lustrum II dims the Numinet, more for a house raised by faith.
  if (outcome === 'success' && m.kind === 'dataRun' && d.lustrum >= 2)
    events.push(...advanceClock(s, CLOCK.eclipse, RULES.eclipsePerDataRun + (d.flags['comitia2-faith'] ? RULES.eclipseFaith : 0)));
  // L15: the footage of the munus can be sold at the Forum until the next one.
  if (run.clamor?.fights) d.flags.footage = Math.round(meanClamor(run));
  else delete d.flags.footage;
  // L18 (D6): the first Spectacle won brings the Mimus to the Atrium's recruits.
  const unlock = RULES.classUnlocks.find(
    (u) => (!u.munusKind || u.munusKind === m.kind) && (!u.districts || u.districts.includes(run.contract?.district ?? '')) && !s.profile.flags[u.flag],
  );
  if (unlock && outcome === 'success') {
    s.profile.flags[unlock.flag] = true;
    events.push({ type: 'ClassUnlocked', payload: { classId: unlock.classId } });
  }
  // Honores M6: the flood drains, and the purged patrons open their doors again, after one munus.
  delete d.flags.flooded;
  delete d.flags.purge;
  delete s.run;
  // Honores M2: the final munus closes the campaign, no Interlude after it. Lost, whatever the road, it is Exile (H5).
  if (m.kind === 'final') {
    const won = outcome === 'success';
    const ending = won ? (d.path ?? 'exile') : 'exile';
    d.cursus.finished = { ending, won, ...(!won && d.path && d.path !== 'exile' ? { road: d.path } : {}) };
    // H13: only a final munus won counts as an ending reached.
    if (won && !s.profile.endings?.includes(ending)) s.profile.endings = [...(s.profile.endings ?? []), ending];
    return {
      state: s,
      events: [
        { type: 'RunClosed', payload: { munusId: m.id, outcome, denars, components: pay.loot.components, prototypes: pay.prototypes.length } },
        ...events,
        { type: 'CampaignEnded', payload: { ending, won } },
      ],
    };
  }
  // Every munus, won or not, is followed by an Interlude (plan §2.1).
  const il = startInterlude(s, newScars);
  s.domus.interlude = il.interlude;
  const unlockedNow = events.find((e) => e.type === 'ClassUnlocked')?.payload.classId as ClassId | undefined;
  if (unlockedNow) s.domus.interlude.unlocked = unlockedNow;
  il.events.push(...snitchEvents);
  // §9.1 (L14): the gauges' extremes bite before the Domus cards are drawn.
  il.events.push(...interludeThresholds(cat, s));
  il.events.push(...drawDomusEvents(cat, s));
  // Redesign I2: Opera that appear now start their deadline with this Interlude.
  il.events.push(...registerOpera(cat, s));
  // Redesign I3 (Q4): a job done well for a patron moves that patron's Opus by one segment (its card, if full, goes on the table).
  const patron = run.contract?.patron;
  if (outcome === 'success' && patron) {
    const apply = (fx: Parameters<typeof applyInterludeEffects>[2]) => applyInterludeEffects(cat, s, fx, {});
    for (const o of openOpera(cat, s).filter((x) => x.munusPatron === patron))
      il.events.push(...advanceOpus(cat, s, o.id, 'success', apply, (id, by) => advanceClock(s, id, by), { fromMunus: true }));
  }
  return {
    state: s,
    events: [
      { type: 'RunClosed', payload: { munusId: m.id, outcome, denars, components: pay.loot.components, prototypes: pay.prototypes.length } },
      ...events,
      ...il.events,
    ],
  };
}
