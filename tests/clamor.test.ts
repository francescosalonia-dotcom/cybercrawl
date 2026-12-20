import { loadNewGame } from '@aes/content';
import { newGame, reduceGame, runPayout, RULES, spectacleBonus, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};

/** A Lustrum I house that signed a Spectacle contract, in its debrief with this crowd. */
function spectacle(total: number, fights: number, outcome: 'success' | 'extracted' = 'success'): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  const s = structuredClone(ok(g, { type: 'startRun', munusId: 'subura-spectacle', seed: 7 }).state);
  s.run!.contract = { munusId: 'subura-spectacle', patron: 'flavia', district: 'subura', denars: 1000, xp: 40, risk: 2, seed: 7 };
  s.run!.clamor = { total, fights };
  s.run!.phase = { kind: 'debrief', outcome };
  return s;
}

describe('Clamor and Spectacle munera (D7, campaign L15)', () => {
  it('Spectacle pays +5% of the fee per point of mean Clamor above 8', () => {
    expect(spectacleBonus(1000, 8)).toBe(0);
    expect(spectacleBonus(1000, 12.6)).toBe(Math.round(1000 * RULES.spectacleClamorPct * 4));
    const loud = runPayout(catalog, spectacle(36, 3))!;
    expect(loud.clamor).toEqual({ mean: 12, bonus: 200 });
    expect(loud.fee).toBe(1200);
    const quiet = runPayout(catalog, spectacle(12, 3))!;
    expect(quiet.fee).toBe(1000);
    // Only on a full success: an Extract gets 40% and no crowd bonus.
    expect(runPayout(catalog, spectacle(36, 3, 'extracted'))!.fee).toBe(400);
  });

  it('the footage of the munus sells at the Forum by the crowd it drew', () => {
    const home = structuredClone(ok(spectacle(30, 3), { type: 'closeRun' }).state);
    expect(home.domus.flags.footage).toBe(10);
    delete home.domus.interlude!.events;
    const t = home.domus.interlude!.tesserae.find((x) => x.ownerId !== 'domus')!;
    t.value = 6;
    const before = home.domus.gauges.denars;
    const r = ok(home, { type: 'assignTessera', tesseraId: t.id, actionId: 'forum.footage' });
    const band = r.state.domus.interlude!.last!.band;
    const base = { complication: 0, costly: 120, success: 220, exceptional: 320 }[band];
    expect(r.state.domus.gauges.denars - before).toBe(base + (band === 'complication' ? 0 : 10 * RULES.footagePerClamor));
    expect(r.state.domus.flags.footage).toBeUndefined();
  });
});
