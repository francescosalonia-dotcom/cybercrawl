/**
 * Which sounds answer which cue (Phase 5, E2). Pure: the balance of the fight is this table, the
 * files are in public/assets/audio, the playing is in play.ts.
 */
import type { Cue } from '../fx/cues';
import type { BossId, Family } from '../fx/styles';

export interface Voice {
  key: string;
  /** Linear gain on top of the file's own level. */
  gain: number;
  /** Seconds after the cue. */
  delay?: number;
  /** Playback speed: below 1 = bigger and slower. */
  rate?: number;
}

/** The rest help whoever has them (and a Stance carries no status name). */
const BAD_STATUS: ReadonlySet<string> = new Set(['bleed', 'corrupt', 'weak', 'exposed', 'challenged']);
const FAMILIES: readonly Family[] = ['blade', 'net', 'med', 'crowd', 'forge', 'shadow', 'blunt', 'shot', 'plain'];

const BOSS_IDS: readonly BossId[] = ['brutus', 'lucan', 'ahala', 'galerian', 'vettius'];

const ONE: Partial<Record<Cue['kind'], Voice>> = {
  drip: { key: 'drip', gain: 0.9 },
  heal: { key: 'heal', gain: 1 },
  block: { key: 'block.gain', gain: 0.8 },
  calm: { key: 'calm', gain: 0.9 },
  delay: { key: 'delay', gain: 0.85 },
  accelerate: { key: 'accelerate', gain: 0.8 },
  interrupt: { key: 'interrupt', gain: 1 },
  resist: { key: 'resist', gain: 0.9 },
  sync: { key: 'sync', gain: 0.9 },
  combo: { key: 'combo', gain: 0.95 },
  flatline: { key: 'flatline', gain: 1 },
  toll: { key: 'toll', gain: 0.8 },
  stabilize: { key: 'stabilize', gain: 1 },
  death: { key: 'death', gain: 1 },
  kill: { key: 'kill', gain: 1 },
  furor: { key: 'furor', gain: 1 },
  virtue: { key: 'virtue', gain: 0.9 },
  affliction: { key: 'affliction', gain: 0.9 },
  program: { key: 'program', gain: 0.9 },
  'program-end': { key: 'program-end', gain: 0.7 },
  glitch: { key: 'glitch', gain: 0.8 },
  summon: { key: 'summon', gain: 0.9 },
  deploy: { key: 'deploy', gain: 0.9 },
  destroy: { key: 'destroy', gain: 1 },
  loot: { key: 'loot', gain: 0.9 },
  item: { key: 'item', gain: 0.9 },
  alarm: { key: 'alarm', gain: 0.9 },
  turn: { key: 'turn', gain: 0.9 },
  draw: { key: 'draw', gain: 0.9 },
  shuffle: { key: 'shuffle', gain: 0.9 },
  victory: { key: 'victory', gain: 1 },
  defeat: { key: 'defeat', gain: 1 },
};

const sign = (cue: Cue, gain: number, more: Partial<Voice> = {}): Voice[] => (cue.boss ? [{ key: `sign.${cue.boss}`, gain, ...more }] : []);

export function voicesFor(cue: Cue): Voice[] {
  const power = cue.power ?? 0.5;
  const family = cue.family ?? 'plain';
  switch (cue.kind) {
    case 'act':
      return [{ key: `cast.${family}`, gain: cue.heavy ? 1.1 : 0.8, ...(cue.heavy ? { rate: 0.85 } : {}) }, ...sign(cue, 0.9)];
    // Bosses (E6): the long call when he walks in, the short one on the moves that are his alone.
    case 'entrance':
      return cue.boss ? [{ key: `enter.${cue.boss}`, gain: 1 }] : [];
    case 'phase':
      return [{ key: 'phase', gain: 1 }, ...sign(cue, 1, { delay: 0.5, rate: 0.84 })];
    case 'rule':
      return [{ key: 'rule', gain: 1 }, ...sign(cue, 0.7, { delay: 0.12 })];
    case 'hit': {
      // Fully blocked: only the wall answers. Partly: the wall, then the blow behind it.
      const wall: Voice[] = cue.blocked ? [{ key: 'block.hit', gain: 0.7 + power * 0.4 }] : [];
      if (!cue.amount) return wall;
      return [
        ...wall,
        { key: `hit.${family}`, gain: 0.55 + power * 0.5, rate: 1.06 - power * 0.14 },
        power >= 0.65 || cue.heavy ? { key: 'impact.heavy', gain: 0.35 + power * 0.55 } : { key: 'impact.light', gain: 0.6 },
      ];
    }
    case 'stress':
      return [{ key: 'stress', gain: 0.45 + power * 0.6 }];
    case 'status':
      return [{ key: cue.status === 'marked' ? 'marked' : BAD_STATUS.has(cue.status ?? '') ? 'debuff' : 'buff', gain: 0.8 }];
    // The stands: one voice for a small gain, everybody when the arena is hot. `power` is the Clamor reached.
    case 'crowd-up':
      return power >= 0.75 && (cue.amount ?? 2) >= 2 ? [{ key: 'crowd.roar', gain: 0.5 + power * 0.4 }] : [{ key: 'crowd.up', gain: 0.35 + power * 0.8 }];
    // The bell comes closer: louder and a little higher as the ticks run out.
    case 'toll-tick':
      return [{ key: 'toll', gain: 0.3 + power * 0.6, rate: 0.94 + power * 0.14 }];
    case 'crowd-down':
      return [{ key: 'crowd.down', gain: 0.45 + power * 0.5 }];
    default: {
      const v = ONE[cue.kind];
      return v ? [v] : [];
    }
  }
}

export type UiSound = 'select' | 'target' | 'cancel' | 'deny' | 'press';
export const UI_SOUNDS: readonly UiSound[] = ['select', 'target', 'cancel', 'deny', 'press'];

/** Every key the table can ask for (the test checks that each one has a file, and no file is idle). */
export const SOUND_KEYS: ReadonlySet<string> = new Set([
  ...FAMILIES.flatMap((f) => [`cast.${f}`, `hit.${f}`]),
  ...Object.values(ONE).map((v) => v.key),
  ...UI_SOUNDS.map((u) => `ui.${u}`),
  ...BOSS_IDS.flatMap((b) => [`enter.${b}`, `sign.${b}`]),
  'phase',
  'rule',
  'impact.light',
  'impact.heavy',
  'block.hit',
  'stress',
  'marked',
  'buff',
  'debuff',
  'crowd.up',
  'crowd.roar',
  'crowd.down',
]);
