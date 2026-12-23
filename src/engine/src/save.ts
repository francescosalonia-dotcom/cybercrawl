/**
 * Save format (GDD §12.7) and migration chain. Storage itself (IndexedDB) lives in the app;
 * the engine only turns a GameState into a SaveFile and back.
 */
import { clone } from './clone';
import type { GameState } from './meta';

/** Bump when GameState changes shape, and add a migration from the previous version. */
export const SAVE_VERSION = 6;

export interface SaveFile {
  version: number;
  savedAt: string;
  game: GameState;
}

/** migrations[n] turns a version-n save payload into version n+1. */
export type Migration = (game: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Record<number, Migration> = {
  /** 1 → 2 (Munus Zero S2): runs gained card offers. */
  1: (g) => {
    const run = g.run as Record<string, unknown> | undefined;
    if (run && !Array.isArray(run.offers)) run.offers = [];
    return g;
  },
  /** 2 → 3 (Munus Zero S7): runs carry Components as loot. */
  2: (g) => {
    const run = g.run as Record<string, unknown> | undefined;
    if (run && typeof run.components !== 'number') run.components = 0;
    return g;
  },
  /**
   * 3 → 4 (campaign L0, Cursus D11): the house gains the Lustrum cycle, world clocks, alliances and
   * Comitia. Missed Kalends so far count as missed in a row and as Exactores segments. A house that
   * finished the Munus Zero but still reads Lustrum 0 moves to Lustrum I.
   */
  3: (g) => {
    const d = g.domus as Record<string, unknown>;
    const debt = (d.debt as Array<{ missed?: number }> | undefined) ?? [];
    const missed = Math.max(0, ...debt.map((l) => l.missed ?? 0));
    d.cursus ??= { munus: 0, missedInARow: missed };
    d.clocks ??= [
      { id: 'exactores-arrive', segments: 6, filled: Math.min(6, missed), kind: 'threat' },
      { id: 'collegia-uprising', segments: 6, filled: 0, kind: 'threat' },
      { id: 'fathers-ledger', segments: 6, filled: 0, kind: 'story' },
      { id: 'praetorian-purge', segments: 8, filled: 0, kind: 'threat' },
      { id: 'numinet-eclipse', segments: 8, filled: 0, kind: 'threat' },
    ];
    d.alliances ??= {};
    d.comitia ??= {};
    const flags = ((g.profile as Record<string, unknown> | undefined)?.flags ?? {}) as Record<string, unknown>;
    if (flags.munusZeroDone && d.lustrum === 0 && !d.interlude && !g.run) d.lustrum = 1;
    return g;
  },
  /**
   * 4 → 5 (Honores M1): `domus.comitia` was an unused double of `cursus.comitia`. A house already in the
   * provisional Lustrum III never sat Comitia II, so it owes it; one stuck after the twelfth munus goes
   * back before the final one.
   */
  4: (g) => {
    const d = g.domus as Record<string, unknown>;
    delete d.comitia;
    const cursus = d.cursus as { munus: number; comitiaDue?: number; comitia?: Record<string, unknown> };
    if (d.lustrum === 3 && !cursus.comitia?.['2']) {
      cursus.comitiaDue = 2;
      if (!g.run && !d.interlude) cursus.munus = Math.min(3, cursus.munus);
    }
    return g;
  },
  /** 5 → 6 (C90): a pending offer becomes a bundle per client; card ids start with their class. */
  5: (g) => {
    const run = g.run as { party: Array<{ characterId: string; dead?: boolean }>; offers: unknown[] } | undefined;
    if (!run) return g;
    const roster = (g.domus as { roster: Array<{ id: string; classId: string }> }).roster;
    run.offers = (run.offers as Array<{ nodeId: string; cards: string[] }>).map(({ nodeId, cards }) => ({
      nodeId,
      bundles: run.party
        .filter((m) => !m.dead)
        .map((m) => {
          const classId = roster.find((c) => c.id === m.characterId)?.classId;
          return { characterId: m.characterId, cards: cards.filter((id) => id.startsWith(`${classId}.`)) };
        })
        .filter((b) => b.cards.length),
    }));
    return g;
  },
};

export function toSave(game: GameState, savedAt: string): SaveFile {
  return { version: SAVE_VERSION, savedAt, game: clone(game) };
}

/**
 * Bring any older save up to SAVE_VERSION and check its basic shape.
 * Throws a readable error on a save from the future or a damaged file.
 */
export function fromSave(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS, target = SAVE_VERSION): GameState {
  if (!raw || typeof raw !== 'object') throw new Error('Save is not an object');
  const file = raw as { version?: unknown; game?: unknown };
  if (typeof file.version !== 'number') throw new Error('Save has no version');
  if (file.version > target) throw new Error(`Save version ${file.version} is newer than this build (${target})`);
  if (!file.game || typeof file.game !== 'object') throw new Error('Save has no game');
  let game = clone(file.game) as Record<string, unknown>;
  for (let v = file.version; v < target; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`No migration from save version ${v}`);
    game = step(game);
  }
  const g = game as unknown as GameState;
  if (!g.profile || !g.domus || !Array.isArray(g.domus.roster) || !g.domus.gauges) throw new Error('Save is damaged');
  return g;
}
