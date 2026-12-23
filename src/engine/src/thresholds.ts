/**
 * Gauge thresholds (GDD §9.1, §9.4; campaign plan L14). Each extreme of a house gauge is a rule:
 * Devotio, mutiny, Unrest, Breakdown, Ataraxia, Invidia 40/70/100, Dignitas ±60 and wealth.
 * Most bite at the start of an Interlude; the rest are read where they apply (Kalends, contracts,
 * Voice tests, the first Flatline of a munus). Helpers mutate the clone they are given.
 */
import { advanceClock, CLOCK, clockFull, eclipseOn } from './clocks';
import { shiftAlliance } from './alliances';
import { removeImplant } from './chrome';
import type { GameState } from './meta';
import { nextInt } from './rng';
import { RULES } from './rules';
import type { Catalog, Faction, GameEvent } from './types';

export type Threshold = 'devotio' | 'mutiny' | 'unrest' | 'breakdown' | 'ataraxia' | 'invidia40' | 'sabotage' | 'vendetta' | 'tribune' | 'patrician' | 'wealth' | 'uprising' | 'purge' | 'eclipse';

/** The thresholds the house stands on now. */
export function activeThresholds(game: GameState): Threshold[] {
  const g = game.domus.gauges;
  const out: Threshold[] = [];
  if (g.fides > RULES.devotioAbove) out.push('devotio');
  if (g.fides < RULES.mutinyBelow) out.push('mutiny');
  if (g.mens <= 0) out.push('breakdown');
  else if (g.mens < RULES.unrestBelow) out.push('unrest');
  if (g.mens > RULES.ataraxiaAbove) out.push('ataraxia');
  if (g.invidia >= RULES.damnatioInvidia) out.push('vendetta');
  else if (g.invidia >= RULES.sabotageAt) out.push('sabotage');
  else if (g.invidia >= RULES.marketInvidiaAt) out.push('invidia40');
  if (g.dignitas < -RULES.dignitasSide) out.push('tribune');
  if (g.dignitas > RULES.dignitasSide) out.push('patrician');
  if (g.denars > RULES.wealthAbove) out.push('wealth');
  if (clockFull(game, CLOCK.uprising)) out.push('uprising');
  if (game.domus.flags.purge) out.push('purge');
  if (eclipseOn(game)) out.push('eclipse');
  return out;
}

export function hasThreshold(game: GameState, t: Threshold): boolean {
  return activeThresholds(game).includes(t);
}

/** A client's stat for a Domus test: Ataraxia dulls the house's Voice (§9.1). */
export function testStat(game: GameState, stat: string, value: number): number {
  return stat === 'voice' && hasThreshold(game, 'ataraxia') ? Math.max(0, value - RULES.ataraxiaVoice) : value;
}

/** Patrons whose contracts the house cannot take at its Dignitas (§9.1: the other side shuts its doors). */
export function closedPatrons(game: GameState): Faction[] {
  // Honores M6: after a Purge nobody in the Curia or the Collegia hires for one munus.
  if (game.domus.flags.purge) return ['curia', 'collegia'];
  if (hasThreshold(game, 'tribune')) return ['curia'];
  if (hasThreshold(game, 'patrician')) return ['collegia'];
  return [];
}

/** The side that favours the house pays a little more (§9.1). */
export function favouredPatron(game: GameState): Faction | undefined {
  if (hasThreshold(game, 'tribune')) return 'collegia';
  if (hasThreshold(game, 'patrician')) return 'curia';
  return undefined;
}

/**
 * Thresholds at the start of an Interlude, Lustrum I on (the Munus Zero is spared). Runs after the
 * tesserae are rolled and before the Domus cards are drawn, so Crisis cards see the new state.
 */
export function interludeThresholds(cat: Catalog, s: GameState): GameEvent[] {
  const d = s.domus;
  const il = d.interlude;
  if (!il || d.lustrum === 0) return [];
  const out: GameEvent[] = [];
  const active = activeThresholds(s);
  const clients = d.roster.filter((c) => c.status === 'active');
  // Devotio: the Pretz notice a house this loyal.
  if (active.includes('devotio')) {
    d.gauges.invidia = Math.min(100, d.gauges.invidia + RULES.devotioInvidia);
    out.push({ type: 'ThresholdBites', payload: { threshold: 'devotio', invidia: RULES.devotioInvidia } });
  }
  // Fides under 20: a client may walk out.
  if (active.includes('mutiny') && clients.length > 1 && nextInt(d.rng, 100) < RULES.mutinyLeavePct) {
    const ch = clients[nextInt(d.rng, clients.length)]!;
    ch.status = 'gone';
    il.tesserae = il.tesserae.filter((t) => t.ownerId !== ch.id);
    out.push({ type: 'ThresholdBites', payload: { threshold: 'mutiny', characterId: ch.id } });
  }
  // Unrest: one client tessera turns Unstable. Breakdown: all of them, and Stress for everyone.
  const healthy = il.tesserae.filter((t) => t.ownerId !== 'domus' && t.quality === 'healthy');
  if (active.includes('unrest') && healthy.length) {
    const t = healthy[nextInt(d.rng, healthy.length)]!;
    t.quality = 'unstable';
    out.push({ type: 'ThresholdBites', payload: { threshold: 'unrest', tesseraId: t.id } });
  }
  if (active.includes('breakdown')) {
    for (const t of healthy) t.quality = 'unstable';
    for (const c of clients) c.stressCarry = Math.min(RULES.stressMax - 1, c.stressCarry + RULES.breakdownStress);
    out.push({ type: 'ThresholdBites', payload: { threshold: 'breakdown' } });
  }
  // Invidia 70: sabotage. An implant is recalled, or the next Curio is trapped.
  if ((active.includes('sabotage') || active.includes('vendetta')) && nextInt(d.rng, 100) < RULES.sabotagePct) {
    const chromed = clients.filter((c) => c.implants?.length);
    if (chromed.length) {
      const ch = chromed[nextInt(d.rng, chromed.length)]!;
      const f = ch.implants![nextInt(d.rng, ch.implants!.length)]!;
      out.push(...removeImplant(cat, ch, f.id, 'sabotage'));
      out.push({ type: 'ThresholdBites', payload: { threshold: 'sabotage', characterId: ch.id, implantId: f.id } });
    } else {
      d.flags.trappedCurio = true;
      out.push({ type: 'ThresholdBites', payload: { threshold: 'sabotage', curio: true } });
    }
  }
  // §8.4: the Collegia stir while the house leans to the Plebs.
  // Redesign I3: Sextus's Protection holds the street quiet for the rest of the Lustrum.
  if (d.gauges.dignitas < 0 && !d.flags.sextusProtection) {
    out.push(...advanceClock(s, CLOCK.uprising, 1));
    if (clockFull(s, CLOCK.uprising)) d.flags.uprising = true;
  }
  // §8.4 (Honores M11): in Lustrum III the Numinet dims on its own.
  if (d.lustrum === 3) out.push(...advanceClock(s, CLOCK.eclipse, RULES.eclipsePerInterlude));
  // §8.4 (Honores M6): the Praetorian Purge, for a house close to the Legio or too loud.
  const steps = d.lustrum < 2 ? 0 : purgeSteps(s);
  if (steps) {
    out.push(...advanceClock(s, CLOCK.purge, steps));
    const clock = d.clocks.find((c) => c.id === CLOCK.purge);
    if (clock && clockFull(s, CLOCK.purge)) {
      clock.filled = 0;
      d.flags.purge = true;
      out.push({ type: 'ThresholdBites', payload: { threshold: 'purge' } });
      out.push(shiftAlliance(s, 'curia', RULES.purgeAlliance), shiftAlliance(s, 'collegia', RULES.purgeAlliance));
    }
  }
  return out;
}

/** Segments the Purge moves at the next Interlude (0 while nothing feeds it). */
export function purgeSteps(game: GameState): number {
  const d = game.domus;
  const fed = ((d.alliances.legio ?? 0) >= RULES.purgeLegioAt ? 1 : 0) + (d.gauges.invidia >= RULES.purgeInvidiaAt ? 1 : 0);
  return fed && d.flags['comitia2-force'] ? fed + 1 : fed;
}

/** Wealth (§9.1): over 5,000 denars at the Kalends draws Invidia. Reads the state before paying. */
export function wealthAtKalends(before: GameState, s: GameState): GameEvent[] {
  if (before.domus.lustrum === 0 || before.domus.gauges.denars <= RULES.wealthAbove) return [];
  s.domus.gauges.invidia = Math.min(100, s.domus.gauges.invidia + RULES.wealthInvidia);
  return [{ type: 'ThresholdBites', payload: { threshold: 'wealth', invidia: RULES.wealthInvidia } }];
}
