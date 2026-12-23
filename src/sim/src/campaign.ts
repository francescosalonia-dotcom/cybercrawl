/**
 * Whole-house bot (campaign plan §5, slice L3 v0): plays a house from its first Lustrum I contract
 * until the Lustrum closes or the house falls. Policies are simple and stated:
 * contract = best fee per point of risk; run = the run bot (playRun); Interlude = playInterlude
 * (Fabrica, then Negotiate; Kalends paid when the denars are there).
 */
import { contractOffers, currentScene, pathStatus, sceneChoiceProblem, newGame, rebuildHouse, reduceGame, totalDebt, type Catalog, type Faction, type GameEvent, type GameState, type Id, type NewGameDef } from '@aes/engine';
import type { BotName } from './bots';
import { goalForce, leans } from './goals';
import { configureKits, playInterlude, playRun, type RunReport } from './run';

export interface MunusRow {
  lustrum: number;
  munus: number;
  munusId: string;
  outcome: RunReport['outcome'];
  deaths: number;
  kalends: 'paid' | 'missed';
  denarsAfterKalends: number;
  debt: number;
  starterTrio: boolean;
  /** Honores M0: the house after the Interlude, for the per-Lustrum table. */
  state: { bestLevel: number; dead: number; alliance: number; gauges: GameState['domus']['gauges'] };
}

export interface Road {
  id: Id;
  open: boolean;
  /** Its requirements, in order. */
  met: boolean[];
}

export interface HouseReport {
  /** 'closed' = every Lustrum asked for completed; 'damnatio' = the house fell; 'stalled' = a bot or engine dead end. */
  end: 'closed' | 'damnatio' | 'stalled';
  munera: MunusRow[];
  errors: string[];
  /** Redesign I4: Opera ended in this house, by id. */
  opera: Record<string, 'done' | 'failed'>;
  /** Honores M12: every road to an ending as it stood when Comitia III sat (absent: the house never got there). */
  roads?: Road[];
  /** Honores M13: the house at Comitia III, before the choice (`playFinal` starts from here). */
  crossroads?: GameState;
  /** The house as it stood at the end (its profile goes to the next one). */
  game: GameState;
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

/** Which force each Comitia answer leans on (bot policy). */
const LEAN: Record<Id, Faction> = { law: 'curia', force: 'legio', faith: 'augurum', crowd: 'collegia' };

/** Honores M2 policy: a Comitia goes to the force the house stands best with; the last one to the first road open. */
function answerScene(cat: Catalog, start: GameState, goal?: Id): GameState {
  let game = start;
  for (let def = currentScene(cat, game), guard = 0; def && guard < 4; def = currentScene(cat, game), guard++) {
    const at = (id: Id) => game.domus.alliances[LEAN[id] ?? (id as Faction)] ?? 0;
    const open = def.choices.filter((c) => !sceneChoiceProblem(cat, game, c));
    // Honores M12: a house after an ending answers for that ending.
    const worth = (c: (typeof open)[number]) => (goal ? leans(cat, goal, c.effects, [`${def.id}-${c.id}`.replace('comitia-', 'comitia')]) + (c.effects.some((e) => e.op === 'path' && e.ending === goal) ? 1e6 : 0) : 0) * 1000 + at(c.id);
    const pick = open.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    game = reduceGame(cat, game, { type: 'chooseScene', choice: pick.id }).state;
  }
  return game;
}

/** Plays a house from its current Lustrum to the end of Lustrum `lastLustrum` (default: Lustrum I only). */
export function playHouse(cat: Catalog, start: GameState, bot: BotName, seed: number, lastLustrum: 1 | 2 | 3 = 1, goal?: Id, onLog?: (log: GameEvent[]) => void): HouseReport {
  let game = start;
  const rows: MunusRow[] = [];
  const errors: string[] = [];
  let roads: Road[] | undefined;
  let crossroads: GameState | undefined;
  for (let k = 0; k < 4 * lastLustrum + 4; k++) {
    if (game.domus.cursus.ended) return { end: 'damnatio', munera: rows, opera: operaTally(game), ...(roads ? { roads, crossroads } : {}), game, errors };
    if (game.domus.lustrum > lastLustrum || game.domus.cursus.finished) return { end: 'closed', munera: rows, opera: operaTally(game), ...(roads ? { roads, crossroads } : {}), game, errors };
    if (game.domus.cursus.comitiaDue === 3) {
      roads = pathStatus(cat, game).map((p) => ({ id: p.id, open: p.open, met: p.requires.map((r) => r.met) }));
      crossroads = game;
    }
    game = answerScene(cat, game, goal);
    const offers = contractOffers(cat, game);
    if (!offers.length) return { end: 'stalled', munera: rows, opera: operaTally(game), ...(roads ? { roads, crossroads } : {}), game, errors: [...errors, `no contracts at munus ${game.domus.cursus.munus}`] };
    // Honores M12: from Lustrum II a house after an ending signs with the force that opens it.
    const wanted = goal && game.domus.lustrum > 1 ? goalForce(cat, goal) : undefined;
    const best = offers.map((o, i) => ({ i, v: (o.denars / o.risk) * (wanted && o.patron === wanted ? 10 : 1) })).sort((a, b) => b.v - a.v)[0]!.i;
    const munus = game.domus.cursus.munus;
    const lustrum = game.domus.lustrum;
    const munusId = offers[best]!.munusId;
    const signed = reduceGame(cat, game, { type: 'signContract', index: best });
    if (signed.events[0]?.type === 'ActionRejected') return { end: 'stalled', munera: rows, opera: operaTally(game), ...(roads ? { roads, crossroads } : {}), game, errors: [...errors, String(signed.events[0].payload.reason)] };
    game = configureKits(cat, signed.state);
    const { game: after, report, events: log } = playRun(cat, game, bot, seed * 977 + k);
    onLog?.(log);
    game = after;
    if (report.outcome === 'stalled') return { end: 'stalled', munera: rows, opera: operaTally(game), ...(roads ? { roads, crossroads } : {}), game, errors: [...errors, `run stalled at ${report.nodes.at(-1) ?? 'start'}`] };
    game = reduceGame(cat, game, { type: 'closeRun' }).state;
    const il = playInterlude(cat, game, goal);
    game = il.game;
    // The last munus has no Kalends after it.
    const paid = il.events.some((e) => e.type === 'KalendsPaid') || !!game.domus.cursus.finished;
    rows.push({
      lustrum,
      munus: munus + 1,
      munusId,
      outcome: report.outcome,
      deaths: report.deaths,
      kalends: paid ? 'paid' : 'missed',
      denarsAfterKalends: game.domus.gauges.denars,
      debt: totalDebt(game),
      starterTrio: il.events.some((e) => e.type === 'StarterTrioSent'),
      state: {
        bestLevel: Math.max(0, ...game.domus.roster.filter((c) => c.status === 'active' || c.status === 'bench').map((c) => c.level)),
        dead: game.domus.roster.filter((c) => c.status === 'dead').length,
        alliance: Math.max(0, ...Object.values(game.domus.alliances)),
        gauges: { ...game.domus.gauges },
      },
    });
    if (game.domus.interlude && !game.domus.cursus.ended) errors.push(`Interlude left open after munus ${munus + 1}`);
  }
  return { end: 'stalled', munera: rows, opera: operaTally(game), ...(roads ? { roads, crossroads } : {}), game, errors: [...errors, 'too many munera'] };
}

/** Honores M13: a house at Comitia III takes this road, open or not, and plays its last munus. Measures the finals apart from their requirements. */
export function playFinal(cat: Catalog, crossroads: GameState, ending: Id, bot: BotName, seed: number): RunReport {
  let game = structuredClone(crossroads);
  delete game.domus.cursus.comitiaDue;
  game.domus.path = ending;
  game = configureKits(cat, reduceGame(cat, game, { type: 'signContract', index: 0 }).state);
  return playRun(cat, game, bot, seed).report;
}

export interface CareerHouse extends HouseReport {
  /** 1 = the first house, straight out of the Munus Zero; 2 = the one rebuilt after its Damnatio; … */
  house: number;
}

/**
 * One player's career (C76): the Munus Zero until it is done, then house after house on the same
 * profile until one closes Lustrum I (or `maxHouses`). Shows whether what the profile keeps
 * after a Damnatio makes the next attempt easier. With `lastLustrum` 3 (C100) it plays all of `maxHouses`.
 */
export function playCareer(cat: Catalog, def: NewGameDef, bot: BotName, seed: number, maxHouses = 5, lastLustrum: 1 | 2 | 3 = 1): CareerHouse[] {
  let game = newGame(cat, def, 7000 + seed);
  for (let attempt = 1; attempt <= 20 && game.domus.lustrum === 0; attempt++) {
    game = configureKits(cat, reduceGame(cat, game, { type: 'startRun', munusId: 'munus-zero', seed: seed * 31 + attempt }).state);
    game = playRun(cat, game, bot, seed * 977 + attempt).game;
    game = playInterlude(cat, reduceGame(cat, game, { type: 'closeRun' }).state).game;
  }
  const out: CareerHouse[] = [];
  if (game.domus.lustrum === 0) return out;
  for (let house = 1; house <= maxHouses; house++) {
    const r = playHouse(cat, game, bot, seed * 53 + house, lastLustrum);
    out.push({ ...r, house });
    // C100: over the whole campaign every player goes on to the last house, win or lose. Stopping at the first win
    // would leave only the unluckiest profiles in the later houses, and their win rate would seem to fall.
    if (r.end === 'stalled' || (r.end === 'closed' && lastLustrum < 3)) break;
    game = rebuildHouse(cat, def, r.game, 7000 + seed * 101 + house);
  }
  return out;
}
