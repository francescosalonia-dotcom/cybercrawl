/**
 * Whole-run bot (plan §3.9): plays a munus through reduceGame with a combat bot and simple policies.
 */
import { createEngine, reachableNodes, reduceGame, type Catalog, type GameAction, type GameState, type GameEvent } from '@aes/engine';
import { BOTS, type BotName } from './bots';
import { nextFloat } from './rand';

export interface RunReport {
  outcome: 'success' | 'extracted' | 'failed' | 'stalled';
  nodes: string[];
  flatlines: number;
  deaths: number;
  actions: number;
}

export function playRun(
  cat: Catalog,
  start: GameState,
  bot: BotName,
  botSeed: number,
  maxActions = 20000,
): { game: GameState; report: RunReport; events: GameEvent[] } {
  const eng = createEngine(cat);
  const rand = nextFloat(botSeed);
  let game = start;
  let actions = 0;
  let flatlines = 0;
  const log: GameEvent[] = [];
  const step = (a: GameAction) => {
    const r = reduceGame(cat, game, a);
    log.push(...r.events);
    flatlines += r.events.filter((e) => e.type === 'UnitFlatlined').length;
    game = r.state;
    actions++;
    return r;
  };
  while (game.run && game.run.phase.kind !== 'debrief' && actions < maxActions) {
    const run = game.run;
    switch (run.phase.kind) {
      case 'map': {
        const next = reachableNodes(cat, run)[0];
        if (!next) return finish('stalled');
        step({ type: 'enterNode', nodeId: next });
        break;
      }
      case 'setup':
        step({ type: 'setOut' });
        break;
      case 'reward': {
        // Policy: take the first card someone can add; otherwise leave the offer.
        const offer = run.offers[0]!;
        const took = offer.cards.some((cardId) => step({ type: 'takeCard', cardId, mode: 'add' }).events[0]?.type !== 'ActionRejected');
        if (!took) step({ type: 'skipCard' });
        break;
      }
      case 'stub':
        step({ type: 'continue' });
        break;
      case 'event':
        // Policy (plan §3.9): a coin flip on the bot's own RNG.
        step({ type: 'chooseEvent', side: rand() < 0.5 ? 'left' : 'right' });
        break;
      case 'latibulum': {
        // Policy (plan §3.9): Calm when mean Stress of the living is above 40, otherwise Rest.
        const alive = run.party.filter((p) => !p.dead);
        const meanStress = alive.reduce((n, p) => n + p.stress, 0) / Math.max(1, alive.length);
        step({ type: 'latibulum', choice: meanStress > 40 ? 'calm' : 'rest' });
        break;
      }
      case 'combat': {
        const c = run.combat!;
        if (c.result) {
          step({ type: 'collect' });
          break;
        }
        const action = c.active ? BOTS[bot](c, eng, rand) : ({ type: 'advance' } as const);
        const r = step({ type: 'combat', action });
        if (r.events[0]?.type === 'ActionRejected') step({ type: 'combat', action: c.active ? { type: 'endTurn' } : { type: 'advance' } });
        break;
      }
    }
  }
  return finish(game.run?.phase.kind === 'debrief' ? game.run.phase.outcome : 'stalled');

  function finish(outcome: RunReport['outcome']) {
    const run = game.run;
    return {
      game,
      events: log,
      report: {
        outcome,
        nodes: run?.visited ?? [],
        flatlines,
        deaths: run?.party.filter((p) => p.dead).length ?? 0,
        actions,
      },
    };
  }
}
