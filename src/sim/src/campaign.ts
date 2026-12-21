/**
 * Whole-house bot (campaign plan §5, slice L3 v0): plays a house from its first Lustrum I contract
 * until the Lustrum closes or the house falls. Policies are simple and stated:
 * contract = best fee per point of risk; run = the run bot (playRun); Interlude = playInterlude
 * (Fabrica, then Negotiate; Kalends paid when the denars are there).
 */
import { contractOffers, newGame, reduceGame, totalDebt, type Catalog, type GameState, type NewGameDef } from '@aes/engine';
import type { BotName } from './bots';
import { configureKits, playInterlude, playRun, type RunReport } from './run';

export interface MunusRow {
  munus: number;
  munusId: string;
  outcome: RunReport['outcome'];
  deaths: number;
  kalends: 'paid' | 'missed';
  denarsAfterKalends: number;
  debt: number;
  starterTrio: boolean;
}

export interface HouseReport {
  /** 'closed' = Lustrum I completed; 'damnatio' = the house fell; 'stalled' = a bot or engine dead end. */
  end: 'closed' | 'damnatio' | 'stalled';
  munera: MunusRow[];
  errors: string[];
  /** Redesign I4: Opera ended in this house, by id. */
  opera: Record<string, 'done' | 'failed'>;
}

const operaTally = (g: GameState): HouseReport['opera'] =>
  Object.fromEntries(Object.entries(g.domus.opera ?? {}).flatMap(([id, st]) => (st.status === 'done' || st.status === 'failed' ? [[id, st.status]] : [])));

/** A house just past the Munus Zero, at the start of Lustrum I. */
export function lustrumStart(cat: Catalog, def: NewGameDef, seed: number): GameState {
  const g = newGame(cat, def, seed);
  g.profile.flags.munusZeroDone = true;
  g.profile.lifetime.munusZeroAttempts = 1;
  g.domus.lustrum = 1;
  return g;
}

export function playHouse(cat: Catalog, start: GameState, bot: BotName, seed: number): HouseReport {
  let game = start;
  const rows: MunusRow[] = [];
  const errors: string[] = [];
  for (let k = 0; k < 8; k++) {
    if (game.domus.cursus.ended) return { end: 'damnatio', munera: rows, opera: operaTally(game), errors };
    if (game.domus.lustrum > 1) return { end: 'closed', munera: rows, opera: operaTally(game), errors };
    const offers = contractOffers(cat, game);
    if (!offers.length) return { end: 'stalled', munera: rows, opera: operaTally(game), errors: [...errors, `no contracts at munus ${game.domus.cursus.munus}`] };
    const best = offers.map((o, i) => ({ i, v: o.denars / o.risk })).sort((a, b) => b.v - a.v)[0]!.i;
    const munus = game.domus.cursus.munus;
    const munusId = offers[best]!.munusId;
    const signed = reduceGame(cat, game, { type: 'signContract', index: best });
    if (signed.events[0]?.type === 'ActionRejected') return { end: 'stalled', munera: rows, opera: operaTally(game), errors: [...errors, String(signed.events[0].payload.reason)] };
    game = configureKits(cat, signed.state);
    const { game: after, report } = playRun(cat, game, bot, seed * 977 + k);
    game = after;
    if (report.outcome === 'stalled') return { end: 'stalled', munera: rows, opera: operaTally(game), errors: [...errors, `run stalled at ${report.nodes.at(-1) ?? 'start'}`] };
    game = reduceGame(cat, game, { type: 'closeRun' }).state;
    const il = playInterlude(cat, game);
    game = il.game;
    const paid = il.events.some((e) => e.type === 'KalendsPaid');
    rows.push({
      munus: munus + 1,
      munusId,
      outcome: report.outcome,
      deaths: report.deaths,
      kalends: paid ? 'paid' : 'missed',
      denarsAfterKalends: game.domus.gauges.denars,
      debt: totalDebt(game),
      starterTrio: il.events.some((e) => e.type === 'StarterTrioSent'),
    });
    if (game.domus.interlude && !game.domus.cursus.ended) errors.push(`Interlude left open after munus ${munus + 1}`);
  }
  return { end: 'stalled', munera: rows, opera: operaTally(game), errors: [...errors, 'too many munera'] };
}
