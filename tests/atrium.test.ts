import { loadNewGame } from '@aes/content';
import { encounterFromRun, kalendsToPay, newGame, reduceGame, rollRecruits, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => String(act(g, a).events[0]?.payload.reason ?? '');

function lustrumHouse(seed = 2111): GameState {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}

/** A Lustrum I house in its Interlude, no Domus cards waiting. */
function home(seed = 2111, mod?: (g: GameState) => void): GameState {
  const g0 = lustrumHouse(seed);
  mod?.(g0);
  const s = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  const h = structuredClone(ok(s, { type: 'closeRun' }).state);
  delete h.domus.interlude!.events;
  return h;
}

/** Adds clients through the Atrium's own hiring path (a Nexus offer at a set price). */
function withRecruits(g: GameState, n: number, traits: string[] = [], origin: 'nexus' | 'auctoratus' | 'vet' = 'nexus'): GameState {
  let s = structuredClone(g);
  s.domus.gauges.denars += 10000;
  for (let i = 0; i < n; i++) {
    s.domus.interlude!.recruits = [{ name: `Test Hand ${i}`, classId: 'gladiator', origin, level: 1, traits, hook: '', price: 100, ...(origin === 'auctoratus' ? { upkeep: RULES.auctoratusUpkeep } : {}) }];
    s = ok(s, { type: 'hire', index: 0 }).state;
  }
  s.domus.gauges.denars -= 10000 - 100 * n;
  return s;
}

describe('Atrium recruits (campaign L11, GDD §6.9)', () => {
  it('three recruits: a Nexus, an Auctoratus with wages, a Vet at level 2–3; prices in range', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = home();
      s.domus.rng = { seed, cursor: 0 };
      rollRecruits(catalog, s, 3);
      const [n, a, v] = s.domus.interlude!.recruits!;
      expect([n!.origin, a!.origin, v!.origin]).toEqual(['nexus', 'auctoratus', 'vet']);
      expect(n!.price).toBeGreaterThanOrEqual(RULES.recruitNexus[0]);
      expect(n!.price).toBeLessThanOrEqual(RULES.recruitNexus[1]);
      expect(a!.price).toBeGreaterThanOrEqual(RULES.recruitAuctoratus[0]);
      expect(a!.upkeep).toBe(RULES.auctoratusUpkeep);
      expect(RULES.vetLevels).toContain(v!.level);
      // A Nexus always brings a bad trait; a Vet one of each.
      expect(n!.traits.some((t) => catalog.traits[t]!.polarity === 'bad')).toBe(true);
      expect(v!.traits.map((t) => catalog.traits[t]!.polarity).sort()).toEqual(['bad', 'good']);
      expect(new Set([n!.name, a!.name, v!.name]).size).toBe(3);
    }
  });

  it('Honores M8: recruits come at the level of the Lustrum, for a little more, and arrive with its XP', () => {
    for (const lustrum of [1, 2, 3] as const) {
      const s = home();
      s.domus.lustrum = lustrum;
      s.domus.rng = { seed: 7, cursor: 0 };
      rollRecruits(catalog, s, 3);
      const [n, a, v] = s.domus.interlude!.recruits!;
      expect([n!.level, a!.level]).toEqual([lustrum, lustrum]);
      expect(RULES.vetLevels.map((l) => l + lustrum - 1)).toContain(v!.level);
      expect(n!.price).toBeGreaterThanOrEqual(RULES.recruitNexus[0] + RULES.recruitPerLevel * (lustrum - 1));
      s.domus.gauges.denars = 5000;
      const hired = ok(s, { type: 'hire', index: 0 }).state.domus.roster.at(-1)!;
      expect(hired.level).toBe(lustrum);
      expect(hired.xp).toBeGreaterThanOrEqual(RULES.levelXp[lustrum - 1]!);
    }
  });

  it('the Recruit roll fills the Atrium; the Atrium is closed before Lustrum I', () => {
    const g = home();
    const t = g.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    const s = ok(g, { type: 'assignTessera', tesseraId: t.id, actionId: 'atrium.recruit', characterId: t.ownerId }).state;
    expect(s.domus.interlude!.recruits!.length).toBeGreaterThanOrEqual(1);
    const mz = structuredClone(g);
    mz.domus.lustrum = 0;
    expect(reason(mz, { type: 'assignTessera', tesseraId: t.id, actionId: 'atrium.recruit', characterId: t.ownerId })).toMatch(/Lustrum I/);
  });

  it('hiring costs denars, the roster stops at 5, a Vet needs the Cornelia and draws Invidia', () => {
    const g = home();
    const before = g.domus.roster.length;
    const s = withRecruits(g, 2);
    expect(s.domus.roster.length).toBe(before + 2);
    s.domus.interlude!.recruits = [{ name: 'One Too Many', classId: 'augur', origin: 'nexus', level: 1, traits: [], hook: '', price: 1 }];
    expect(reason(s, { type: 'hire', index: 0 })).toMatch(/roster is full/);
    const v = structuredClone(g);
    v.domus.interlude!.recruits = [{ name: 'Old Wolf', classId: 'gladiator', origin: 'vet', level: 3, traits: [], hook: '', price: 700 }];
    v.domus.gauges.denars = 5000;
    expect(reason(v, { type: 'hire', index: 0 })).toMatch(/Cornelia/);
    v.domus.alliances.cornelia = RULES.vetCorneliaMin;
    const h = ok(v, { type: 'hire', index: 0 }).state;
    const wolf = h.domus.roster.find((c) => c.name === 'Old Wolf')!;
    expect(wolf.level).toBe(3);
    expect(wolf.origin).toBe('vet');
    expect(h.domus.gauges.invidia).toBe(v.domus.gauges.invidia + RULES.vetInvidia);
    expect(h.domus.gauges.denars).toBe(5000 - 700);
  });

  it('the bench survives a wipe: two clients at home, no Starter Trio', () => {
    const g0 = lustrumHouse();
    const extra = withRecruits(home(), 2);
    // Start the next munus with the first three; the two recruits stay home.
    let g = ok(extra, { type: 'payKalends' }).state;
    g = ok(g, { type: 'endInterlude' }).state;
    g = ok(g, { type: 'signContract', index: 0 }).state;
    const firstThree = g0.domus.roster.map((c) => c.id);
    g = ok(g, { type: 'pickParty', characterIds: firstThree }).state;
    g = ok(g, { type: 'setOut' }).state;
    const s = structuredClone(g);
    for (const m of s.run!.party) m.dead = true;
    s.run!.phase = { kind: 'debrief', outcome: 'failed' };
    let after = ok(s, { type: 'closeRun' }).state;
    delete after.domus.interlude!.events;
    after.domus.gauges.denars = 100000;
    after = ok(after, { type: 'payKalends' }).state;
    const end = ok(after, { type: 'endInterlude' });
    expect(end.events.some((e) => e.type === 'StarterTrioSent')).toBe(false);
    expect(end.state.domus.roster.filter((c) => c.status === 'active').map((c) => c.name)).toEqual(['Test Hand 0', 'Test Hand 1']);
  });

  it('Auctorati cost wages at the Kalends and walk out when Fides is under 30', () => {
    const g = withRecruits(home(), 1, [], 'auctoratus');
    const plain = home();
    expect(kalendsToPay(g) - kalendsToPay(plain)).toBe(RULES.auctoratusUpkeep);
    const low = structuredClone(g);
    low.domus.gauges.fides = RULES.auctoratusLeaveFides - 1;
    low.domus.gauges.denars = 100000;
    const r = ok(low, { type: 'payKalends' });
    expect(r.events.some((e) => e.type === 'ClientLeft')).toBe(true);
    expect(r.state.domus.roster.find((c) => c.name === 'Test Hand 0')!.status).toBe('gone');
    const missed = ok(structuredClone(g), { type: 'missKalends' });
    expect(missed.state.domus.roster.find((c) => c.name === 'Test Hand 0')!.status).toBe('active');
  });
});

describe('Traits (GDD §6.9, campaign L11)', () => {
  const statOf = (traits: string[], stat: 'streets' | 'resolve' | 'voice') => {
    const g = withRecruits(home(), 1, traits);
    return g.domus.roster.find((c) => c.name === 'Test Hand 0')!.stats[stat] - catalog.classes.gladiator!.stats[stat];
  };

  it('Gambler: +1 Streets, loses 50 denars at every Kalends', () => {
    expect(statOf(['gambler'], 'streets')).toBe(1);
    const g = withRecruits(home(), 1, ['gambler']);
    g.domus.gauges.denars = 5000;
    const r = ok(g, { type: 'payKalends' });
    expect(r.state.domus.gauges.denars).toBe(5000 - kalendsToPay(g) - RULES.traitGamblerLoss);
  });

  it('Ostia Veteran: +1 Resolve, carried into combat', () => {
    expect(statOf(['ostia-veteran'], 'resolve')).toBe(1);
    let g = withRecruits(home(), 1, ['ostia-veteran']);
    g = ok(ok(g, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    g = ok(g, { type: 'signContract', index: 0 }).state;
    const vet = g.domus.roster.find((c) => c.name === 'Test Hand 0')!;
    const others = g.domus.roster.filter((c) => c.status === 'active' && c.classId !== 'gladiator').slice(0, 2);
    g = ok(g, { type: 'pickParty', characterIds: [vet.id, ...others.map((c) => c.id)] }).state;
    const enc = encounterFromRun(catalog, g, catalog.encounters['l1-alley-knives']!, 1);
    expect(enc.allies.find((a) => a.unitId === vet.id)!.resolve).toBe(catalog.classes.gladiator!.stats.resolve + 1);
  });

  it('Cold: −1 Voice (the Stress cut is tested in keywords.test.ts)', () => {
    expect(statOf(['cold'], 'voice')).toBe(-1);
  });

  it('Debtor: Fides +10 on hiring, +20 at every Kalends', () => {
    const g = home();
    const s = withRecruits(g, 1, ['debtor']);
    expect(s.domus.gauges.fides).toBe(Math.min(100, g.domus.gauges.fides + RULES.traitDebtorFides));
    expect(kalendsToPay(s) - kalendsToPay(g)).toBe(RULES.traitDebtorInterest);
  });

  it('Devout: refuses Cult contracts', () => {
    let g = withRecruits(home(), 1, ['devout']);
    g = ok(ok(g, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    g = ok(g, { type: 'signContract', index: 0 }).state;
    const devout = g.domus.roster.find((c) => c.name === 'Test Hand 0')!;
    const others = g.domus.roster.filter((c) => c.status === 'active' && c.id !== devout.id).slice(0, 2).map((c) => c.id);
    const cult = structuredClone(g);
    cult.run!.contract = { ...cult.run!.contract!, patron: 'cults' };
    expect(reason(cult, { type: 'pickParty', characterIds: [devout.id, ...others] })).toMatch(/will not work for the Cults/);
    expect(act(g, { type: 'pickParty', characterIds: [devout.id, ...others] }).events[0]?.type).toBe('PartyPicked');
  });

  it('Snitch: about one munus in ten, Invidia +3', () => {
    let leaks = 0;
    for (let seed = 0; seed < 400; seed++) {
      const r = closeWith(seed, ['snitch']);
      if (r.some((e) => e.type === 'SnitchTalked')) leaks++;
    }
    expect(leaks / 400).toBeGreaterThan(0.05);
    expect(leaks / 400).toBeLessThan(0.16);
  });

  it('Ironsick and Showman are recorded now; their rules come with chrome (L12) and the Clamor (L15)', () => {
    expect(catalog.traits.ironsick!.polarity).toBe('good');
    expect(catalog.traits.showman!.polarity).toBe('good');
  });
});

describe('Hold audience (campaign L11)', () => {
  it('a scene joins the table and is answered like a Domus card; a `once` scene does not return', () => {
    const g = home();
    const t = g.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    const r = ok(g, { type: 'assignTessera', tesseraId: t.id, actionId: 'atrium.audience', characterId: t.ownerId });
    const id = r.state.domus.interlude!.events![0]!;
    expect(catalog.events[id]!.scope).toBe('scene');
    expect(['marcus-vell', 'livia', 'gallus', 'sextus']).toContain(catalog.events[id]!.speaker);
    expect(reason(r.state, { type: 'payKalends' })).toMatch(/answer first/);
    const s = ok(r.state, { type: 'chooseDomusEvent', side: 'right' }).state;
    expect(s.domus.seenEvents).toContain(id);
  });
});

/** Closes a munus whose crew includes one client with these traits; returns the events. */
function closeWith(seed: number, traits: string[]) {
  const g0 = lustrumHouse(seed);
  g0.domus.roster[0]!.traits = traits;
  const s = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  s.run!.rng = { seed: seed * 7919 + 13, cursor: 0 };
  return ok(s, { type: 'closeRun' }).events;
}
