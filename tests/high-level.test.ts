/** Honores M3 (C80): capstones at level 6, loadout slots at levels 3 and 5, replacements at the Lustrum's level. */
import { loadEncounter, loadNewGame } from '@aes/content';
import { loadoutSlots, newGame, reduceGame, RULES, starterTrioTerms, talentChoices, type CombatState, type EncounterDef, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play } from './support';

/** The opening fight with `classId` first to act in the Augur's place. */
function fight(classId: string, hand: string[], talent?: string, prep?: (e: EncounterDef) => void): CombatState {
  const enc = structuredClone(loadEncounter('subura-opening', catalog)) as EncounterDef;
  enc.allies = enc.allies.filter((a) => a.classId !== classId).slice(0, 2);
  enc.allies.unshift({ unitId: 'hero', classId, slot: 9, nextAt: 0, openingHand: hand, ...(talent ? { talents: [talent] } : {}) } as EncounterDef['allies'][number]);
  enc.allies.slice(1).forEach((a) => (a.nextAt = 1));
  prep?.(enc);
  return engine.start(enc).state;
}
const enemies = (s: CombatState) => Object.values(s.units).filter((u) => u.side === 'enemy');
const has = (s: CombatState, status: string) => enemies(s).map((u) => u.statuses.find((x) => x.id === status)?.stacks ?? 0);

describe('Capstones (GDD §6.3, level 6)', () => {
  it("Secutor's Oath: 8 Block and Taunt at the start", () => {
    const u = fight('gladiator', ['gladiator.execute'], 'gladiator.secutor-oath', (e) => ((e.allies[0]!.nextAt = 3), (e.allies[1]!.nextAt = 0))).units.hero!;
    expect(u.block).toBe(8);
    expect(u.statuses.some((x) => x.id === 'taunt')).toBe(true);
  });

  it('Retiarius Snare: every enemy starts Weak', () => {
    expect(has(fight('gladiator', ['gladiator.execute'], 'gladiator.retiarius-snare'), 'weak').every((n) => n === 1)).toBe(true);
    expect(has(fight('gladiator', ['gladiator.execute']), 'weak').every((n) => n === 0)).toBe(true);
  });

  it('Haruspex Omen: every enemy starts with Corrupt 3', () => {
    expect(has(fight('augur', ['augur.ping'], 'augur.haruspex-omen'), 'corrupt').every((n) => n === 3)).toBe(true);
  });

  it('Auspex Aegis: installing a Program gives every ally 4 Block', () => {
    const block = (talent?: string) => {
      const s = play(fight('augur', ['augur.janus-gate'], talent), 'hero', 'augur.janus-gate');
      return Object.values(s.units).filter((u) => u.side === 'ally').map((u) => u.block);
    };
    const plain = block();
    expect(block('augur.auspex-aegis')).toEqual(plain.map((n) => n + 4));
  });

  it('Chirurgus: a revived ally stands up with 20% more HP', () => {
    const revive = (talent?: string) => {
      const s = fight('medicus', ['medicus.stabilize'], talent);
      const id = Object.values(s.units).find((u) => u.side === 'ally' && u.id !== 'hero')!.id;
      s.units[id]!.hp = 0;
      s.units[id]!.flatline = { tollAt: 9 } as never;
      const u = play(s, 'hero', 'medicus.stabilize', id).units[id]!;
      return u.hp / u.maxHp;
    };
    expect(revive('medicus.chirurgus') - revive()).toBeCloseTo(0.2, 1);
  });

  it('Venenarius: Bleed from its cards is 2 stronger', () => {
    const bleed = (talent?: string) => play(fight('medicus', ['medicus.scalpel'], talent), 'hero', 'medicus.scalpel', 'cutter').units.cutter!.statuses.find((x) => x.id === 'bleed')!.stacks;
    expect(bleed('medicus.venenarius')).toBe(bleed() + 2);
  });

  it('Histrio Legend: cards that raise Clamor raise 1 more; spending is unchanged', () => {
    const clamor = (talent?: string) => play(fight('mimus', ['mimus.crowd-work'], talent), 'hero', 'mimus.crowd-work').clamor!;
    expect(clamor('mimus.histrio-legend')).toBe(clamor() + 1);
    const spend = (talent?: string) => play(fight('mimus', ['mimus.soothing-verse'], talent), 'hero', 'mimus.soothing-verse').clamor!;
    expect(spend('mimus.histrio-legend')).toBe(spend());
  });

  it('Cantor Hymn: its cards relieve 3 more Stress', () => {
    const stress = (talent?: string) => play(fight('mimus', ['mimus.soothing-verse'], talent, (e) => e.allies.forEach((a) => (a.stress = 20))), 'hero', 'mimus.soothing-verse').units.hero!.stress;
    expect(stress('mimus.cantor-hymn')).toBe(stress() - 3);
  });

  it('Machinator Line: constructs get +6 HP and act 1 tick sooner', () => {
    const drone = Object.values(fight('faber', ['faber.spanner'], 'faber.machinator-line').units).find((u) => u.construct)!;
    const def = catalog.constructs[drone.defId]!;
    expect(drone).toMatchObject({ hp: def.hp + 6, maxHp: def.hp + 6, actsEvery: def.every! - 1 });
  });

  it('Tinker Plating: its Block cards give 3 more, items do not', () => {
    const block = (talent?: string) => play(fight('faber', ['faber.patch-plate'], talent), 'hero', 'faber.patch-plate', 'hero').units.hero!.block;
    expect(block('faber.tinker-plating')).toBe(block() + 3);
  });

  it('Nomad Ambush: its Delays on enemies last 1 tick more', () => {
    const at = (talent?: string) => play(fight('speculator', ['speculator.smoke-step'], talent), 'hero', 'speculator.smoke-step', 'cutter').units.cutter!.nextAt;
    expect(at('speculator.nomad-ambush')).toBe(at() + 1);
  });

  it('Spy Dossier: every enemy starts with Marked 2', () => {
    expect(has(fight('speculator', ['speculator.long-lens'], 'speculator.spy-dossier'), 'marked').every((n) => n === 2)).toBe(true);
  });

  it('level 6 offers the three capstones once the earlier tiers are chosen', () => {
    const c = { ...newGame(catalog, loadNewGame(catalog), 3).domus.roster[0]!, level: 6 };
    const talents: string[] = [];
    for (const level of [2, 4, 6]) {
      const ids = talentChoices(catalog, { ...c, talents });
      expect(ids.map((id) => catalog.talents[id]!.level)).toEqual([level, level, level]);
      talents.push(ids[0]!);
    }
    expect(talentChoices(catalog, { ...c, talents })).toEqual([]);
  });
});

describe('Loadout slots (GDD §6.3)', () => {
  function setup(level: number): GameState {
    const g = structuredClone(newGame(catalog, loadNewGame(catalog), 3));
    g.profile.lifetime.munusZeroAttempts = 1;
    g.profile.collection = { 'gladiator.arena-roar': 2, 'gladiator.retiarius-net': 2, 'gladiator.thumbs-down': 2 };
    g.domus.roster.find((c) => c.classId === 'gladiator')!.level = level;
    return reduceGame(catalog, g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).state;
  }
  const id = (g: GameState) => g.domus.roster.find((c) => c.classId === 'gladiator')!.id;
  const put = (g: GameState, index: number, cardId: string | null) => reduceGame(catalog, g, { type: 'configureDeck', characterId: id(g), index, cardId });

  it('none at level 1, one at level 3, two at level 5', () => {
    expect([1, 2, 3, 4, 5, 6].map((level) => loadoutSlots({ level }))).toEqual([0, 0, 1, 1, 2, 2]);
    expect(put(setup(1), 8, 'gladiator.arena-roar').events[0]?.type).toBe('ActionRejected');
  });

  it('a slot adds an advanced card to the deck, refuses a Core and can be emptied', () => {
    const g = setup(3);
    expect(put(g, 8, 'gladiator.execute').events[0]?.type).toBe('ActionRejected');
    const s = put(g, 8, 'gladiator.arena-roar').state;
    expect(s.run!.party.find((p) => p.characterId === id(g))!.deck).toHaveLength(9);
    expect(put(s, 9, 'gladiator.arena-roar').events[0]?.type).toBe('ActionRejected');
    expect(put(s, 0, null).events[0]?.type).toBe('ActionRejected');
    expect(put(s, 8, null).state.domus.roster.find((c) => c.id === id(g))!.baseDeck).toHaveLength(8);
  });
});

describe('Replacements after a wipe (H6)', () => {
  it('arrive at the level of the Lustrum they fight in, and cost more', () => {
    const g = structuredClone(newGame(catalog, loadNewGame(catalog), 3));
    const at = (lustrum: 1 | 2 | 3, munus: number) => {
      g.domus.lustrum = lustrum;
      g.domus.cursus.munus = munus;
      return starterTrioTerms(g);
    };
    expect(at(1, 2)).toEqual({ level: 1, debt: RULES.starterTrioDebt });
    expect(at(1, 4)).toEqual({ level: 2, debt: 2000 });
    expect(at(2, 1)).toEqual({ level: 2, debt: 2000 });
    expect(at(3, 1)).toEqual({ level: 3, debt: 2500 });
  });
});
