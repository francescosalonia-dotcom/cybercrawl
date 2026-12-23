/** Cues on their way to the effect layer: outside React, because a burst of ink is not state. */
import type { Cue } from './cues';

type Listener = (cue: Cue) => void;
const listeners = new Set<Listener>();

export function emitCue(cue: Cue): void {
  for (const l of listeners) l(cue);
}

export function onCue(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Where each figure stands (stage px): sounds come from there. */
let places: Record<string, { x: number }> = {};
export const placeFigures = (p: Record<string, { x: number }>): void => void (places = p);
export const figureAt = (unitId: string): number | undefined => places[unitId]?.x;
