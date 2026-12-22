import { loadNewGame } from '@aes/content';
import { contractOffers, fromSave, newGame, pathStatus, reduceGame, RULES, toSave, totalDebt, type Faction, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog } from './support';

const ok = (g: GameState, a: Parameters<typeof reduceGame>[2]) => {
  const r = reduceGame(catalog, g, a);
  if (r.events[0]?.type === 'ActionRejected') throw new Error(String(r.events[0].payload.reason));
  return r;
};
const house = (lustrum: 1 | 2 | 3, seed = 7): GameState => {
  const g = newGame(catalog, loadNewGame(catalog), seed);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = lustrum;
  return g;
};
/** Signs the contract at `index` and closes it with this outcome, without playing it. */
const closeContract = (g: GameState, index: number, outcome: 'success' | 'extracted' | 'failed'): GameState => {
  const s = ok(g, { type: 'signContract', index }).state;
  s.run!.phase = { kind: 'debrief', outcome };
  return ok(s, { type: 'closeRun' }).state;
};

describe('Alliances (Honores M1)', () => {
  it('a contract won pleases its patron and annoys the rival; Extract costs standing; a wipe moves nothing', () => {
    const g = house(1);
    const i = contractOffers(catalog, g).findIndex((o) => o.patron === 'collegia' || o.patron === 'cornelia');
    const patron = contractOffers(catalog, g)[i]!.patron;
    const rival: Faction = patron === 'collegia' ? 'curia' : 'flavia';
    expect(closeContract(g, i, 'success').domus.alliances).toEqual({ [patron]: 8, [rival]: -3 });
    expect(closeContract(g, i, 'extracted').domus.alliances).toEqual({ [patron]: -4 });
    expect(closeContract(g, i, 'failed').domus.alliances).toEqual({});
  });

  it('one offer always comes from the force the house stands best with, if its door is open', () => {
    for (const f of ['curia', 'legio', 'collegia', 'augurum', 'cornelia', 'claudia', 'flavia'] as Faction[])
      for (let seed = 1; seed <= 40; seed++) {
        const g = house(2, seed);
        g.domus.alliances[f] = 10;
        expect(contractOffers(catalog, g).map((o) => o.patron), `${f} seed ${seed}`).toContain(f);
      }
    const shut = house(2);
    shut.domus.alliances.collegia = 40;
    shut.domus.gauges.dignitas = 80;
    expect(contractOffers(catalog, shut).map((o) => o.patron)).not.toContain('collegia');
  });

  it('every force that opens an ending can reach 60: the Comitia (+20) and five contracts across Lustra II and III', () => {
    for (const f of ['curia', 'legio', 'collegia', 'augurum'] as Faction[]) {
      const g = house(2);
      g.domus.alliances[f] = 20;
      for (let k = 0; k < 5; k++) {
        g.domus.lustrum = k < 3 ? 2 : 3;
        g.domus.cursus.munus = k % 3;
        const i = contractOffers(catalog, g).findIndex((o) => o.patron === f);
        g.domus.alliances = closeContract(g, i, 'success').domus.alliances;
      }
      expect(g.domus.alliances[f], f).toBeGreaterThanOrEqual(60);
    }
  });

  it('principal is bought back 500 at a time in an Interlude; the last payment is what is left', () => {
    const g = closeContract(house(1), 0, 'failed');
    delete g.domus.interlude!.events;
    g.domus.gauges.denars = 1200;
    const line = g.domus.debt[0]!;
    const before = totalDebt(g);
    const s = ok(g, { type: 'payPrincipal', creditor: line.creditor }).state;
    expect(totalDebt(s)).toBe(before - RULES.payPrincipalStep);
    expect(s.domus.gauges.denars).toBe(700);
    s.domus.debt[0]!.principal = 200;
    const last = ok(s, { type: 'payPrincipal', creditor: line.creditor }).state;
    expect(last.domus.debt[0]!.principal).toBe(0);
    expect(last.domus.gauges.denars).toBe(500);
    expect(reduceGame(catalog, last, { type: 'payPrincipal', creditor: line.creditor }).events[0]!.type).toBe('ActionRejected');
  });

  it('Paths: requirements are read from the house, story secrets stay hidden until found', () => {
    const g = house(2);
    const path = (id: string) => pathStatus(catalog, g).find((p) => p.id === id)!;
    expect(path('exile').open).toBe(true);
    expect(path('consul').open).toBe(false);
    g.domus.alliances.curia = 60;
    g.domus.gauges.dignitas = 50;
    g.domus.flags['comitia2-law'] = true;
    expect(path('consul').open).toBe(false);
    g.domus.flags.amnesty = true;
    expect(path('consul').open).toBe(true);
    delete g.domus.flags.amnesty;
    g.domus.debt = [{ creditor: 'flavia', principal: 15000, rate: 0.015, missed: 0 }];
    expect(path('consul').open).toBe(true);
    expect(path('tabulae-novae').requires.at(-1)).toMatchObject({ hidden: true, met: false });
    g.domus.flags.ledgers_found = true;
    expect(path('tabulae-novae').requires.at(-1)).toMatchObject({ hidden: false, met: true });
  });

  it('save 4 → 5: the unused Comitia field goes; Lustrum III owes Comitia II; a house stuck after munus 12 steps back', () => {
    const v4 = (l: 1 | 2 | 3, munus: number) => {
      const g = house(l) as any;
      g.domus.comitia = {};
      g.domus.cursus = { munus, missedInARow: 0, ...(l > 1 ? { comitia: { '1': 'flavia' } } : {}) };
      return fromSave({ version: 4, savedAt: 'x', game: g }).domus as any;
    };
    expect(v4(1, 2).comitia).toBeUndefined();
    expect(v4(1, 2).cursus).toEqual({ munus: 2, missedInARow: 0 });
    expect(v4(2, 1).cursus).toEqual({ munus: 1, missedInARow: 0, comitia: { '1': 'flavia' } });
    expect(v4(3, 1).cursus).toMatchObject({ munus: 1, comitiaDue: 2 });
    expect(v4(3, 4).cursus).toMatchObject({ munus: 3, comitiaDue: 2 });
    const now = house(3);
    expect(fromSave(toSave(now, 'x'))).toEqual(now);
  });
});
