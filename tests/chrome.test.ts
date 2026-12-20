import { loadNewGame } from '@aes/content';
import { chromeLoad, encounterFromRun, kalendsToPay, newGame, reduceGame, RULES, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = act(g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const reason = (g: GameState, a: Parameters<typeof reduceGame>[2]) => String(act(g, a).events[0]?.payload.reason ?? '');

/** A Lustrum I house in its Interlude, no Domus cards waiting, with money. */
function home(seed = 2111): GameState {
  const g0 = newGame(catalog, loadNewGame(catalog), seed);
  g0.profile.flags.munusZeroDone = true;
  g0.domus.lustrum = 1;
  const s = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
  s.run!.phase = { kind: 'debrief', outcome: 'success' };
  const h = structuredClone(ok(s, { type: 'closeRun' }).state);
  delete h.domus.interlude!.events;
  h.domus.gauges.denars = 5000;
  return h;
}

/** Forces the next tessera of a client to a value, then uses it on an action. */
function operate(g: GameState, clientId: string, actionId: string, value: number, extra: Record<string, unknown> = {}) {
  const s = structuredClone(g);
  const t = s.domus.interlude!.tesserae.find((x) => x.ownerId === clientId && !x.used)!;
  t.value = value;
  t.quality = 'healthy';
  return ok(s, { type: 'assignTessera', tesseraId: t.id, actionId, ...extra } as Parameters<typeof reduceGame>[2]);
}

const byClass = (g: GameState, classId: string) => g.domus.roster.find((c) => c.classId === classId && c.status === 'active')!;

describe('Chrome (GDD §6.5, campaign L12)', () => {
  it('fitting an implant: paid up front, Load counted, Gladiators carry Ferro lighter', () => {
    const g = home();
    const med = byClass(g, 'medicus');
    const r = operate(g, med.id, 'valetudinarium.fit', 6, { implantId: 'subdermal-lorica' });
    const m = r.state.domus.roster.find((c) => c.id === med.id)!;
    expect(m.implants).toEqual([{ id: 'subdermal-lorica', kind: 'ferro' }]);
    expect(chromeLoad(catalog, m)).toBe(2);
    expect(r.state.domus.gauges.denars).toBe(5000 - catalog.implants['subdermal-lorica']!.price);
    const gl = byClass(g, 'gladiator');
    const r2 = operate(g, gl.id, 'valetudinarium.fit', 6, { implantId: 'mantis-blades' });
    expect(chromeLoad(catalog, r2.state.domus.roster.find((c) => c.id === gl.id)!)).toBe(2);
    // One implant per body slot.
    expect(reason(r.state, { type: 'assignTessera', tesseraId: r.state.domus.interlude!.tesserae.find((t) => t.ownerId === 'domus')!.id, actionId: 'valetudinarium.fit', characterId: med.id, implantId: 'subdermal-lorica' })).toMatch(/skin slot is taken/);
  });

  it('a botched operation leaves a Scar and no implant', () => {
    const g = home();
    const med = byClass(g, 'medicus');
    const r = operate(g, med.id, 'valetudinarium.fit', 1, { implantId: 'garum-filter' });
    const m = r.state.domus.roster.find((c) => c.id === med.id)!;
    expect(m.implants).toBeUndefined();
    expect(m.scars.length).toBe(med.scars.length + 1);
  });

  it('Load lowers the Resolve threshold in combat; implant cards join the fight outside the deck', () => {
    let g = home();
    const gl = byClass(g, 'gladiator');
    g = operate(g, gl.id, 'valetudinarium.fit', 6, { implantId: 'mantis-blades' }).state;
    g = ok(ok(g, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    g = ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
    const mem = g.run!.party.find((m) => m.characterId === gl.id)!;
    expect(mem.deck.some((c) => c.defId.startsWith('implant.'))).toBe(false);
    const enc = encounterFromRun(catalog, g, catalog.encounters['l1-alley-knives']!, 1);
    const ally = enc.allies.find((a) => a.unitId === gl.id)!;
    expect(ally.deck!.filter((id) => id.startsWith('implant.'))).toEqual(['implant.mantis-burst', 'implant.cut-down']);
    expect(ally.chromeLoad).toBe(2);
    const c = engine.start(enc).state;
    const u = c.units[gl.id]!;
    expect(u.chromeLoad).toBe(2);
    expect(u.implants).toEqual(['mantis-blades']);
  });

  it('Subdermal Lorica: +10 max HP at home and 4 Block at the start of every fight', () => {
    let g = home();
    const med = byClass(g, 'medicus');
    g = operate(g, med.id, 'valetudinarium.fit', 6, { implantId: 'subdermal-lorica' }).state;
    g = ok(ok(g, { type: 'payKalends' }).state, { type: 'endInterlude' }).state;
    g = ok(ok(g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
    const mem = g.run!.party.find((m) => m.characterId === med.id)!;
    expect(mem.maxHp).toBe(catalog.classes.medicus!.hp + 10);
    const c = engine.start(encounterFromRun(catalog, g, catalog.encounters['l1-alley-knives']!, 1)).state;
    expect(c.units[med.id]!.block).toBe(4);
  });

  it('Aurum costs 40 at every Kalends and gives Dignitas once', () => {
    const g = home();
    const au = byClass(g, 'augur');
    const r = operate(g, au.id, 'valetudinarium.fit', 6, { implantId: 'argus-optics' });
    expect(r.state.domus.gauges.dignitas).toBe(g.domus.gauges.dignitas + 3);
    expect(kalendsToPay(r.state) - kalendsToPay(g)).toBe(RULES.aurumUpkeep);
  });

  it('the Claudia pledge: Ferro only, free now, taken back at a missed Kalends', () => {
    const g = home();
    const gl = byClass(g, 'gladiator');
    const s = structuredClone(g);
    const t = s.domus.interlude!.tesserae.find((x) => x.ownerId === gl.id)!;
    expect(reason(s, { type: 'assignTessera', tesseraId: t.id, actionId: 'valetudinarium.fit', implantId: 'argus-optics', pegged: true })).toMatch(/Only Ferro/);
    const r = operate(g, gl.id, 'valetudinarium.fit', 6, { implantId: 'mantis-blades', pegged: true });
    expect(r.state.domus.gauges.denars).toBe(5000);
    const missed = ok(r.state, { type: 'missKalends' });
    expect(missed.events.some((e) => e.type === 'ImplantRemoved' && e.payload.cause === 'repossessed')).toBe(true);
    expect(missed.state.domus.roster.find((c) => c.id === gl.id)!.implants).toBeUndefined();
  });

  it('Treat a Scar costs 600 and restores the stat a Scar took; Detox sheds Stress', () => {
    const g = home();
    const au = structuredClone(g);
    const c = byClass(au, 'augur');
    c.scars = ['hollow-look'];
    c.stats.voice -= 1;
    c.stressCarry = 50;
    c.stats.craft = 0;
    c.stats.resolve = 0;
    const r = operate(au, c.id, 'valetudinarium.treat', 6, { scarId: 'hollow-look' });
    const healed = r.state.domus.roster.find((x) => x.id === c.id)!;
    expect(healed.scars).toEqual([]);
    expect(healed.stats.voice).toBe(catalog.classes.augur!.stats.voice);
    expect(r.state.domus.gauges.denars).toBe(5000 - 600);
    const d = operate(au, c.id, 'valetudinarium.detox', 6);
    expect(d.state.domus.roster.find((x) => x.id === c.id)!.stressCarry).toBe(20);
  });

  it('the Valetudinarium is closed in the Munus Zero', () => {
    const g = home();
    g.domus.lustrum = 0;
    const t = g.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    expect(reason(g, { type: 'assignTessera', tesseraId: t.id, actionId: 'valetudinarium.detox' })).toMatch(/Lustrum I/);
  });
});

describe('Scars (GDD §6.6, campaign L12)', () => {
  it('Crushed Arm: −1 Brawn and Arms implants weigh +1', () => {
    let g = home();
    const gl = byClass(g, 'gladiator');
    g = operate(g, gl.id, 'valetudinarium.fit', 6, { implantId: 'mantis-blades' }).state;
    // A Scar from an event goes through the same path as a run Scar.
    const s = structuredClone(g);
    s.domus.roster = s.domus.roster.map((c) => (c.id === gl.id ? c : { ...c, status: 'bench' as const }));
    const ch = s.domus.roster.find((c) => c.id === gl.id)!;
    const before = { brawn: ch.stats.brawn, load: chromeLoad(catalog, ch) };
    s.domus.interlude!.events = ['scar-test'];
    const cat2 = { ...catalog, events: { ...catalog.events, 'scar-test': { id: 'scar-test', category: 'personal', speaker: 'lares', speakerName: 'The Lares', text: 't', left: { label: 'a', effects: [{ op: 'scar', scar: 'crushed-arm' }] }, right: { label: 'b', effects: [] }, conditions: [], weight: 0, scope: 'domus' } } } as typeof catalog;
    const after = reduceGame(cat2, s, { type: 'chooseDomusEvent', side: 'left' }).state.domus.roster.find((c) => c.id === gl.id)!;
    expect(after.stats.brawn).toBe(before.brawn - 1);
    expect(chromeLoad(catalog, after)).toBe(before.load + 1);
  });

  it('the fourth Scar breaks the client: gone from the house', () => {
    const g0 = newGame(catalog, loadNewGame(catalog), 7);
    g0.profile.flags.munusZeroDone = true;
    g0.domus.lustrum = 1;
    const s = structuredClone(ok(ok(g0, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state);
    const m = s.run!.party[0]!;
    m.scars = ['tremor', 'night-terrors', 'cold-lungs', 'burned-fibula'];
    s.run!.phase = { kind: 'debrief', outcome: 'success' };
    const r = ok(s, { type: 'closeRun' });
    expect(r.events.some((e) => e.type === 'ClientBroken')).toBe(true);
    expect(r.state.domus.roster.find((c) => c.id === m.characterId)!.status).toBe('gone');
  });

  it('Blind Eye hides the farthest enemy; Argus Optics reads two intents ahead', async () => {
    const { crewSight, upcomingIntents } = await import('@aes/engine');
    const enc = structuredClone(catalog.encounters['subura-opening']!);
    enc.allies[0]!.scars = ['blind-eye'];
    enc.allies[1]!.implants = ['argus-optics'];
    const c = engine.start(enc).state;
    expect(crewSight(catalog, c)).toEqual({ ahead: 2, hideFar: true });
    const enemy = Object.values(c.units).find((u) => u.side === 'enemy')!;
    const pattern = catalog.enemies[enemy.defId]!.pattern;
    const idx = enemy.intent!.patternIndex;
    expect(upcomingIntents(catalog, c, enemy.id, 2)).toEqual([pattern[(idx + 1) % pattern.length], pattern[(idx + 2) % pattern.length]]);
  });
});
