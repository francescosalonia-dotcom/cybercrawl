/**
 * Rule constants. Values come from GDD v0.1 §5 unless marked PROVISIONAL,
 * in which case the GDD is silent and the value is an assumption logged in
 * docs/DECISIONS.md. Tune here, never inline in the reducer.
 */
import type { ClassId } from './types';
export const RULES = {
  /** §5.2 base Tempo budget per turn. */
  baseTempo: 6,
  /** §5.2 nextAt = tick + returnBase + tempoSpent. */
  returnBase: 3,
  /** §5.2 cards drawn at the start of a turn. */
  handSize: 4,
  /** §5.3 Delay diminishing return window (ticks since previous Delay). */
  delayDiminishWindow: 8,
  /** §5.4 Marked bonus per hit. */
  markedBonus: 4,
  /** §5.4 Weak / Exposed multipliers. */
  weakMultiplier: 0.75,
  exposedMultiplier: 1.25,
  /** Pharmakon Overdose (§11.3). */
  empoweredMultiplier: 1.5,
  /** §5.3 Reaction: next budget is reduced but never below this. */
  reactionMinBudget: 2,
  /** §5.6 */
  stressMax: 100,
  resolveBase: 60,
  resolvePerLoad: 3,
  resolvePerLevel: 2,
  resolveMin: 20,
  resolveStep: 20,
  steadyRelief: 10,
  furorTurns: 3,
  furorStressAfter: 60,
  furorDamageMultiplier: 1.5,
  furorFriendlyFireChance: 0.2,
  /** PROVISIONAL (A11, Francesco 2026-12-20): every Program install adds this Strain on top of the printed one (§6.2). */
  programInstallStrain: 2,
  /** §5.7 */
  tollBase: 8,
  flatlineAllyStress: 20,
  reviveStress: 15,
  /** PROVISIONAL: a revived unit re-enters the timeline at tick + returnBase. */
  reviveReturn: 3,
  /** §5.6 virtues / afflictions */
  focusedBonus: 2,
  ironBlock: 8,
  inspiringRelief: 10,
  abusiveStress: 5,
  recklessSelfDamage: 2,
  /** PROVISIONAL forecast: future ally turns assumed to spend this much Tempo. */
  forecastAllySpend: 3,
  /** §7.4 Vigiles Alert gained by the run for every combat. */
  runAlertPerCombat: 3,
  /** Run deck limits (GDD §6.4, plan D2). */
  deckMin: 8,
  deckMax: 20,
  maxCopies: 2,
  /** PROVISIONAL (D2): advanced cards allowed in the base kit at run start. */
  maxKitSwaps: 4,
  /** Honores M3 (GDD §6.3): each of these levels opens one more loadout slot, on top of the 8 base cards. */
  loadoutSlotLevels: [3, 5],
  /** Latibulum (plan §2, S4). Rest: heal this share of max HP (rounded down). PROVISIONAL. */
  latibulumRestPct: 0.25,
  /** L17: Rest on a contract's generated map (three acts, ~13 nodes) heals more than in the Munus Zero. PROVISIONAL. */
  latibulumRestPctContract: 0.4,
  /** Latibulum Calm: Stress removed from each living client, and Vigiles Alert lowered. PROVISIONAL. */
  latibulumCalmStress: 25,
  latibulumCalmAlert: 20,
  /** §7.4 Vigiles Alert (campaign L4). PROVISIONAL. Loot +10% per 20 points; patrols at 60 turn this
   *  share of normal fights into elite fights with +20% loot; a reinforcement arrives this many ticks
   *  after the last enemy; starting Alert = Invidia / divisor (§9.4). */
  alertLootStep: 0.1,
  alertPatrolPct: 35,
  alertPatrolLoot: 1.2,
  alertReinforceDelay: 2,
  alertInvidiaDivisor: 5,
  maxEnemies: 4,
  /** §7.6 Prototype rarity common/uncommon/rare by Alert tier (campaign L5). PROVISIONAL above 0. */
  rarityByAlert: { 0: [60, 32, 8], 30: [55, 35, 10], 60: [50, 36, 14], 90: [40, 38, 22], 100: [40, 38, 22] } as Record<0 | 30 | 60 | 90 | 100, [number, number, number]>,
  /** Cards in one client's bundle, and in a Black Market draw (§7.6, C90). */
  offerSize: 3,
  /** §7.5 backpack (campaign L6). Drops are PROVISIONAL: consumable chance after a normal / big
   *  (elite, patrol, Target) fight, shard chance, and the share of shards that are Dataurum. */
  /** §7.4: a failed Curio raises the Alert (campaign L7). */
  curioFailAlert: 10,
  /** Black Market (campaign L8, PROVISIONAL): prices in run denars; +10% with Invidia >= 40 (§7.7). */
  marketCardPrice: { common: 60, uncommon: 100, rare: 160, engram: 300 },
  marketItemPrice: 40,
  marketComponents: 5,
  marketComponentsPrice: 30,
  marketCards: 3,
  marketItems: 2,
  marketInvidiaAt: 40,
  marketInvidiaMult: 1.1,
  /** Ferrer (campaign L8, PROVISIONAL): one paid service per client per visit. Implants arrive with L12. */
  ferrerPatchPct: 0.35,
  ferrerPatchPrice: 50,
  ferrerCalmStress: 20,
  ferrerCalmPrice: 40,
  /** Interlude (campaign L10, §8.1, §9.3, PROVISIONAL): burning a tessera by one; Domus event cards. */
  burnDenars: 50,
  burnMens: 5,
  domusEventSecondPct: 50,
  domusEventMensBelow: 40,
  /** Campaign L11 (§6.4, §6.9): roster size, recruit prices and trait numbers. PROVISIONAL. */
  rosterMax: 5,
  recruitNexus: [300, 600] as const,
  recruitAuctoratus: [900, 1500] as const,
  recruitVet: 700,
  /** Honores M8: recruits come at the level of the Lustrum; each level above 1 adds this much to the price. PROVISIONAL. */
  recruitPerLevel: 100,
  recruitPriceStep: 50,
  auctoratusUpkeep: 60,
  auctoratusLeaveFides: 30,
  vetCorneliaMin: 3,
  vetInvidia: 4,
  vetLevels: [2, 3] as const,
  nexusGoodTraitPct: 40,
  auctoratusBadTraitPct: 50,
  traitColdStressCut: 0.1,
  traitGamblerLoss: 50,
  traitDebtorInterest: 20,
  traitDebtorFides: 10,
  traitSnitchPct: 10,
  traitSnitchInvidia: 3,
  /** Campaign L12 (§6.5–6.6): Aurum upkeep per implant at the Kalends; the fourth Scar breaks a client. PROVISIONAL. */
  aurumUpkeep: 40,
  /** Campaign L13 (§6.7, §8.6): Memoria per munus and per fallen level, mourning, Imago numbers. PROVISIONAL. */
  memoriaSuccess: 2,
  memoriaBoss: 3,
  memoriaExtracted: 1,
  memoriaFailed: 1,
  mourningFides: -8,
  quaestorRateCut: 0.0025,
  spyRevealsPerAct: 1,
  legateTempo: 1,
  gladiatorToll: 3,
  vestalStress: 10,
  poetMult: 1.5,
  devoutLarariumStress: 10,
  /** C100: the masks of the fallen houses (Aedile, Censor, Centurion, Tribune, Matron, Choragus, Pontifex, Primipilus). PROVISIONAL. */
  aedileFeePct: 0.1,
  censorXpPct: 0.25,
  centurionHp: 6,
  tribuneBlock: 5,
  matronHealPct: 0.08,
  /** Full build: the anchor plus this many more cards of its build in the deck. Choragus, Primipilus and Pontifex ask for it. */
  fullBuildCards: 3,
  choragusDamage: 5,
  pontifexBlock: 5,
  primipilusDamage: 3,
  echoGlitchPct: 25,
  scarsToBreak: 4,
  /** Sim only (L17): under contract, the run bot Extracts at a refuge when the party's HP (dead count as 0) is below this share of max HP. */
  botExtractHpShare: 0.3,
  /** Sim only: denars a bot keeps aside after the Kalends before hiring. */
  botRecruitReserve: 300,
  /** Sim only (C76): Imagines the Interlude bot saves up for, in this order. */
  botImagines: ['physician', 'legate', 'gladiator', 'quaestor', 'vestal', 'gambler', 'spy', 'poet', 'choragus', 'centurion', 'primipilus', 'tribune', 'matron', 'pontifex', 'censor', 'aedile'],
  backpackSlots: 12,
  componentsPerSlot: 10,
  dropConsumable: 20,
  dropConsumableBig: 50,
  dropShard: 12,
  dropDataurum: 20,
  /** §8.1 client tesserae per Interlude (plus the house's own). */
  maxClientTesserae: 5,
  /** §6.3 cumulative XP for levels 1–6. */
  levelXp: [0, 100, 260, 480, 760, 1100],
  /** §6.6 Scar effects in play (S6). Cold Lungs: max HP lost. Night Terrors: Stress at munus start. */
  scarColdLungsMaxHp: 6,
  scarNightTerrorsStress: 10,
  /** §5.1 timeline length shown to the player. */
  timelineLength: 10,
  /** Munus Zero (plan §2.1, D4): debt for a client the Publican sends on credit, to the Collegia at 2%. PROVISIONAL. */
  standInDebt: 1500,
  standInRate: 0.02,
  /** §6.8 Starter Trio (campaign plan L3): debt per client the Publican sends when the roster is empty. PROVISIONAL. */
  starterTrioDebt: 1500,
  /** Honores M3 (H6): replacements arrive at the Lustrum's level and cost this much more per level above 1. PROVISIONAL. */
  starterTrioDebtPerLevel: 500,
  /** Honores M0 (Cursus D13): enemy HP and damage per Lustrum above the one a contract is tuned for. PROVISIONAL. */
  enemyScalePerLustrum: 0.06,
  /** Honores M8, M12: enemy HP and damage of the contracts of a tier, for the crews that really get there; retuned with the builds (C93) and for the whole campaign (C100). PROVISIONAL. */
  enemyScaleByTier: { 1: 0.95, 2: 1.06, 3: 1 } as Record<number, number>,
  /** Honores M9: a Shade plays a client's card with this much more damage; a card with no blow in it deals the touch. PROVISIONAL. */
  shadeDamage: 1.6,
  shadeTouch: 9,
  /** Honores M15 (PROVISIONAL): how many of the dead the Numen speaks with, and how many voices it always has. */
  voicesMax: 6,
  voicesMin: 3,
  /** Munera in a Lustrum (GDD §4); the last one is its Target. */
  muneraPerLustrum: 4,
  /** Honores M1: standing with the patron of a contract won, its rival's answer, and a job left half done. PROVISIONAL. */
  allianceContract: 8,
  allianceRival: -3,
  allianceExtract: -4,
  /** Honores M1 (H4): principal bought back in one payment at the Tablinum. */
  payPrincipalStep: 500,
  /** Bot policy: denars it keeps before buying principal back. */
  botPrincipalReserve: 1200,
  /** GDD §11 Damnatio Memoriae: Kalends missed in a row (two since C76, the GDD said three); Vendetta = Invidia at this value with Fides under the next. */
  damnatioMissed: 2,
  /** C76: each fallen house opens the next one's debt this much lower, up to `rebuildDebtCutMax` falls. PROVISIONAL. */
  rebuildDebtCut: 0.1,
  rebuildDebtCutMax: 3,
  damnatioInvidia: 100,
  damnatioFides: 40,
  /** §7.2 node weights for generated maps (Latibulum = the 5% random refuge; act refuges are fixed). */
  mapWeights: { combat: 45, elite: 10, event: 15, curio: 10, market: 8, ferrer: 7, latibulum: 5 },
  /** §7.9 Extract from a contract: share of the fee paid, Dignitas lost, Invidia gained. */
  extractFeePct: 0.4,
  extractDignitas: -6,
  extractInvidia: 4,
  /** §4 contracts on the Tablinum board per munus (Cursus D10). */
  contractsOffered: 3,
  /** §9.1 gauge thresholds (campaign L14). PROVISIONAL. */
  devotioAbove: 85,
  devotioInvidia: 3,
  devotioReviveHp: 25,
  mutinyBelow: 20,
  mutinyLeavePct: 25,
  unrestBelow: 20,
  breakdownStress: 10,
  ataraxiaAbove: 85,
  ataraxiaVoice: 1,
  sabotageAt: 70,
  sabotagePct: 50,
  dignitasSide: 60,
  favourFeePct: 0.1,
  wealthAbove: 5000,
  wealthInvidia: 2,
  /** Hooked (Blow off steam in the Subura): Stress at the start of each munus. */
  hookedStress: 10,
  /** Read the Forumnet: one more contract on the next board. */
  forumnetExtra: 1,
  /** Clamor (D7, campaign L15). PROVISIONAL. */
  clamorMax: 20,
  clamorSync: 2,
  clamorInterrupt: 2,
  clamorDelay: 1,
  clamorKill: 1,
  clamorFuror: -3,
  clamorShowman: 1,
  /** Spectacle munera: +5% of the fee per point of mean Clamor above 8. */
  spectacleClamorFrom: 8,
  spectacleClamorPct: 0.05,
  /** Sell footage at the Forum: denars per point of the last munus's mean Clamor (on a sale). */
  footagePerClamor: 15,
  /** Brutus Kael's crowd vote (GDD §11.4, D7): threshold, Thumbs Down delay, Thumbs Up heal. Summons act this many ticks later. PROVISIONAL. */
  crowdThreshold: 10,
  /** Honores M4: extra damage a duellist deals to the client it challenged. PROVISIONAL. */
  duelBonus: 5,
  crowdDelay: 5,
  crowdHeal: 20,
  summonDelay: 2,
  /** Campaign L19: constructs on the field at once, and the first slot they take after the crew. PROVISIONAL. */
  maxConstructs: 2,
  constructSlotFrom: 4,
  /** Campaign L18 (D6): a class unlocked by the first munus of a kind won (its ClassDef.unlockFlag). */
  classUnlocks: [
    { classId: 'mimus', flag: 'classMimus', munusKind: 'spectacle' },
    // L20 (D6): the Speculator comes out of the first Ostia contract won; M5: from the Hills too, once Ostia is off the board.
    { classId: 'speculator', flag: 'classSpeculator', districts: ['ostia', 'colli'] },
  ] as Array<{ classId: ClassId; flag: string; munusKind?: string; districts?: string[] }>,
  /** Comitia I (GDD §9.2): the patron who buys the debt charges this rate, and the alliance it brings. */
  comitiaRate: 0.015,
  comitiaAlliance: 20,
  /** PROVISIONAL (Interlude I3): extra Components per Upgrade once Gallus has gone blind. */
  gallusBlindComponents: 1,
  /** PROVISIONAL (Honores M6): Components saved on every Upgrade once Gallus has taught the hands. */
  handsTaughtComponents: 1,
  /** PROVISIONAL (Honores M6): how much weaker the next munus's enemies are with the sluices open. */
  floodedEnemies: 0.15,
  /** §8.4 Praetorian Purge (Honores M6, PROVISIONAL): from Lustrum II it moves one segment per Interlude for each of
      Legio standing and Invidia at these marks, one more after a Praetorship by force; full, both sides of the forum pay. */
  purgeLegioAt: 30,
  purgeInvidiaAt: 60,
  purgeAlliance: -15,
  /** §8.4 Numinet Eclipse (Honores M11, PROVISIONAL): segments per Data Run completed, extra after a Praetorship by faith,
      per Interlude of Lustrum III; full, programs give +2 Strain (rules.json) and digital Curio tests lose this much. */
  eclipsePerDataRun: 2,
  eclipseFaith: 1,
  eclipsePerInterlude: 1,
  eclipseCurio: 2,
  /** Raise the Dead (H11): what the Catacombs ask for a fallen client, once per client. */
  raiseDebt: 1000,
  raiseMens: 10,
  /** PROVISIONAL (Interlude I3): extra alliance at Comitia I for the patron whose Opus the house finished. */
  comitiaOpusAlliance: 10,
  /** Redesign I4: tesserae the Interlude bot puts into the Opera each night (sim only). PROVISIONAL */
  botOperaPerInterlude: 2,
  /** Redesign I4: lowest tessera + stat the bot puts into an Opus (4 = costly success, still +1). PROVISIONAL */
  botOpusMinTotal: 4,
  /** Sync memory, longer than any Sync window in the catalogue. */
  recentPlaysWindow: 12,
} as const;

export type Rules = typeof RULES;
