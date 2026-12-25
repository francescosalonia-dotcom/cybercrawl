import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEncounter } from '@aes/content';
import type { CombatState } from '@aes/engine';
import { BOTS } from '@aes/sim';
import { describe, expect, it, vi } from 'vitest';
import { lustrumOf, scoreFor } from '../src/app/src/audio/score';
import { SOUND_KEYS, voicesFor } from '../src/app/src/audio/sounds';
import { buildCues, buildEntrance, CUE_CAP, CUE_CAP_MOMENT, CUE_CAP_REDUCED, CUED_EVENTS, SILENT_EVENTS, type Cue, type CueSheet } from '../src/app/src/fx/cues';
import { FRAME_MS, marksFor, sheetKey, type Anchor } from '../src/app/src/fx/marks';
import { BOSSES, ENEMY_FAMILY } from '../src/app/src/fx/styles';
import { ambienceFor, PLACES } from '../src/app/src/fx/places';
import { drawPlace, tube } from '../src/app/src/fx/weather';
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

  it('every boss has a signature, and only on moves that are his', () => {
    const bosses = Object.values(catalog.enemies).filter((e) => e.boss);
    expect(bosses.map((e) => e.id).sort()).toEqual(Object.keys(BOSSES).sort());
    for (const e of bosses) {
      const his = new Set([...e.pattern, ...(e.phases ?? []).flatMap((p) => p.pattern), ...(e.alone?.pattern ?? [])]);
      expect(BOSSES[e.id]!.moves.filter((m) => !his.has(m)), e.id).toEqual([]);
      expect(e.title, e.id).toBeTruthy();
    }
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

describe('marks (E1, C102)', () => {
  it('a blow leaves marks that die on their own, more of them when it is harder', () => {
    const at: Record<string, Anchor> = { a: { x: 400, h: 400, lift: 0, side: 'ally' }, b: { x: 1400, h: 400, lift: 0, side: 'enemy' } };
    for (const c of cues.filter((x) => x.kind === 'hit').slice(0, 200)) {
      const marks = marksFor({ ...c, unitId: 'b', fromId: 'a' }, at, 0, 1);
      expect(marks.length).toBeGreaterThan(0);
      for (const m of marks) expect(m.life).toBeLessThanOrEqual(2000);
    }
    expect(FRAME_MS).toBeGreaterThan(33);
    expect(marksFor({ at: 0, kind: 'hit', unitId: 'nobody' }, at, 0, 1)).toEqual([]);
  });
});

describe('official effects (REQ-083, 084, 086)', () => {
  const at: Record<string, Anchor> = { a: { x: 400, h: 400, lift: 0, side: 'ally' }, b: { x: 1400, h: 400, lift: 0, side: 'enemy' } };
  const manifest = JSON.parse(readFileSync(join(__dirname, '../public/assets/manifest.json'), 'utf8')) as { assets: Array<{ key: string }> };

  it('every mark has a key in the manifest, and the art takes its place when it arrives', () => {
    const asked = new Set<string>();
    for (const c of [...cues, ...(['destroy', 'stabilize', 'furor', 'death'] as const).map((kind): Cue => ({ at: 0, kind, unitId: 'b' }))]) {
      const key = sheetKey(c);
      if (key) asked.add(key);
      marksFor({ ...c, unitId: 'b', fromId: 'a' }, at, 0, 1, (k) => void asked.add(k));
    }
    expect(asked.size).toBeGreaterThan(6);
    const keys = new Set(manifest.assets.map((a) => a.key));
    expect([...asked].filter((k) => !keys.has(k))).toEqual([]);
    const sheet = { image: {} as CanvasImageSource, frame: 512 };
    expect(marksFor({ at: 0, kind: 'hit', family: 'blade', amount: 9, unitId: 'b', fromId: 'a' }, at, 0, 1, () => sheet)).toHaveLength(1);
  });
});

describe('turning points (E3)', () => {
  const start = engine.start(loadEncounter('subura-opening', catalog)).state;
  const at: Record<string, Anchor> = { a: { x: 400, h: 400, lift: 0, side: 'ally' }, b: { x: 1400, h: 400, lift: 0, side: 'enemy' } };

  it('a Sync knows the ally at the other end, and the blow waits for the line', () => {
    let seen = 0;
    for (const { before, sheet } of steps) {
      const sync = sheet.cues.find((c) => c.kind === 'sync');
      if (!sync) continue;
      seen++;
      expect(sync.fromId).toBeDefined();
      expect(sync.fromId).not.toBe(sync.unitId);
      expect(before.units[sync.fromId!]?.side).toBe('ally');
      const blow = sheet.cues.find((c) => c.kind === 'hit' && c.fromId === sync.unitId);
      if (blow) expect(blow.at).toBeGreaterThan(sync.at);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('every tick over a fallen client is counted, down to the one that kills', () => {
    const before = structuredClone(start);
    before.units.augur!.flatline = { tollAt: before.tick + 5 };
    const after = structuredClone(before);
    after.tick += 2;
    const counted = (b: CombatState, a: CombatState, events: Parameters<typeof buildCues>[3] = []) => buildCues(catalog, b, a, events).cues.filter((c) => c.kind === 'toll-tick').map((c) => c.left);
    expect(counted(before, after)).toEqual([4, 3]);
    const gone = structuredClone(before);
    gone.tick += 5;
    delete gone.units.augur!.flatline;
    gone.units.augur!.dead = true;
    const died = { type: 'UnitDied', tick: gone.tick, payload: { unitId: 'augur' } } as unknown as Parameters<typeof buildCues>[3][number];
    expect(counted(before, gone, [died])).toEqual([2, 1, 0]);
    const sheet = buildCues(catalog, before, gone, [died]);
    expect(sheet.cues.at(-1)?.kind).toBe('death');
    expect(counted(start, after)).toEqual([]);
  });

  it('the bell gets louder as the ticks run out', () => {
    const loud = (left: number) => voicesFor({ at: 0, kind: 'toll-tick', left, power: Math.max(0.2, 1 - left / 8) })[0]!.gain;
    expect(loud(1)).toBeGreaterThan(loud(5));
  });

  it('every turning point leaves a mark, with or without the art', () => {
    const kinds: Cue[] = [
      { at: 0, kind: 'sync', unitId: 'a', fromId: 'b' },
      { at: 0, kind: 'combo', unitId: 'a', toId: 'b' },
      { at: 0, kind: 'interrupt', unitId: 'b', fromId: 'a' },
      { at: 0, kind: 'flatline', unitId: 'a' },
      { at: 0, kind: 'toll-tick', unitId: 'a', left: 3 },
      { at: 0, kind: 'stabilize', unitId: 'a' },
      { at: 0, kind: 'furor', unitId: 'a' },
      { at: 0, kind: 'death', unitId: 'a' },
    ];
    for (const c of kinds) expect(marksFor(c, at, 0, 1).length, c.kind).toBeGreaterThan(0);
    // The sheets of REQ-086 take the whole place of the drawing, for as long as the moment lasts.
    const sheet = { image: {} as CanvasImageSource, frame: 512 };
    for (const [kind, ms] of [['stabilize', 1150], ['furor', 1000], ['death', 1500]] as const) {
      const asked: string[] = [];
      const marks = marksFor({ at: 0, kind, unitId: 'a' }, at, 0, 1, (k) => (asked.push(k), sheet));
      expect(asked).toEqual([`fx.${kind}`]);
      expect(marks.map((m) => m.life)).toEqual([ms]);
    }
  });
});

describe('bosses (E6)', () => {
  const stage: Record<string, Anchor> = { a: { x: 400, h: 400, lift: 0, side: 'ally' }, b: { x: 1450, h: 420, lift: 0, side: 'enemy' } };
  const bossFights = ['ludus-brutus', 'prefecture-lucan', 'senate-ahala', 'archive-ahala', 'palatine-galerian', 'deep-net-vettius'];

  it('he walks in once, before anybody has moved, and nobody else does', () => {
    for (const key of bossFights) {
      const s = engine.start(catalog.encounters[key]!).state;
      const cue = buildEntrance(catalog, s)?.cues[0];
      expect(cue?.kind, key).toBe('entrance');
      expect(BOSSES[s.units[cue!.unitId!]!.defId]?.id).toBe(cue!.boss);
      expect(voicesFor(cue!).map((v) => v.key)).toEqual([`enter.${cue!.boss}`]);
      expect(buildEntrance(catalog, { ...s, tick: 3 })).toBeUndefined();
    }
    expect(buildEntrance(catalog, engine.start(loadEncounter('vigiles-optio', catalog)).state)).toBeUndefined();
  });

  it('a change of phase brings its line, and the next blow waits for it', () => {
    const phases = steps.flatMap(({ sheet }) => sheet.cues.filter((c) => c.kind === 'phase'));
    expect(phases.length).toBeGreaterThan(0);
    for (const c of phases) {
      expect(c.boss).toBe('brutus');
      expect(c.label).toContain('trident');
      expect(voicesFor(c).map((v) => v.key)).toEqual(['phase', 'sign.brutus']);
    }
  });

  it('every signature draws at any moment, and the sheet of REQ-090 takes its place', () => {
    const bad: unknown[] = [];
    let ink = 0;
    const check = (v: unknown[]) => void (v.some((x) => typeof x === 'number' && !Number.isFinite(x)) && bad.push(v));
    const g = new Proxy({} as Record<string, unknown>, { get: () => (...v: unknown[]) => (ink++, check(v)), set: (_o, _k, v) => (check([v]), true) }) as unknown as CanvasRenderingContext2D;
    const sheet = { image: {} as CanvasImageSource, frame: 512 };
    for (const boss of new Set(Object.values(BOSSES).map((b) => b.id)))
      for (const kind of ['entrance', 'phase', 'act', 'rule'] as const) {
        const cue: Cue = { at: 0, kind, unitId: 'b', boss };
        const marks = marksFor(cue, stage, 0, 1);
        expect(marks).toHaveLength(1);
        const before = ink;
        for (const p of [0, 0.2, 0.5, 0.9, 1]) marks[0]!.draw(g, p, () => 0.4);
        expect(ink - before, boss).toBeGreaterThan(10);
        // Nobody left standing on the other side: still no broken numbers.
        for (const p of [0.1, 0.6]) marksFor(cue, { b: stage.b! }, 0, 1)[0]!.draw(g, p, () => 0.4);
        const asked: string[] = [];
        marksFor(cue, stage, 0, 1, (k) => (asked.push(k), sheet));
        expect(asked).toEqual([`fx.boss.${boss}`]);
      }
    expect(bad).toEqual([]);
    // A plain move leaves nothing.
    expect(marksFor({ at: 0, kind: 'act', unitId: 'b' }, stage, 0, 1)).toEqual([]);
  });
});

describe('score (C102)', () => {
  const facts = { boss: (id: string) => !!catalog.enemies[id]?.boss, heavy: (id: string) => !!catalog.intents[id]?.heavy };
  const start = engine.start(loadEncounter('subura-opening', catalog)).state;

  it('home, fight and boss have their own piece', () => {
    expect(scoreFor(undefined, facts).piece).toBe('domus');
    expect(scoreFor(start, facts).piece).toBe('fight');
    expect(scoreFor(engine.start(catalog.encounters['ludus-brutus']!).state, facts).piece).toBe('boss');
  });

  it('every Lustrum has its own fight, and a boss is a boss in all of them', () => {
    expect([0, 1, 2, 3, 4].map((lustrum) => scoreFor(start, facts, { lustrum }).piece)).toEqual(['fight', 'fight', 'march', 'crypt', 'crypt']);
    expect(scoreFor(engine.start(catalog.encounters['deep-net-vettius']!).state, facts, { lustrum: 3 }).piece).toBe('boss');
    // The test bench reads it from the place.
    expect(['l1-quay-toll', 'p1-parade-ground', 'c1-bone-market'].map((id) => lustrumOf(catalog.encounters[id]!.background))).toEqual([1, 2, 3]);
  });

  it('out of the fight: the road and its Alert, a lost munus, the fall and the endings', () => {
    const road = (alert: number, failed = false) => scoreFor(undefined, facts, { lustrum: 1, run: { alert, failed } });
    expect([0, 29, 30, 60, 100].map((a) => road(a).mix.tension)).toEqual([0, 0, 0.5, 1, 1]);
    expect(road(0).piece).toBe('road');
    expect(road(80, true)).toEqual({ piece: 'defeat', mix: { calm: 1, tension: 0, flatline: 0 } });
    expect((['fallen', 'lost', 'won'] as const).map((over) => scoreFor(undefined, facts, { lustrum: 3, over }).piece)).toEqual(['defeat', 'defeat', 'ending']);
  });

  it('a client in danger brings the tension, a Flatline its own layer, the end steps back', () => {
    const calm = structuredClone(start);
    for (const u of Object.values(calm.units)) delete u.intent;
    expect(scoreFor(calm, facts).mix).toEqual({ calm: 1, tension: 0, flatline: 0 });
    const hurt = structuredClone(calm);
    hurt.units.augur!.hp = 5;
    expect(scoreFor(hurt, facts).mix.tension).toBeGreaterThan(0.5);
    const down = structuredClone(calm);
    down.units.augur!.flatline = { tollAt: 9 };
    expect(scoreFor(down, facts).mix.flatline).toBe(1);
    expect(scoreFor({ ...hurt, result: 'victory' }, facts).mix.tension).toBe(0);
  });

  it('the stems of a piece fit together and every file is there', () => {
    const dir = join(__dirname, '../public/assets/audio/music');
    const { pieces, licence } = JSON.parse(readFileSync(join(dir, 'music.json'), 'utf8')) as { licence: string; pieces: Array<{ key: string; layers: Array<{ name: string; file: string; loop: number }> }> };
    expect(licence).toBe('own');
    expect(pieces.map((p) => p.key).sort()).toEqual(['boss', 'crypt', 'defeat', 'domus', 'ending', 'fight', 'march', 'road']);
    for (const p of pieces)
      for (const l of p.layers) {
        expect(existsSync(join(dir, l.file)), l.file).toBe(true);
        const times = p.layers[0]!.loop / l.loop;
        expect(Math.abs(times - Math.round(times)), l.file).toBeLessThan(1e-4);
      }
  });
});

describe('places (E4)', () => {
  const dir = join(__dirname, '../public/assets/audio/ambience');
  const { beds, licence } = JSON.parse(readFileSync(join(dir, 'ambience.json'), 'utf8')) as { licence: string; beds: Array<{ key: string; file: string }> };

  it('every place where a fight happens moves and sounds', () => {
    const grounds = new Set(Object.values(catalog.encounters).map((e) => e.background));
    grounds.delete(undefined);
    expect([...grounds].filter((b) => !PLACES[b!])).toEqual([]);
    expect(Object.keys(PLACES).filter((b) => !grounds.has(b))).toEqual([]);
  });

  it('every loop has its file and a place that uses it', () => {
    expect(licence).toBe('own');
    expect(new Set(beds.map((b) => b.key))).toEqual(new Set(Object.values(PLACES).flatMap((p) => Object.keys(p.sound))));
    expect(readdirSync(dir).filter((f) => f.endsWith('.ogg')).sort()).toEqual(beds.map((b) => b.file).sort());
  });

  it('the stands of the Ludus rise with the Clamor, and only there', () => {
    expect(ambienceFor('bg.ludus-arena', 20).crowd).toBeGreaterThan(ambienceFor('bg.ludus-arena', 0).crowd!);
    expect(ambienceFor('bg.colli', 20)).toEqual(ambienceFor('bg.colli', 0));
    expect(ambienceFor(undefined)).toEqual({});
  });

  it('a failing light never flashes more than three times a second', () => {
    for (let i = 0; i < 12; i++) {
      const on = Array.from({ length: 120 * 24 }, (_, f) => tube(f / 24, i));
      for (let f = 0; f + 24 < on.length; f++) {
        let cuts = 0;
        for (let k = f + 1; k <= f + 24; k++) if (on[k]! < on[k - 1]!) cuts++;
        expect(cuts).toBeLessThanOrEqual(3);
      }
    }
  });

  it('draws every place at any moment with sane numbers', () => {
    vi.stubGlobal('Path2D', class { moveTo = check; lineTo = check; });
    const bad: unknown[] = [];
    function check(...v: unknown[]) {
      if (v.some((x) => typeof x === 'number' && !Number.isFinite(x))) bad.push(v);
    }
    let ink = 0;
    const g = new Proxy({} as Record<string, unknown>, {
      get: () => (...v: unknown[]) => (ink++, check(...v)),
      set: (_o, _k, v) => (check(v), true),
    }) as unknown as CanvasRenderingContext2D;
    for (const p of Object.values(PLACES)) for (const t of [0, 0.4, 33, 4000]) drawPlace(g, p, t, 1, () => ({}) as CanvasImageSource);
    vi.unstubAllGlobals();
    expect(bad).toEqual([]);
    expect(ink).toBeGreaterThan(1000);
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
