import { loadNewGame } from '@aes/content';
import { newGame } from '@aes/engine';
import { IDBKeyRange, indexedDB } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createSaveStore } from '../src/app/src/game/storage';
import { catalog } from './support';

const def = loadNewGame(catalog);
let n = 0;
const store = () => createSaveStore(`test-${++n}`, { indexedDB, IDBKeyRange });

describe('browser save store (IndexedDB)', () => {
  it('is empty at first, then returns exactly what was saved', async () => {
    const s = store();
    expect(await s.load()).toBeUndefined();
    const g = newGame(catalog, def, 1);
    await s.save(g);
    expect((await s.load())?.game).toEqual(g);
  });

  it('keeps 3 backups and falls back to them if the live save is damaged', async () => {
    const name = `test-${++n}`;
    const s = createSaveStore(name, { indexedDB, IDBKeyRange });
    for (const seed of [1, 2, 3, 4, 5]) await s.save(newGame(catalog, def, seed));
    expect((await s.load())?.game.seed).toBe(5);
    // Damage the live slot directly.
    const Dexie = (await import('dexie')).default;
    const raw = new Dexie(name, { indexedDB, IDBKeyRange });
    raw.version(1).stores({ saves: 'slot' });
    await raw.table('saves').put({ slot: 'auto', savedAt: 'x', file: { version: 1, game: { broken: true } } });
    raw.close();
    expect((await s.load())?.game.seed).toBe(4);
  });

  it('clear() forgets everything', async () => {
    const s = store();
    await s.save(newGame(catalog, def, 9));
    await s.clear();
    expect(await s.load()).toBeUndefined();
  });
});
