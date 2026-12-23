/**
 * What the Lares can light up (tutorial.json `target`): one CSS selector per component. Every match is
 * included in the highlight. Positions are measured on screen, so moving a component needs no change here.
 */
export const GUIDE_TARGETS: Record<string, string> = {
  // Domus
  roster: '.roster .client',
  ledger: '.ledger table, .ledger__next',
  gauges: '.domus__head .gauges',
  domusStart: '.domus__foot > .aes-action',
  // Kit
  kitDecks: '.kit__member',
  kitCost: '.kit__member:first-child .decklist__cost',
  kitPreset: '.kit__preset',
  kitCollection: '.kit__collection',
  headAction: '.kit__head .aes-action',
  // Map
  mapNodes: '.map__nodes .node button',
  mapReachable: '.node--reachable button',
  mapTarget: '.node--target button',
  mapLoot: '.gauge--loot',
  mapAlert: '.gauge--alert',
  party: '.party',
  // Combat
  timeline: '.timeline__list',
  timelineCue: '.tl__combo',
  timelineToll: '.tl--toll',
  clamor: '.timeline__clamor',
  intent: '.intent',
  tempo: '[data-guide="tempo"], .active__pips',
  stress: '[data-guide="stress"]',
  numen: '[data-guide="program"]',
  returnTick: '.active__return',
  hand: '.hand .card',
  cardSelected: '.slot--selected',
  confirm: '.confirm',
  confirmPlay: '.confirm__play',
  squad: '.squad',
  allies: '.unit--ally .plate',
  enemies: '.unit--enemy:not(.unit--dead), .unit--enemy .intent',
  toll: '.plate__toll',
  stabilize: '.reactions, .hand [data-card="medicus.stabilize"]',
  // Reward
  rewardCards: '.reward__pick',
  rewardAnchors: '.reward__pick--anchor',
  rewardPicked: '.reward__pick--on',
  rewardDeck: '.reward__deck',
  rewardLeave: '.reward .map__head .link',
  // Refuge
  refugeOptions: '.refuge__opt',
  refugeRest: '.refuge__opt--rest',
  refugeCalm: '.refuge__opt--calm',
  refugeExtract: '.refuge__opt--extract',
  // Event
  eventCard: '.ev__card',
  eventChoices: '.ev__choices',
  eventGauges: '.ev__gauge',
  // Debrief
  debriefTake: '.debrief__take',
  debriefPrototypes: '.debrief__take > div:last-child',
  // Interlude
  tesserae: '.il__dice',
  tesseraPicked: '.die[aria-pressed="true"]',
  nudge: '.il__nudge',
  pins: '.pin__ring',
  pinFabrica: '.pin[aria-label^="Enter Fabrica"]',
  clocks: '.city__clocks',
  kalends: '.il__kalends',
  interludeEnd: '.il__end',
  actionCard: '.act--card:first-of-type',
  actionBands: '.act--card:first-of-type .act__bands',
  actionGo: '.act--card:first-of-type .act__go',
  prototypes: '.il__protos',
  placeLedger: '.il__ledger',
};

/** Selector of a target key; `card:<id>` and `unit:<id>` name one card in hand or one unit on the field. */
export function guideSelector(target: string): string | undefined {
  const [kind, id] = target.split(':');
  if (kind === 'card' && id) return `.hand [data-card="${id}"]`;
  if (kind === 'unit' && id) return `[data-unit="${id}"], [data-unit="${id}"] .intent`;
  return GUIDE_TARGETS[target];
}
