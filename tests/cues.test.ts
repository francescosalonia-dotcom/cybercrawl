import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEncounter } from '@aes/content';
import type { CombatState } from '@aes/engine';
import { BOTS } from '@aes/sim';
import { describe, expect, it } from 'vitest';
import { SOUND_KEYS, voicesFor } from '../src/app/src/audio/sounds';
import { buildCues, CUE_CAP, CUE_CAP_MOMENT, CUE_CAP_REDUCED, CUED_EVENTS, SILENT_EVENTS, type Cue, type CueSheet } from '../src/app/src/fx/cues';
import { FRAME_MS, marksFor, type Anchor } from '../src/app/src/fx/ink';
import { ENEMY_FAMILY } from '../src/app/src/fx/styles';
import { DEFAULT_SETTINGS, readSettings } from '../src/app/src/game/settings';
import { catalog, engine } from './support';

type Key = Parameters<typeof loadEncounter>[0] | 'ludus-brutus';
/** A whole fight, one cue sheet per engine step. */
function fight(key: Key, seed: number, reduced = false) {
  const steps: Array<{ before: CombatState; after: CombatState; sheet: CueSheet }> = [];
  let s = engine.start({ ...(key === 'ludus-brutus' ? catalog.encounters[key]! : loadEncounter(key, catalog)), seed }).state;
  let n = seed;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400 && !s.result; i++) {
    let r = engine.reduce(s, s.active ? BOTS.greedy(s, engine, rand) : { type: 'advance' });
    if (r.events[0]?.type === 'ActionRejected') r = engine.reduce(s, s.active ? { type: 'endTurn' } : { type: 'advance' });
    steps.push({ before: s, after: r.state, sheet: buildCues(catalog, s, r.state, r.events, { reduced }) });
    s = r.state;
  }
  return steps;
}
const KEYS: readonly Key[] = ['subura-opening', 'vigiles-optio', 'subura-crowd', 'ludus-brutus'];
const steps = KEYS.flatMap((k) => [1, 2, 3].flatMap((seed) => fight(k, seed)));
const cues = steps.flatMap((s) => s.sheet.cues);

describe('cue sheet (Phase 5, E0)', () => {
  it('every event the combat can emit has a cue, or is silent on purpose', () => {
    const src = readFileSync(join(__dirname, '../src/engine/src/combat.ts'), 'utf8');
    const emitted = new Set([...src.matchAll(/emit\(\s*\w+,\s*'(\w+)'/g)].map((m) => m[1]!));
    expect(emitted.size).toBeGreaterThan(40);
    expect([...emitted].filter((t) => !CUED_EVENTS.has(t) && !SILENT_EVENTS.has(t))).toEqual([]);
    expect([...CUED_EVENTS].filter((t) => SILENT_EVENTS.has(t))).toEqual([]);
  });

  it('every enemy strikes with a family of its own', () => {
    expect(Object.keys(catalog.enemies).filter((id) => !ENEMY_FAMILY[id])).toEqual([]);
  });

  it('cues are in order and never hold the game longer than their cap', () => {
    for (const { sheet } of steps) {
      expect(sheet.cues.every((c, i, all) => i === 0 || c.at >= all[i - 1]!.at)).toBe(true);
      expect(sheet.duration).toBeLessThanOrEqual(CUE_CAP_MOMENT);
      if (!sheet.cues.some((c) => ['flatline', 'death', 'phase', 'furor', 'stabilize', 'victory', 'defeat'].includes(c.kind))) expect(sheet.duration).toBeLessThanOrEqual(CUE_CAP);
    }
    for (const { sheet } of fight('ludus-brutus', 5, true)) expect(sheet.duration).toBeLessThanOrEqual(CUE_CAP_REDUCED);
  });

  it('the plate ends where the state ended', () => {
    let seen = 0;
    for (const { after, sheet } of steps) {
      const last = new Map<string, Cue>();
      for (const c of sheet.cues) if (c.unitId && c.hp !== undefined) last.set(c.unitId, c);
      for (const [id, c] of last) {
        seen++;
        expect(c.hp).toBe(after.units[id]?.hp ?? 0);
      }
    }
    expect(seen).toBeGreaterThan(100);
  });

  it('the same fight gives the same sheet', () => {
    expect(fight('ludus-brutus', 9).map((s) => s.sheet)).toEqual(fight('ludus-brutus', 9).map((s) => s.sheet));
  });
});

describe('ink (E1)', () => {
  it('a blow leaves marks that die on their own, more of them when it is harder', () => {
    const at: Record<string, Anchor> = { a: { x: 400, h: 400, lift: 0, side: 'ally' }, b: { x: 1400, h: 400, lift: 0, side: 'enemy' } };
    for (const c of cues.filter((x) => x.kind === 'hit').slice(0, 200)) {
      const marks = marksFor({ ...c, unitId: 'b', fromId: 'a' }, at, 0, 1);
      expect(marks.length).toBeGreaterThan(0);
      for (const m of marks) expect(m.life).toBeLessThanOrEqual(2000);
    }
    expect(FRAME_MS).toBeGreaterThan(50);
    expect(marksFor({ at: 0, kind: 'hit', unitId: 'nobody' }, at, 0, 1)).toEqual([]);
  });
});

describe('sounds (E2)', () => {
  const dir = join(__dirname, '../public/assets/audio');
  const { sounds } = JSON.parse(readFileSync(join(dir, 'audio.json'), 'utf8')) as { sounds: Array<{ key: string; files: string[]; origin: string; licence: string }> };

  it('every sound the game asks for has its files, and no file is idle', () => {
    expect(new Set(sounds.map((s) => s.key))).toEqual(SOUND_KEYS);
    const listed = sounds.flatMap((s) => s.files);
    expect(listed.filter((f) => !existsSync(join(dir, f)))).toEqual([]);
    expect(readdirSync(dir).filter((f) => f.endsWith('.ogg') && !listed.includes(f))).toEqual([]);
  });

  it('only sounds the public repository may carry', () => {
    expect(sounds.filter((s) => !['own', 'CC0-1.0'].includes(s.licence))).toEqual([]);
  });

  it('every cue of a real fight is heard, from known keys and at sane levels', () => {
    for (const c of cues) {
      const v = voicesFor(c);
      expect(v.length, c.kind).toBeGreaterThan(0);
      for (const x of v) {
        expect(SOUND_KEYS.has(x.key), x.key).toBe(true);
        expect(x.gain).toBeGreaterThan(0);
        expect(x.gain).toBeLessThanOrEqual(1.3);
      }
    }
  });

  it('a blocked blow sounds of stone, a landed one of its weapon', () => {
    const hit: Cue = { at: 0, kind: 'hit', family: 'blade', amount: 0, blocked: 8, power: 0.3 };
    expect(voicesFor(hit).map((v) => v.key)).toEqual(['block.hit']);
    expect(voicesFor({ ...hit, amount: 14, blocked: 0, power: 0.8 }).map((v) => v.key)).toEqual(['hit.blade', 'impact.heavy']);
  });
});

describe('device settings', () => {
  it('reads what is there and falls back on the rest', () => {
    expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings('{not json')).toEqual(DEFAULT_SETTINGS);
    expect(readSettings('{"master":7,"sfx":"loud","muted":true}')).toEqual({ ...DEFAULT_SETTINGS, master: 1, muted: true });
    expect(readSettings(null, true).reducedMotion).toBe(true);
    expect(readSettings('{"reducedMotion":false}', true).reducedMotion).toBe(false);
  });
});
