/**
 * Vigiles Alert (GDD §7.4, campaign plan slice L4): thresholds and what they do to a run.
 * Pure helpers over RunState; run.ts calls them when a node is entered, a fight is collected or the
 * crew tries to extract.
 */
import type { GameState, MunusDef, NodeDef, RunState } from './meta';
import { nextInt } from './rng';
import { RULES } from './rules';
import type { Catalog, EncounterDef, Id } from './types';

export const ALERT = { reinforce: 30, patrol: 60, cohorts: 90, lockdown: 100 } as const;

export type AlertTier = 0 | 30 | 60 | 90 | 100;

export function alertTier(alert: number): AlertTier {
  return alert >= ALERT.lockdown ? 100 : alert >= ALERT.cohorts ? 90 : alert >= ALERT.patrol ? 60 : alert >= ALERT.reinforce ? 30 : 0;
}

/** §7.4: at 100 the crew goes straight to the Target and cannot extract. */
export function lockdown(run: Pick<RunState, 'alert'>): boolean {
  return run.alert >= ALERT.lockdown;
}

/** §7.4: loot +10% for every 20 points of Alert ("the risk pays"). */
export function alertLootMult(alert: number): number {
  return 1 + RULES.alertLootStep * Math.floor(Math.max(0, alert) / 20);
}

/** §9.4: the house's Invidia sets the Alert a munus starts with (Lustrum I on; never in the Munus Zero). */
export function startingAlert(game: GameState, m: MunusDef): number {
  if (m.kind === 'tutorial' || game.domus.lustrum < 1) return 0;
  return Math.min(ALERT.lockdown - 1, Math.floor(game.domus.gauges.invidia / RULES.alertInvidiaDivisor));
}

/**
 * §7.4 at 60: patrols. A normal fight entered at Alert 60+ becomes an elite fight from the act's pool
 * with this chance (rolled on the node seed, so a reload gives the same answer). Generated maps only.
 */
export function patrolEncounter(m: MunusDef, node: NodeDef, alert: number): Id | undefined {
  if (node.type !== 'combat' || alert < ALERT.patrol || !m.generate) return undefined;
  // The act's elites; an act without any (act I) borrows the next act's patrol.
  const pools = [...m.generate.pools].sort((a, b) => Math.abs(a.act - node.act) - Math.abs(b.act - node.act) || a.act - b.act);
  const elites = pools.find((p) => p.elites.length)?.elites ?? [];
  if (!elites.length) return undefined;
  const rng = { seed: (node.seed ^ 0x9a7201) >>> 0, cursor: 0 };
  if (nextInt(rng, 100) >= RULES.alertPatrolPct) return undefined;
  return elites[nextInt(rng, elites.length)];
}

/**
 * §7.4 at 30: a reinforcement in normal fights, a copy of one of the encounter's enemies arriving a
 * little later. An encounter already at four enemies (the most the line holds) acts one tick sooner instead.
 */
export function reinforce(cat: Catalog, enc: EncounterDef, seed: number): EncounterDef {
  if (enc.enemies.length >= RULES.maxEnemies)
    return { ...enc, enemies: enc.enemies.map((e) => ({ ...e, nextAt: Math.max(0, e.nextAt - 1) })) };
  const pool = enc.enemies.filter((e) => !cat.enemies[e.enemyId]?.elite);
  if (!pool.length) return enc;
  const src = pool[nextInt({ seed: (seed ^ 0x2e1f) >>> 0, cursor: 0 }, pool.length)]!;
  const { firstTarget: _f, ...copy } = src;
  return {
    ...enc,
    enemies: [
      ...enc.enemies,
      {
        ...copy,
        unitId: `${src.unitId}-reinf`,
        slot: Math.max(...enc.enemies.map((e) => e.slot)) + 1,
        nextAt: Math.max(...enc.enemies.map((e) => e.nextAt)) + RULES.alertReinforceDelay,
      },
    ],
  };
}
