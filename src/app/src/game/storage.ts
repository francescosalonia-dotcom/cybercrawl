/**
 * Local save storage (plan D10): IndexedDB through Dexie, automatic, no export/import needed.
 * One live slot plus 3 rotating backups (GDD §13.7). The engine owns the format (toSave/fromSave).
 */
import { fromSave, toSave, type GameState, type SaveFile } from '@aes/engine';
import Dexie, { type DexieOptions, type Table } from 'dexie';

interface SaveRow {
  slot: string;
  savedAt: string;
  file: SaveFile;
}

const SLOTS = ['auto', 'backup-1', 'backup-2', 'backup-3'] as const;

class AesDb extends Dexie {
  saves!: Table<SaveRow, string>;
  constructor(name: string, opts?: DexieOptions) {
    super(name, opts);
    this.version(1).stores({ saves: 'slot' });
  }
}

export interface SaveStore {
  /** Latest readable save, falling back to the backups if the live slot is damaged. */
  load(): Promise<{ game: GameState; savedAt: string } | undefined>;
  save(game: GameState): Promise<string>;
  clear(): Promise<void>;
}

/** `opts` lets tests pass fake-indexeddb; the browser uses its own IndexedDB. */
export function createSaveStore(name = 'aes-alienum', opts?: DexieOptions, now: () => Date = () => new Date()): SaveStore {
  const db = new AesDb(name, opts);
  return {
    async load() {
      for (const slot of SLOTS) {
        const row = await db.saves.get(slot);
        if (!row) continue;
        try {
          return { game: fromSave(row.file), savedAt: row.savedAt };
        } catch (err) {
          console.warn(`Save slot ${slot} unreadable:`, err);
        }
      }
      return undefined;
    },
    async save(game) {
      const savedAt = now().toISOString();
      await db.transaction('rw', db.saves, async () => {
        const rows = await Promise.all(SLOTS.map((s) => db.saves.get(s)));
        // Shift: auto → backup-1 → backup-2 → backup-3 (oldest dropped).
        for (let i = SLOTS.length - 1; i > 0; i--) {
          const prev = rows[i - 1];
          if (prev) await db.saves.put({ ...prev, slot: SLOTS[i] as string });
        }
        await db.saves.put({ slot: 'auto', savedAt, file: toSave(game, savedAt) });
      });
      return savedAt;
    },
    async clear() {
      await db.saves.clear();
    },
  };
}
