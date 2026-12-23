/** The masks of the fallen houses and the full build (DECISIONS C100). */
import { buildDeck, builds, loadNewGame } from '@aes/content';
import { contractOffers, encounterFromRun, fullBuild, newGame, pastHouses, rebuildHouse, reduceGame, RULES, runPayout, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine } from './support';

const act = (g: GameState, a: Parameters<typeof reduceGame>[2]) => reduceGame(catalog, g, a);
const with_ = (g: GameState, ...ids: string[]) => {
  const s = structuredClone(g);
  s.profile.imagines = ids;
  return s;
};

function lustrum(): GameState {
  const g = newGame(catalog, loadNewGame(catalog), 2111);
  g.profile.flags.munusZeroDone = true;
  g.domus.lustrum = 1;
  return g;
}
const signed = (g: GameState) => act(g, { type: 'signContract', index: 0 }).state;
const fight = (g: GameState) => encounterFromRun(catalog, act(signed(g), { type: 'setOut' }).state, catalog.encounters['subura-opening']!, 1);

describe('masks of the past houses', () => {
  it('wait for the houses that came before, then cost Memoria like the others', () => {
    const g = lustrum();
    g.profile.memoria = 99;
    g.domus.interlude = { ...({} as NonNullable<GameState['domus']['interlude']>), tesserae: [] };
    expect(String(act(g, { type: 'buyImago', imagoId: 'choragus' }).events[0]?.payload.reason)).toMatch(/after 1 past house$/);
    const next = rebuildHouse(catalog, loadNewGame(catalog), g, 5);
    expect(pastHouses(next)).toBe(1);
    next.domus.interlude = g.domus.interlude;
    expect(act(next, { type: 'buyImago', imagoId: 'choragus' }).state.profile.imagines).toEqual(['choragus']);
    expect(String(act(next, { type: 'buyImago', imagoId: 'pontifex' }).events[0]?.payload.reason)).toMatch(/after 4 past houses$/);
  });

  it('Centurion, Aedile, Censor: more HP, better pay, faster lessons', () => {
    const g = lustrum();
    expect(signed(with_(g, 'centurion')).run!.party[0]!.maxHp).toBe(signed(g).run!.party[0]!.maxHp + RULES.centurionHp);
    const pay = contractOffers(catalog, g).map((o) => o.denars);
    expect(contractOffers(catalog, with_(g, 'aedile')).map((o) => o.denars)).toEqual(pay.map((d) => Math.round((d * (1 + RULES.aedileFeePct)) / 10) * 10));
    const done = structuredClone(signed(g));
    done.run!.phase = { kind: 'debrief', outcome: 'success' };
    const xp = runPayout(catalog, done)!.clients[0]!.xp;
    expect(runPayout(catalog, with_(done, 'censor'))!.clients[0]!.xp).toBe(Math.round(xp * (1 + RULES.censorXpPct)));
  });

  it('Tribune opens every fight with Block; Matron heals after it', () => {
    const c = engine.start(fight(with_(lustrum(), 'tribune'))).state;
    const plain = engine.start(fight(lustrum())).state;
    // Whoever acts first clears their Block as the turn opens (§5.4).
    for (const u of Object.values(plain.units).filter((x) => x.side === 'ally' && x.id !== plain.active?.unitId)) expect(c.units[u.id]!.block).toBe(u.block + RULES.tribuneBlock);

    const won = structuredClone(act(signed(lustrum()), { type: 'setOut' }).state);
    const combat = structuredClone(plain);
    combat.result = 'victory';
    for (const u of Object.values(combat.units)) if (u.side === 'ally') u.hp = 10;
    const node = won.run!.map!.nodes.find((n) => n.type === 'combat')!;
    won.run!.combat = combat;
    won.run!.phase = { kind: 'combat', nodeId: node.id } as NonNullable<GameState['run']>['phase'];
    won.run!.position = node.id;
    const hp = (g: GameState) => act(g, { type: 'collect' }).state.run!.party.map((m) => m.hp);
    const healed = hp(with_(won, 'matron'));
    hp(won).forEach((h, i) => expect(healed[i]).toBe(h + Math.floor(won.run!.party[i]!.maxHp * RULES.matronHealPct)));
  });
});

describe('full build', () => {
  it('every ready-made build is one; its anchor alone or its cards without the anchor are not', () => {
    for (const b of Object.values(builds)) {
      const deck = buildDeck(catalog, b.id);
      expect(fullBuild(catalog, deck), b.id).toBe(b.id);
      expect(fullBuild(catalog, deck.filter((id) => !catalog.cards[id]!.anchor)), b.id).toBeUndefined();
      expect(fullBuild(catalog, deck.filter((id) => catalog.cards[id]!.anchor || !catalog.cards[id]!.builds)), b.id).toBeUndefined();
    }
  });

  it('Primipilus and Choragus only help a client with a full build', () => {
    const base = structuredClone(catalog.encounters['subura-opening']!);
    const hit = (full: boolean, boons: object) => {
      const enc = structuredClone(base);
      for (const a of enc.allies) if (full) a.fullBuild = true;
      let s = structuredClone(engine.start({ ...enc, boons }).state);
      for (let k = 0; k < 20 && s.active?.unitId !== 'gladiator'; k++) s = engine.reduce(s, s.active ? { type: 'endTurn' } : { type: 'advance' }).state;
      const id = Object.keys(s.cards).find((c) => s.cards[c]!.defId === 'gladiator.gladius-thrust')!;
      const u = s.units[s.active!.unitId]!;
      u.deck!.hand = [id];
      u.cue = { bonus: [], fromId: 'augur', cardId: 'x' };
      const foe = Object.values(s.units).find((x) => x.side === 'enemy' && !x.dead)!;
      foe.block = 0;
      foe.hp = foe.maxHp = 200;
      return 200 - engine.reduce(s, { type: 'playCard', cardId: id, targetId: foe.id }).state.units[foe.id]!.hp;
    };
    const plain = hit(true, {});
    expect(hit(true, { hitDamage: 3 })).toBe(plain + 3);
    expect(hit(true, { comboDamage: 5 })).toBe(plain + 5);
    expect(hit(false, { hitDamage: 3, comboDamage: 5 })).toBe(hit(false, {}));
  });
});
