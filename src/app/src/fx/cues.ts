/**
 * One list of cues for eyes and ears (Phase 5, E0). A pure function turns the events of one engine
 * step into cues with a time: figures, effects, numbers and sounds all read this list, so they stay
 * together. Nothing here changes the rules: the state is already final when the first cue plays.
 */
import type { Catalog, CombatState, GameEvent } from '@aes/engine';
import { BOSSES, cardFamily, ENEMY_FAMILY, type BossId, type Family } from './styles';

export type CueKind =
  | 'act'
  | 'hit'
  | 'drip'
  | 'heal'
  | 'block'
  | 'stress'
  | 'calm'
  | 'status'
  | 'delay'
  | 'accelerate'
  | 'interrupt'
  | 'resist'
  | 'sync'
  | 'combo'
  | 'flatline'
  | 'toll'
  | 'toll-tick'
  | 'stabilize'
  | 'death'
  | 'kill'
  | 'furor'
  | 'virtue'
  | 'affliction'
  | 'program'
  | 'program-end'
  | 'glitch'
  | 'summon'
  | 'entrance'
  | 'phase'
  | 'deploy'
  | 'destroy'
  | 'crowd-up'
  | 'crowd-down'
  | 'rule'
  | 'loot'
  | 'item'
  | 'alarm'
  | 'turn'
  | 'draw'
  | 'shuffle'
  | 'victory'
  | 'defeat';

export interface Cue {
  /** Milliseconds after the action was confirmed. */
  at: number;
  kind: CueKind;
  unitId?: string;
  /** Who caused it, when someone did. For a Sync or a Cue: the ally at the other end of the line. */
  fromId?: string;
  /** combo: whom it locks on. */
  toId?: string;
  /** combo: a Cue another client left. */
  cued?: boolean;
  /** entrance, phase; act and rule when the move carries his signature. */
  boss?: BossId;
  /** interrupt: name of the move that was cut. phase: the line that tells it. entrance: his title. */
  label?: string;
  /** toll-tick: ticks left before death. */
  left?: number;
  family?: Family;
  /** HP lost or healed, Block, Stress, ticks: what the number on screen says. */
  amount?: number;
  blocked?: number;
  /** 0–1: how hard it lands (drives shake, recoil, ink, volume). */
  power?: number;
  heavy?: boolean;
  /** act: the actor closes in ('strike'), fires ('shoot') or stays put ('cast'). */
  move?: 'strike' | 'shoot' | 'cast';
  /** What the plate reads from this moment on. */
  hp?: number;
  block?: number;
  /** status: which one. */
  status?: string;
}

export interface CueSheet {
  cues: Cue[];
  /** Time of the last cue, or a little more after a boss turns. */
  duration: number;
}

const T = { windup: 120, sameTarget: 130, nextTarget: 60, afterOther: 110, nextAct: 220, moment: 90, aside: 45, turn: 120, link: 170, hold: 240, toll: 130 };
/** More ticks than this at once are told by the last ones. */
const MAX_TOLLS = 3;
/** An ordinary action fits the pause the enemies already took; a rare moment may take longer. */
export const CUE_CAP = 900;
export const CUE_CAP_MOMENT = 1600;
export const CUE_CAP_REDUCED = 450;
/** A blow of this size lands with full power. */
const FULL_POWER = 18;

const MOMENTS: ReadonlySet<CueKind> = new Set(['flatline', 'death', 'entrance', 'phase', 'furor', 'stabilize', 'victory', 'defeat']);

/** Events that show nothing of their own: another cue, the log or a panel already tells them. */
export const SILENT_EVENTS: ReadonlySet<string> = new Set([
  'ActionRejected',
  'CombatStarted',
  'TurnEnded',
  'IntentSelected',
  'StatusExpired',
  'StatusRemoved',
  'BlockExpired',
  'StanceEnded',
  'RuleEnded',
  'CardFizzled',
  'AuraAnswered',
  'VotiveTriggered',
  'CueSet',
  'ProgramExtended',
  'LootSpent',
  'LootRecovered',
  'StressIgnored',
  'MaxHpChanged',
  'ScarRolled',
  'ConstructRefused',
  'GlitchesPurged',
  'FurorTurn',
  'FurorEnded',
  'FurorFriendlyFire',
  'Executed',
  'Warded',
  'ShadePlayed',
  'EchoGlitch',
  'Mustered',
]);

/** Events that become one plain cue on `unitId`. The others are handled one by one in `buildCues`. */
const PLAIN: Record<string, CueKind> = {
  InterruptIgnored: 'resist',
  OrderCancelled: 'interrupt',
  StanceTaken: 'status',
  DamagePrevented: 'block',
  Purified: 'program-end',
  TollHastened: 'toll',
  GlitchAdded: 'glitch',
  LootPocketed: 'loot',
  LootStolen: 'loot',
  EnemyFled: 'loot',
  ItemUsed: 'item',
  AlertRaised: 'alarm',
  ConstructDeployed: 'deploy',
  ProgramExpired: 'program-end',
  DeckReshuffled: 'shuffle',
};

const SPECIAL = [
  'CardPlayed',
  'IntentResolved',
  'ConstructActed',
  'DamageDealt',
  'Healed',
  'BlockGained',
  'StressChanged',
  'StatusApplied',
  'Delayed',
  'Accelerated',
  'SyncTriggered',
  'ComboTriggered',
  'CueTriggered',
  'IntentInterrupted',
  'UnitFlatlined',
  'UnitStabilized',
  'DevotioStabilized',
  'UnitDied',
  'EnemyKilled',
  'ConstructDestroyed',
  'FurorStarted',
  'ResolveCheck',
  'ProgramInstalled',
  'EnemySummoned',
  'EnemyRaised',
  'BossPhase',
  'RuleImposed',
  'ClamorChanged',
  'CrowdVoted',
  'TurnStarted',
  'CardsDrawn',
  'CombatEnded',
] as const;

/** Every event type this module answers. */
export const CUED_EVENTS: ReadonlySet<string> = new Set([...Object.keys(PLAIN), ...SPECIAL]);

const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v));

function familyOf(cat: Catalog, s: CombatState, unitId: string | undefined): Family {
  const u = unitId ? s.units[unitId] : undefined;
  if (!u) return 'plain';
  if (u.construct) return u.defId.endsWith('mender') ? 'med' : 'shot';
  if (u.side === 'enemy') return ENEMY_FAMILY[u.defId] ?? 'plain';
  return 'plain';
}

const bossOf = (s: CombatState, unitId: string | undefined): { boss?: BossId } => {
  const boss = BOSSES[s.units[unitId ?? '']?.defId ?? ''];
  return boss ? { boss: boss.id } : {};
};

/** How long they wait while he changes phase. */
const PHASE_MS = 1000;
/** How long the enemies wait while a boss walks in. The player may act at once. */
export const ENTRANCE_MS = 1300;

/** A boss walks in (E6): only at the very start of his fight, before anybody has moved. */
export function buildEntrance(cat: Catalog, s: CombatState): CueSheet | undefined {
  if (s.tick > 0 || s.result || s.recentPlays.length) return undefined;
  const u = Object.values(s.units).find((x) => x.side === 'enemy' && !x.dead && cat.enemies[x.defId]?.boss);
  if (!u) return undefined;
  const title = cat.enemies[u.defId]?.title;
  return { cues: [{ at: 0, kind: 'entrance', unitId: u.id, power: 1, ...bossOf(s, u.id), ...(title ? { label: title } : {}) }], duration: ENTRANCE_MS };
}

export function buildCues(cat: Catalog, before: CombatState, after: CombatState, events: readonly GameEvent[], opts: { reduced?: boolean } = {}): CueSheet {
  const cues: Cue[] = [];
  let t = 0;
  let asides = 0;
  /** The last blow or heal: the next one lands a little later. */
  let last: { unitId?: string } | undefined;
  let actor: { id: string; family: Family; heavy: boolean; at: number; linked?: boolean } | undefined;
  /** What the plates read, step by step. */
  const plate = new Map<string, { hp: number; block: number }>();
  const plateOf = (id: string) => {
    let p = plate.get(id);
    if (!p) {
      const u = before.units[id] ?? after.units[id];
      p = { hp: u?.hp ?? 0, block: u?.block ?? 0 };
      plate.set(id, p);
    }
    return p;
  };
  const strikes = (unitId: string) => events.some((e) => e.type === 'DamageDealt' && e.payload.cause === 'hit' && str(e.payload.sourceId) === unitId);

  const act = (unitId: string, family: Family, heavy: boolean, boss?: BossId) => {
    if (cues.length) t += T.nextAct;
    const move = !strikes(unitId) ? 'cast' : family === 'shot' || family === 'net' ? 'shoot' : 'strike';
    cues.push({ at: t, kind: 'act', unitId, family, move, ...(heavy ? { heavy } : {}), ...(boss ? { boss } : {}) });
    actor = { id: unitId, family, heavy, at: t };
    t += T.windup;
    asides = 0;
    last = undefined;
  };
  /** Blows and heals: one after the other. */
  const beat = (cue: Omit<Cue, 'at'>) => {
    if (last) t += last.unitId === cue.unitId ? T.sameTarget : T.nextTarget;
    else if (asides) t += T.afterOther;
    asides = 0;
    last = { ...(cue.unitId ? { unitId: cue.unitId } : {}) };
    cues.push({ at: t, ...cue });
  };
  /** Consequences: they trail the blow without holding up the next one. */
  const aside = (cue: Omit<Cue, 'at'>) => {
    asides += 1;
    cues.push({ at: t + Math.min(4, asides) * T.aside, ...cue });
  };
  /** A card goes off: the line lights up while the actor winds up, and the blow waits for it once. */
  const link = (cue: Omit<Cue, 'at'>) => {
    const from = actor?.at ?? t;
    if (!actor?.linked) t += T.link;
    if (actor) actor.linked = true;
    cues.push({ at: from + 30, ...cue });
  };
  /** Falls and turning points take a beat of their own. */
  const moment = (cue: Omit<Cue, 'at'>) => {
    t += T.moment;
    cues.push({ at: t, ...cue });
    asides = 0;
    last = {};
  };

  // Every tick that passes over a fallen client is heard and counted (E3).
  const tolls: Cue[] = [];
  const passed = after.tick - before.tick;
  if (passed > 0) {
    const fallen = Object.values(before.units)
      .filter((u) => u.flatline && !u.dead && (after.units[u.id]?.flatline || after.units[u.id]?.dead))
      .sort((a, b) => a.flatline!.tollAt - b.flatline!.tollAt);
    for (const u of fallen) {
      const end = after.units[u.id]?.flatline?.tollAt ?? u.flatline!.tollAt;
      for (let i = Math.min(passed, MAX_TOLLS) - 1, n = 0; i >= 0; i--, n++) {
        const left = Math.max(0, end - after.tick + i);
        tolls.push({ at: n * T.toll, kind: 'toll-tick', unitId: u.id, left, power: Math.max(0.2, 1 - left / 8) });
      }
      // Whoever dies now dies on the last stroke.
      if (after.units[u.id]?.dead) t = Math.max(t, Math.min(passed, MAX_TOLLS) * T.toll);
    }
  }

  for (const e of events) {
    const p = e.payload;
    const unitId = str(p.unitId);
    if (e.type === 'BlockExpired' && unitId) plateOf(unitId).block = 0;
    switch (e.type) {
      case 'CardPlayed': {
        const def = cat.cards[String(p.defId)];
        act(String(unitId), cardFamily(def?.tags, before.units[String(unitId)]?.defId), (def?.cost ?? 0) >= 3);
        break;
      }
      case 'IntentResolved': {
        const boss = BOSSES[before.units[String(unitId)]?.defId ?? ''];
        act(String(unitId), familyOf(cat, before, unitId), !!cat.intents[String(p.intentId)]?.heavy, boss?.moves.includes(String(p.intentId)) ? boss.id : undefined);
        break;
      }
      case 'ConstructActed':
        act(String(unitId), familyOf(cat, before, unitId), false);
        break;
      case 'DamageDealt': {
        const id = String(p.targetId);
        const hpLoss = Number(p.hpLoss);
        const blocked = Number(p.blocked);
        const plateNow = plateOf(id);
        plateNow.hp = Number(p.hpAfter);
        plateNow.block = Math.max(0, plateNow.block - blocked);
        if (hpLoss + blocked <= 0) break;
        const blow = p.cause === 'hit' || p.cause === 'riposte';
        const from = str(p.sourceId);
        const mine = blow && !!from && actor?.id === from;
        const heavy = mine && !!actor?.heavy;
        beat({
          kind: blow ? 'hit' : 'drip',
          unitId: id,
          ...(blow && from && from !== id ? { fromId: from } : {}),
          family: mine && actor ? actor.family : blow ? familyOf(cat, before, from) : 'plain',
          amount: hpLoss,
          blocked,
          power: Math.min(1, Math.max(0.12, (hpLoss + blocked * 0.4) / FULL_POWER + (heavy ? 0.15 : 0))),
          ...(heavy ? { heavy } : {}),
          hp: plateNow.hp,
          block: plateNow.block,
        });
        break;
      }
      case 'Healed': {
        const plateNow = plateOf(String(unitId));
        plateNow.hp = Number(p.hpAfter);
        if (Number(p.amount) > 0) beat({ kind: 'heal', unitId: String(unitId), ...(actor ? { fromId: actor.id } : {}), amount: Number(p.amount), hp: plateNow.hp });
        break;
      }
      case 'BlockGained': {
        const plateNow = plateOf(String(unitId));
        plateNow.block = Number(p.block);
        aside({ kind: 'block', unitId: String(unitId), amount: Number(p.amount), block: plateNow.block });
        break;
      }
      case 'StressChanged': {
        const d = Number(p.delta);
        if (d) aside({ kind: d > 0 ? 'stress' : 'calm', unitId: String(unitId), amount: Math.abs(d), power: Math.min(1, Math.abs(d) / 20) });
        break;
      }
      case 'StatusApplied':
        aside({ kind: 'status', unitId: String(unitId), status: String(p.status) });
        break;
      case 'Delayed':
        aside({ kind: 'delay', unitId: String(unitId), amount: Number(p.ticks) });
        break;
      case 'Accelerated':
        if (Number(p.ticks) > 0) aside({ kind: 'accelerate', unitId: String(unitId), amount: Number(p.ticks) });
        break;
      case 'SyncTriggered': {
        const mate = before.recentPlays.findLast((r) => r.unitId !== unitId && r.tags.some((x) => x === p.tag));
        link({ kind: 'sync', unitId: String(unitId), ...(mate ? { fromId: mate.unitId } : {}) });
        break;
      }
      case 'ComboTriggered':
        link({ kind: 'combo', unitId: String(unitId), ...(p.targetId ? { toId: String(p.targetId) } : {}) });
        break;
      case 'CueTriggered':
        link({ kind: 'combo', cued: true, unitId: String(unitId), ...(p.fromId && p.fromId !== unitId ? { fromId: String(p.fromId) } : {}) });
        break;
      case 'IntentInterrupted': {
        const id = String(unitId);
        const label = cat.intents[String(p.cancelled)]?.name;
        // How far the next move slid along the timeline.
        const slid = (after.units[id]?.nextAt ?? 0) - (before.units[id]?.nextAt ?? 0);
        moment({ kind: 'interrupt', unitId: id, amount: slid, ...(actor ? { fromId: actor.id } : {}), ...(label ? { label } : {}) });
        break;
      }
      case 'UnitFlatlined':
        moment({ kind: 'flatline', unitId: String(unitId) });
        t += T.hold;
        break;
      case 'UnitStabilized':
      case 'DevotioStabilized':
        // Devotio also stabilizes: one cue is enough.
        if (!cues.some((c) => c.kind === 'stabilize' && c.unitId === unitId)) {
          moment({ kind: 'stabilize', unitId: String(unitId), hp: after.units[String(unitId)]?.hp ?? 1 });
          t += T.hold;
        }
        break;
      case 'UnitDied':
        moment({ kind: 'death', unitId: String(unitId) });
        t += T.hold;
        break;
      case 'EnemyKilled':
        moment({ kind: 'kill', unitId: String(unitId) });
        break;
      case 'ConstructDestroyed':
        moment({ kind: 'destroy', unitId: String(unitId) });
        break;
      case 'FurorStarted':
        moment({ kind: 'furor', unitId: String(unitId) });
        t += T.hold;
        break;
      case 'ResolveCheck':
        if (p.outcome !== 'steady') aside({ kind: p.outcome === 'virtue' ? 'virtue' : 'affliction', unitId: String(unitId) });
        break;
      case 'ProgramInstalled':
        aside({ kind: 'program', unitId: String(p.ownerId) });
        break;
      case 'EnemySummoned':
      case 'EnemyRaised':
        moment({ kind: 'summon', unitId: String(unitId) });
        break;
      case 'BossPhase':
        moment({ kind: 'phase', unitId: String(unitId), ...bossOf(after, unitId), ...(p.line ? { label: String(p.line) } : {}) });
        t += T.hold;
        break;
      case 'RuleImposed':
        // An order or a law carries the hand that wrote it.
        aside({ kind: 'rule', ...(unitId ? { unitId } : {}), ...bossOf(after, unitId) });
        break;
      case 'ClamorChanged': {
        const d = Number(p.delta);
        // Clamor a card pays with is a cost, not the crowd turning away.
        if (d && p.cause !== 'spent') aside({ kind: d > 0 ? 'crowd-up' : 'crowd-down', amount: Math.abs(d), power: Math.min(1, Number(p.clamor) / 20) });
        break;
      }
      case 'CrowdVoted':
        moment({ kind: p.vote === 'down' ? 'crowd-up' : 'crowd-down', power: 1, ...(unitId ? { unitId } : {}) });
        break;
      case 'TurnStarted':
        t += cues.length ? T.turn : 0;
        cues.push({ at: t, kind: 'turn', unitId: String(unitId) });
        break;
      case 'CardsDrawn':
        if (Number(p.count) > 0) aside({ kind: 'draw', ...(unitId ? { unitId } : {}), amount: Number(p.count) });
        break;
      case 'CombatEnded':
        t += T.turn;
        moment({ kind: p.result === 'victory' ? 'victory' : 'defeat' });
        break;
      default: {
        const kind = PLAIN[e.type];
        const who = unitId ?? str(p.ownerId);
        if (kind) aside({ kind, ...(who ? { unitId: who } : {}) });
      }
    }
  }

  cues.push(...tolls);
  const end = cues.reduce((m, c) => Math.max(m, c.at), 0);
  const cap = opts.reduced ? CUE_CAP_REDUCED : cues.some((c) => MOMENTS.has(c.kind)) ? CUE_CAP_MOMENT : CUE_CAP;
  const squeeze = end > cap ? cap / end : 1;
  const timed = cues.map((c) => ({ ...c, at: Math.round(c.at * squeeze) })).sort((a, b) => a.at - b.at);
  // The enemies let a boss finish turning; the player need not.
  const turned = opts.reduced ? undefined : timed.findLast((c) => c.kind === 'phase');
  return { cues: timed, duration: Math.max(Math.round(end * squeeze), turned ? Math.min(cap, turned.at + PHASE_MS) : 0) };
}
