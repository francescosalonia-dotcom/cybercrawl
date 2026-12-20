import { loadNewGame } from '@aes/content';
import { applyEffects, drawDomusEvents, newGame, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => String(act(g, a).events[0]?.payload.reason ?? '');

/** A Lustrum I house right after closing a munus: the Interlude is open with its Domus cards drawn. */
function home(seed = 2111, mod?: (g: GameState) => void): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), seed);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  mod?.(g0);
  const s = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  return ok(s, { type: 'closeRun' }).state;
}

/** The same Interlude with no cards waiting. */
function quiet(g: GameState): GameState {
  const s = structuredClone(g);
  delete s.domus.interlude!.events;
  return s;
}

describe('Domus event cards (campaign L10, GDD §9.3)', () => {
  it('one or two cards per Interlude, one more with Mens under 40 (1,000 draws)', () => {
    const base = quiet(home());
    const mean = (mens: number) => {
      let n = 0;
      for (let i = 0; i < 1000; i++) {
        const s = structuredClone(base);
        s.domus.rng = { seed: i, cursor: 0 };
        s.domus.gauges.mens = mens;
        s.domus.seenEvents = [];
        drawDomusEvents(catalog, s);
        const k = s.domus.interlude!.events?.length ?? 0;
        expect(k).toBeGreaterThanOrEqual(1);
        expect(k).toBeLessThanOrEqual(mens < RULES.domusEventMensBelow ? 3 : 2);
        n += k;
      }
      return n / 1000;
    };
    const calm = mean(60);
    expect(calm).toBeGreaterThan(1.4);
    expect(calm).toBeLessThan(1.6);
    expect(mean(30) - calm).toBeGreaterThan(0.9);
  });

  it('cards come first: everything else waits; a `once` card never comes back', () => {
    const g = home();
    expect(g.domus.interlude!.events!.length).toBeGreaterThan(0);
    expect(reason(g, { type: 'payKalends' })).toMatch(/answer first/);
    let s = g;
    const seen: string[] = [];
    while (s.domus.interlude!.events?.length) {
      seen.push(s.domus.interlude!.events[0]!);
      s = ok(s, { type: 'chooseDomusEvent', side: 'right' }).state;
    }
    expect(s.domus.seenEvents).toEqual(expect.arrayContaining(seen));
    // Draw many times from this state: a seen `once` card is never drawn again.
    const onceSeen = seen.filter((id) => catalog.events[id]!.once);
    const pool = quiet(s);
    for (let i = 0; i < 300; i++) {
      const t = structuredClone(pool);
      t.domus.rng = { seed: 77 + i, cursor: 0 };
      drawDomusEvents(catalog, t);
      for (const id of t.domus.interlude!.events ?? []) expect(onceSeen).not.toContain(id);
      for (const id of t.domus.interlude!.events ?? []) expect(catalog.events[id]!.scope).toBe('domus');
    }
  });
});

describe('New event effects (campaign L10)', () => {
  it('alliance, clock, trait and Scar land at home', () => {
    const s = quiet(home());
    applyEffects(catalog, s, [
      { op: 'alliance', faction: 'collegia', delta: 6 },
      { op: 'clock', clock: 'collegia-uprising', delta: 2 },
      { op: 'trait', trait: 'gambler' },
      { op: 'scar', scar: 'tremor' },
    ]);
    expect(s.domus.alliances.collegia).toBe(6);
    expect(s.domus.clocks.find((c) => c.id === 'collegia-uprising')!.filled).toBe(2);
    expect(s.domus.roster.some((c) => c.traits.includes('gambler'))).toBe(true);
    expect(s.domus.roster.some((c) => c.scars.includes('tremor'))).toBe(true);
  });

  it('recruit adds a named client at the given level; Stress at home lands on what clients carry', () => {
    const s = quiet(home());
    const n = s.domus.roster.length;
    applyEffects(catalog, s, [
      { op: 'recruit', classId: 'medicus', name: 'Fulvia Stitch', level: 2, trait: 'ostia-veteran', origin: 'vet' },
      { op: 'stress', target: 'party', amount: 7 },
    ]);
    expect(s.domus.roster).toHaveLength(n + 1);
    const f = s.domus.roster.find((c) => c.id === 'fulvia-stitch')!;
    expect(f).toMatchObject({ classId: 'medicus', level: 2, origin: 'vet', traits: ['ostia-veteran'], status: 'active' });
    expect(f.stressCarry).toBe(7);
  });

  it('an item found at home waits in the stash and goes in the backpack when the crew sets out', () => {
    const s = quiet(home());
    applyEffects(catalog, s, [{ op: 'item', itemId: 'crash-kit' }, { op: 'item', itemId: 'bronze-lar' }]);
    expect(s.domus.stash).toEqual(['crash-kit', 'bronze-lar']);
    let g = ok(s, { type: 'payKalends' }).state;
    g = ok(g, { type: 'endInterlude' }).state;
    g = ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
    expect(g.run!.backpack).toEqual([{ itemId: 'crash-kit', qty: 1 }]);
    expect(g.run!.votives).toContain('bronze-lar');
    expect(g.domus.stash).toBeUndefined();
  });
});

describe('Fortuna and burning (campaign L10, GDD §8.1)', () => {
  it('Fortuna once per Interlude: reroll or ±1; a cracked die stays at 4 or less', () => {
    const g = quiet(home());
    const t = g.domus.interlude!.tesserae[0]!;
    const s = structuredClone(g);
    s.domus.interlude!.tesserae[0]!.value = 3;
    const up = ok(s, { type: 'fortuna', tesseraId: t.id, mode: 'up' }).state;
    expect(up.domus.interlude!.tesserae[0]!.value).toBe(4);
    expect(reason(up, { type: 'fortuna', tesseraId: t.id, mode: 'up' })).toMatch(/Fortuna/);
    const cracked = structuredClone(s);
    cracked.domus.interlude!.tesserae[0]!.quality = 'cracked';
    cracked.domus.interlude!.tesserae[0]!.value = 4;
    expect(ok(cracked, { type: 'fortuna', tesseraId: t.id, mode: 'up' }).state.domus.interlude!.tesserae[0]!.value).toBe(4);
    for (let i = 0; i < 20; i++) {
      const c = structuredClone(cracked);
      c.domus.rng = { seed: i, cursor: 0 };
      expect(ok(c, { type: 'fortuna', tesseraId: t.id, mode: 'reroll' }).state.domus.interlude!.tesserae[0]!.value).toBeLessThanOrEqual(4);
    }
  });

  it('burning moves a die by one for 50 denars or 5 Mens, as often as you can pay', () => {
    const g = quiet(home());
    const s = structuredClone(g);
    s.domus.interlude!.tesserae[0]!.value = 2;
    s.domus.gauges.denars = 120;
    const id = s.domus.interlude!.tesserae[0]!.id;
    let r = ok(s, { type: 'burnTessera', tesseraId: id, pay: 'denars', dir: 1 }).state;
    r = ok(r, { type: 'burnTessera', tesseraId: id, pay: 'denars', dir: 1 }).state;
    expect(r.domus.interlude!.tesserae[0]!.value).toBe(4);
    expect(r.domus.gauges.denars).toBe(20);
    expect(reason(r, { type: 'burnTessera', tesseraId: id, pay: 'denars', dir: 1 })).toMatch(/50 denars/);
    const m = ok(r, { type: 'burnTessera', tesseraId: id, pay: 'mens', dir: 1 }).state;
    expect(m.domus.gauges.mens).toBe(r.domus.gauges.mens - RULES.burnMens);
    expect(m.domus.interlude!.tesserae[0]!.value).toBe(5);
  });
});
