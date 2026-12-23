/**
 * Lares guidance (plan §3.5): match domain events to authored lines. Pure; never touches game state.
 */
import type { LaresLine, TutorialLesson, TutorialScene } from '@aes/content';
import type { Catalog, CombatState, GameEvent, GameState } from '@aes/engine';

export interface GuideContext {
  /** Node the event happened in (combat events), if any. */
  nodeId?: string;
  seen: ReadonlySet<string>;
}

function fits(line: LaresLine, e: GameEvent, ctx: GuideContext): boolean {
  if (line.on !== e.type) return false;
  if (line.node && line.node !== ctx.nodeId) return false;
  const p = e.payload;
  for (const [k, v] of Object.entries(line.match ?? {})) if (p[k] !== v) return false;
  for (const [k, v] of Object.entries(line.lte ?? {})) if (!(typeof p[k] === 'number' && (p[k] as number) <= v)) return false;
  for (const [k, v] of Object.entries(line.gte ?? {})) if (!(typeof p[k] === 'number' && (p[k] as number) >= v)) return false;
  return true;
}

/** First unseen line that fits any of the events (events in order). */
export function laresFor(lines: readonly LaresLine[], events: readonly GameEvent[], ctx: GuideContext): LaresLine | undefined {
  for (const e of events) {
    const line = lines.find((l) => !ctx.seen.has(l.id) && fits(l, e, ctx));
    if (line) return line;
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* First-run tutorial (DECISIONS C75)                                 */
/* ------------------------------------------------------------------ */

/** What a lesson can ask about the screen the player is looking at. */
export interface SceneContext {
  scene: TutorialScene;
  node?: string;
  /** Map: last node visited, "start" before the first. */
  after?: string;
  first: boolean;
  piloted: boolean;
  active?: string;
  hand: string[];
  flatline: boolean;
  outcome?: string;
  place?: string;
  settled: boolean;
  /** Past the Munus Zero (builds B9): only lessons marked `campaign` are given. */
  campaign?: boolean;
  /** Reward: the offer holds at least one build anchor. */
  anchor?: boolean;
  /** First names of the crew by class, for the `{class}` tokens. */
  names: Record<string, string>;
}

export interface SceneInput {
  game?: GameState;
  /** Live state of the fight on screen (the combat store runs ahead of the saved run). */
  combat?: CombatState;
  finale?: string;
  place?: string;
  cards?: Catalog['cards'];
}

/**
 * The guided part of the game: the Munus Zero until it is completed, the Interlude after it and its
 * closing screen. In the campaign only the two build lessons (B9) can open, on fights and rewards.
 */
export function sceneOf({ game, combat, finale, place, cards }: SceneInput): SceneContext | undefined {
  if (!game || game.domus.cursus.ended || game.domus.cursus.finished) return undefined;
  const run = game.run;
  const names: Record<string, string> = {};
  for (const c of run ? run.party.flatMap((m) => game.domus.roster.find((x) => x.id === m.characterId) ?? []) : game.domus.roster)
    names[c.classId] ??= c.name.split(' ')[0] ?? c.name;
  const base = { first: game.profile.lifetime.munusZeroAttempts === 0, piloted: !!run?.presetKit, hand: [], flatline: false, settled: false, names };
  if (finale === 'munus-zero' && !run) return { ...base, scene: 'finale' };
  const campaign = game.domus.lustrum > 0;
  if (campaign) {
    const ph = run?.phase;
    if (ph?.kind === 'reward') return { ...base, campaign, scene: 'reward', anchor: run!.offers[0]?.bundles.some((b) => b.cards.some((id) => cards?.[id]?.anchor)) ?? false };
    return ph?.kind === 'combat' && combat && !combat.result ? { ...base, campaign, scene: 'combat' } : undefined;
  }
  if (run) {
    const ph = run.phase;
    switch (ph.kind) {
      case 'setup':
        return { ...base, scene: 'kit' };
      case 'map':
        return { ...base, scene: 'map', after: run.position ?? 'start' };
      case 'reward':
        return { ...base, scene: 'reward' };
      case 'latibulum':
        return { ...base, scene: 'refuge' };
      case 'event':
        return { ...base, scene: 'event' };
      case 'debrief':
        return { ...base, scene: 'debrief', outcome: ph.outcome };
      case 'combat': {
        if (!combat || combat.result) return undefined;
        const u = combat.active ? combat.units[combat.active.unitId] : undefined;
        return {
          ...base,
          scene: 'combat',
          node: ph.nodeId,
          ...(u?.side === 'ally' ? { active: u.defId } : {}),
          hand: u?.side === 'ally' ? (u.deck?.hand ?? []).map((id) => combat.cards[id]?.defId ?? '') : [],
          flatline: Object.values(combat.units).some((x) => x.side === 'ally' && !x.dead && !!x.flatline),
        };
      }
      default:
        return undefined;
    }
  }
  const il = game.domus.interlude;
  if (!il) return { ...base, scene: 'domus' };
  // A Domus card pending covers the city.
  if (il.events?.length) return undefined;
  return { ...base, scene: place ? 'place' : 'city', ...(place ? { place } : {}), settled: il.kalends !== 'due' };
}

const KEYS = ['scene', 'node', 'after', 'first', 'piloted', 'active', 'flatline', 'outcome', 'place', 'settled', 'anchor'] as const;

/** Every condition written on the lesson holds (its `on` event aside). */
export function lessonFits(l: TutorialLesson, ctx: SceneContext): boolean {
  return !!l.campaign === !!ctx.campaign && KEYS.every((k) => l[k] === undefined || l[k] === ctx[k]) && (!l.hand || ctx.hand.includes(l.hand));
}

/** First lesson not given yet that fits the screen; `on` lessons also need their event. */
export function nextLesson(lessons: readonly TutorialLesson[], ctx: SceneContext, seen: ReadonlySet<string>, heard: ReadonlySet<string>): TutorialLesson | undefined {
  return lessons.find((l) => !seen.has(l.id) && (!l.on || heard.has(l.on)) && lessonFits(l, ctx));
}

/** `{gladiator}` → the first name of the crew's Gladiator (stand-ins included). */
export function spokenText(text: string, names: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, c: string) => names[c] ?? c);
}
