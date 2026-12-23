/**
 * Event cards (GDD §9.3, §12.6; plan §4.3): conditions and effects as pure functions over GameState.
 * Callers pass a state they own (already cloned); applyEffects mutates it in place.
 */
import { setScars } from './chrome';
import { shiftAlliance } from './alliances';
import { advanceClock } from './clocks';
import { gainItem } from './items';
import type { Character, Condition, EventCardDef, EventEffect, GameState, Gauges } from './meta';
import { nextInt } from './rng';
import { RULES } from './rules';
import type { Catalog, ClassId, GameEvent, Id } from './types';

/** Read a dotted path in the game state (or the computed `debt.total`); only numbers and booleans count. */
export function readPath(game: GameState, path: string): number | boolean | undefined {
  // Honores M1: the whole debt, over every creditor (requirements of the Consul).
  if (path === 'debt.total') return game.domus.debt.reduce((n, l) => n + l.principal, 0);
  // Honores M11: how far a world clock has gone (`clock.numinet-eclipse`).
  if (path.startsWith('clock.')) return game.domus.clocks.find((c) => c.id === path.slice(6))?.filled;
  let cur: unknown = game;
  for (const k of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return typeof cur === 'number' || typeof cur === 'boolean' ? cur : undefined;
}

export function checkCondition(game: GameState, c: Condition): boolean {
  switch (c.op) {
    case 'all':
      return c.conds.every((x) => checkCondition(game, x));
    case 'any':
      return c.conds.some((x) => checkCondition(game, x));
    case 'flag': {
      const v = game.domus.flags[c.key] ?? game.profile.flags[c.key] ?? false;
      return v === (c.value ?? true);
    }
    case 'eq':
      return readPath(game, c.path) === c.value;
    case 'gte':
    case 'lte': {
      const v = readPath(game, c.path);
      if (typeof v !== 'number' || typeof c.value !== 'number') return false;
      return c.op === 'gte' ? v >= c.value : v <= c.value;
    }
  }
}

/** Can this card be drawn now (conditions hold, and a `once` card not seen yet)? */
export function eventAvailable(game: GameState, def: EventCardDef): boolean {
  if (def.once && game.domus.seenEvents.includes(def.id)) return false;
  return def.conditions.every((c) => checkCondition(game, c));
}

const GAUGE_RANGE: Record<keyof Gauges, [number, number]> = {
  denars: [0, Number.MAX_SAFE_INTEGER],
  fides: [0, 100],
  mens: [0, 100],
  dignitas: [-100, 100],
  invidia: [0, 100],
};

const clamp = (v: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v));

/** Apply effects in order to `game` (mutated). Returns one EffectApplied event per effect, with the real change. */
export function applyEffects(cat: Catalog, game: GameState, effects: readonly EventEffect[]): GameEvent[] {
  const out: GameEvent[] = [];
  const living = () => game.run?.party.filter((m) => !m.dead) ?? [];
  const rng = game.run?.rng ?? game.domus.rng;
  /** One client at random: the living crew in a run, the active roster at home. */
  const randomClient = (): Character | undefined => {
    const ids = game.run ? living().map((m) => m.characterId) : game.domus.roster.filter((c) => c.status === 'active').map((c) => c.id);
    if (!ids.length) return undefined;
    const id = ids[nextInt(rng, ids.length)]!;
    return game.domus.roster.find((c) => c.id === id);
  };
  const pickTargets = (target: 'party' | 'random') => {
    const alive = living();
    if (target === 'party' || alive.length === 0 || !game.run) return alive;
    return [alive[nextInt(game.run.rng, alive.length)]!];
  };
  for (const e of effects) {
    switch (e.op) {
      case 'gauge':
      case 'denars': {
        const gauge = e.op === 'gauge' ? e.gauge : 'denars';
        const delta = e.op === 'gauge' ? e.delta : e.amount;
        const before = game.domus.gauges[gauge];
        game.domus.gauges[gauge] = clamp(before + delta, GAUGE_RANGE[gauge]);
        out.push({ type: 'GaugeChanged', payload: { gauge, delta: game.domus.gauges[gauge] - before, value: game.domus.gauges[gauge] } });
        break;
      }
      case 'flag':
        game.domus.flags[e.key] = e.value;
        out.push({ type: 'FlagSet', payload: { key: e.key, value: e.value } });
        break;
      case 'stress':
      case 'hp':
        // At home (campaign L10) Stress lands on what the clients carry into the next munus; HP heals between munera anyway.
        if (!game.run) {
          if (e.op === 'stress') {
            const active = game.domus.roster.filter((c) => c.status === 'active');
            const targets = e.target === 'party' || !active.length ? active : [active[nextInt(rng, active.length)]!];
            for (const c of targets) {
              const before = c.stressCarry;
              c.stressCarry = clamp(c.stressCarry + e.amount, [0, 100]);
              out.push({ type: 'StressChanged', payload: { characterId: c.id, delta: c.stressCarry - before } });
            }
          }
          break;
        }
        for (const m of pickTargets(e.target)) {
          if (e.op === 'stress') {
            const before = m.stress;
            m.stress = clamp(m.stress + e.amount, [0, 100]);
            out.push({ type: 'StressChanged', payload: { characterId: m.characterId, delta: m.stress - before } });
          } else {
            const before = m.hp;
            // An event never kills: HP stays at 1 or more.
            m.hp = clamp(m.hp + e.amount, [1, m.maxHp]);
            out.push({ type: 'HpChanged', payload: { characterId: m.characterId, delta: m.hp - before } });
          }
        }
        break;
      case 'alert':
        if (game.run) {
          const before = game.run.alert;
          game.run.alert = clamp(before + e.delta, [0, 100]);
          out.push({ type: 'AlertChanged', payload: { delta: game.run.alert - before, value: game.run.alert } });
        }
        break;
      case 'debt': {
        const line = game.domus.debt.find((d) => d.creditor === e.creditor);
        if (line) line.principal = Math.max(0, line.principal + e.delta);
        else if (e.delta > 0) game.domus.debt.push({ creditor: e.creditor, principal: e.delta, rate: 0.02, missed: 0 });
        out.push({ type: 'DebtChanged', payload: { creditor: e.creditor, delta: e.delta } });
        break;
      }
      case 'alliance':
        out.push(shiftAlliance(game, e.faction, e.delta));
        break;
      case 'clock':
        out.push(...advanceClock(game, e.clock, e.delta));
        break;
      case 'item':
        if (game.run) out.push(...gainItem(cat, game, game.run, e.itemId));
        else {
          game.domus.stash = [...(game.domus.stash ?? []), e.itemId];
          out.push({ type: 'ItemStashed', payload: { itemId: e.itemId } });
        }
        break;
      case 'trait':
      case 'scar': {
        const ch = randomClient();
        if (!ch) break;
        const id = e.op === 'trait' ? e.trait : e.scar;
        if (e.op === 'trait' && !ch.traits.includes(id)) {
          ch.traits.push(id);
          applyTraitStats(cat, ch, id);
        }
        // L12: Scars go through setScars (stat effects, the fourth Scar).
        const broken = e.op === 'scar' && !ch.scars.includes(id) ? setScars(ch, [...ch.scars, id]) : [];
        // In a run the crew carries its own copy of the Scars.
        const mem = game.run?.party.find((m) => m.characterId === ch.id);
        if (e.op === 'scar' && mem && !mem.scars.includes(id)) mem.scars.push(id);
        out.push({ type: e.op === 'trait' ? 'TraitGained' : 'ScarGained', payload: { characterId: ch.id, id } }, ...broken);
        break;
      }
      case 'recruit': {
        const ch = addClient(cat, game, { name: e.name, classId: e.classId, level: e.level ?? 1, traits: e.trait ? [e.trait] : [], origin: e.origin ?? 'nexus' });
        if (ch) out.push({ type: 'ClientRecruited', payload: { characterId: ch.id, classId: e.classId } });
        // L19 (D6): meeting a locked class unlocks it for the Atrium, for this and later houses.
        const flag = cat.classes[e.classId]?.unlockFlag;
        if (ch && flag && !game.profile.flags[flag]) {
          game.profile.flags[flag] = true;
          out.push({ type: 'ClassUnlocked', payload: { classId: e.classId } });
        }
        break;
      }
    }
  }
  return out;
}

/** Campaign L11: trait stat changes (Gambler +1 Streets, Ostia Veteran +1 Resolve, Cold −1 Voice) land on the client once. */
export function applyTraitStats(cat: Catalog, ch: Character, traitId: Id): void {
  for (const [k, v] of Object.entries(cat.traits[traitId]?.stats ?? {})) {
    const key = k as keyof Character['stats'];
    ch.stats[key] = Math.max(0, ch.stats[key] + (v ?? 0));
  }
}

/** A new client in the roster (event cards, Atrium Recruit). Mutates the clone `game`; undefined for an unknown class. */
export function addClient(
  cat: Catalog,
  game: GameState,
  seed: { name: string; classId: ClassId; level: number; traits: Id[]; origin: Character['origin']; hook?: string },
): Character | undefined {
  const cls = cat.classes[seed.classId];
  if (!cls) return undefined;
  const base = seed.name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  let id = base;
  for (let n = 2; game.domus.roster.some((c) => c.id === id); n++) id = `${base}-${n}`;
  const ch: Character = {
    id,
    name: seed.name,
    classId: seed.classId,
    level: seed.level,
    xp: RULES.levelXp[seed.level - 1] ?? 0,
    stats: { ...cls.stats },
    traits: [],
    scars: [],
    baseDeck: [...cls.starterDeck],
    status: 'active',
    origin: seed.origin,
    stressCarry: 0,
    afflictions: [],
    ...(seed.hook ? { hook: seed.hook } : {}),
  };
  for (const t of seed.traits) if (!ch.traits.includes(t)) {
    ch.traits.push(t);
    applyTraitStats(cat, ch, t);
  }
  game.domus.roster.push(ch);
  return ch;
}
