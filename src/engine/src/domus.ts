/**
 * Interlude between munera (GDD §8; plan §3.6, S8): tesserae, Tablinum and Fabrica, the Kalends.
 * Pure like the other reducers: the input state is never mutated; invalid actions are rejected.
 */
import { fitImplant, implantProblem, removeImplant, repossessPledges, setScars } from './chrome';
import { effectiveRate, hasImago, imagoProblem, raiseDead, raiseProblem, talentChoices } from './legacy';
import { testStat, wealthAtKalends } from './thresholds';
import { drawScene, hire, hireProblem, householdUpkeep, rollRecruits, settleHousehold } from './atrium';
import { advanceClock, CLOCK } from './clocks';
import { advanceOpus, opusProblem, registerOpera, settleOpera, syncOpera } from './opera';
import { damnatioReason, MUNERA_PER_LUSTRUM } from './cursus';
import { lastRoadDue, storySceneDue } from './scenes';
import { applyEffects, applyTraitStats, eventAvailable } from './events';
import { kalendsDue } from './game';
import type { Character, GameAction, GameState, InterludeEffect, InterludeState, LocationActionDef, Tessera, TesseraBand } from './meta';
import { nextFloat, nextInt, rollD6 } from './rng';
import { RULES } from './rules';
import type { Catalog, ClassId, GameEvent, Id } from './types';

export interface DomusReduceResult {
  state: GameState;
  events: GameEvent[];
}

const reject = (state: GameState, reason: string): DomusReduceResult => ({ state, events: [{ type: 'ActionRejected', payload: { reason } }] });

/** §8.2 bands on d6 + stat + modifiers. */
export function bandFor(total: number): TesseraBand {
  return total <= 3 ? 'complication' : total <= 5 ? 'costly' : total <= 8 ? 'success' : 'exceptional';
}

/** Resolve threshold at the end of a munus (same formula as in combat, no chrome yet). */
function resolveLine(ch: Character): number {
  return Math.max(RULES.resolveMin, RULES.resolveBase + RULES.resolvePerLevel * ch.level);
}

/**
 * Roll the Interlude's tesserae (§8.1): one per active client (max 5) plus the house's.
 * `newScars` lists clients who took a Scar in the munus just closed (their die is Cracked).
 */
export function startInterlude(game: GameState, newScars: Id[]): { interlude: InterludeState; events: GameEvent[] } {
  const d = game.domus;
  const tesserae: Tessera[] = [];
  const clients = d.roster.filter((c) => c.status === 'active').slice(0, RULES.maxClientTesserae);
  for (const c of clients) {
    const quality = newScars.includes(c.id) ? 'cracked' : c.stressCarry >= resolveLine(c) ? 'unstable' : 'healthy';
    const raw = rollD6(d.rng);
    tesserae.push({ id: `t-${c.id}`, ownerId: c.id, value: quality === 'cracked' ? Math.min(raw, 4) : raw, quality, used: false });
  }
  tesserae.push({ id: 't-domus', ownerId: 'domus', value: rollD6(d.rng), quality: 'healthy', used: false });
  return {
    interlude: { tesserae, done: [], kalends: 'due', deferred: [] },
    events: [{ type: 'InterludeStarted', payload: { tesserae: tesserae.map((t) => ({ ownerId: t.ownerId, value: t.value, quality: t.quality })) } }],
  };
}

/**
 * Campaign L10 (§9.3): Domus event cards for this Interlude, weighted, filtered by conditions and `once`.
 * One, a second on a coin flip, one more while Mens is below 40. Not in the Munus Zero.
 */
export function drawDomusEvents(cat: Catalog, s: GameState): GameEvent[] {
  const il = s.domus.interlude;
  if (!il || s.domus.lustrum === 0) return [];
  const d = s.domus;
  let count = 1 + (nextInt(d.rng, 100) < RULES.domusEventSecondPct ? 1 : 0) + (d.gauges.mens < RULES.domusEventMensBelow ? 1 : 0);
  const picked: Id[] = [];
  // Redesign I2: an Opus's consequence (`due`) goes on the table before anything else, and takes no draw.
  for (const e of Object.values(cat.events)) if (e.scope === 'domus' && e.due && eventAvailable(s, e)) picked.push(e.id);
  // §9.3 (L14): a Crisis at a gauge's extreme always takes the first place on the table.
  const crises = Object.values(cat.events).filter((e) => e.scope === 'domus' && e.category === 'crisis' && !picked.includes(e.id) && eventAvailable(s, e));
  if (crises.length) {
    picked.push(crises[nextInt(d.rng, crises.length)]!.id);
    count -= 1;
  }
  while (count-- > 0) {
    const deck = Object.values(cat.events).filter((e) => e.scope === 'domus' && !e.due && !picked.includes(e.id) && eventAvailable(s, e));
    const total = deck.reduce((n, e) => n + e.weight, 0);
    if (total <= 0) break;
    let roll = nextFloat(d.rng) * total;
    const card = deck.find((e) => (roll -= e.weight) < 0) ?? deck[deck.length - 1]!;
    picked.push(card.id);
  }
  if (!picked.length) return [];
  il.events = picked;
  return [{ type: 'DomusEventsDrawn', payload: { events: picked } }];
}

/** Components an action costs now. Gallus blind: one more per Upgrade this Lustrum (I3); the hands taught: one less for good (M6). */
export function actionComponents(game: GameState, a: LocationActionDef): number {
  const base = a.cost?.components ?? 0;
  if (a.id !== 'fabrica.upgrade') return base;
  const f = game.domus.flags;
  return Math.max(0, base + (f.gallusBlind ? RULES.gallusBlindComponents : 0) - (f.handsTaught ? RULES.handsTaughtComponents : 0));
}

export function locationAction(cat: Catalog, actionId: Id): LocationActionDef | undefined {
  for (const l of Object.values(cat.locations)) {
    const a = l.actions.find((x) => x.id === actionId);
    if (a) return a;
  }
  return undefined;
}

/** Lararium (L13): the Poet Imago adds half again to the offering; a Devout client finds peace (§6.9, §8.6). */
function larariumExtras(s: GameState, before: GameState, characterId: Id, effects: readonly InterludeEffect[]): GameEvent[] {
  const out: GameEvent[] = [];
  if (hasImago(before, 'poet')) {
    for (const e of effects) {
      if (e.op !== 'gauge' || e.delta <= 0) continue;
      const extra = Math.round(e.delta * (RULES.poetMult - 1));
      const g = s.domus.gauges;
      g[e.gauge] = Math.min(100, g[e.gauge] + extra);
      out.push({ type: 'GaugeChanged', payload: { gauge: e.gauge, delta: extra, cause: 'poet' } });
    }
  }
  const ch = s.domus.roster.find((c) => c.id === characterId);
  if (ch?.traits.includes('devout')) {
    const was = ch.stressCarry;
    ch.stressCarry = Math.max(0, ch.stressCarry - RULES.devoutLarariumStress);
    out.push({ type: 'StressChanged', payload: { characterId: ch.id, delta: ch.stressCarry - was, cause: 'devout' } });
  }
  return out;
}

/** A place is on the map from its own Lustrum on (Honores M11: the Catacombs in III). */
export function placeOpen(game: GameState, l: { lustrum?: number }): boolean {
  return game.domus.lustrum >= (l.lustrum ?? 0);
}

/** Why a location action cannot be used now (data `closed`, or the Atrium before Lustrum I), or undefined. */
export function actionClosed(game: GameState, a: LocationActionDef): string | undefined {
  if (a.closed) return a.closed;
  if (a.id.startsWith('atrium.') && game.domus.lustrum === 0) return 'The Atrium opens with Lustrum I.';
  if (a.id.startsWith('valetudinarium.') && game.domus.lustrum === 0) return 'The Valetudinarium opens with Lustrum I.';
  if (/^(subura|forum|thermae)\./.test(a.id) && game.domus.lustrum === 0) return 'The city opens with Lustrum I.';
  if (a.id.startsWith('subura.') && game.domus.flags.uprising) return 'The Subura is in revolt.';
  if (a.id === 'lararium.consult' && !game.profile.engrams?.length) return 'No Engram to consult yet.';
  return undefined;
}

/** Biggest creditor line by principal (Negotiate works on the loudest voice). */
function biggestLine(game: GameState) {
  return game.domus.debt.reduce((a, b) => (b.principal > a.principal ? b : a), game.domus.debt[0]!);
}

/** Interest still to pay at this Kalends (deferred lines excluded). */
export function kalendsToPay(game: GameState): number {
  const deferred = game.domus.interlude?.deferred ?? [];
  return game.domus.debt.filter((l) => !deferred.includes(l.creditor)).reduce((n, l) => n + Math.round(l.principal * effectiveRate(game, l.rate)), 0) + householdUpkeep(game);
}

interface ActionTarget {
  prototypeIndex?: number;
  cardId?: Id;
  characterId?: Id;
  implantId?: Id;
  pegged?: boolean;
  scarId?: Id;
  fallenId?: Id;
}

export function applyInterludeEffects(cat: Catalog, s: GameState, effects: readonly InterludeEffect[], target: ActionTarget): GameEvent[] {
  const { prototypeIndex, cardId } = target;
  const who = target.characterId ? s.domus.roster.find((c) => c.id === target.characterId) : undefined;
  const out: GameEvent[] = [];
  const d = s.domus;
  for (const e of effects) {
    switch (e.op) {
      case 'stabilize': {
        const p = prototypeIndex !== undefined ? d.prototypes[prototypeIndex] : undefined;
        if (!p) break;
        d.prototypes.splice(prototypeIndex!, 1);
        s.profile.collection[p.cardId] = (s.profile.collection[p.cardId] ?? 0) + 1;
        // L8: a Prototype refined in the run stays upgraded once stabilized.
        if (p.upgraded) (s.profile.upgraded ??= {})[p.cardId] = true;
        if (e.flaw) {
          s.profile.flawed ??= {};
          s.profile.flawed[p.cardId] = (s.profile.flawed[p.cardId] ?? 0) + 1;
        }
        out.push({ type: 'PrototypeStabilized', payload: { cardId: p.cardId, ownerId: p.ownerId, flaw: !!e.flaw } });
        break;
      }
      case 'upgradeCard': {
        if (!cardId) break;
        (s.profile.upgraded ??= {})[cardId] = true;
        out.push({ type: 'CardUpgraded', payload: { cardId } });
        break;
      }
      case 'components': {
        const before = d.components;
        d.components = Math.max(0, d.components + e.delta);
        out.push({ type: 'ComponentsChanged', payload: { delta: d.components - before, value: d.components } });
        break;
      }
      case 'rate': {
        const line = biggestLine(s);
        const before = line.rate;
        line.rate = Math.max(0, Math.round((line.rate + e.delta) * 10000) / 10000);
        out.push({ type: 'RateChanged', payload: { creditor: line.creditor, from: before, to: line.rate } });
        break;
      }
      case 'deferKalends': {
        const line = biggestLine(s);
        if (!d.interlude!.deferred.includes(line.creditor)) d.interlude!.deferred.push(line.creditor);
        out.push({ type: 'KalendsDeferred', payload: { creditor: line.creditor } });
        break;
      }
      case 'fitImplant':
        if (who && target.implantId) out.push(...fitImplant(cat, s, who, target.implantId, !!target.pegged));
        break;
      case 'removeImplant':
        if (who && target.implantId) out.push(...removeImplant(cat, who, target.implantId, 'removed'));
        break;
      case 'treatScar':
        if (who && target.scarId && who.scars.includes(target.scarId)) {
          out.push(...setScars(who, who.scars.filter((x) => x !== target.scarId)));
          out.push({ type: 'ScarTreated', payload: { characterId: who.id, scar: target.scarId } });
        }
        break;
      case 'clientScar': {
        if (!who) break;
        const pool = cat.scars.filter((x) => !who.scars.includes(x));
        if (!pool.length) break;
        const scar = pool[nextInt(s.domus.rng, pool.length)]!;
        out.push({ type: 'ScarGained', payload: { characterId: who.id, id: scar } });
        out.push(...setScars(who, [...who.scars, scar]));
        break;
      }
      case 'clientStress': {
        if (!who) break;
        const before = who.stressCarry;
        who.stressCarry = Math.max(0, Math.min(RULES.stressMax - 1, who.stressCarry + e.delta));
        out.push({ type: 'StressChanged', payload: { characterId: who.id, delta: who.stressCarry - before } });
        break;
      }
      case 'clientTrait': {
        if (!who || who.traits.includes(e.trait)) break;
        who.traits.push(e.trait);
        applyTraitStats(cat, who, e.trait);
        out.push({ type: 'TraitGained', payload: { characterId: who.id, trait: e.trait } });
        break;
      }
      case 'memoria':
        s.profile.memoria = Math.max(0, s.profile.memoria + e.delta);
        out.push({ type: 'MemoriaChanged', payload: { delta: e.delta, value: s.profile.memoria } });
        break;
      case 'recruits':
        out.push(...rollRecruits(cat, s, e.count, e.discount));
        break;
      case 'scene':
        out.push(...drawScene(cat, s));
        break;
      // Redesign I3: Gallus's last work, the rare Prototype of the acting client's class, clean.
      case 'collectRare': {
        const card = who ? Object.values(cat.cards).find((c) => c.classId === who.classId && c.rarity === 'rare' && c.source === 'prototype' && !c.id.endsWith('+')) : undefined;
        if (!card) break;
        s.profile.collection[card.id] = (s.profile.collection[card.id] ?? 0) + 1;
        out.push({ type: 'CardCollected', payload: { cardId: card.id, by: 'opus' } });
        break;
      }
      // Redesign I3: the Claudia's pledges are bought out; the implants stay at a missed Kalends.
      case 'unpeg':
        for (const c of d.roster)
          for (const f of c.implants ?? [])
            if (f.pegged) {
              delete f.pegged;
              out.push({ type: 'PledgeCleared', payload: { characterId: c.id, implantId: f.id } });
            }
        break;
      // Honores M11 (H11): the fallen client comes back as they first came.
      case 'raiseDead':
        if (target.fallenId) out.push(...raiseDead(cat, s, target.fallenId));
        break;
      default:
        out.push(...applyEffects(cat, s, [e]));
    }
  }
  return out;
}

/** Interest of deferred lines goes onto their principal (no missed payment). */
function rollDeferred(s: GameState): void {
  const d = s.domus;
  for (const l of d.debt) if (d.interlude!.deferred.includes(l.creditor)) l.principal += Math.round(l.principal * effectiveRate(s, l.rate));
}

export function reduceDomus(cat: Catalog, game: GameState, action: GameAction): DomusReduceResult {
  const il = game.domus.interlude;
  if (!il) return reject(game, 'No Interlude under way');
  if (il.events?.length && action.type !== 'chooseDomusEvent') return reject(game, 'The house needs an answer first');
  switch (action.type) {
    case 'buyImago': {
      const problem = imagoProblem(cat, game, action.imagoId);
      if (problem) return reject(game, problem);
      const def = cat.imagines[action.imagoId]!;
      const s = structuredClone(game);
      s.profile.memoria -= def.cost;
      (s.profile.imagines ??= []).push(def.id);
      return { state: s, events: [{ type: 'ImagoRaised', payload: { imagoId: def.id, memoria: s.profile.memoria } }] };
    }
    case 'chooseTalent': {
      const ch = game.domus.roster.find((c) => c.id === action.characterId && c.status !== 'dead' && c.status !== 'gone');
      if (!ch) return reject(game, 'No such client');
      if (!talentChoices(cat, ch).includes(action.talentId)) return reject(game, 'Not a talent this client can take now');
      const s = structuredClone(game);
      const sc = s.domus.roster.find((c) => c.id === ch.id)!;
      (sc.talents ??= []).push(action.talentId);
      for (const [k, v] of Object.entries(cat.talents[action.talentId]!.stats ?? {})) {
        const key = k as keyof Character['stats'];
        sc.stats[key] = Math.max(0, sc.stats[key] + (v ?? 0));
      }
      return { state: s, events: [{ type: 'TalentChosen', payload: { characterId: ch.id, talentId: action.talentId } }] };
    }
    case 'hire': {
      const problem = hireProblem(game, il.recruits?.[action.index]);
      if (problem) return reject(game, problem);
      const s = structuredClone(game);
      return { state: s, events: [...hire(cat, s, action.index), ...fall(s)] };
    }
    case 'chooseDomusEvent': {
      const id = il.events?.[0];
      const def = id ? cat.events[id] : undefined;
      if (!def) return reject(game, 'No card on the table');
      const s = structuredClone(game);
      const sil = s.domus.interlude!;
      sil.events = sil.events!.slice(1);
      if (!sil.events.length) delete sil.events;
      if (!s.domus.seenEvents.includes(def.id)) s.domus.seenEvents.push(def.id);
      const choice = def[action.side];
      const applied = applyEffects(cat, s, choice.effects);
      // Redesign I2: a card can fill a clock-backed Opus (the Father's Ledger) or open a new one.
      const opera = [...syncOpera(cat, s, (fx) => applyInterludeEffects(cat, s, fx, {})), ...registerOpera(cat, s)];
      return { state: s, events: [{ type: 'EventChosen', payload: { eventId: def.id, side: action.side, label: choice.label } }, ...applied, ...opera, ...fall(s)] };
    }
    case 'fortuna':
    case 'burnTessera': {
      const t = il.tesserae.find((x) => x.id === action.tesseraId);
      if (!t) return reject(game, 'No such tessera');
      if (t.used) return reject(game, 'That tessera is spent');
      if (t.quality === 'burned') return reject(game, 'That tessera is burned');
      if (action.type === 'fortuna' && il.fortunaUsed) return reject(game, 'Fortuna has turned away until the next Interlude');
      if (action.type === 'burnTessera') {
        if (action.pay === 'denars' && game.domus.gauges.denars < RULES.burnDenars) return reject(game, `Burning costs ${RULES.burnDenars} denars`);
        if (action.pay === 'mens' && game.domus.gauges.mens < RULES.burnMens) return reject(game, `Burning costs ${RULES.burnMens} Mens`);
      }
      const s = structuredClone(game);
      const st = s.domus.interlude!.tesserae.find((x) => x.id === t.id)!;
      const before = st.value;
      // A cracked die never shows more than 4 (§8.1).
      const cap = st.quality === 'cracked' ? 4 : 6;
      if (action.type === 'fortuna') {
        // Gambler Imago (§8.6, L13): the first reroll of each Interlude is free (Fortuna stays).
        if (action.mode === 'reroll' && hasImago(game, 'gambler') && !il.fortunaFree) s.domus.interlude!.fortunaFree = true;
        else s.domus.interlude!.fortunaUsed = true;
        st.value = action.mode === 'reroll' ? Math.min(cap, rollD6(s.domus.rng)) : Math.max(1, Math.min(cap, st.value + (action.mode === 'up' ? 1 : -1)));
      } else {
        if (action.pay === 'denars') s.domus.gauges.denars -= RULES.burnDenars;
        else s.domus.gauges.mens -= RULES.burnMens;
        st.value = Math.max(1, Math.min(cap, st.value + action.dir));
      }
      return { state: s, events: [{ type: 'TesseraNudged', payload: { tesseraId: t.id, from: before, to: st.value, by: action.type === 'fortuna' ? 'fortuna' : action.pay } }] };
    }
    case 'assignTessera': {
      const t = il.tesserae.find((x) => x.id === action.tesseraId);
      if (!t) return reject(game, 'No such tessera');
      if (t.used) return reject(game, 'That tessera is spent');
      if (t.quality === 'burned') return reject(game, 'That tessera is burned');
      const a = locationAction(cat, action.actionId);
      if (!a) return reject(game, 'Unknown action');
      const closed = actionClosed(game, a);
      if (closed) return reject(game, closed);
      if (!Object.values(cat.locations).some((l) => placeOpen(game, l) && l.actions.includes(a))) return reject(game, 'Nobody has shown you that door yet');
      if (!a.stat || !a.outcomes) return reject(game, 'No tessera needed');
      const charId = t.ownerId === 'domus' ? action.characterId : t.ownerId;
      const ch = game.domus.roster.find((c) => c.id === charId && c.status === 'active');
      if (!ch) return reject(game, t.ownerId === 'domus' ? 'Pick a client for the house tessera' : 'That client cannot act');
      if (a.target === 'prototype' && (action.prototypeIndex === undefined || !game.domus.prototypes[action.prototypeIndex]))
        return reject(game, 'Pick a Prototype');
      if (a.target === 'card' && !(action.cardId && upgradableInCollection(cat, game).includes(action.cardId))) return reject(game, 'Pick a card to upgrade');
      if (a.target === 'implant') {
        const problem = implantProblem(cat, ch, action.implantId, action.pegged);
        if (problem) return reject(game, problem);
      }
      if (a.target === 'fitted' && !ch.implants?.some((f) => f.id === action.implantId)) return reject(game, 'Pick an implant to remove');
      if (a.target === 'scar' && !(action.scarId && ch.scars.includes(action.scarId))) return reject(game, 'Pick a Scar to treat');
      if (a.target === 'fallen') {
        const problem = raiseProblem(game, action.fallenId);
        if (problem) return reject(game, problem);
      }
      // Implants are paid up front, whatever the roll; on the Claudia's pledge they cost nothing now (§6.5).
      const denars = (a.cost?.denars ?? 0) + (a.target === 'implant' && !action.pegged ? (cat.implants[action.implantId!]?.price ?? 0) : 0);
      const components = actionComponents(game, a);
      if (components > game.domus.components) return reject(game, 'Not enough Components');
      if (denars > game.domus.gauges.denars) return reject(game, `Not enough denars: ${denars}`);
      const s = structuredClone(game);
      const d = s.domus;
      const sil = d.interlude!;
      sil.tesserae.find((x) => x.id === t.id)!.used = true;
      d.components -= components;
      d.gauges.denars -= denars;
      // Ataraxia (§9.1, L14): a numb house argues badly.
      const stat = testStat(game, a.stat, ch.stats[a.stat]);
      const total = t.value + stat - (t.quality === 'unstable' ? 1 : 0);
      const band = bandFor(total);
      sil.done.push(a.id);
      sil.last = { actionId: a.id, characterId: ch.id, roll: t.value, stat, total, band };
      const events: GameEvent[] = [
        { type: 'TesseraResolved', payload: { actionId: a.id, characterId: ch.id, roll: t.value, stat, quality: t.quality, total, band } },
      ];
      events.push(
        ...applyInterludeEffects(cat, s, a.outcomes[band], {
          prototypeIndex: action.prototypeIndex,
          cardId: action.cardId,
          characterId: ch.id,
          implantId: action.implantId,
          pegged: action.pegged,
          scarId: action.scarId,
          fallenId: action.fallenId,
        }),
      );
      if (a.id === 'lararium.offer') events.push(...larariumExtras(s, game, ch.id, a.outcomes[band]));
      // L15: footage sells by the crowd it drew; a sale spends it.
      if (a.id === 'forum.footage' && band !== 'complication' && typeof d.flags.footage === 'number' && d.flags.footage > 0) {
        const extra = d.flags.footage * RULES.footagePerClamor;
        d.gauges.denars += extra;
        delete d.flags.footage;
        events.push({ type: 'FootageSold', payload: { denars: extra } });
      }
      // Redesign I2: the Father's Ledger is an Opus now (tesserae go into it by choice, C64); a card may still fill it.
      events.push(...syncOpera(cat, s, (fx) => applyInterludeEffects(cat, s, fx, { characterId: ch.id })), ...registerOpera(cat, s));
      return { state: s, events };
    }
    case 'investOpus': {
      const t = il.tesserae.find((x) => x.id === action.tesseraId);
      if (!t) return reject(game, 'No such tessera');
      if (t.used) return reject(game, 'That tessera is spent');
      if (t.quality === 'burned') return reject(game, 'That tessera is burned');
      const problem = opusProblem(cat, game, action.opusId);
      if (problem) return reject(game, problem);
      const def = cat.opera[action.opusId]!;
      const charId = t.ownerId === 'domus' ? action.characterId : t.ownerId;
      const ch = game.domus.roster.find((c) => c.id === charId && c.status === 'active');
      if (!ch) return reject(game, t.ownerId === 'domus' ? 'Pick a client for the house tessera' : 'That client cannot act');
      const s = structuredClone(game);
      const sil = s.domus.interlude!;
      sil.tesserae.find((x) => x.id === t.id)!.used = true;
      const stat = testStat(game, def.stat, ch.stats[def.stat]);
      const total = t.value + stat - (t.quality === 'unstable' ? 1 : 0);
      const band = bandFor(total);
      sil.done.push(`opus.${def.id}`);
      sil.last = { actionId: `opus.${def.id}`, characterId: ch.id, roll: t.value, stat, total, band };
      const events: GameEvent[] = [
        { type: 'TesseraResolved', payload: { actionId: `opus.${def.id}`, characterId: ch.id, roll: t.value, stat, quality: t.quality, total, band } },
      ];
      const apply = (fx: readonly InterludeEffect[]) => applyInterludeEffects(cat, s, fx, { characterId: ch.id });
      events.push(...advanceOpus(cat, s, def.id, band, apply, (id, by) => advanceClock(s, id, by)));
      events.push(...registerOpera(cat, s), ...fall(s));
      return { state: s, events };
    }
    case 'payPrincipal': {
      if (game.domus.lustrum === 0) return reject(game, 'The creditors take interest first');
      const line = game.domus.debt.find((l) => l.creditor === action.creditor);
      if (!line || line.principal <= 0) return reject(game, 'Nothing owed there');
      const amount = Math.min(RULES.payPrincipalStep, line.principal);
      if (amount > game.domus.gauges.denars) return reject(game, `Not enough denars: ${amount}`);
      const s = structuredClone(game);
      const paid = s.domus.debt.find((l) => l.creditor === action.creditor)!;
      paid.principal -= amount;
      s.domus.gauges.denars -= amount;
      return { state: s, events: [{ type: 'PrincipalPaid', payload: { creditor: action.creditor, amount, left: paid.principal } }] };
    }
    case 'payKalends': {
      if (il.kalends !== 'due') return reject(game, 'The Kalends is settled');
      const due = kalendsToPay(game);
      if (due > game.domus.gauges.denars) return reject(game, `Not enough denars: ${due} due`);
      const s = structuredClone(game);
      s.domus.gauges.denars -= due;
      rollDeferred(s);
      for (const l of s.domus.debt) if (!s.domus.interlude!.deferred.includes(l.creditor)) l.missed = 0;
      s.domus.interlude!.kalends = 'paid';
      s.domus.cursus.missedInARow = 0;
      return { state: s, events: [{ type: 'KalendsPaid', payload: { amount: due } }, ...wealthAtKalends(game, s), ...settleHousehold(s), ...fall(s)] };
    }
    case 'missKalends': {
      if (il.kalends !== 'due') return reject(game, 'The Kalends is settled');
      const s = structuredClone(game);
      // §9.2: unpaid interest goes onto the principal and the line counts a missed Kalends.
      for (const l of s.domus.debt) {
        l.principal += Math.round(l.principal * effectiveRate(game, l.rate));
        if (!s.domus.interlude!.deferred.includes(l.creditor)) l.missed += 1;
      }
      // L11: unpaid wages and Debtor interest go onto the loudest creditor's line.
      const upkeep = householdUpkeep(game);
      if (upkeep && s.domus.debt.length) biggestLine(s).principal += upkeep;
      s.domus.interlude!.kalends = 'missed';
      // §8.4, §9.2: every missed Kalends moves the collectors closer; RULES.damnatioMissed in a row end the house (L3, C76).
      s.domus.cursus.missedInARow += 1;
      const events: GameEvent[] = [{ type: 'KalendsMissed', payload: { due: kalendsToPay(game), inARow: s.domus.cursus.missedInARow } }];
      events.push(...advanceClock(s, CLOCK.exactores, 1));
      events.push(...wealthAtKalends(game, s));
      events.push(...settleHousehold(s));
      // §6.5: the Claudia take their pledged chrome back.
      events.push(...repossessPledges(cat, s));
      events.push(...fall(s));
      return { state: s, events };
    }
    case 'endInterlude': {
      if (il.kalends === 'due') return reject(game, 'Settle the Kalends first');
      const s = structuredClone(game);
      const d = s.domus;
      const lost = d.prototypes.map((p) => p.cardId);
      d.prototypes = [];
      delete d.interlude;
      const events: GameEvent[] = [{ type: 'InterludeEnded', payload: { prototypesLost: lost } }];
      // Redesign I2: Opera deadlines count down and rivals tick; the late ones fail now.
      events.push(...settleOpera(cat, s, (fx) => applyInterludeEffects(cat, s, fx, {})));
      if (d.lustrum === 0 && !s.profile.flags.munusZeroDone) events.push(...sendStandIns(cat, s, standInsDue(cat, s), RULES.standInDebt));
      if (s.profile.flags.munusZeroDone && d.lustrum === 0) {
        d.lustrum = 1;
        // C76: Kalends missed during the Munus Zero stay out of the Damnatio count (the debt keeps them).
        d.cursus.missedInARow = 0;
        events.push({ type: 'LustrumBegins', payload: { lustrum: 1 } });
      }
      if (d.lustrum > 0) {
        // §6.8: with no client left the Publican sends a Starter Trio on credit, so the house goes on.
        if (!d.roster.some((c) => c.status === 'active' || c.status === 'bench')) {
          const terms = starterTrioTerms(s);
          const sent = sendStandIns(cat, s, starterClasses(cat), terms.debt, terms.level);
          if (sent.length)
            events.push({ type: 'StarterTrioSent', payload: { clients: sent.map((e) => e.payload.characterId), debt: sent.length * terms.debt, level: terms.level } });
          events.push(...sent);
        }
        // GDD §4: four munera close the Lustrum and its Comitia sits. Lustra II and III reuse
        // Lustrum I contracts until their own content exists (Phase 4).
        // Honores M2 (H2): Comitia III sits before the last munus. A house from an older save steps back to it.
        if (d.lustrum === 3 && !d.path && d.cursus.munus >= MUNERA_PER_LUSTRUM - 1) {
          d.cursus.munus = MUNERA_PER_LUSTRUM - 1;
          d.cursus.comitiaDue = lastRoadDue(s) ? 3 : 2;
        }
        if (d.lustrum < 3 && d.cursus.munus >= MUNERA_PER_LUSTRUM) {
          events.push({ type: 'LustrumEnded', payload: { lustrum: d.lustrum } });
          // L16, Honores M2: the Comitia of the Lustrum just closed sits before the next one's first contract.
          d.cursus.comitiaDue = d.lustrum;
          d.lustrum = (d.lustrum + 1) as 1 | 2 | 3;
          d.cursus.munus = 0;
          // Redesign I3: Opus effects that last "for a Lustrum" end here.
          delete d.flags.gallusBlind;
          delete d.flags.sextusProtection;
          events.push({ type: 'LustrumBegins', payload: { lustrum: d.lustrum } });
        }
      }
      // Honores M6: the story's own scenes sit between an Interlude and the next board.
      const scene = storySceneDue(cat, s);
      if (scene) {
        d.scene = scene.id;
        events.push({ type: 'SceneDue', payload: { sceneId: scene.id } });
      }
      return { state: s, events };
    }
    default:
      return reject(game, 'Not now');
  }
}

/**
 * Munus Zero (plan §2.1, D4): the dead are dead, and the Publican fills each empty class of the
 * fixed party with a client on credit, so the next attempt can start. Mutates the clone `s`.
 */
/** Classes of the Munus Zero crew left with no active client (the Publican fills them at the end of the Interlude). */
export function standInsDue(cat: Catalog, game: GameState): ClassId[] {
  const m = Object.values(cat.munera).find((x) => x.kind === 'tutorial');
  if (!m?.standIns || game.domus.lustrum > 0 || game.profile.flags.munusZeroDone) return [];
  const d = game.domus;
  const classes = m.party.map((id) => d.roster.find((c) => c.id === id)?.classId).filter((c): c is ClassId => !!c);
  return classes.filter((classId) => !d.roster.some((c) => c.classId === classId && c.status === 'active'));
}

/** Level and debt per client of the next Starter Trio (Honores M3, H6): the level of the Lustrum they will fight in. */
export function starterTrioTerms(game: GameState): { level: number; debt: number } {
  const { lustrum, cursus } = game.domus;
  const level = Math.max(1, Math.min(3, lustrum + (cursus.munus >= MUNERA_PER_LUSTRUM ? 1 : 0)));
  return { level, debt: RULES.starterTrioDebt + RULES.starterTrioDebtPerLevel * (level - 1) };
}

/** Classes of the Starter Trio (§6.8): the unlocked classes; for now those of the Munus Zero crew. */
function starterClasses(cat: Catalog): ClassId[] {
  const m = Object.values(cat.munera).find((x) => x.kind === 'tutorial');
  return [...new Set((m?.standIns ?? []).map((x) => x.classId))];
}

/** Damnatio check at the Kalends (L3): marks the house as fallen. Mutates the clone `s`. */
function fall(s: GameState): GameEvent[] {
  const reason = damnatioReason(s);
  if (!reason) return [];
  const d = s.domus;
  d.cursus.ended = { reason, lustrum: d.lustrum, munus: d.cursus.munus };
  s.profile.lifetime.damnatio = (s.profile.lifetime.damnatio ?? 0) + 1;
  return [{ type: 'DamnatioMemoriae', payload: { reason, lustrum: d.lustrum, munus: d.cursus.munus } }];
}

/** Clients on credit, one per class (Munus Zero stand-ins, Starter Trio). Mutates the clone `s`. */
function sendStandIns(cat: Catalog, s: GameState, classes: ClassId[], debt: number, level = 1): GameEvent[] {
  const m = Object.values(cat.munera).find((x) => x.kind === 'tutorial');
  if (!m?.standIns) return [];
  const d = s.domus;
  const events: GameEvent[] = [];
  for (const classId of classes) {
    const pool = m.standIns.filter((x) => x.classId === classId);
    const cls = cat.classes[classId];
    if (!pool.length || !cls) continue;
    // Fresh names first; once the pool is spent the Publican sends them again under a new id.
    const sent = d.roster.filter((c) => pool.some((x) => c.id === x.id || c.id.startsWith(`${x.id}-`))).length;
    const pick = pool[sent % pool.length]!;
    const id = sent < pool.length ? pick.id : `${pick.id}-${Math.floor(sent / pool.length) + 1}`;
    d.roster.push({
      id,
      name: pick.name,
      classId,
      level,
      xp: RULES.levelXp[level - 1] ?? 0,
      stats: { ...cls.stats },
      traits: [],
      scars: [],
      baseDeck: [...cls.starterDeck],
      status: 'active',
      origin: 'nexus',
      stressCarry: 0,
      afflictions: [],
      ...(pick.hook ? { hook: pick.hook } : {}),
    });
    const line = d.debt.find((l) => l.creditor === 'collegia');
    if (line) line.principal += debt;
    else d.debt.push({ creditor: 'collegia', principal: debt, rate: RULES.standInRate, missed: 0 });
    events.push({ type: 'StandInSent', payload: { characterId: id, classId, debt } });
  }
  return events;
}

/** Plain-language result of a band, for tests and bots: is the action a success? */
export function bandSucceeds(b: TesseraBand): boolean {
  return b !== 'complication';
}

void kalendsDue;

/** Fabrica Upgrade (campaign L8): collection cards with a `+` not yet unlocked. */
export function upgradableInCollection(cat: Catalog, game: GameState): Id[] {
  return Object.keys(game.profile.collection).filter((id) => (game.profile.collection[id] ?? 0) > 0 && cat.cards[`${id}+`] && !game.profile.upgraded?.[id]);
}
