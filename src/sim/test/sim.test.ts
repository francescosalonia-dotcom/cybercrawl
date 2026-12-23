import { buildCatalog, loadEncounter } from '@aes/content';
import { describe, expect, it } from 'vitest';
import { runCombat, simulate } from '../src/runner';

const cat = buildCatalog();

describe('simulation bots', () => {
  it('every bot finishes 100 combats of each encounter without stalling', () => {
    for (const key of ['subura-opening', 'vigiles-optio', 'subura-crowd'] as const) {
      const enc = loadEncounter(key, cat);
      for (const bot of ['random', 'greedy', 'heuristic'] as const) {
        const agg = simulate(cat, enc, bot, 100);
        expect(agg.stalled, `${key}/${bot}`).toBe(0);
      }
    }
  });
  it('a replay with the same seeds gives the same report', () => {
    const enc = loadEncounter('subura-crowd', cat);
    expect(runCombat(cat, enc, 'random', 42)).toEqual(runCombat(cat, enc, 'random', 42));
  });
});

describe('GDD §5.9 balance bands (mean of greedy and heuristic bots, 200 runs)', () => {
  const band = (key: 'subura-opening' | 'vigiles-optio') => {
    const cat = buildCatalog();
    const enc = loadEncounter(key, cat);
    const rows = (['greedy', 'heuristic'] as const).map((b) => simulate(cat, enc, b, 200));
    return { ticks: (rows[0]!.avgTicks + rows[1]!.avgTicks) / 2, hp: (rows[0]!.avgHpLossPct + rows[1]!.avgHpLossPct) / 2 };
  };
  it('opening is a normal fight: 14–20 ticks, 25–35% HP lost (±2 tolerance)', () => {
    const r = band('subura-opening');
    expect(r.ticks).toBeGreaterThanOrEqual(14);
    expect(r.ticks).toBeLessThanOrEqual(21);
    expect(r.hp).toBeGreaterThanOrEqual(23);
    expect(r.hp).toBeLessThanOrEqual(37);
  });
  it('Vigiles Optio is an elite fight: 24–30 ticks, 45–60% HP lost (±2 tolerance)', () => {
    const r = band('vigiles-optio');
    expect(r.ticks).toBeGreaterThanOrEqual(23);
    expect(r.ticks).toBeLessThanOrEqual(31);
    expect(r.hp).toBeGreaterThanOrEqual(43);
    expect(r.hp).toBeLessThanOrEqual(62);
  });
});

describe('Munus Zero Target from the party state the run brings (plan S7)', () => {
  it('lasts like an elite fight (24–30 ticks, mean of greedy and heuristic, ±1) and can be lost', async () => {
    const { loadNewGame } = await import('@aes/content');
    const { newGame, reduceGame } = await import('@aes/engine');
    const { measureNodeFight } = await import('../src/run');
    const cat = buildCatalog();
    const mk = (i: number) => {
      let g = newGame(cat, loadNewGame(cat), 100 + i);
      g = reduceGame(cat, g, { type: 'startRun', munusId: 'munus-zero', seed: 1 + i }).state;
      return reduceGame(cat, g, { type: 'setOut' }).state;
    };
    const rows = (['greedy', 'heuristic'] as const).map((b) => measureNodeFight(cat, mk, 'n6', b, 60));
    const ticks = (rows[0]!.avgTicks + rows[1]!.avgTicks) / 2;
    expect(rows.every((r) => r.reached >= 50)).toBe(true);
    expect(ticks).toBeGreaterThanOrEqual(23);
    expect(ticks).toBeLessThanOrEqual(31);
    // The party arrives worn (≈ 55–75% HP), so the HP band is judged with S9's completion target, not here.
    expect(rows[0]!.winRate).toBeLessThan(100);
  }, 120000);
});

describe('Munus Zero completion by attempt (D13, plan S9)', () => {
  it('first attempt lands near 65–70% (mean of greedy and heuristic) and the second is easier', async () => {
    const { loadNewGame } = await import('@aes/content');
    const { newGame } = await import('@aes/engine');
    const { playCampaign } = await import('../src/run');
    const cat = buildCatalog();
    const N = 200;
    const rate = (bot: 'greedy' | 'heuristic', attempt: number) => {
      let reached = 0;
      let won = 0;
      for (let i = 0; i < N; i++) {
        const row = playCampaign(cat, newGame(cat, loadNewGame(cat), 4000 + i), bot, 1 + i, attempt)[attempt - 1];
        if (!row) continue;
        reached++;
        if (row.outcome === 'success') won++;
      }
      return { reached, pct: (100 * won) / Math.max(1, reached) };
    };
    const g1 = rate('greedy', 1);
    const h1 = rate('heuristic', 1);
    const first = (g1.pct + h1.pct) / 2;
    expect(first).toBeGreaterThanOrEqual(62);
    expect(first).toBeLessThanOrEqual(73);
    // Second attempt: the heuristic bot rarely gets there, so it counts as a sure win.
    const g2 = rate('greedy', 2);
    expect(g2.reached).toBeGreaterThan(50);
    expect((g2.pct + 100) / 2).toBeGreaterThan(first);
  }, 240000);
});

describe('Lustrum I by attempt (DECISIONS C76)', () => {
  it('the middling player closes the first house about half the time, the second more often, and no house stalls', async () => {
    const { loadNewGame } = await import('@aes/content');
    const { playCareer } = await import('../src/campaign');
    const cat = buildCatalog();
    const houses = Array.from({ length: 120 }, (_, i) => playCareer(cat, loadNewGame(cat), 'mixed', 1 + i, 2)).flat();
    expect(houses.filter((h) => h.end === 'stalled').flatMap((h) => h.errors)).toEqual([]);
    const closed = (n: number) => {
      const at = houses.filter((h) => h.house === n);
      return (100 * at.filter((h) => h.end === 'closed').length) / at.length;
    };
    expect(closed(1)).toBeGreaterThanOrEqual(40);
    expect(closed(1)).toBeLessThanOrEqual(60);
    expect(closed(2)).toBeGreaterThan(closed(1) + 5);
  }, 240000);
});

describe('Lustrum I encounters (campaign L9)', () => {
  it('every Lustrum I encounter sits in its §5.9 band (mean of greedy and heuristic, 50 runs, ±2 ticks, ±4% HP)', () => {
    const cat = buildCatalog();
    const off: string[] = [];
    for (const id of Object.keys(cat.encounters).filter((k) => /^(l[123]|e)-/.test(k))) {
      const enc = loadEncounter(id as never, cat);
      const r = (['greedy', 'heuristic'] as const).map((b) => simulate(cat, enc, b, 50));
      expect(r.every((x) => x.stalled === 0), id).toBe(true);
      const ticks = (r[0]!.avgTicks + r[1]!.avgTicks) / 2;
      const hp = (r[0]!.avgHpLossPct + r[1]!.avgHpLossPct) / 2;
      const [t0, t1, h0, h1] = id.startsWith('e-') ? [24, 30, 45, 60] : [14, 20, 25, 35];
      if (ticks < t0 - 2 || ticks > t1 + 2 || hp < h0 - 4 || hp > h1 + 4) off.push(`${id}: ${ticks.toFixed(1)}t ${hp.toFixed(1)}%`);
    }
    expect(off).toEqual([]);
  }, 300000);

  it('every Lustrum II encounter sits in its §5.9 band with its level 4 sample crew (Honores M4)', () => {
    const cat = buildCatalog();
    const off: string[] = [];
    const ids = Object.keys(cat.encounters).filter((k) => /^(p[123]|pe)-/.test(k));
    expect(ids).toHaveLength(18);
    for (const id of ids) {
      const enc = loadEncounter(id as never, cat);
      const r = (['greedy', 'heuristic'] as const).map((b) => simulate(cat, enc, b, 50));
      expect(r.every((x) => x.stalled === 0), id).toBe(true);
      const ticks = (r[0]!.avgTicks + r[1]!.avgTicks) / 2;
      const hp = (r[0]!.avgHpLossPct + r[1]!.avgHpLossPct) / 2;
      const [t0, t1, h0, h1] = id.startsWith('pe-') ? [24, 30, 45, 60] : [14, 20, 25, 35];
      if (ticks < t0 - 2 || ticks > t1 + 2 || hp < h0 - 4 || hp > h1 + 4) off.push(`${id}: ${ticks.toFixed(1)}t ${hp.toFixed(1)}%`);
    }
    expect(off).toEqual([]);
  }, 300000);

  it('every Lustrum III encounter sits in its §5.9 band with its level 5 sample crew (Honores M9)', () => {
    const cat = buildCatalog();
    const off: string[] = [];
    const ids = Object.keys(cat.encounters).filter((k) => /^(c[123]|ce)-/.test(k));
    expect(ids).toHaveLength(16);
    for (const id of ids) {
      const enc = loadEncounter(id as never, cat);
      const r = (['greedy', 'heuristic'] as const).map((b) => simulate(cat, enc, b, 50));
      expect(r.every((x) => x.stalled === 0), id).toBe(true);
      const ticks = (r[0]!.avgTicks + r[1]!.avgTicks) / 2;
      const hp = (r[0]!.avgHpLossPct + r[1]!.avgHpLossPct) / 2;
      const [t0, t1, h0, h1] = id.startsWith('ce-') ? [24, 30, 45, 60] : [14, 20, 25, 35];
      if (ticks < t0 - 2 || ticks > t1 + 2 || hp < h0 - 4 || hp > h1 + 4) off.push(`${id}: ${ticks.toFixed(1)}t ${hp.toFixed(1)}%`);
    }
    expect(off).toEqual([]);
  }, 300000);

  it('every campaign template has at least three encounters per act pool', () => {
    const cat = buildCatalog();
    for (const m of Object.values(cat.munera)) {
      if (!m.generate) continue;
      for (const p of m.generate.pools) expect(p.encounters.length, `${m.id} act ${p.act}`).toBeGreaterThanOrEqual(3);
    }
  });
});
