/**
 * Whole-run bot (plan §3.9): plays a munus through reduceGame with a combat bot and simple policies.
 */
import { leans } from './goals';
import { createEngine, emergencyExtractor, hasImago, hireProblem, kalendsToPay, livingClients, openOpera, opusProblem, pastHouses, raiseProblem, placeOpen, actionClosed, reachableNodes, reduceGame, RULES, talentChoices, type Catalog, type ClassId, type GameAction, type GameState, type GameEvent, type Id } from '@aes/engine';
import { BOTS, type BotName } from './bots';
import { nextFloat } from './rand';

/**
 * Builds B0: which build each class goes for ('none' = cards at random, the yardstick for `sim:builds`).
 * A class left out picks one of its anchors on the bot's own RNG.
 */
export const BOT_BUILDS: { want: Partial<Record<ClassId, Id | 'none'>> } = { want: {} };

/** The bots stop adding run cards at this deck size: a fatter deck loses fights (C90). */
const BOT_DECK = 11;

/** Core cards the bot gives up first: spare copies only, attacks before skills. */
function spareCore(cat: Catalog, ids: Id[]): number[] {
  return ids
    .map((id, i) => ({ i, id, d: cat.cards[id] }))
    .filter((x) => x.d?.source === 'core' && ids.filter((id) => id === x.id).length > 1)
    .sort((x, y) => Number(y.d!.type === 'attack') - Number(x.d!.type === 'attack') || y.i - x.i)
    .map((x) => x.i);
}

export interface RunReport {
  outcome: 'success' | 'extracted' | 'failed' | 'stalled';
  nodes: string[];
  flatlines: number;
  deaths: number;
  actions: number;
}

export function playRun(
  cat: Catalog,
  start: GameState,
  bot: BotName,
  botSeed: number,
  maxActions = 20000,
  /** Stop as soon as this holds (e.g. a node's fight has just started). */
  stopWhen?: (g: GameState) => boolean,
): { game: GameState; report: RunReport; events: GameEvent[] } {
  const eng = createEngine(cat);
  const rand = nextFloat(botSeed);
  let game = start;
  let actions = 0;
  let flatlines = 0;
  const log: GameEvent[] = [];
  const step = (a: GameAction) => {
    const r = reduceGame(cat, game, a);
    log.push(...r.events);
    flatlines += r.events.filter((e) => e.type === 'UnitFlatlined').length;
    game = r.state;
    actions++;
    return r;
  };
  while (game.run && game.run.phase.kind !== 'debrief' && actions < maxActions) {
    if (stopWhen?.(game)) return finish('stalled');
    const run = game.run;
    switch (run.phase.kind) {
      case 'map': {
        // Campaign L20 policy: a Speculator pulls a broken crew out from wherever it stands.
        if (run.contract && emergencyExtractor(cat, game, run)) {
          const alive = run.party.filter((p) => !p.dead);
          const hpShare = alive.reduce((n, p) => n + p.hp, 0) / Math.max(1, run.party.reduce((n, p) => n + p.maxHp, 0));
          if (hpShare < RULES.botExtractHpShare) {
            step({ type: 'emergencyExtract' });
            break;
          }
        }
        const next = reachableNodes(cat, run)[0];
        if (!next) return finish('stalled');
        step({ type: 'enterNode', nodeId: next });
        break;
      }
      case 'setup':
        step({ type: 'setOut' });
        break;
      case 'reward': {
        // Policy (C90): each client adds the rarest card they can, until the deck has BOT_DECK cards.
        // Builds B0: an anchor sets the client's build (one on the bot's own RNG among three); after that, cards of that build come first.
        const rarity = (id: string) => ['common', 'uncommon', 'rare'].indexOf(cat.cards[id]!.rarity);
        let open = false;
        for (const b of run.offers[0]!.bundles) {
          if (b.taken) continue;
          const deck = run.party.find((m) => m.characterId === b.characterId)!.deck;
          const build = deck.map((c) => cat.cards[c.defId]!).find((d) => d?.anchor)?.builds?.[0];
          const cls = game.domus.roster.find((c) => c.id === b.characterId)?.classId;
          const want = cls && BOT_BUILDS.want[cls];
          const luck = Object.fromEntries(b.cards.map((id) => [id, rand()]));
          const go = want ?? build;
          const rank = (id: string) => {
            if (want === 'none') return luck[id]!;
            const d = cat.cards[id]!;
            return rarity(id) + luck[id]! * 0.5 + (go && d.builds?.includes(go) ? 3 : 0);
          };
          const took =
            deck.length < BOT_DECK &&
            // A second anchor would only replace the first Stance.
            b.cards
              .filter((id) => !build || !cat.cards[id]!.anchor)
              .sort((x, y) => rank(y) - rank(x))
              .some((cardId) => step({ type: 'takeCard', characterId: b.characterId, cardId, mode: 'add' }).events[0]?.type !== 'ActionRejected');
          if (!took) open = true;
        }
        if (open) step({ type: 'skipCard' });
        break;
      }
      case 'stub':
        step({ type: 'continue' });
        break;
      case 'curio': {
        // Policy: the living client with the best stat tries it while a tessera is left; then move on.
        if (run.phase.result) {
          step({ type: 'continue' });
          break;
        }
        const def = cat.curios[run.phase.curioId]!;
        const free = run.party.filter((m) => !m.dead && !run.curioUsed?.includes(m.characterId));
        const best = free
          .map((m) => game.domus.roster.find((c) => c.id === m.characterId)!)
          .sort((a, b) => b.stats[def.stat] - a.stats[def.stat])[0];
        step(best ? { type: 'tryCurio', characterId: best.id } : { type: 'leaveCurio' });
        break;
      }
      case 'market': {
        // Policy (L8): buy the cheapest Prototype it can afford, once; then leave.
        const i = run.phase.stock
          .map((o, k) => ({ o, k }))
          .filter(({ o }) => o.kind === 'card' && !o.sold && o.price <= run.denars)
          .sort((x, y) => x.o.price - y.o.price)[0]?.k;
        if (i !== undefined && !run.phase.stock.some((o) => o.sold)) step({ type: 'buy', index: i });
        else step({ type: 'leaveShop' });
        break;
      }
      case 'ferrer': {
        // Policy (L8): patch the most hurt client below half HP, if affordable; then leave.
        const served = run.phase.served;
        const hurt = run.party.filter((m) => !m.dead && !served.includes(m.characterId) && m.hp < m.maxHp / 2).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
        const r = hurt ? step({ type: 'ferrer', service: 'patch', characterId: hurt.characterId }) : undefined;
        if (!r || r.events[0]?.type === 'ActionRejected') step({ type: 'leaveShop' });
        break;
      }
      case 'items':
        // Policy: a full backpack keeps what it has.
        step({ type: 'leaveItem' });
        break;
      case 'event':
        // Policy (plan §3.9): a coin flip on the bot's own RNG.
        step({ type: 'chooseEvent', side: rand() < 0.5 ? 'left' : 'right' });
        break;
      case 'latibulum': {
        // Policy (plan §3.9): Calm when mean Stress of the living is above 40, otherwise Rest.
        const alive = run.party.filter((p) => !p.dead);
        const meanStress = alive.reduce((n, p) => n + p.stress, 0) / Math.max(1, alive.length);
        // Campaign L17 policy: under contract, a broken party takes the 40% and goes home.
        const hpShare = alive.reduce((n, p) => n + p.hp, 0) / Math.max(1, run.party.reduce((n, p) => n + p.maxHp, 0));
        if (run.contract && hpShare < RULES.botExtractHpShare) {
          const out = step({ type: 'latibulum', choice: 'extract' });
          if (out.events[0]?.type !== 'ActionRejected') break;
        }
        step({ type: 'latibulum', choice: meanStress > 40 ? 'calm' : 'rest' });
        break;
      }
      case 'combat': {
        const c = run.combat!;
        if (c.result) {
          step({ type: 'collect' });
          break;
        }
        const action = c.active ? BOTS[bot](c, eng, rand) : ({ type: 'advance' } as const);
        const r = step({ type: 'combat', action });
        if (r.events[0]?.type === 'ActionRejected') step({ type: 'combat', action: c.active ? { type: 'endTurn' } : { type: 'advance' } });
        break;
      }
    }
  }
  return finish(game.run?.phase.kind === 'debrief' ? game.run.phase.outcome : 'stalled');

  function finish(outcome: RunReport['outcome']) {
    const run = game.run;
    return {
      game,
      events: log,
      report: {
        outcome,
        nodes: run?.visited ?? [],
        flatlines,
        deaths: run?.party.filter((p) => p.dead).length ?? 0,
        actions,
      },
    };
  }
}

export interface NodeFightReport {
  reached: number;
  winRate: number;
  avgTicks: number;
  /** Party HP lost in the fight, as a share of the party's max HP at its start (§5.9). */
  avgHpLossPct: number;
  /** Party HP at the start of the fight, as a share of max HP (state carried from the run). */
  avgHpInPct: number;
}

/**
 * Plays whole runs with the run bot up to `nodeId`, then measures that node's fight from the
 * party state the run actually brings there (plan S7: the Target in the §5.9 elite band).
 */
export function measureNodeFight(cat: Catalog, makeStart: (i: number) => GameState, nodeId: string, bot: BotName, runs: number): NodeFightReport {
  const eng = createEngine(cat);
  const rows: Array<{ win: boolean; ticks: number; loss: number; hpIn: number }> = [];
  for (let i = 0; i < runs; i++) {
    const { game } = playRun(cat, makeStart(i), bot, 500 + i, 20000, (g) => g.run?.phase.kind === 'combat' && g.run.phase.nodeId === nodeId);
    let c = game.run?.phase.kind === 'combat' && game.run.phase.nodeId === nodeId ? game.run.combat : undefined;
    if (!c) continue;
    const allies = () => Object.values(c!.units).filter((u) => u.side === 'ally' && !u.construct);
    const maxHp = allies().reduce((n, u) => n + u.maxHp, 0);
    const hp0 = allies().reduce((n, u) => n + Math.max(0, u.hp), 0);
    const rand = nextFloat(9000 + i);
    for (let k = 0; k < 2000 && !c.result; k++) {
      let r = eng.reduce(c, c.active ? BOTS[bot](c, eng, rand) : { type: 'advance' });
      if (r.events[0]?.type === 'ActionRejected') r = eng.reduce(c, c.active ? { type: 'endTurn' } : { type: 'advance' });
      c = r.state;
    }
    const hp1 = allies().reduce((n, u) => n + (u.dead ? 0 : Math.max(0, u.hp)), 0);
    rows.push({ win: c.result === 'victory', ticks: c.tick, loss: (100 * (hp0 - hp1)) / maxHp, hpIn: (100 * hp0) / maxHp });
  }
  const avg = (f: (r: (typeof rows)[number]) => number) => Math.round((10 * rows.reduce((n, r) => n + f(r), 0)) / Math.max(1, rows.length)) / 10;
  return { reached: rows.length, winRate: avg((r) => (r.win ? 100 : 0)), avgTicks: avg((r) => r.ticks), avgHpLossPct: avg((r) => r.loss), avgHpInPct: avg((r) => r.hpIn) };
}

/** The open action that moves the house most toward the ending on a clean roll, if any does. */
function towardGoal(cat: Catalog, game: GameState, goal: Id) {
  return Object.values(cat.locations)
    .filter((l) => placeOpen(game, l))
    .flatMap((l) => l.actions)
    .filter((a) => a.stat && a.outcomes && !a.target && !actionClosed(game, a))
    .map((a) => ({ a, v: leans(cat, goal, a.outcomes!.success) }))
    .filter((x) => x.v > 0)
    .sort((x, y) => y.v - x.v)[0]?.a;
}

/**
 * Interlude policy for the run bot (plan §3.9): spend tesserae on the Fabrica while Prototypes and
 * Components last (best Craft first), the rest on Negotiate; pay the Kalends if possible; end.
 */
export function playInterlude(cat: Catalog, start: GameState, goal?: Id): { game: GameState; events: GameEvent[] } {
  let game = start;
  const log: GameEvent[] = [];
  const send = (a: GameAction) => {
    const r = reduceGame(cat, game, a);
    log.push(...r.events);
    if (r.events[0]?.type !== 'ActionRejected') game = r.state;
    return r.events[0]?.type !== 'ActionRejected';
  };
  // Campaign L10 policy: answer Domus cards on the side that costs fewer denars.
  const answerCards = () => {
    for (let guard = 0; guard < 8 && game.domus.interlude?.events?.length; guard++) {
      const def = cat.events[game.domus.interlude.events[0]!]!;
      const cost = (side: 'left' | 'right') => def[side].effects.reduce((n, e) => n + (e.op === 'denars' ? -e.amount : 0), 0);
      // Honores M12: a house after an ending takes the side that brings it closer.
      const lean = (side: 'left' | 'right') => (goal ? leans(cat, goal, def[side].effects) : 0);
      const left = lean('left') === lean('right') ? cost('left') <= cost('right') : lean('left') > lean('right');
      if (!send({ type: 'chooseDomusEvent', side: left ? 'left' : 'right' })) break;
    }
  };
  // A finished Opus can put its card on the table mid-Interlude, and the engine then waits for the
  // answer: cards are answered after every step, or the house would stall there (C76).
  const step = (a: GameAction) => {
    const ok = send(a);
    answerCards();
    return ok;
  };
  answerCards();
  // C76 policy: talents as soon as they are due (the first of the tier), then the Imagines the
  // Memoria can pay for, in RULES.botImagines order (it saves up for the next one on the list).
  for (const c of livingClients(game)) for (let t = talentChoices(cat, c)[0], g = 0; t && g < 2; g++, t = talentChoices(cat, game.domus.roster.find((x) => x.id === c.id)!)[0]) step({ type: 'chooseTalent', characterId: c.id, talentId: t });
  if (game.domus.lustrum > 0)
    for (const id of RULES.botImagines) {
      // C100: a mask that waits for more fallen houses is not worth saving for yet.
      if (hasImago(game, id) || pastHouses(game) < (cat.imagines[id]?.houses ?? 0)) continue;
      if (!step({ type: 'buyImago', imagoId: id })) break;
    }
  const active = () => game.domus.roster.filter((c) => c.status === 'active');
  const best = (stat: 'craft' | 'voice') => [...active()].sort((a, b) => b.stats[stat] - a.stats[stat])[0];
  // Campaign L11 policy: with fewer than four clients and money to spare, send word out and hire the cheapest.
  const spare = () => game.domus.gauges.denars - kalendsToPay(game) - RULES.botRecruitReserve;
  if (game.domus.lustrum > 0 && livingClients(game).length < 4 && spare() > RULES.recruitNexus[0]) {
    const t = game.domus.interlude?.tesserae.filter((x) => !x.used && x.quality !== 'burned').sort((x, y) => y.value - x.value)[0];
    const who = t && (t.ownerId === 'domus' ? best('voice')?.id : t.ownerId);
    if (t && who && step({ type: 'assignTessera', tesseraId: t.id, actionId: 'atrium.recruit', characterId: who })) {
      const offers = (game.domus.interlude?.recruits ?? []).map((r, i) => ({ r, i })).sort((x, y) => x.r.price - y.r.price);
      const pick = offers.find((o) => o.r.price <= spare() && !hireProblem(game, o.r));
      if (pick) step({ type: 'hire', index: pick.i });
    }
  }
  // Honores M11 policy: a house short of hands that hired nobody brings one of its fallen back.
  const back = livingClients(game).length < 3 ? game.domus.roster.find((c) => !raiseProblem(game, c.id)) : undefined;
  if (back && game.domus.lustrum === 3 && active().length) {
    const t = game.domus.interlude?.tesserae.filter((x) => !x.used && x.quality !== 'burned').sort((x, y) => y.value - x.value)[0];
    const who = t && (t.ownerId === 'domus' ? active()[0]?.id : t.ownerId);
    if (t && who) step({ type: 'assignTessera', tesseraId: t.id, actionId: 'catacombe.raise', characterId: who, fallenId: back.id });
  }
  // Honores M12 policy: under 20 Mens (Unrest) a house of Lustrum III pays for the lamps, if the Kalends stay covered.
  for (let n = 0; n < 2 && game.domus.lustrum === 3 && game.domus.interlude && game.domus.gauges.mens < RULES.unrestBelow && spare() > 0; n++) {
    const t = game.domus.interlude.tesserae.filter((x) => !x.used && x.quality !== 'burned').sort((x, y) => y.value - x.value)[0];
    const who = t && (t.ownerId === 'domus' ? active()[0]?.id : t.ownerId);
    if (!t || !who || !step({ type: 'assignTessera', tesseraId: t.id, actionId: 'catacombe.lamps', characterId: who })) break;
  }
  // Redesign I4 policy: up to RULES.botOperaPerInterlude tesserae into the Opera, only on a roll that
  // moves it (4+, a costly success at worst). It finishes what it started before opening anything new, skips an Opus it can no
  // longer finish in time, then takes one with a deadline or a rival before an open one. Never with the
  // Kalends (plus the recruit reserve) not yet covered.
  for (let n = 0; game.domus.lustrum > 0 && game.domus.interlude && spare() > 0 && n < RULES.botOperaPerInterlude; n++) {
    const tesserae = game.domus.interlude.tesserae.filter((x) => !x.used && x.quality !== 'burned');
    const choices = openOpera(cat, game)
      .filter((o) => !opusProblem(cat, game, o.id))
      .flatMap((o) =>
        tesserae.map((t) => {
          const ch = t.ownerId === 'domus' ? [...active()].sort((a, b) => b.stats[o.stat] - a.stats[o.stat])[0] : active().find((c) => c.id === t.ownerId);
          const st = game.domus.opera?.[o.id];
          const left = o.segments - (o.clock ? (game.domus.clocks.find((c) => c.id === o.clock)?.filled ?? 0) : (st?.progress ?? 0));
          const total = t.value + (ch?.stats[o.stat] ?? -99) - (t.quality === 'unstable' ? 1 : 0);
          const reachable = st?.left === undefined || left <= st.left * RULES.botOperaPerInterlude;
          return { o, t, ch, total, reachable, rank: (st?.started ? 0 : 1000) - (goal ? leans(cat, goal, o.success) * 100 : 0) + (st?.left !== undefined || o.rival ? 0 : 100) + left * 10 - total };
        }),
      )
      .filter((c) => c.ch && c.total >= RULES.botOpusMinTotal && c.reachable)
      .sort((a, b) => a.rank - b.rank);
    const c = choices[0];
    if (!c || !step({ type: 'investOpus', tesseraId: c.t.id, opusId: c.o.id, characterId: c.ch!.id })) break;
  }
  for (let guard = 0; guard < 20 && game.domus.interlude; guard++) {
    const il = game.domus.interlude;
    const free = il.tesserae.filter((t) => !t.used && t.quality !== 'burned').sort((a, b) => b.value - a.value);
    const t = free[0];
    if (!t) break;
    const fabrica = game.domus.prototypes.length > 0 && game.domus.components > 0;
    // Honores M12: the ending's own work first, at the place that moves it most, if the house can pay for it.
    const toward = goal && game.domus.lustrum > 1 ? towardGoal(cat, game, goal) : undefined;
    if (toward && spare() > (toward.cost?.denars ?? 0)) {
      const actor = t.ownerId === 'domus' ? [...active()].sort((a, b) => b.stats[toward.stat!] - a.stats[toward.stat!])[0]?.id : t.ownerId;
      if (actor && step({ type: 'assignTessera', tesseraId: t.id, actionId: toward.id, characterId: actor })) continue;
    }
    const stat = fabrica ? 'craft' : 'voice';
    const who = t.ownerId === 'domus' ? best(stat)?.id : t.ownerId;
    if (!who) break;
    const used = step({
      type: 'assignTessera',
      tesseraId: t.id,
      actionId: fabrica ? 'fabrica.stabilize' : 'tablinum.negotiate',
      characterId: who,
      ...(fabrica ? { prototypeIndex: 0 } : {}),
    });
    if (!used) break;
  }
  if (!step({ type: 'payKalends' })) step({ type: 'missKalends' });
  // Honores M1 policy: from Lustrum II, spare denars buy the principal back, the dearest rate first.
  while (game.domus.lustrum > 1 && game.domus.interlude && game.domus.gauges.denars > RULES.botPrincipalReserve + RULES.payPrincipalStep) {
    const line = [...game.domus.debt].filter((l) => l.principal > 0).sort((a, b) => b.rate - a.rate)[0];
    if (!line || !step({ type: 'payPrincipal', creditor: line.creditor })) break;
  }
  step({ type: 'endInterlude' });
  return { game, events: log };
}

/**
 * C100: which stabilized cards go into the kits first. Each class packs for the build it owns most of (its anchor
 * counts double), then upgraded and rare cards, flawed ones last. It used to be the order they were found in, so a
 * long career kept the kit of its first house. With cards at random (`BOT_BUILDS` 'none') that order stays.
 */
function kitOrder(cat: Catalog, game: GameState): Array<[Id, number]> {
  const owned = Object.entries(game.profile.collection).filter(([id]) => cat.cards[id]);
  const weight: Record<Id, number> = {};
  for (const [id] of owned) for (const b of cat.cards[id]!.builds ?? []) weight[b] = (weight[b] ?? 0) + (cat.cards[id]!.anchor ? 2 : 1);
  const main: Record<string, Id> = {};
  for (const [id] of owned) {
    const d = cat.cards[id]!;
    for (const b of d.builds ?? []) if (!main[d.classId] || weight[b]! > weight[main[d.classId]!]!) main[d.classId] = b;
  }
  const worth = (id: Id) => {
    const d = cat.cards[id]!;
    if (BOT_BUILDS.want[d.classId as ClassId] === 'none') return 0;
    const build = BOT_BUILDS.want[d.classId as ClassId] ?? main[d.classId];
    const fits = !!build && !!d.builds?.includes(build);
    return (fits ? 3 : 0) + (fits && d.anchor ? 3 : 0) - (!fits && d.anchor ? 6 : 0) + ['common', 'uncommon', 'rare'].indexOf(d.rarity) + (game.profile.upgraded?.[id] ? 1 : 0) - (game.profile.flawed?.[id] ? 1 : 0);
  };
  return owned.sort(([a], [b]) => worth(b) - worth(a));
}

/**
 * Kit policy for later attempts (D2, plan §2.1): put every stabilized card the profile owns into
 * the kit of a client of its class, replacing a spare Core copy. The engine checks the limits.
 */
export function configureKits(cat: Catalog, start: GameState): GameState {
  let game = start;
  if (!game.run || game.run.phase.kind !== 'setup' || game.run.presetKit) return game;
  for (const [cardId, owned] of kitOrder(cat, game)) {
    for (let n = 0; n < owned; n++) {
      let placed = false;
      for (const m of game.run!.party) {
        const ch = game.domus.roster.find((c) => c.id === m.characterId)!;
        if (ch.baseDeck.filter((id) => id === cardId).length > n) {
          placed = true;
          break;
        }
        // Builds B0: one anchor per kit, and never the last copy of a Core card: like a player, the bot
        // gives up a spare attack before a spare skill (it used to drop the last card, the Medicus's Triage).
        if (cat.cards[cardId]!.anchor && ch.baseDeck.some((id) => cat.cards[id]?.anchor)) continue;
        for (const i of spareCore(cat, ch.baseDeck)) {
          if (placed) break;
          const r = reduceGame(cat, game, { type: 'configureDeck', characterId: ch.id, index: i, cardId });
          if (r.events[0]?.type !== 'ActionRejected') {
            game = r.state;
            placed = true;
          }
        }
        // Honores M3: then a free loadout slot (levels 3 and 5).
        if (!placed) {
          const now = game.domus.roster.find((c) => c.id === m.characterId)!;
          const r = reduceGame(cat, game, { type: 'configureDeck', characterId: now.id, index: now.baseDeck.length, cardId });
          if (r.events[0]?.type !== 'ActionRejected') {
            game = r.state;
            placed = true;
          }
        }
        if (placed) break;
      }
    }
  }
  return game;
}

export interface AttemptRow {
  attempt: number;
  outcome: RunReport['outcome'];
  deaths: number;
  flatlines: number;
  collection: number;
  debt: number;
}

/**
 * Munus Zero as a roguelite (D13): attempts until one succeeds (or `maxAttempts`), each followed by
 * the Interlude bot. Returns one row per attempt.
 */
export function playCampaign(cat: Catalog, start: GameState, bot: BotName, seed: number, maxAttempts = 6): AttemptRow[] {
  let game = start;
  const rows: AttemptRow[] = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const s = reduceGame(cat, game, { type: 'startRun', munusId: 'munus-zero', seed: seed * 31 + attempt });
    if (s.events[0]?.type === 'ActionRejected') break;
    game = configureKits(cat, s.state);
    const { game: after, report } = playRun(cat, game, bot, seed * 977 + attempt);
    game = after;
    if (game.run?.phase.kind === 'debrief') game = reduceGame(cat, game, { type: 'closeRun' }).state;
    game = playInterlude(cat, game).game;
    rows.push({
      attempt,
      outcome: report.outcome,
      deaths: report.deaths,
      flatlines: report.flatlines,
      collection: Object.values(game.profile.collection).reduce((n, k) => n + k, 0),
      debt: game.domus.debt.reduce((n, l) => n + l.principal, 0),
    });
    if (report.outcome === 'success' || report.outcome === 'stalled') break;
  }
  return rows;
}
