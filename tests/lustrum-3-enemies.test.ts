/** Honores M9 (C86): the enemies of Lustrum III use the crew's Flatlines, its dead and its purse. */
import { loadEncounter, loadNewGame } from '@aes/content';
import { encounterFromRun, intentLabel, newGame, reduceGame, RULES, scaledDamage, shadeEffects, type CombatState, type EncounterDef, type GameState } from '@aes/engine';
import { describe, expect, it } from 'vitest';
import { catalog, engine, play } from './support';

type Foe = { enemyId: string; intent: string; nextAt?: number; hp?: number };

/** The opening crew against these enemies; each one starts on `intent`. */
function fight(foes: Foe[], prep?: (e: EncounterDef) => void): CombatState {
  const enc = structuredClone(loadEncounter('subura-opening', catalog)) as EncounterDef;
  enc.enemies = foes.map((f, i) => ({
    unitId: `e${i + 1}`,
    enemyId: f.enemyId,
    slot: i + 1,
    nextAt: f.nextAt ?? 1,
    hp: f.hp ?? 60,
    patternStart: catalog.enemies[f.enemyId]!.pattern.indexOf(f.intent),
  }));
  enc.allies.forEach((a, i) => {
    a.nextAt = 5 + i;
    delete a.openingHand;
  });
  prep?.(enc);
  return engine.start(enc).state;
}
const advance = (s: CombatState) => engine.reduce(s, { type: 'advance' }).state;
const handed = (s: CombatState, unit: string, defId: string) => {
  const c = structuredClone(s);
  c.cards['t1'] = { id: 't1', defId, ownerId: unit };
  c.units[unit]!.deck!.hand.push('t1');
  return c;
};
/** `unit` on the ground, its Toll at `tollAt`. */
const downed = (s: CombatState, unit: string, tollAt: number) => {
  const c = structuredClone(s);
  Object.assign(c.units[unit]!, { hp: 0, block: 0, flatline: { tollAt } });
  return c;
};
const lost = (s: CombatState) => Object.values(s.units).filter((u) => u.side === 'ally').reduce((n, u) => n + u.maxHp - u.hp, 0);

describe('Tiber Ferryman: Execute the Fallen (GDD §5.7)', () => {
  it('a client on the ground: the Toll comes 3 ticks sooner, never at once', () => {
    const s0 = fight([{ enemyId: 'tiber-ferryman', intent: 'ferryman.fare' }]);
    expect(advance(downed(s0, 'medicus', 12)).units.medicus!.flatline!.tollAt).toBe(9);
    const close = advance(downed(s0, 'medicus', 2));
    expect(close.units.medicus!.flatline!.tollAt).toBe(close.tick + 1);
  });

  it('nobody down: a plain blow on the weakest client; a Flatline makes it turn at once', () => {
    let s = fight([{ enemyId: 'tiber-ferryman', intent: 'ferryman.fare', nextAt: 4 }, { enemyId: 'garden-hound', intent: 'hound.maul' }]);
    const weakest = s.units.e1!.intent!.targetId!;
    const alone = advance(fight([{ enemyId: 'tiber-ferryman', intent: 'ferryman.fare' }]));
    expect(lost(alone)).toBe(15);
    const prey = s.units.e2!.intent!.targetId!;
    s = structuredClone(s);
    s.units[prey]!.hp = 1;
    s = advance(s);
    expect(s.units[prey]!.flatline).toBeDefined();
    expect(s.units.e1!.intent!.targetId).toBe(prey);
    expect(weakest).toBeTruthy();
  });
});

describe('Engram Shade', () => {
  it('plays the card it wears: harm to the client, care to itself, and the label says the real number', () => {
    const s = fight([{ enemyId: 'engram-shade', intent: 'shade.echo' }]);
    const blow = shadeEffects(catalog, 'gladiator.gladius-thrust').harm[0]!;
    expect(blow).toEqual({ op: 'damage', amount: Math.round(5 * RULES.shadeDamage) });
    expect(intentLabel(catalog, s, 'shade.echo', 'e1')).toBe(`Gladius Thrust ${blow.op === 'damage' ? blow.amount : 0}`);
    expect(lost(advance(s))).toBe(blow.op === 'damage' ? blow.amount : -1);
    expect(shadeEffects(catalog, 'medicus.patch')).toMatchObject({ harm: [{ op: 'damage', amount: RULES.shadeTouch }] });
    expect(shadeEffects(catalog, 'medicus.patch').self.length).toBeGreaterThan(0);
  });

  it('every card of every class works as an echo', () => {
    for (const c of Object.values(catalog.cards)) {
      if (c.type === 'glitch') continue;
      const s = fight([{ enemyId: 'engram-shade', intent: 'shade.echo' }]);
      s.units.e1!.shade = { cardId: c.id };
      const after = advance(s);
      expect(lost(after), c.id).toBeGreaterThan(0);
      expect(intentLabel(catalog, s, 'shade.echo', 'e1').length, c.id).toBeLessThanOrEqual(28);
    }
  });

  it('takes the name and the card of the latest dead of the house, each Shade a different one', () => {
    const g: GameState = newGame(catalog, loadNewGame(catalog), 2111);
    g.profile.flags.munusZeroDone = true;
    g.domus.lustrum = 3;
    g.domus.manes = [
      { characterId: 'x1', name: 'Old Marcus', classId: 'augur', level: 3, lastWords: '', lustrum: 1, cardId: 'augur.ping' },
      { characterId: 'x2', name: 'Livia Sura', classId: 'gladiator', level: 2, lastWords: '', lustrum: 2, cardId: 'gladiator.execute' },
    ];
    const run = reduceGame(catalog, reduceGame(catalog, g, { type: 'signContract', index: 0 }).state, { type: 'setOut' }).state;
    const enc = structuredClone(catalog.encounters['c1-ferry-queue']!) as EncounterDef;
    enc.enemies = [1, 2, 3].map((k) => ({ unitId: `s${k}`, enemyId: 'engram-shade', slot: k, nextAt: 3 }));
    const s = engine.start(encounterFromRun(catalog, run, enc, 1)).state;
    expect([1, 2, 3].map((k) => [s.units[`s${k}`]!.name, s.units[`s${k}`]!.shade!.cardId])).toEqual([
      ['Shade of Livia', 'gladiator.execute'],
      ['Shade of Old', 'augur.ping'],
      ['Engram Shade', 'gladiator.gladius-thrust'],
    ]);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('Cults, Claudia and the river', () => {
  it('Acolyte of Dis: feeds when a client Flatlines', () => {
    let s = structuredClone(fight([{ enemyId: 'acolyte-of-dis', intent: 'acolyte.sickle', nextAt: 9, hp: 10 }, { enemyId: 'garden-hound', intent: 'hound.maul' }]));
    s.units[s.units.e2!.intent!.targetId!]!.hp = 1;
    s = advance(s);
    expect(s.units.e1!.hp).toBe(10 + catalog.enemies['acolyte-of-dis']!.flatlineHeal!);
  });

  it('Claudia Purifier: strips Block and shuts the programs down', () => {
    const s = structuredClone(fight([{ enemyId: 'claudia-purifier', intent: 'purifier.scour' }]));
    s.units.gladiator!.block = 12;
    s.programs = [{ programId: 'terminus', ownerId: 'augur', expiresAt: 30, spentOn: [] }];
    const after = advance(s);
    expect(after.units.gladiator!.block).toBe(0);
    expect(after.programs).toEqual([]);
  });

  it('Drowned Daemon: Glitches go into the deck of the next client', () => {
    const s = advance(fight([{ enemyId: 'drowned-daemon', intent: 'daemon.flood' }]));
    expect(Object.values(s.cards).filter((c) => c.defId === 'glitch.static')).toHaveLength(2);
  });

  it('Grafted Thrall: below half it hits twice', () => {
    let s = structuredClone(fight([{ enemyId: 'grafted-thrall', intent: 'thrall.swing', nextAt: 30, hp: 31 }]));
    while (s.active?.unitId !== 'gladiator') s = engine.reduce(s, s.active ? { type: 'endTurn' } : { type: 'advance' }).state;
    s = play(handed(s, 'gladiator', 'gladiator.gladius-thrust'), 'gladiator', 'gladiator.gladius-thrust', 'e1');
    expect(s.units.e1!.intent!.intentId).toBe('thrall.rampage');
  });

  it('Bone Broker: killed, the denars come back; left alone, it leaves with them and the fight is still won', () => {
    let s = fight([{ enemyId: 'bone-broker', intent: 'broker.pick' }]);
    s = advance(s);
    expect(s.units.e1!.stolen).toBe(60);
    s = structuredClone(s);
    s.units.e1!.intent = { intentId: 'broker.slip', patternIndex: 3 };
    s.units.e1!.nextAt = s.tick;
    s.active = undefined;
    for (const u of Object.values(s.units)) if (u.side === 'ally') u.nextAt = s.tick + 5;
    const r = engine.reduce(s, { type: 'advance' });
    expect(r.events.some((e) => e.type === 'EnemyFled')).toBe(true);
    expect(r.state.loot).toBe(-60);
    expect(r.state.result).toBe('victory');
    let k = structuredClone(advance(fight([{ enemyId: 'bone-broker', intent: 'broker.pick' }])));
    k.units.e1!.hp = 1;
    while (k.active?.unitId !== 'gladiator') k = engine.reduce(k, k.active ? { type: 'endTurn' } : { type: 'advance' }).state;
    k = play(handed(k, 'gladiator', 'gladiator.gladius-thrust'), 'gladiator', 'gladiator.gladius-thrust', 'e1');
    expect(k.result).toBe('victory');
    expect(k.loot ?? 0).toBe(0);
  });
});

describe('Elites of Lustrum III', () => {
  it('Vivisector: Operate leaves a Scar only if it draws blood', () => {
    const s = fight([{ enemyId: 'claudia-vivisector', intent: 'vivisector.operate' }]);
    const prey = s.units.e1!.intent!.targetId!;
    const open = structuredClone(s);
    open.units[prey]!.hp = open.units[prey]!.maxHp = 90;
    expect(advance(open).units[prey]!.scars).toHaveLength(1);
    const shut = structuredClone(open);
    shut.units[prey]!.block = scaledDamage(shut, 99);
    expect(advance(shut).units[prey]!.scars).toHaveLength(0);
  });

  it('Hierophant: raises a fallen enemy at half HP, each one once, never one that fled', () => {
    const s = structuredClone(fight([{ enemyId: 'hierophant-of-dis', intent: 'hierophant.raise' }, { enemyId: 'garden-hound', intent: 'hound.bite', nextAt: 40 }]));
    const dead = structuredClone(s);
    Object.assign(dead.units.e2!, { dead: true, hp: 0, diedAt: 0 });
    delete dead.units.e2!.intent;
    const up = advance(dead).units.e2!;
    expect(up).toMatchObject({ raised: true, hp: Math.floor(up.maxHp / 2) });
    expect(up.dead).toBeUndefined();
    const again = structuredClone(dead);
    again.units.e2!.raised = true;
    expect(advance(again).units.e2!.dead).toBe(true);
    const gone = structuredClone(dead);
    gone.units.e2!.fled = true;
    expect(advance(gone).units.e2!.dead).toBe(true);
  });
});
