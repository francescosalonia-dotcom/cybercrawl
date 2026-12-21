/**
 * Interlude redesign I2 (docs/INTERLUDE-REDESIGN.md §3): Opera, multi-success actions.
 * An Opus has a progress clock of N segments; each tessera adds 0 (≤3), 1 (4–8) or 2 (9+).
 * Some have a deadline in Interludes, some race a threat clock, some are open. Full = success,
 * deadline or rival full = failure; both apply effects, set flags and may put a Domus card on the table.
 * State lives in `domus.opera` (optional field, no save bump). Pure helpers on a clone `s`.
 */
import { checkCondition } from './events';
import type { GameState, InterludeEffect, OpusDef, OpusState, TesseraBand } from './meta';
import type { Catalog, GameEvent, Id } from './types';

/** Segments a band adds to an Opus (§3.1): complication 0, costly and success 1, exceptional 2. */
export const OPUS_STEP: Record<TesseraBand, number> = { complication: 0, costly: 1, success: 1, exceptional: 2 };

/** Progress of an Opus (a clock-backed Opus reads its world clock). */
export function opusProgress(game: GameState, def: OpusDef): number {
  if (def.clock) return game.domus.clocks.find((c) => c.id === def.clock)?.filled ?? 0;
  return game.domus.opera?.[def.id]?.progress ?? 0;
}

/** Flag set when an Opus ends: `opus:<id>` = 'done' → true, 'failed' → false is kept as a separate flag. */
export const opusFlag = (id: Id, how: 'done' | 'failed') => `opus-${id}-${how}`;

/** Would this Opus show now if nothing had happened to it yet (conditions and requirements)? */
function appears(cat: Catalog, game: GameState, def: OpusDef): boolean {
  if (game.domus.lustrum === 0) return false;
  if (!def.conditions.every((c) => checkCondition(game, c))) return false;
  if (def.requires) {
    const other = cat.opera[def.requires.opus];
    if (!other || opusProgress(game, other) < def.requires.progress) return false;
  }
  return true;
}

/** Opera on the table now: registered and open, or appearing for the first time. */
export function openOpera(cat: Catalog, game: GameState): OpusDef[] {
  return Object.values(cat.opera).filter((def) => {
    const st = game.domus.opera?.[def.id];
    if (st) return st.status === 'open';
    return appears(cat, game, def);
  });
}

/** Why a tessera cannot go into this Opus now, or undefined. */
export function opusProblem(cat: Catalog, game: GameState, opusId: Id): string | undefined {
  const def = cat.opera[opusId];
  if (!def) return 'Unknown Opus';
  if (!openOpera(cat, game).some((o) => o.id === opusId)) return 'That Opus is not open';
  if (def.oncePerInterlude && game.domus.opera?.[opusId]?.investedNow) return 'One tessera per Interlude here';
  return undefined;
}

/** Register Opera that appear now (deadline clock starts the first time an Opus is seen). Mutates `s`. */
export function registerOpera(cat: Catalog, s: GameState): GameEvent[] {
  const out: GameEvent[] = [];
  for (const def of openOpera(cat, s)) {
    const opera = (s.domus.opera ??= {});
    if (opera[def.id]) continue;
    opera[def.id] = {
      status: 'open',
      progress: 0,
      ...(def.deadline ? { left: def.deadline } : {}),
      ...(def.rival ? { rival: 0 } : {}),
    };
    out.push({ type: 'OpusOpened', payload: { opusId: def.id, deadline: def.deadline ?? null } });
  }
  return out;
}

type Apply = (effects: readonly InterludeEffect[]) => GameEvent[];

/** End an Opus one way or the other: effects, flag, closing card. Mutates `s`. */
function finish(cat: Catalog, s: GameState, def: OpusDef, how: 'done' | 'failed', apply: Apply): GameEvent[] {
  const st = s.domus.opera![def.id]!;
  st.status = how;
  s.domus.flags[opusFlag(def.id, how)] = true;
  const out: GameEvent[] = [{ type: how === 'done' ? 'OpusCompleted' : 'OpusFailed', payload: { opusId: def.id } }];
  out.push(...apply(how === 'done' ? def.success : def.failure));
  const card = how === 'done' ? def.thenCard?.success : def.thenCard?.failure;
  // A card due now goes on the table at once; at the end of an Interlude it waits for the next one (its `due` flag).
  if (card && s.domus.interlude) (s.domus.interlude.events ??= []).push(card);
  return out;
}

/**
 * Put a tessera's band into an Opus (already validated and paid for by the caller). Applies the band's
 * cost, closes excluded Opera on the first tessera, completes the Opus when full. Mutates `s`.
 */
export function advanceOpus(
  cat: Catalog,
  s: GameState,
  opusId: Id,
  band: TesseraBand,
  apply: Apply,
  advanceClock: (id: Id, by: number) => GameEvent[],
  opts: { fromMunus?: boolean } = {},
): GameEvent[] {
  registerOpera(cat, s);
  const def = cat.opera[opusId]!;
  const st = s.domus.opera![opusId]!;
  const out: GameEvent[] = [];
  // A munus pushes an Opus without starting it (no tessera: nothing excluded, no Interlude limit).
  if (!st.started && !opts.fromMunus) {
    st.started = true;
    for (const x of def.excludes ?? []) {
      const opera = s.domus.opera!;
      const other = opera[x];
      if (other && other.status !== 'open') continue;
      opera[x] = { ...(other ?? { progress: 0 }), status: 'closed' };
      out.push({ type: 'OpusClosed', payload: { opusId: x, by: opusId } });
    }
  }
  if (!opts.fromMunus) st.investedNow = true;
  if (band === 'complication' || band === 'costly') out.push(...apply(def.cost[band]));
  const step = OPUS_STEP[band];
  const before = opusProgress(s, def);
  if (step) {
    if (def.clock) out.push(...advanceClock(def.clock, step));
    else st.progress = Math.min(def.segments, st.progress + step);
  }
  const after = opusProgress(s, def);
  out.push({ type: 'OpusAdvanced', payload: { opusId, band, from: before, to: after, segments: def.segments } });
  if (after >= def.segments) out.push(...finish(cat, s, def, 'done', apply));
  return out;
}

/** A clock-backed Opus can fill from elsewhere (a Domus card): complete it then. Mutates `s`. */
export function syncOpera(cat: Catalog, s: GameState, apply: Apply): GameEvent[] {
  const out: GameEvent[] = [];
  for (const def of Object.values(cat.opera)) {
    const st = s.domus.opera?.[def.id];
    if (!def.clock || !st || st.status !== 'open') continue;
    if (opusProgress(s, def) >= def.segments) out.push(...finish(cat, s, def, 'done', apply));
  }
  return out;
}

/**
 * At the end of an Interlude: deadlines count down, rivals tick, the late ones fail.
 * Call while `s.domus.interlude` is already gone, so failure cards wait for the next Interlude.
 */
export function settleOpera(cat: Catalog, s: GameState, apply: Apply): GameEvent[] {
  const out: GameEvent[] = [];
  for (const def of Object.values(cat.opera)) {
    const st = s.domus.opera?.[def.id];
    if (!st || st.status !== 'open') continue;
    delete st.investedNow;
    if (def.rival) {
      st.rival = Math.min(def.rival.segments, (st.rival ?? 0) + def.rival.perInterlude);
      out.push({ type: 'OpusRivalAdvanced', payload: { opusId: def.id, rival: st.rival, segments: def.rival.segments } });
      if (st.rival >= def.rival.segments) {
        out.push(...finish(cat, s, def, 'failed', apply));
        continue;
      }
    }
    if (st.left !== undefined) {
      st.left -= 1;
      if (st.left > 0) continue;
      // Redesign I4: an opportunity nobody took just goes away; a threat (no `lapses`) bites anyway.
      if (def.lapses && !st.started) {
        st.status = 'closed';
        out.push({ type: 'OpusLapsed', payload: { opusId: def.id } });
      } else out.push(...finish(cat, s, def, 'failed', apply));
    }
  }
  return out;
}

/** Status of an Opus for the screen (open ones only carry `left`/`rival`). */
export function opusState(game: GameState, id: Id): OpusState | undefined {
  return game.domus.opera?.[id];
}
