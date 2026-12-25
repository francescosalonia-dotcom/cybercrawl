import { buildDeck, builds, type EncounterKey } from '@aes/content';
import type { CombatAction, CombatState, GameEvent } from '@aes/engine';
import { create } from 'zustand';
import { encounterFor, engine } from './engine';
import { emitCue } from '../fx/bus';
import { buildCues, buildEntrance, type Cue } from '../fx/cues';
import { playCue, playUi } from '../audio/play';
import { logLine, selectionAction, type Selection } from './present';
import { useSettings } from './settings';

export interface FxItem {
  id: number;
  unitId: string;
  text: string;
  kind: 'damage' | 'heal' | 'block' | 'stress' | 'status' | 'tempo' | 'moment' | 'call' | 'toll';
}

export type MomentKind = 'flatline' | 'death' | 'stabilize' | 'furor' | 'entrance' | 'phase';
const MOMENTS: ReadonlySet<string> = new Set<MomentKind>(['flatline', 'death', 'stabilize', 'furor', 'entrance', 'phase']);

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
  /** 0–1. */
  shake: number;
  shakeNonce: number;
  glitchUnits: string[];
  /** Short-lived sprite poses: the enemy that just acted, the unit that just took damage. */
  poses: Record<string, 'attack' | 'hit'>;
  /** Moves drawn on the figure: closing in, reeling, bracing. `n` restarts the animation. */
  moves: Record<string, { kind: 'strike' | 'shoot' | 'cast' | 'reel' | 'brace' | 'fall' | 'rise' | 'snap' | 'arrive' | 'surge'; power: number; n: number }>;
  /** Timeline entries pushed back or pulled forward by the last action. */
  nudges: Record<string, 'later' | 'sooner'>;
  /** Heavy moves just interrupted: the label on the badge is cut in two. */
  cuts: Record<string, { label: string; n: number }>;
  /** The whole field answers a turning point; whoever it is about stays in the light (E3). */
  moment?: { kind: MomentKind; unitId: string; n: number };
  /** Name of a boss, or the line of his change of phase (E6). It outlives the moment: there is something to read. */
  caption?: { title?: string; text: string; n: number };
  /** One more for every fight shown: a boss walks in once per fight. */
  fightNo: number;
  /** Struck this instant: the figure flashes for one frame. */
  flash?: string;
  lag: Record<string, Lag>;
  /** Cues of the last action are still playing. */
  playing: boolean;
  /** How long they take (the enemies wait for it). */
  cueMs: number;
  selection: Selection;
  hoverCardId?: string;
  hoverUnitId?: string;
  /** Ally whose hand/deck is shown in planning view (undefined = acting unit). */
  inspectUnitId?: string;
  start(key?: EncounterKey, seed?: number): void;
  /** Show a combat that the run layer started (engine reduceGame → enterNode). */
  loadRun(state: CombatState, background?: string): void;
  /** The boss of this fight, if any, walks in. */
  enter(): void;
  dispatch(action: CombatAction): boolean;
  selectCard(cardId: string, reactionBy?: string): void;
  setTarget(unitId: string): void;
  cancel(): void;
  confirm(): void;
  endTurn(): void;
  setHoverCard(id?: string): void;
  setHoverUnit(id?: string): void;
  inspect(id?: string): void;
  clearFx(id: number): void;
  /** The player moves on: what is still to come is shown at once, in silence. */
  settle(): void;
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

/** Numbers that rise over a figure, one per cue that has something to say. */
function popOf(c: Cue): Omit<FxItem, 'id'> | undefined {
  if (!c.unitId) return undefined;
  const unitId = c.unitId;
  switch (c.kind) {
    case 'hit':
    case 'drip':
      return { unitId, text: c.amount ? `−${c.amount}${c.blocked ? ` (${c.blocked} BLK)` : ''}` : 'BLOCKED', kind: c.amount ? 'damage' : 'block' };
    case 'heal':
      return { unitId, text: `+${c.amount}`, kind: 'heal' };
    case 'block':
      return c.amount ? { unitId, text: `+${c.amount} BLK`, kind: 'block' } : undefined;
    case 'stress':
      return { unitId, text: `+${c.amount} STR`, kind: 'stress' };
    case 'delay':
      return { unitId, text: `DELAY ${c.amount}`, kind: 'status' };
    case 'interrupt':
      return { unitId, text: 'INTERRUPTED', kind: 'status' };
    // Turning points are read as well as heard (E3).
    case 'sync':
      return { unitId, text: 'SYNC', kind: 'call' };
    case 'combo':
      return { unitId, text: c.cued ? 'CUE' : 'COMBO', kind: 'call' };
    case 'flatline':
      return { unitId, text: 'FLATLINE', kind: 'moment' };
    case 'toll-tick':
      return c.left ? { unitId, text: `TOLL IN ${c.left}`, kind: 'toll' } : undefined;
    case 'stabilize':
      return { unitId, text: 'STABILIZED', kind: 'moment' };
    case 'furor':
      return { unitId, text: 'FUROR', kind: 'moment' };
    case 'death':
      return { unitId, text: 'GONE', kind: 'moment' };
    default:
      return undefined;
  }
}

/** How long the field holds each turning point (the animations in app.css last as long). */
const MOMENT_MS: Record<MomentKind, number> = { flatline: 1250, death: 1600, stabilize: 1000, furor: 1000, entrance: 1500, phase: 1500 };
/** Time to read a caption, on screen while the fight goes on. */
const CAPTION_MS = { entrance: 2600, phase: 4200 };

/** How long a figure keeps moving after a cue. */
const MOVE_MS = 700;
const POSE_MS = 700;
/** Never more than three flashes a second (WCAG 2.3.1). */
const FLASH_GAP_MS = 340;

let timers: Array<ReturnType<typeof setTimeout>> = [];
let pending: Cue[] = [];
let lastFlash = -Infinity;

function stopCues() {
  for (const t of timers) clearTimeout(t);
  timers = [];
  pending = [];
}

/** What the plates still show while blows are on their way. */
export interface Lag {
  hp: number;
  block: number;
  dead: boolean;
  down: boolean;
}

function lagFrom(before: CombatState, cues: Cue[]): Record<string, Lag> {
  const lag: Record<string, Lag> = {};
  for (const c of cues) {
    if (!c.unitId || lag[c.unitId] || (c.hp === undefined && c.block === undefined && !['kill', 'death', 'flatline', 'destroy'].includes(c.kind))) continue;
    const u = before.units[c.unitId];
    if (u) lag[c.unitId] = { hp: u.hp, block: u.block, dead: !!u.dead, down: !!u.flatline };
  }
  return lag;
}

/** Nothing moves. */
const STILL = { shake: 0, poses: {}, moves: {}, nudges: {}, cuts: {}, moment: undefined, lag: {}, playing: false, cueMs: 0 };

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
  shakeNonce: 0,
  fightNo: 0,
  glitchUnits: [],
  ...STILL,
  selection: {},

  loadRun(state, background) {
    stopCues();
    set({
      mode: 'run',
      background,
      combat: state,
      selection: {},
      inspectUnitId: undefined,
      fx: [],
      glitchUnits: [],
      ...STILL,
      caption: undefined,
      fightNo: get().fightNo + 1,
      log: [],
    });
  },

  start(key, seed) {
    stopCues();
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
      glitchUnits: [],
      ...STILL,
      caption: undefined,
      fightNo: get().fightNo + 1,
      log: events.map((e) => logLine(engine.catalog, state, e)).filter((t): t is string => !!t).map((text) => ({ id: ++serial, text, tick: 0 })),
    });
  },

  enter() {
    const sheet = buildEntrance(engine.catalog, get().combat);
    if (!sheet) return;
    stopCues();
    const ms = useSettings.getState().reducedMotion ? 0 : sheet.duration;
    set({ playing: true, cueMs: ms });
    show(sheet.cues, false);
    timers.push(
      setTimeout(() => {
        timers = [];
        set({ playing: false, moves: {} });
      }, ms),
    );
  },

  dispatch(action) {
    const before = get().combat;
    const { state, events } = engine.reduce(before, action);
    if (events[0]?.type === 'ActionRejected') {
      playUi('deny');
      return false;
    }
    get().settle();
    if (get().mode === 'run') eventSink?.(events);
    const lines = events
      .map((e) => logLine(engine.catalog, state, e))
      .filter((t): t is string => !!t)
      .map((text) => ({ id: ++serial, text, tick: state.tick }));
    const sheet = buildCues(engine.catalog, before, state, events, { reduced: useSettings.getState().reducedMotion });
    const turnChanged = before.active?.unitId !== state.active?.unitId;
    set((st) => ({
      combat: state,
      ...(turnChanged ? { inspectUnitId: undefined } : {}),
      log: [...st.log, ...lines].slice(-80),
      ...STILL,
      lag: lagFrom(before, sheet.cues),
      playing: sheet.cues.length > 0,
      cueMs: sheet.duration,
      glitchUnits: [],
      selection: {},
    }));
    // Cues of the same instant share one timer and one render.
    pending = [...sheet.cues];
    for (const at of new Set(sheet.cues.map((c) => c.at))) {
      const now = sheet.cues.filter((c) => c.at === at);
      const run = () => {
        pending = pending.filter((c) => !now.includes(c));
        show(now, false);
      };
      if (at === 0) run();
      else timers.push(setTimeout(run, at));
    }
    timers.push(
      setTimeout(() => set({ playing: false, lag: {} }), sheet.duration + 60),
      setTimeout(() => set({ moves: {}, nudges: {}, cuts: {} }), sheet.duration + MOVE_MS),
      setTimeout(() => {
        timers = [];
        set({ poses: {} });
      }, sheet.duration + POSE_MS),
    );
    return true;
  },

  settle() {
    if (!timers.length) return;
    const rest = pending;
    stopCues();
    if (rest.length) show(rest, true);
    set({ playing: false, lag: {}, poses: {}, moves: {}, nudges: {}, cuts: {}, moment: undefined });
  },

  selectCard(cardId, reactionBy) {
    get().settle();
    const s = get().combat;
    if (get().inspectUnitId && !reactionBy) set({ inspectUnitId: undefined });
    const cur = get().selection;
    if (cur.cardId === cardId) {
      playUi('cancel');
      return set({ selection: {} });
    }
    playUi('select');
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
    playUi('target');
    set({ selection: { ...selection, targetId: unitId } });
  },

  cancel() {
    if (get().selection.cardId) playUi('cancel');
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
  clearFx(id) {
    set((st) => ({ fx: st.fx.filter((f) => f.id !== id) }));
  },
}));

/** One instant: plates, figures and numbers here; effects through the bus; sound through the mixer. */
function show(cues: Cue[], silent: boolean) {
  const { reducedMotion, flashes } = useSettings.getState();
  const still = silent || reducedMotion;
  const fresh: FxItem[] = [];
  const st = useGame.getState();
  const lag = { ...st.lag };
  const poses = { ...st.poses };
  const moves = { ...st.moves };
  const nudges = { ...st.nudges };
  const cuts = { ...st.cuts };
  let moment: Store['moment'];
  let caption: Store['caption'];
  const glitch = new Set(st.glitchUnits);
  let shake = 0;
  let flash: string | undefined;
  for (const c of cues) {
    const id = c.unitId;
    const pop = popOf(c);
    if (pop) fresh.push({ id: ++serial, ...pop });
    const l = id ? lag[id] : undefined;
    if (id && l) {
      lag[id] = {
        hp: c.hp ?? l.hp,
        block: c.block ?? l.block,
        dead: l.dead || ['kill', 'death', 'destroy'].includes(c.kind),
        down: c.kind === 'flatline' || (l.down && c.kind !== 'stabilize'),
      };
    }
    if (id && (c.kind === 'stress' || c.kind === 'flatline' || c.kind === 'furor')) glitch.add(id);
    if (id && (c.kind === 'act' || c.kind === 'phase')) poses[id] = 'attack';
    // Words are for everybody: they stay with reduced motion, and when the player moves on.
    if (id && c.kind === 'entrance') caption = { title: st.combat.units[id]?.name ?? '', text: c.label ?? '', n: ++serial };
    if (c.kind === 'phase' && c.label) caption = { text: c.label, n: ++serial };
    if (c.kind === 'entrance' || c.kind === 'phase') shake = Math.max(shake, c.kind === 'phase' ? 0.8 : 0.35);
    if (id && c.kind === 'hit' && c.amount) {
      poses[id] = 'hit';
      shake = Math.max(shake, c.power ?? 0);
    }
    if (id && !still) {
      if (c.kind === 'act') moves[id] = { kind: c.move ?? 'cast', power: c.heavy ? 1 : 0.6, n: ++serial };
      if (c.kind === 'hit') moves[id] = { kind: c.amount ? 'reel' : 'brace', power: c.power ?? 0.5, n: ++serial };
      if (c.kind === 'flatline') moves[id] = { kind: 'fall', power: 1, n: ++serial };
      if (c.kind === 'stabilize') moves[id] = { kind: 'rise', power: 1, n: ++serial };
      if (c.kind === 'entrance') moves[id] = { kind: 'arrive', power: 1, n: ++serial };
      if (c.kind === 'phase') moves[id] = { kind: 'surge', power: 1, n: ++serial };
      if (c.kind === 'furor') moves[id] = { kind: 'snap', power: 1, n: ++serial };
      if (c.kind === 'interrupt') {
        if (c.label) cuts[id] = { label: c.label, n: ++serial };
        if (c.amount) nudges[id] = c.amount > 0 ? 'later' : 'sooner';
        moves[id] = { kind: 'reel', power: 0.8, n: ++serial };
      }
      // Two at once: the graver one holds the field.
      if (MOMENTS.has(c.kind) && moment?.kind !== 'death') moment = { kind: c.kind as MomentKind, unitId: id, n: ++serial };
      if (c.kind === 'delay') nudges[id] = 'later';
      if (c.kind === 'accelerate') nudges[id] = 'sooner';
      if (c.kind === 'hit' && c.amount && flashes && performance.now() - lastFlash >= FLASH_GAP_MS) flash = id;
    }
    if (!still) emitCue(c);
    if (!silent) playCue(c);
  }
  // Floating numbers live 1.4 s; scheduled once per item, independent of renders.
  for (const f of fresh) setTimeout(() => useGame.getState().clearFx(f.id), 1400);
  if (moment) {
    const { n, kind } = moment;
    setTimeout(() => useGame.getState().moment?.n === n && useGame.setState({ moment: undefined }), MOMENT_MS[kind]);
  }
  if (caption) {
    const { n, title } = caption;
    setTimeout(() => useGame.getState().caption?.n === n && useGame.setState({ caption: undefined }), title === undefined ? CAPTION_MS.phase : CAPTION_MS.entrance);
  }
  if (flash) {
    lastFlash = performance.now();
    setTimeout(() => useGame.setState({ flash: undefined }), 70);
  }
  const amount = still ? 0 : shake * useSettings.getState().shake;
  useGame.setState({
    // One countdown per figure: the new number takes the place of the old.
    fx: [...st.fx.filter((f) => f.kind !== 'toll' || !fresh.some((n) => n.kind === 'toll' && n.unitId === f.unitId)), ...fresh].slice(-24),
    lag,
    poses,
    moves,
    nudges,
    cuts,
    ...(moment ? { moment } : {}),
    ...(caption ? { caption } : {}),
    glitchUnits: [...glitch],
    ...(flash ? { flash } : {}),
    ...(amount > 0 ? { shake: amount, shakeNonce: st.shakeNonce + 1 } : {}),
  });
}

// Test/debug hook (Playwright smoke + screenshots). Read-only access to the store.
if (typeof window !== 'undefined') {
  (window as unknown as { __aes: typeof useGame }).__aes = useGame;
  // Plays given cues on the current state (screenshots of rare moments).
  (window as unknown as { __aesShow: (cues: Cue[]) => void }).__aesShow = (cues) => show(cues, false);
}
