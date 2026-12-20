/**
 * Game-level store: the GameState (profile + domus, run from S1) and its automatic save.
 * Combat keeps its own store (store.ts); this one decides which screen is shown.
 */
import { loadNewGame } from '@aes/content';
import { newGame, type GameState } from '@aes/engine';
import { create } from 'zustand';
import { catalog } from './engine';
import { createSaveStore, type SaveStore } from './storage';

export type MetaStatus = 'loading' | 'empty' | 'ready' | 'error';

interface MetaStore {
  status: MetaStatus;
  game?: GameState;
  savedAt?: string;
  error?: string;
  boot(): Promise<void>;
  newGame(seed?: number): Promise<void>;
  /** Replace the state and save it (every meta action goes through here). */
  commit(game: GameState): Promise<void>;
  abandon(): Promise<void>;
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

  async abandon() {
    await store().clear();
    set({ status: 'empty', game: undefined, savedAt: undefined });
  },
}));
