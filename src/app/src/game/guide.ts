/**
 * Lares guidance (plan §3.5): match domain events to authored lines. Pure; never touches game state.
 */
import type { LaresLine } from '@aes/content';
import type { GameEvent } from '@aes/engine';

export interface GuideContext {
  /** Node the event happened in (combat events), if any. */
  nodeId?: string;
  seen: ReadonlySet<string>;
}

function fits(line: LaresLine, e: GameEvent, ctx: GuideContext): boolean {
  if (line.on !== e.type) return false;
  if (line.node && line.node !== ctx.nodeId) return false;
  const p = e.payload;
  for (const [k, v] of Object.entries(line.match ?? {})) if (p[k] !== v) return false;
  for (const [k, v] of Object.entries(line.lte ?? {})) if (!(typeof p[k] === 'number' && (p[k] as number) <= v)) return false;
  for (const [k, v] of Object.entries(line.gte ?? {})) if (!(typeof p[k] === 'number' && (p[k] as number) >= v)) return false;
  return true;
}

/** First unseen line that fits any of the events (events in order). */
export function laresFor(lines: readonly LaresLine[], events: readonly GameEvent[], ctx: GuideContext): LaresLine | undefined {
  for (const e of events) {
    const line = lines.find((l) => !ctx.seen.has(l.id) && fits(l, e, ctx));
    if (line) return line;
  }
  return undefined;
}
