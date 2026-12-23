import { buildDeck, builds, type EncounterKey } from '@aes/content';
import type { CombatAction, CombatState, GameEvent } from '@aes/engine';
import { create } from 'zustand';
import { encounterFor, engine } from './engine';
import { logLine, selectionAction, type Selection } from './present';

export interface FxItem {
  id: number;
  unitId: string;
  text: string;
  kind: 'damage' | 'heal' | 'block' | 'stress' | 'status' | 'tempo' | 'burst';
  /** For 'burst': the effect sheet (fx.impact, fx.sync, fx.interrupt, fx.flatline), 8 frames in a row. */
  sheet?: string;
}

interface Store {
  /** sandbox = Gate 1 combat bench (?encounter=); run = a node of the current munus. */
  mode: 'sandbox' | 'run';
  /** Background art key of the current fight. */
  background?: string;
  encounterKey: EncounterKey;
  seed: number;
  combat: CombatState;
  log: Array<{ id: number; text: string; tick: number }>;
  fx: FxItem[];
  shake: number;
  shakeNonce: number;
  glitchUnits: string[];
  /** Short-lived sprite poses: the enemy that just acted, the unit that just took damage. */
  poses: Record<string, 'attack' | 'hit'>;
  selection: Selection;
  hoverCardId?: string;
  hoverUnitId?: string;
  /** Ally whose hand/deck is shown in planning view (undefined = acting unit). */
  inspectUnitId?: string;
  reducedMotion: boolean;
  start(key?: EncounterKey, seed?: number): void;
  /** Show a combat that the run layer started (engine reduceGame → enterNode). */
  loadRun(state: CombatState, background?: string): void;
  dispatch(action: CombatAction): boolean;
  selectCard(cardId: string, reactionBy?: string): void;
  setTarget(unitId: string): void;
  cancel(): void;
  confirm(): void;
  endTurn(): void;
  setHoverCard(id?: string): void;
  setHoverUnit(id?: string): void;
  inspect(id?: string): void;
  setReducedMotion(v: boolean): void;
  clearFx(id: number): void;
}

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

let serial = 0;

/** Run mode: the meta store listens to combat events (Lares guidance). */
let eventSink: ((events: GameEvent[]) => void) | undefined;
export function setCombatEventSink(fn: ((events: GameEvent[]) => void) | undefined) {
  eventSink = fn;
}

function initial(key: EncounterKey, seed?: number) {
  const enc = encounterFor(key, seed);
  // Test bench: `?builds=spy,tinker,dimachaerus` puts those builds, already assembled, in the crew's places.
  const picked = (params.get('builds') ?? '').split(',').filter((b) => builds[b]);
  picked.forEach((b, i) => {
    const a = enc.allies[i];
    if (!a) return;
    const { openingHand: _o, ...rest } = a;
    enc.allies[i] = { ...rest, unitId: builds[b]!.classId, classId: builds[b]!.classId as typeof a.classId, deck: buildDeck(engine.catalog, b) };
  });
  const { state, events } = engine.start(enc);
  return { state, events, seed: enc.seed };
}

let lastPoseNonce = 0;

function fxFrom(events: GameEvent[]): { fx: FxItem[]; shake: number; glitch: string[]; poses: Record<string, 'attack' | 'hit'> } {
  const fx: FxItem[] = [];
  const poses: Record<string, 'attack' | 'hit'> = {};
  let shake = 0;
  const glitch: string[] = [];
  for (const e of events) {
    const p = e.payload;
    if (e.type === 'DamageDealt' && Number(p.amount) > 0) {
      fx.push({ id: ++serial, unitId: String(p.targetId), text: `−${p.hpLoss}${Number(p.blocked) ? ` (${p.blocked} BLK)` : ''}`, kind: 'damage' });
      shake = Math.max(shake, Number(p.hpLoss));
    }
    if (e.type === 'Healed' && Number(p.amount) > 0) fx.push({ id: ++serial, unitId: String(p.unitId), text: `+${p.amount}`, kind: 'heal' });
    if (e.type === 'BlockGained') fx.push({ id: ++serial, unitId: String(p.unitId), text: `+${p.amount} BLK`, kind: 'block' });
    if (e.type === 'StressChanged' && Number(p.delta) > 0) {
      fx.push({ id: ++serial, unitId: String(p.unitId), text: `+${p.delta} STR`, kind: 'stress' });
      glitch.push(String(p.unitId));
    }
    if (e.type === 'Delayed') fx.push({ id: ++serial, unitId: String(p.unitId), text: `DELAY ${p.ticks}`, kind: 'status' });
    if (e.type === 'IntentInterrupted') fx.push({ id: ++serial, unitId: String(p.unitId), text: 'INTERRUPTED', kind: 'status' });
    if (e.type === 'UnitFlatlined' || e.type === 'FurorStarted') glitch.push(String(p.unitId));
    // Effect sheets (REQ-008): one burst per unit and kind, drawn over the figure.
    const burst = (unitId: unknown, sheet: string) => {
      if (!fx.some((f) => f.kind === 'burst' && f.unitId === String(unitId) && f.sheet === sheet))
        fx.push({ id: ++serial, unitId: String(unitId), text: '', kind: 'burst', sheet });
    };
    if (e.type === 'DamageDealt' && Number(p.hpLoss) > 0) burst(p.targetId, 'fx.impact');
    if (e.type === 'SyncTriggered') burst(p.unitId, 'fx.sync');
    if (e.type === 'IntentInterrupted') burst(p.unitId, 'fx.interrupt');
    if (e.type === 'UnitFlatlined') burst(p.unitId, 'fx.flatline');
    if (e.type === 'IntentResolved') poses[String(p.unitId)] = 'attack';
    if (e.type === 'DamageDealt' && Number(p.hpLoss) > 0) poses[String(p.targetId)] = 'hit';
  }
  return { fx, shake, glitch, poses };
}

const startKey = (params.get('encounter') as EncounterKey) || 'subura-opening';
const startSeed = params.get('seed') ? Number(params.get('seed')) : undefined;
const boot = initial(startKey, startSeed);

export const useGame = create<Store>((set, get) => ({
  mode: 'sandbox',
  background: encounterFor(startKey).background,
  encounterKey: startKey,
  seed: boot.seed,
  combat: boot.state,
  log: boot.events.map((e) => logLine(engine.catalog, boot.state, e)).filter((t): t is string => !!t).map((text) => ({ id: ++serial, text, tick: 0 })),
  fx: [],
  shake: 0,
  shakeNonce: 0,
  glitchUnits: [],
  poses: {},
  selection: {},
  reducedMotion:
    params.get('motion') === 'reduced' ||
    (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches),

  loadRun(state, background) {
    set({
      mode: 'run',
      background,
      combat: state,
      selection: {},
      inspectUnitId: undefined,
      fx: [],
      shake: 0,
      glitchUnits: [],
      poses: {},
      log: [],
    });
  },

  start(key, seed) {
    const k = key ?? get().encounterKey;
    const { state, events, seed: s } = initial(k, seed ?? get().seed);
    set({
      mode: 'sandbox',
      background: encounterFor(k).background,
      encounterKey: k,
      seed: s,
      combat: state,
      selection: {},
      inspectUnitId: undefined,
      fx: [],
      shake: 0,
      glitchUnits: [],
      poses: {},
      log: events.map((e) => logLine(engine.catalog, state, e)).filter((t): t is string => !!t).map((text) => ({ id: ++serial, text, tick: 0 })),
    });
  },

  dispatch(action) {
    const before = get().combat;
    const { state, events } = engine.reduce(before, action);
    if (events[0]?.type === 'ActionRejected') return false;
    if (get().mode === 'run') eventSink?.(events);
    const lines = events
      .map((e) => logLine(engine.catalog, state, e))
      .filter((t): t is string => !!t)
      .map((text) => ({ id: ++serial, text, tick: state.tick }));
    const { fx, shake, glitch, poses } = fxFrom(events);
    // Floating numbers live 1.4 s; scheduled once per item, independent of renders.
    for (const f of fx) setTimeout(() => get().clearFx(f.id), 1400);
    // Attack and hit poses hold for 0.7 s, then the idle sprite returns (unless a newer pose took over).
    const poseNonce = ++serial;
    if (Object.keys(poses).length)
      setTimeout(() => {
        if (lastPoseNonce === poseNonce) set({ poses: {} });
      }, 700);
    if (Object.keys(poses).length) lastPoseNonce = poseNonce;
    const turnChanged = before.active?.unitId !== state.active?.unitId;
    set((st) => ({
      combat: state,
      ...(turnChanged ? { inspectUnitId: undefined } : {}),
      log: [...st.log, ...lines].slice(-80),
      fx: [...st.fx, ...fx].slice(-24),
      shake: st.reducedMotion ? 0 : shake,
      shakeNonce: shake > 0 ? st.shakeNonce + 1 : st.shakeNonce,
      glitchUnits: glitch,
      ...(Object.keys(poses).length ? { poses } : {}),
      selection: {},
    }));
    return true;
  },

  selectCard(cardId, reactionBy) {
    const s = get().combat;
    if (get().inspectUnitId && !reactionBy) set({ inspectUnitId: undefined });
    const cur = get().selection;
    if (cur.cardId === cardId) return set({ selection: {} });
    const p = engine.playability(s, cardId, reactionBy ? { asReaction: true, unitId: reactionBy } : {});
    const sel: Selection = { cardId, ...(reactionBy ? { reactionBy } : {}) };
    // Keep a sensible provisional target: the only valid one, or the hovered unit.
    if (p.playable && p.needsTarget) {
      if (p.targets.length === 1) sel.targetId = p.targets[0];
      else if (cur.targetId && p.targets.includes(cur.targetId)) sel.targetId = cur.targetId;
    }
    set({ selection: sel });
  },

  setTarget(unitId) {
    const { selection, combat } = get();
    if (!selection.cardId) return;
    const p = engine.playability(combat, selection.cardId, selection.reactionBy ? { asReaction: true, unitId: selection.reactionBy } : {});
    if (!p.needsTarget || !p.targets.includes(unitId)) return;
    if (selection.targetId === unitId) return get().confirm();
    set({ selection: { ...selection, targetId: unitId } });
  },

  cancel() {
    set({ selection: {} });
  },

  confirm() {
    const { selection } = get();
    if (!selection.cardId) return;
    const action = selectionAction(selection);
    if (action) get().dispatch(action);
  },

  endTurn() {
    get().dispatch({ type: 'endTurn' });
  },

  setHoverCard(id) {
    set({ hoverCardId: id });
  },
  setHoverUnit(id) {
    set({ hoverUnitId: id });
  },
  inspect(id) {
    const s = get().combat;
    set({ inspectUnitId: id && id !== s.active?.unitId ? id : undefined, selection: {} });
  },
  setReducedMotion(v) {
    set({ reducedMotion: v, shake: 0 });
  },
  clearFx(id) {
    set((st) => ({ fx: st.fx.filter((f) => f.id !== id) }));
  },
}));

// Test/debug hook (Playwright smoke + screenshots). Read-only access to the store.
if (typeof window !== 'undefined') (window as unknown as { __aes: typeof useGame }).__aes = useGame;
