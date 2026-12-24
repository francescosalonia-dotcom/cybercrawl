/**
 * What the score should be doing now (Phase 5, C102). Pure: the state of the game in, a piece and
 * the level of each of its layers out. music.ts plays it.
 */
import type { CombatState } from '@aes/engine';

export type Piece = 'domus' | 'fight' | 'boss';
export type Layer = 'calm' | 'tension' | 'flatline';
export interface Score {
  piece: Piece;
  /** 0–1 for each layer the piece has. */
  mix: Record<Layer, number>;
}

/** A client below this share of HP puts the fight on edge. */
const EDGE_HP = 0.4;
const HOME: Score = { piece: 'domus', mix: { calm: 1, tension: 0, flatline: 0 } };

export function scoreFor(combat: Pick<CombatState, 'units' | 'result'> | undefined, facts: { boss: (defId: string) => boolean; heavy: (intentId: string) => boolean }): Score {
  if (!combat) return HOME;
  const units = Object.values(combat.units);
  const enemies = units.filter((u) => u.side === 'enemy');
  const crew = units.filter((u) => u.side !== 'enemy' && !u.construct && !u.dead);
  const piece: Piece = enemies.some((u) => facts.boss(u.defId)) ? 'boss' : 'fight';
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
