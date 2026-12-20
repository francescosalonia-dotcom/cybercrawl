import { buildCatalog, loadEncounter } from '@aes/content';
import { createEngine, getStatus, peekNext, type CombatState, type GameEvent } from '@aes/engine';

export const catalog = buildCatalog();
export const engine = createEngine(catalog);

/** Scenario aliases (tests/scenarios/opening.json) → engine unit ids. */
export const ALIAS: Record<string, string> = { A: 'augur', G: 'gladiator', M: 'medicus', E1: 'cutter', E2: 'enforcer' };

export function startOpening() {
  return engine.start(loadEncounter('subura-opening', catalog));
}

export function cardInHand(s: CombatState, unitId: string, nameOrDef: string): string {
  const hand = s.units[unitId]?.deck?.hand ?? [];
  const id = hand.find((iid) => {
    const def = catalog.cards[s.cards[iid]?.defId ?? ''];
    return def && (def.name === nameOrDef || def.id === nameOrDef);
  });
  if (!id) throw new Error(`${nameOrDef} not in ${unitId}'s hand: ${hand.map((h) => s.cards[h]?.defId).join(', ')}`);
  return id;
}

export function step(s: CombatState, action: Parameters<typeof engine.reduce>[1]): { state: CombatState; events: GameEvent[] } {
  const r = engine.reduce(s, action);
  const rej = r.events.find((e) => e.type === 'ActionRejected');
  if (rej) throw new Error(`Rejected ${JSON.stringify(action)}: ${String(rej.payload.reason)}`);
  return r;
}

export function play(s: CombatState, unitId: string, card: string, target?: string): CombatState {
  return step(s, { type: 'playCard', cardId: cardInHand(s, unitId, card), ...(target ? { targetId: target } : {}) }).state;
}

/** Read a scenario expectation key such as "E2.marked" or "nextActor". */
export function readKey(s: CombatState, key: string): unknown {
  if (key === 'nextActor') {
    const id = s.active?.unitId ?? peekNext(s)?.unitId;
    return Object.entries(ALIAS).find(([, v]) => v === id)?.[0] ?? id;
  }
  if (key === 'nextTick') return s.active ? s.tick : peekNext(s)?.tick;
  const [alias, field] = key.split('.') as [string, string];
  const u = s.units[ALIAS[alias] ?? alias];
  if (!u) throw new Error(`Unknown unit ${alias}`);
  switch (field) {
    case 'hp':
    case 'nextAt':
    case 'stress':
    case 'block':
      return u[field];
    case 'intent':
      return u.intent ? catalog.intents[u.intent.intentId]?.name : undefined;
    case 'tempoSpentBeforeEnd':
      return s.active?.unitId === u.id ? s.active.tempoSpent : undefined;
    default:
      return getStatus(u, field as never)?.stacks ?? 0;
  }
}
