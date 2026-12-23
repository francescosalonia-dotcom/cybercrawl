/** Adapter: event card → view model with effects as arrows (GDD §9.3: direction and size, never numbers). Pure. */
import type { Catalog, EventEffect, GameState, Gauges } from '@aes/engine';

export interface ArrowVM {
  /** What moves (e.g. "Fides", "Denars", "Stress"). */
  label: string;
  dir: 'up' | 'down';
  /** 1–3 marks: |Δ| < 5, < 10, ≥ 10 (denars: < 100, < 500, ≥ 500). */
  size: 1 | 2 | 3;
  /** True when the move is good for the house (colour cue). */
  good: boolean;
}

export interface EventChoiceVM {
  side: 'left' | 'right';
  label: string;
  arrows: ArrowVM[];
  /** Effects with no gauge to point at (story flags): shown as a hint, not a value. */
  hidden: boolean;
}

export interface EventVM {
  speaker: string;
  speakerName: string;
  speakerRole?: string;
  portraitKey: string;
  text: string;
  choices: [EventChoiceVM, EventChoiceVM];
  gauges: Array<{ key: keyof Gauges; label: string; value: number }>;
  /** Campaign L10: a Domus card at the Interlude (answered with chooseDomusEvent), with how many more wait. */
  domus?: { more: number };
}

export const GAUGE_LABEL: Record<keyof Gauges, string> = {
  denars: 'Denars',
  fides: 'Fides',
  mens: 'Mens',
  dignitas: 'Dignitas',
  invidia: 'Invidia',
};

/** Higher is better for every gauge except Invidia (§9.1). */
const HIGH_IS_GOOD: Record<string, boolean> = {
  denars: true,
  fides: true,
  mens: true,
  dignitas: true,
  invidia: false,
  stress: false,
  hp: true,
  alert: false,
  debt: false,
  alliance: true,
  threat: false,
  story: true,
  item: true,
  client: true,
  scar: false,
};

export function arrowSize(delta: number, scale: 'gauge' | 'denars' = 'gauge'): 1 | 2 | 3 {
  const a = Math.abs(delta);
  const [s, m] = scale === 'denars' ? [100, 500] : [5, 10];
  return a < s ? 1 : a < m ? 2 : 3;
}

export function arrowsFor(effects: readonly EventEffect[]): ArrowVM[] {
  const out: ArrowVM[] = [];
  const push = (label: string, key: string, delta: number, scale: 'gauge' | 'denars' = 'gauge') => {
    if (delta === 0) return;
    const up = delta > 0;
    out.push({ label, dir: up ? 'up' : 'down', size: arrowSize(delta, scale), good: up === HIGH_IS_GOOD[key] });
  };
  for (const e of effects) {
    if (e.op === 'gauge') push(GAUGE_LABEL[e.gauge], e.gauge, e.delta, e.gauge === 'denars' ? 'denars' : 'gauge');
    else if (e.op === 'denars') push('Denars', 'denars', e.amount, 'denars');
    else if (e.op === 'stress') push(e.target === 'party' ? 'Crew Stress' : 'Stress', 'stress', e.amount);
    else if (e.op === 'hp') push(e.target === 'party' ? 'Crew HP' : 'HP', 'hp', e.amount);
    else if (e.op === 'alert') push('Alert', 'alert', e.delta);
    else if (e.op === 'debt') push('Debt', 'debt', e.delta, 'denars');
    else if (e.op === 'alliance') push(`${e.faction[0]!.toUpperCase()}${e.faction.slice(1)}`, 'alliance', e.delta);
    else if (e.op === 'clock') push(CLOCK_LABEL[e.clock] ?? 'A clock', e.clock === 'fathers-ledger' ? 'story' : 'threat', e.delta * 5);
    else if (e.op === 'item') push('An item', 'item', 1);
    else if (e.op === 'recruit') push('A new client', 'client', 1);
    else if (e.op === 'scar') push('A Scar', 'scar', 1);
  }
  return out;
}

const CLOCK_LABEL: Record<string, string> = {
  'exactores-arrive': 'Exactores',
  'collegia-uprising': 'Uprising',
  'fathers-ledger': "Father's Ledger",
  'praetorian-purge': 'Purge',
  'numinet-eclipse': 'Eclipse',
};

export function buildEvent(cat: Catalog, g: GameState): EventVM | undefined {
  const run = g.run;
  const pending = g.domus.interlude?.events;
  const eventId = run?.phase.kind === 'event' ? run.phase.eventId : !run && pending?.length ? pending[0] : undefined;
  const def = eventId ? cat.events[eventId] : undefined;
  if (!def) return undefined;
  const choice = (side: 'left' | 'right'): EventChoiceVM => ({
    side,
    label: def[side].label,
    arrows: arrowsFor(def[side].effects),
    hidden: def[side].effects.some((e) => e.op === 'flag' || e.op === 'trait'),
  });
  return {
    speaker: def.speaker,
    speakerName: def.speakerName,
    ...(def.speakerRole ? { speakerRole: def.speakerRole } : {}),
    portraitKey: `portrait.${def.speaker}`,
    text: def.text,
    choices: [choice('left'), choice('right')],
    gauges: (Object.keys(GAUGE_LABEL) as Array<keyof Gauges>).map((key) => ({ key, label: GAUGE_LABEL[key], value: g.domus.gauges[key] })),
    ...(!run && pending?.length ? { domus: { more: pending.length - 1 } } : {}),
  };
}
