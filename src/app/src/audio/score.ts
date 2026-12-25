/**
 * What the score should be doing now (Phase 5, C102). Pure: the state of the game in, a piece and
 * the level of each of its layers out. music.ts plays it.
 */
import type { CombatState } from '@aes/engine';

/** One fight piece for each Lustrum: the street, the march, the crypt. */
export type Piece = 'domus' | 'road' | 'fight' | 'march' | 'crypt' | 'boss' | 'defeat' | 'ending';
export type Layer = 'calm' | 'tension' | 'flatline';
export interface Score {
  piece: Piece;
  /** 0–1 for each layer the piece has. */
  mix: Record<Layer, number>;
}

/** What the score needs to know of the game outside the fight. */
export interface Scene {
  /** Lustrum of the house (0 = Munus Zero). */
  lustrum: number;
  /** A munus in progress: Vigiles Alert 0–100, and whether it has already gone wrong. */
  run?: { alert: number; failed: boolean };
  /** The house is over: struck from the records, or at one of the endings. */
  over?: 'fallen' | 'lost' | 'won';
}

/** A client below this share of HP puts the fight on edge. */
const EDGE_HP = 0.4;
/** The Vigiles are looking from here on (the first threshold of §7.6), and closing the streets at 60. */
const WATCHED = 30;
const HUNTED = 60;
const FIGHTS: Piece[] = ['fight', 'fight', 'march', 'crypt'];
const plain = (piece: Piece, tension = 0): Score => ({ piece, mix: { calm: 1, tension, flatline: 0 } });

/** The Lustrum a place belongs to: for the combat test bench, which has no house behind it. */
const GROUND: Record<string, number> = { 'bg.campo-marzio': 2, 'bg.colli': 2, 'bg.prefecture': 2, 'bg.tevere': 3, 'bg.catacombe': 3 };
export const lustrumOf = (background: string | undefined): number => GROUND[background ?? ''] ?? 1;

export function scoreFor(combat: Pick<CombatState, 'units' | 'result'> | undefined, facts: { boss: (defId: string) => boolean; heavy: (intentId: string) => boolean }, scene: Scene = { lustrum: 1 }): Score {
  if (!combat) {
    if (scene.over) return plain(scene.over === 'won' ? 'ending' : 'defeat');
    if (!scene.run) return plain('domus');
    if (scene.run.failed) return plain('defeat');
    return plain('road', scene.run.alert >= HUNTED ? 1 : scene.run.alert >= WATCHED ? 0.5 : 0);
  }
  const units = Object.values(combat.units);
  const enemies = units.filter((u) => u.side === 'enemy');
  const crew = units.filter((u) => u.side !== 'enemy' && !u.construct && !u.dead);
  const piece: Piece = enemies.some((u) => facts.boss(u.defId)) ? 'boss' : (FIGHTS[scene.lustrum] ?? 'crypt');
  // The end of a fight has its own sound: the score steps back and leaves it the room.
  if (combat.result) return { piece, mix: { calm: 0.25, tension: 0, flatline: 0 } };
  const down = crew.some((u) => u.flatline);
  const edge =
    crew.some((u) => !u.flatline && u.hp < u.maxHp * EDGE_HP) ||
    units.some((u) => u.furor) ||
    enemies.some((u) => !u.dead && ((u.phase ?? 0) > 0 || (!!u.intent && facts.heavy(u.intent.intentId))));
  if (down) return { piece, mix: { calm: 0.35, tension: edge ? 0.55 : 0.3, flatline: 1 } };
  return { piece, mix: { calm: 1, tension: edge ? 0.9 : 0, flatline: 0 } };
}
