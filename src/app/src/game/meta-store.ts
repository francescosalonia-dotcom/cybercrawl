/**
 * Game-level store: the GameState (profile + domus, run from S1) and its automatic save.
 * Combat keeps its own store (store.ts); this one decides which screen is shown.
 */
import { laresLines, loadNewGame, type LaresLine } from '@aes/content';
import { newGame, rebuildHouse, reduceGame, RULES, startInterlude, type CombatState, type GameAction, type GameEvent, type GameState } from '@aes/engine';
import { create } from 'zustand';
import { catalog } from './engine';
import { laresFor } from './guide';
import { useGuide } from './guide-store';
import { createSaveStore, type SaveStore } from './storage';
import { setCombatEventSink } from './store';

export type MetaStatus = 'loading' | 'empty' | 'ready' | 'error';

interface MetaStore {
  status: MetaStatus;
  game?: GameState;
  savedAt?: string;
  error?: string;
  /** Why the last action was refused (shown by the screen, cleared on the next success). */
  notice?: string;
  /** Current Lares line (first guided attempt only) and lines already spoken this session. */
  lares?: LaresLine;
  laresSeen: string[];
  hear(events: GameEvent[]): void;
  dismissLares(): void;
  /** A lesson takes the word: the line on screen is dropped and may come back later. */
  hushLares(): void;
  /** Lustrum I just began (end of a completed Munus Zero): show the closing screen once. */
  finale?: 'munus-zero' | 'lustrum';
  closeFinale(): void;
  /** After a Damnatio (D2): a new house that keeps the profile. */
  rebuild(seed?: number): Promise<void>;
  boot(): Promise<void>;
  newGame(seed?: number): Promise<void>;
  /** Replace the state and save it (every meta action goes through here). */
  commit(game: GameState): Promise<void>;
  abandon(): Promise<void>;
  /** Run a GameAction through the engine; saves unless rejected. Returns false when rejected. */
  act(action: GameAction): Promise<boolean>;
  /** The combat screen finished a fight: hand its final state to the run and collect. */
  collect(finalCombat: CombatState): Promise<void>;
}

let saves: SaveStore | undefined;
function store(): SaveStore {
  saves ??= createSaveStore();
  return saves;
}

export const useMeta = create<MetaStore>((set, get) => ({
  status: 'loading',
  laresSeen: [],

  hear(events) {
    useGuide.getState().hear(events);
    const g = get().game;
    const run = g?.run;
    // The Lares guides the first attempt and the first Interlude after it.
    const firstInterlude = !run && !!g?.domus.interlude && g.profile.lifetime.munusZeroAttempts === 1;
    if (!run?.presetKit && !firstInterlude) return;
    const nodeId = run ? ('nodeId' in run.phase ? run.phase.nodeId : run.position) : undefined;
    const line = laresFor(laresLines, events, { ...(nodeId ? { nodeId } : {}), seen: new Set(get().laresSeen) });
    if (line) set((st) => ({ lares: line, laresSeen: [...st.laresSeen, line.id] }));
  },

  dismissLares() {
    set({ lares: undefined });
  },

  hushLares() {
    const line = get().lares;
    if (line) set((st) => ({ lares: undefined, laresSeen: st.laresSeen.filter((id) => id !== line.id) }));
  },

  closeFinale() {
    set({ finale: undefined });
  },

  async rebuild(seed) {
    const g = get().game;
    if (!g) return;
    const s = seed ?? Math.floor(Math.random() * 2 ** 31);
    await get().commit(rebuildHouse(catalog, loadNewGame(catalog), g, s));
  },

  async boot() {
    try {
      // Dev shortcut (campaign plan §3.11): ?lustrum=1&munus=N starts a fresh house past the Munus Zero.
      const q = new URLSearchParams(location.search);
      if (q.has('lustrum')) {
        const g = devHouse(Number(q.get('lustrum')) || 1, Number(q.get('munus')) || 0);
        // ?damnatio=1 shows a fallen house (screen tests only).
        if (q.has('damnatio')) g.domus.cursus.ended = { reason: 'kalends', lustrum: g.domus.lustrum, munus: g.domus.cursus.munus };
        // As a real fall does: the screen tells what the next debt opens at (C76).
        if (q.has('damnatio')) g.profile.lifetime.damnatio = 1;
        // ?comitia=1: Lustrum I just ended and the Comitia sits (campaign L16).
        if (q.has('comitia')) {
          // ?comitia=1|2|3: that Comitia sits now (Honores M2).
          const n = Math.max(1, Math.min(3, Number(q.get('comitia')) || 1)) as 1 | 2 | 3;
          g.domus.lustrum = n === 1 ? 2 : 3;
          g.domus.cursus.munus = n === 3 ? 3 : 0;
          g.domus.cursus.comitia = { ...(n > 1 ? { '1': 'collegia' as const } : {}), ...(n > 2 ? { '2': 'crowd' as const } : {}) };
          g.domus.cursus.comitiaDue = n;
        }
        // ?level=1..6: the whole crew at that level, with a few advanced cards owned (Honores M3, screen tests only).
        if (q.has('level')) {
          const level = Math.max(1, Math.min(RULES.levelXp.length, Number(q.get('level')) || 1));
          for (const c of g.domus.roster) Object.assign(c, { level, xp: RULES.levelXp[level - 1] });
          for (const c of Object.values(catalog.cards)) if (c.source === 'loadout' && !c.baseId) g.profile.collection[c.id] ??= 2;
        }
        // ?mimus=1: the Mimus is unlocked and takes the Augur's place (campaign L18, screen tests only).
        if (q.has('mimus')) {
          g.profile.flags.classMimus = true;
          const cls = catalog.classes.mimus!;
          const iunia = g.domus.roster.find((c) => c.classId === 'augur');
          if (iunia) Object.assign(iunia, { classId: 'mimus', stats: { ...cls.stats }, baseDeck: [...cls.starterDeck] });
        }
        // ?faber=1: the Faber is unlocked and takes the Medicus's place (campaign L19, screen tests only).
        if (q.has('faber')) {
          g.profile.flags.classFaber = true;
          const cls = catalog.classes.faber!;
          const aemilia = g.domus.roster.find((c) => c.classId === 'medicus');
          if (aemilia) Object.assign(aemilia, { classId: 'faber', stats: { ...cls.stats }, baseDeck: [...cls.starterDeck] });
        }
        // ?speculator=1: the Speculator is unlocked and takes the Gladiator's place (campaign L20, screen tests only).
        if (q.has('speculator')) {
          g.profile.flags.classSpeculator = true;
          const cls = catalog.classes.speculator!;
          const varro = g.domus.roster.find((c) => c.classId === 'gladiator');
          if (varro) Object.assign(varro, { classId: 'speculator', stats: { ...cls.stats }, baseDeck: [...cls.starterDeck] });
        }
        // ?fallen=1: two of the crew are dead, for the Catacombs (Honores M11, screen tests only).
        if (q.has('fallen'))
          for (const c of g.domus.roster.slice(1, 3)) {
            c.status = 'dead';
            (g.domus.manes ??= []).push({ characterId: c.id, name: c.name, classId: c.classId, level: 3, lastWords: 'Tell the house I was on time.', lustrum: 2 });
          }
        // ?epilogue=<ending>[&lost=1]: that epilogue, with one client dead and one scarred (Honores M16, screen tests only).
        const ending = q.get('epilogue');
        if (ending && catalog.endings[ending]) {
          const [, scarred, dead] = g.domus.roster;
          if (scarred) scarred.scars = ['cold-lungs'];
          if (dead) {
            dead.status = 'dead';
            (g.domus.manes ??= []).push({ characterId: dead.id, name: dead.name, classId: dead.classId, level: 4, lastWords: 'Tell the house I was on time.', lustrum: 3 });
          }
          const lost = q.has('lost');
          g.domus.cursus.finished = lost ? { ending: 'exile', won: false, ...(ending !== 'exile' ? { road: ending } : {}) } : { ending, won: true };
          if (!lost) g.profile.endings = [ending];
        }
        // ?scene=<id>: that story scene waits (Honores M6, screen tests only).
        const story = q.get('scene');
        if (story && catalog.scenes[story]) g.domus.scene = story;
        // ?homeevent=<id> opens an Interlude with that Domus card pending (screen tests only).
        const home = q.get('homeevent');
        if (home) g.domus.interlude = { ...startInterlude(g, []).interlude, events: [home] };
        // ?interlude=1 opens an Interlude with no Domus card pending (redesign I1, screen tests only).
        else if (q.has('interlude')) g.domus.interlude = { ...startInterlude(g, []).interlude, events: [] };
        await get().commit(g);
        return;
      }
      const loaded = await store().load();
      set(loaded ? { status: 'ready', game: loaded.game, savedAt: loaded.savedAt } : { status: 'empty' });
    } catch (err) {
      set({ status: 'error', error: String(err) });
    }
  },

  async newGame(seed) {
    const s = seed ?? Math.floor(Math.random() * 2 ** 31);
    useGuide.getState().reset();
    set({ lares: undefined, laresSeen: [] });
    await get().commit(newGame(catalog, loadNewGame(catalog), s));
  },

  async commit(game) {
    set({ status: 'ready', game });
    try {
      const savedAt = await store().save(game);
      set({ savedAt });
    } catch (err) {
      set({ error: `Save failed: ${String(err)}` });
    }
  },

  async act(action) {
    const game = get().game;
    if (!game) return false;
    const { state, events } = reduceGame(catalog, game, action);
    if (events[0]?.type === 'ActionRejected') {
      set({ notice: String(events[0].payload.reason ?? 'Not possible') });
      return false;
    }
    const finale = events.some((e) => e.type === 'LustrumEnded') ? 'lustrum' : events.some((e) => e.type === 'LustrumBegins') ? 'munus-zero' : undefined;
    set({ notice: undefined, ...(finale ? { finale } : {}) });
    await get().commit(state);
    get().hear(events);
    return true;
  },

  async collect(finalCombat) {
    const game = get().game;
    if (!game?.run || game.run.phase.kind !== 'combat') return;
    // The combat screen ran the same engine reducer; adopt its final state, then fold it into the run.
    const withCombat: GameState = { ...game, run: { ...game.run, combat: finalCombat } };
    const { state, events } = reduceGame(catalog, withCombat, { type: 'collect' });
    if (events[0]?.type === 'ActionRejected') return;
    await get().commit(state);
    get().hear(events);
  },

  async abandon() {
    await store().clear();
    set({ status: 'empty', game: undefined, savedAt: undefined });
  },
}));

setCombatEventSink((events) => useMeta.getState().hear(events));

/** A test house in a given Lustrum, as if the Munus Zero were done (dev URL only, never in play). */
function devHouse(lustrum: number, munus: number): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.profile.lifetime.munusZeroAttempts = 1;
  g.domus.lustrum = Math.max(1, Math.min(3, lustrum)) as 1 | 2 | 3;
  g.domus.cursus.munus = Math.max(0, Math.min(3, munus));
  // Honores M11: what the house has learned by Lustrum III (the Lares's own Opus).
  if (lustrum >= 3) g.domus.flags.transferKnown = true;
  // Honores M2: the last munus of Lustrum III waits for its road.
  if (lustrum >= 3 && g.domus.cursus.munus === 3) {
    g.domus.cursus.comitia = { '1': 'collegia', '2': 'crowd' };
    g.domus.cursus.comitiaDue = 3;
  }
  return g;
}
