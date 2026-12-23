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

/** The 60 cards added for the builds (docs/BUILDS-PLAN.md §3). */
export const BUILD_CARDS = [
  'gladiator.hold-the-sand', 'gladiator.scutum-slam', 'gladiator.last-wall', 'gladiator.tight-mesh', 'gladiator.drag-under', 'gladiator.haul-in', 'gladiator.second-blade', 'gladiator.twin-cuts', 'gladiator.red-mist', 'gladiator.net-and-shield', 'gladiator.open-guard',
  'augur.black-liver', 'augur.entrails', 'augur.spread-the-rot', 'augur.read-the-end', 'augur.open-templum', 'augur.numen-choir', 'augur.storm-reading', 'augur.overvolt', 'augur.rot-ward', 'augur.relay', 'augur.arc-infection',
  'medicus.open-theatre', 'medicus.clamp-and-go', 'medicus.septic-edge', 'medicus.hemlock-drip', 'medicus.open-vein', 'medicus.full-dose', 'medicus.house-blend', 'medicus.warm-up', 'medicus.leech-line', 'medicus.nightshade-rush', 'medicus.smelling-salts',
  'mimus.cold-open', 'mimus.crowd-surf', 'mimus.held-note', 'mimus.hum', 'mimus.requiem', 'mimus.call-and-response', 'mimus.the-whole-city', 'mimus.power-ballad', 'mimus.protest-song',
  'faber.assembly-line', 'faber.strip-for-parts', 'faber.last-order', 'faber.range-table', 'faber.fire-order', 'faber.open-workshop', 'faber.keen-edge', 'faber.crew-the-gun', 'faber.shared-optics',
  'speculator.long-road', 'speculator.from-the-dark', 'speculator.paper-trail', 'speculator.open-file', 'speculator.name-the-target', 'speculator.running-tab', 'speculator.hired-knife', 'speculator.cut-the-lights', 'speculator.sell-the-file',
];
