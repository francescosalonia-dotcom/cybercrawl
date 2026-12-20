/**
 * Game-level store: the GameState (profile + domus, run from S1) and its automatic save.
 * Combat keeps its own store (store.ts); this one decides which screen is shown.
 */
import { loadNewGame } from '@aes/content';
import { newGame, reduceGame, type CombatState, type GameAction, type GameState } from '@aes/engine';
import { create } from 'zustand';
import { catalog } from './engine';
import { createSaveStore, type SaveStore } from './storage';

export type MetaStatus = 'loading' | 'empty' | 'ready' | 'error';

interface MetaStore {
  status: MetaStatus;
  game?: GameState;
  savedAt?: string;
  error?: string;
  /** Why the last action was refused (shown by the screen, cleared on the next success). */
  notice?: string;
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

  async boot() {
    try {
      const loaded = await store().load();
      set(loaded ? { status: 'ready', game: loaded.game, savedAt: loaded.savedAt } : { status: 'empty' });
    } catch (err) {
      set({ status: 'error', error: String(err) });
    }
  },

  async newGame(seed) {
    const s = seed ?? Math.floor(Math.random() * 2 ** 31);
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
    set({ notice: undefined });
    await get().commit(state);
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
  },

  async abandon() {
    await store().clear();
    set({ status: 'empty', game: undefined, savedAt: undefined });
  },
}));
