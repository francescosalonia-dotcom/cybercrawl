/** Builds (docs/BUILDS-PLAN.md): Combo, Cue, Stance, and what each new card does. One rule, one test. */
import { describe, expect, it } from 'vitest';
import { addFoedus, anchorsOf, comboHolds, drawBundles, fitsClass, getStatus, kitForBuild, newGame, prototypePool, reduceGame, type ClassId, type CombatState, type EncounterDef } from '@aes/engine';
import { builds, loadNewGame } from '@aes/content';
import { BUILD_CARDS, catalog, engine, play, step } from './support';

type Crew = [ClassId, string[]][];

/** A quiet board: the first client acts now, the enemies much later. */
function board(crew: Crew, patch?: (s: CombatState) => void, enemies = ['vigiles-enforcer', 'subura-cutter']): CombatState {
  const enc: EncounterDef = {
    id: 'test',
    name: 'test',
    seed: 1,
    allies: crew.map(([c], i) => ({ unitId: c, classId: c, slot: i + 1, nextAt: i * 2 })),
    enemies: enemies.map((e, i) => ({ unitId: `e${i + 1}`, enemyId: e, slot: i + 1, nextAt: 30 + i })),
  };
  const s = structuredClone(engine.start(enc).state);
  for (const [c, hand] of crew) {
    const deck = s.units[c]!.deck!;
    deck.hand = hand.map((d, i) => {
      const id = `${c}.t${i}`;
      s.cards[id] = { id, defId: d.includes('.') ? d : `${c}.${d}`, ownerId: c };
      return id;
    });
  }
  for (const u of Object.values(s.units)) if (u.side === 'enemy') Object.assign(u, { hp: 200, maxHp: 200, block: 0 });
  patch?.(s);
  return s;
}
const set = (s: CombatState, id: string, status: string, stacks: number) => s.units[id]!.statuses.push({ id: status as never, stacks });
const lost = (s: CombatState, id = 'e1') => 200 - s.units[id]!.hp;
const end = (s: CombatState) => step(s, { type: 'endTurn' }).state;
/** Next client up, whoever it is. */
function next(s: CombatState, id: string): CombatState {
  let t = s;
  for (let i = 0; i < 20 && t.active?.unitId !== id; i++) t = t.active ? end(t) : step(t, { type: 'advance' }).state;
  expect(t.active?.unitId).toBe(id);
  return t;
}
const use = (s: CombatState, card: string, target?: string) => play(s, card.split('.')[0]!, card, target);
const G = 'gladiator.gladius-thrust';

describe('the pool of builds', () => {
  it('six classes, three builds each, one anchor per build, four or more cards per build', () => {
    const cards = Object.values(catalog.cards).filter((c) => !c.baseId);
    for (const cls of Object.keys(catalog.classes) as ClassId[]) {
      const own = Object.values(builds).filter((b) => b.classId === cls);
      expect(own).toHaveLength(3);
      expect(anchorsOf(catalog, cls)).toHaveLength(3);
      for (const b of own) {
        const set = cards.filter((c) => c.builds?.includes(b.id));
        expect(set.filter((c) => c.anchor), b.id).toHaveLength(1);
        expect(set.length, b.id).toBeGreaterThanOrEqual(4);
      }
      // A bridge between each pair of builds.
      expect(new Set(cards.filter((c) => c.classId === cls && c.builds?.length === 2).map((c) => [...c.builds!].sort().join())).size).toBe(3);
    }
  });

  it('every advanced card can be offered, Core and implant cards never', () => {
    for (const cls of Object.keys(catalog.classes) as ClassId[]) {
      const pool = (['common', 'uncommon', 'rare'] as const).flatMap((r) => prototypePool(catalog, cls, r));
      const want = Object.values(catalog.cards).filter((c) => !c.baseId && c.classId === cls && ['loadout', 'prototype'].includes(c.source));
      expect(new Set(pool)).toEqual(new Set(want.map((c) => c.id)));
    }
  });

  it('the first offer of a munus shows the three anchors, the next ones are drawn', () => {
    const g = newGame(catalog, loadNewGame(catalog), 2111);
    const run = reduceGame(catalog, g, { type: 'startRun', munusId: 'munus-zero', seed: 1 }).state;
    const first = drawBundles(catalog, run, run.run!, { seed: 1, cursor: 0 }, false, true);
    for (const b of first) expect(b.cards.every((id) => catalog.cards[id]!.anchor)).toBe(true);
    const later = drawBundles(catalog, run, run.run!, { seed: 1, cursor: 0 });
    expect(later.some((b) => b.cards.some((id) => !catalog.cards[id]!.anchor))).toBe(true);
  });

  it('every new card plays on a prepared board, and its + has its own text', () => {
    for (const id of BUILD_CARDS) {
      const cls = catalog.cards[id]!.classId as ClassId;
      const others = (['gladiator', 'augur', 'medicus'] as ClassId[]).filter((c) => c !== cls).slice(0, 2);
      for (const def of [id, `${id}+`]) {
        const s = board([[cls, [def, G]], ...others.map((c) => [c, []] as [ClassId, string[]])], (x) => {
          x.clamor = 15;
          x.loot = 100;
          for (const st of ['corrupt', 'bleed', 'marked']) set(x, 'e1', st, 3);
          x.units.e1!.lastDelayedAt = 0;
          x.units[cls]!.stress = 30;
          x.units[cls]!.hp = 20;
        });
        const ready = cls === 'faber' ? play(withTurret(s), 'faber', def, targetOf(def)) : play(s, cls, def, targetOf(def));
        expect(ready, def).toBeTruthy();
      }
      expect(catalog.cards[`${id}+`]!.text, id).not.toBe(catalog.cards[id]!.text);
      if (catalog.cards[id]!.anchor) expect(catalog.cards[`${id}+`]!.keywords).toContain('ready');
    }
    function targetOf(def: string) {
      const t = catalog.cards[def]!.target;
      return t === 'enemy' ? 'e1' : t === 'ally' ? catalog.cards[def]!.classId === 'gladiator' ? 'augur' : 'gladiator' : undefined;
    }
    function withTurret(s: CombatState) {
      const x = structuredClone(s);
      x.cards['faber.z1'] = { id: 'faber.z1', defId: 'faber.deploy-turret', ownerId: 'faber' };
      x.units.faber!.deck!.hand.push('faber.z1');
      x.active!.tempoLeft = x.active!.tempoMax = 20;
      return play(x, 'faber', 'faber.deploy-turret'); // beside the Field Rig drone
    }
  });

  it('a Ready card is in the first hand', () => {
    for (let seed = 1; seed < 15; seed++) {
      const enc: EncounterDef = {
        id: 't', name: 't', seed,
        allies: [{ unitId: 'gladiator', classId: 'gladiator', slot: 1, nextAt: 0, deck: [...Array(9).fill(G), 'gladiator.hold-the-sand+'] } as never],
        enemies: [{ unitId: 'e1', enemyId: 'subura-cutter', slot: 1, nextAt: 9 }],
      };
      const s = engine.start(enc).state;
      expect(s.units.gladiator!.deck!.hand.map((i) => s.cards[i]!.defId)).toContain('gladiator.hold-the-sand+');
      expect(s.units.gladiator!.deck!.hand).toHaveLength(4);
    }
  });
});

describe('Combo', () => {
  it('reads the board before the card acts, and only when the condition holds', () => {
    const s = board([['augur', ['entrails', 'entrails']]]);
    expect(comboHolds(catalog, s, 'augur', catalog.cards['augur.entrails']!, 'e1')).toBe(false);
    const one = use(s, 'augur.entrails', 'e1');
    expect(getStatus(one.units.e1!, 'corrupt')?.stacks).toBe(5);
    expect(one.units.augur!.deck!.hand).toHaveLength(1);
    expect(use(one, 'augur.entrails', 'e1').units.augur!.deck!.hand).toHaveLength(1);
  });

  it('a delayed target: Drag Under, Haul In, From the Dark', () => {
    const late = (x: CombatState) => void (x.units.e1!.lastDelayedAt = x.tick);
    expect(lost(use(board([['gladiator', ['drag-under']]]), 'gladiator.drag-under', 'e1'))).toBe(10);
    expect(lost(use(board([['gladiator', ['drag-under']]], late), 'gladiator.drag-under', 'e1'))).toBe(16);
    const haul = use(board([['gladiator', ['haul-in']]], late), 'gladiator.haul-in', 'e1');
    expect(getStatus(haul.units.e1!, 'weak')).toBeTruthy();
    expect(lost(use(board([['speculator', ['from-the-dark']]], late), 'speculator.from-the-dark', 'e1'))).toBe(10);
  });

  it('hurt: Red Mist under half HP, Clamp and Go and Smelling Salts on a hurt ally', () => {
    const low = (id: string) => (x: CombatState) => void (x.units[id]!.hp = 10);
    expect(lost(use(board([['gladiator', ['red-mist']]]), 'gladiator.red-mist', 'e1'))).toBe(10);
    expect(lost(use(board([['gladiator', ['red-mist']]], low('gladiator')), 'gladiator.red-mist', 'e1'))).toBe(16);
    const crew: Crew = [['medicus', ['clamp-and-go', 'smelling-salts']], ['gladiator', []]];
    expect(use(board(crew), 'medicus.clamp-and-go', 'gladiator').units.gladiator!.block).toBe(6);
    expect(use(board(crew, low('gladiator')), 'medicus.clamp-and-go', 'gladiator').units.gladiator!.block).toBe(11);
    expect(use(board(crew, low('gladiator')), 'medicus.smelling-salts', 'gladiator').units.gladiator!.block).toBe(5);
  });

  it('a Program up, Clamor, a heavy intent, a Marked target', () => {
    const crew: Crew = [['augur', ['hush-daemon', 'relay']], ['gladiator', []]];
    const stress = (x: CombatState) => void (x.units.gladiator!.stress = 40);
    expect(use(board(crew, stress), 'augur.relay', 'gladiator').units.gladiator!.stress).toBe(40);
    expect(use(use(board(crew, stress), 'augur.hush-daemon'), 'augur.relay', 'gladiator').units.gladiator!.stress).toBeLessThanOrEqual(34);
    const song = (n: number) => use(board([['mimus', ['protest-song']]], (x) => void (x.clamor = n)), 'mimus.protest-song').units.mimus!.block;
    expect([song(9), song(10)]).toEqual([0, 4]);
    const sell = (n: number) => use(board([['speculator', ['sell-the-file']]], (x) => n && set(x, 'e1', 'marked', n)), 'speculator.sell-the-file', 'e1').loot;
    expect([sell(0), sell(1)]).toEqual([20, 40]);
  });

  it('a Sync with another client still counts, and warms the crowd', () => {
    const s = board([['gladiator', [G]], ['mimus', ['crowd-surf']]], (x) => void (x.clamor = 6));
    const t = next(use(s, G, 'e1'), 'mimus');
    const before = lost(t);
    expect(lost(use(t, 'mimus.crowd-surf', 'e1')) - before).toBe(16);
  });
});

describe('Cue', () => {
  it('waits for the right card, adds to each hit, and is spent once', () => {
    const s = board([['faber', ['keen-edge']], ['gladiator', ['twin-cuts', 'gladiator.shield-bash', 'twin-cuts']]]);
    let t = use(s, 'faber.keen-edge', 'gladiator');
    expect(t.units.gladiator!.cue).toMatchObject({ tag: 'blade', fromId: 'faber' });
    t = next(t, 'gladiator');
    expect(lost((t = use(t, 'gladiator.shield-bash', 'e1')))).toBe(4);
    expect(t.units.gladiator!.cue).toBeTruthy();
    expect(lost((t = use(t, 'gladiator.twin-cuts', 'e1')))).toBe(4 + 15);
    expect(t.units.gladiator!.cue).toBeUndefined();
    expect(lost(use(t, 'gladiator.twin-cuts', 'e1'))).toBe(4 + 15 + 6);
  });

  it('Nightshade Rush adds Bleed, Warm-up and Power Ballad damage to any attack', () => {
    const rush = next(use(board([['medicus', ['nightshade-rush']], ['gladiator', [G]]]), 'medicus.nightshade-rush', 'gladiator'), 'gladiator');
    expect(getStatus(use(rush, G, 'e1').units.e1!, 'bleed')?.stacks).toBe(5);
    const warm = next(use(board([['medicus', ['warm-up']], ['gladiator', [G]]]), 'medicus.warm-up', 'gladiator'), 'gladiator');
    const plain = lost(use(board([['gladiator', [G]]]), G, 'e1'));
    expect(lost(use(warm, G, 'e1'))).toBe(plain + 8);
  });
});

describe('Stances and Programs that answer', () => {
  it('a new Stance replaces the old one, and it holds until the fight ends unless a Flatline breaks it', () => {
    const s = board([['gladiator', ['hold-the-sand', 'second-blade']]]);
    const a = use(s, 'gladiator.hold-the-sand');
    expect(a.units.gladiator!.stance!.id).toBe('hold-the-sand');
    const b = use(a, 'gladiator.second-blade');
    expect(b.units.gladiator!.stance!.id).toBe('second-blade');
    expect(b.units.gladiator!.deck!.hand).toHaveLength(0);
    let t = b;
    for (let i = 0; i < 12 && t.tick < 14; i++) t = t.active ? end(t) : step(t, { type: 'advance' }).state;
    expect(t.units.gladiator!.stance?.id).toBe('second-blade');
    const hit = board([['gladiator', ['second-blade']], ['medicus', []]], (x) => {
      Object.assign(x.units.gladiator!, { hp: 1, block: 0 });
      x.units.e2!.nextAt = 1;
      x.units.e2!.intent!.targetId = 'gladiator';
    });
    let u = end(use(hit, 'gladiator.second-blade'));
    while (!u.active && !u.units.gladiator!.flatline) u = step(u, { type: 'advance' }).state;
    expect([u.units.gladiator!.flatline !== undefined, u.units.gladiator!.stance]).toEqual([true, undefined]);
  });

  it('Hold the Sand keeps half the Block and hands enemy blows back', () => {
    const s = board([['gladiator', ['hold-the-sand']]], (x) => void (x.units.gladiator!.block = 21));
    const t = next(end(use(s, 'gladiator.hold-the-sand')), 'gladiator');
    expect(t.units.gladiator!.block).toBe(10);
    const hit = board([['gladiator', ['hold-the-sand']]], (x) => {
      x.units.e2!.nextAt = 1;
      x.units.e2!.intent!.targetId = 'gladiator';
    });
    let u = end(use(hit, 'gladiator.hold-the-sand'));
    u = step(u, { type: 'advance' }).state;
    expect(lost(u, 'e2')).toBeGreaterThanOrEqual(3);
  });

  it('Second Blade hits again on the first Blade card of the turn only', () => {
    let s = use(board([['gladiator', ['second-blade', 'twin-cuts', 'twin-cuts']]]), 'gladiator.second-blade');
    const hp = s.units.gladiator!.hp;
    s = use(s, 'gladiator.twin-cuts', 'e1');
    expect([lost(s), s.units.gladiator!.hp]).toEqual([10, hp - 1]);
    expect(lost(use(s, 'gladiator.twin-cuts', 'e1'))).toBe(16);
  });

  it('Tight Mesh and Storm Reading answer a Delay; Long Road moves the next ally', () => {
    let s = use(board([['gladiator', ['tight-mesh', 'net-and-shield']]]), 'gladiator.tight-mesh');
    expect(getStatus(use(s, 'gladiator.net-and-shield', 'e1').units.e1!, 'exposed')).toBeTruthy();
    s = use(board([['augur', ['storm-reading']], ['gladiator', ['net-and-shield']]]), 'augur.storm-reading');
    expect(getStatus(use(next(s, 'gladiator'), 'gladiator.net-and-shield', 'e1').units.e1!, 'marked')?.stacks).toBe(2);
    s = use(board([['speculator', ['long-road', 'cut-the-lights']], ['gladiator', []]], (x) => void (x.units.gladiator!.nextAt = 9)), 'speculator.long-road');
    expect(use(s, 'speculator.cut-the-lights').units.gladiator!.nextAt).toBe(8);
  });

  it('Black Liver stops Corrupt from fading; Rot Ward poisons whoever strikes', () => {
    const run = (hand: string) => {
      let s = board([['augur', [hand]]], (x) => {
        set(x, 'e2', 'corrupt', 4);
        x.units.e2!.nextAt = 1;
      });
      s = end(use(s, `augur.${hand}`));
      return getStatus(step(s, { type: 'advance' }).state.units.e2!, 'corrupt')?.stacks ?? 0;
    };
    expect(run('black-liver')).toBe(4);
    expect(run('rot-ward')).toBe(6);
  });

  it('Open Templum rewards short turns, Open Theatre healing, Open Workshop cards on allies', () => {
    const s = use(board([['augur', ['open-templum']], ['gladiator', []]]), 'augur.open-templum');
    expect(end(s).units.augur!.block).toBe(4);
    const m = use(board([['medicus', ['open-theatre', 'patch']], ['gladiator', []]], (x) => void (x.units.gladiator!.hp = 20)), 'medicus.open-theatre');
    expect(use(m, 'medicus.patch', 'gladiator').units.gladiator!.block).toBeGreaterThanOrEqual(4);
    const f = use(board([['faber', ['open-workshop', 'keen-edge', 'keen-edge']], ['gladiator', []]]), 'faber.open-workshop');
    expect(use(use(f, 'faber.keen-edge', 'gladiator'), 'faber.keen-edge', 'gladiator').units.gladiator!.block).toBe(4);
  });

  it('Septic Edge adds Bleed to the first Blade card of each ally turn, whoever plays it', () => {
    const s = use(board([['medicus', ['septic-edge']], ['gladiator', ['twin-cuts', 'twin-cuts']]]), 'medicus.septic-edge');
    const t = use(use(next(s, 'gladiator'), 'gladiator.twin-cuts', 'e1'), 'gladiator.twin-cuts', 'e1');
    expect(getStatus(t.units.e1!, 'bleed')?.stacks).toBe(4);
  });

  it('Black Liver answers the first attack of each ally turn; House Blend brings a treated ally 1 tick closer', () => {
    const s = use(board([['augur', ['black-liver']], ['gladiator', ['twin-cuts', 'twin-cuts']]]), 'augur.black-liver');
    const t = use(use(next(s, 'gladiator'), 'gladiator.twin-cuts', 'e1'), 'gladiator.twin-cuts', 'e1');
    expect(getStatus(t.units.e1!, 'corrupt')?.stacks).toBe(1);
    const m = use(board([['medicus', ['house-blend', 'warm-up']], ['gladiator', []]], (x) => void (x.units.gladiator!.nextAt = 9)), 'medicus.house-blend');
    expect(use(m, 'medicus.warm-up', 'gladiator').units.gladiator!.nextAt).toBe(8);
  });

  it('House Blend softens a dose; Held Note turns relief into Block', () => {
    const dose = (first?: string) => {
      const s = board([['medicus', ['house-blend', 'warm-up']], ['gladiator', []]]);
      return use(first ? use(s, first) : s, 'medicus.warm-up', 'gladiator').units.gladiator!.stress;
    };
    expect([dose(), dose('medicus.house-blend')]).toEqual([3, 0]);
    const s = use(board([['mimus', ['held-note', 'hum']], ['gladiator', []]], (x) => void (x.units.gladiator!.stress = 30)), 'mimus.held-note');
    expect(use(s, 'mimus.hum', 'gladiator').units.gladiator!.block).toBe(6);
  });

  it('Cold Open refunds Clamor; Call and Response needs a loud crowd', () => {
    const s = use(board([['mimus', ['cold-open', 'crowd-surf']]], (x) => void (x.clamor = 10)), 'mimus.cold-open');
    expect(use(s, 'mimus.crowd-surf', 'e1').clamor).toBeGreaterThanOrEqual(9);
    const hit = (n: number) => {
      const c = use(board([['mimus', ['call-and-response']], ['gladiator', ['twin-cuts']]], (x) => void (x.clamor = n)), 'mimus.call-and-response');
      return lost(use(next(c, 'gladiator'), 'gladiator.twin-cuts', 'e1'));
    };
    expect(hit(15)).toBe(12);
    expect(hit(0)).toBe(6);
  });

  it('Paper Trail spares the first Marked of the turn; Running Tab draws on the first loot', () => {
    const s = use(board([['speculator', ['paper-trail', 'from-the-dark', 'from-the-dark']]], (x) => set(x, 'e1', 'marked', 3)), 'speculator.paper-trail');
    const one = use(s, 'speculator.from-the-dark', 'e1');
    expect(getStatus(one.units.e1!, 'marked')?.stacks).toBe(3);
    expect(getStatus(use(one, 'speculator.from-the-dark', 'e1').units.e1!, 'marked')?.stacks).toBe(2);
    const t = use(board([['speculator', ['running-tab', 'sell-the-file']]]), 'speculator.running-tab');
    expect(use(t, 'speculator.sell-the-file', 'e1').units.speculator!.deck!.hand).toHaveLength(1);
  });
});

describe('Poison, constructs, crowd and pockets', () => {
  const poisoned = (x: CombatState) => {
    set(x, 'e1', 'corrupt', 5);
    set(x, 'e1', 'bleed', 4);
  };
  it('Read the End, Open Vein and Full Dose cash the poison in, within their cap', () => {
    const a = use(board([['augur', ['read-the-end']]], poisoned), 'augur.read-the-end', 'e1');
    expect([lost(a), getStatus(a.units.e1!, 'corrupt')]).toEqual([15, undefined]);
    expect(lost(use(board([['augur', ['read-the-end']]], (x) => set(x, 'e1', 'corrupt', 20)), 'augur.read-the-end', 'e1'))).toBe(30);
    const v = use(board([['medicus', ['open-vein']]], poisoned), 'medicus.open-vein', 'e1');
    expect([lost(v), getStatus(v.units.e1!, 'bleed')?.stacks]).toEqual([16, 7]);
    expect(lost(use(board([['medicus', ['full-dose']]], poisoned), 'medicus.full-dose', 'e1'))).toBe(30);
  });

  it('Spread the Rot copies half to the others; Leech Line heals off a bleeding target', () => {
    const a = use(board([['augur', ['spread-the-rot']]], poisoned), 'augur.spread-the-rot', 'e1');
    expect([getStatus(a.units.e1!, 'corrupt')?.stacks, getStatus(a.units.e2!, 'corrupt')?.stacks]).toEqual([9, 5]);
    const m = use(board([['medicus', ['leech-line']], ['gladiator', []]], (x) => (poisoned(x), void (x.units.gladiator!.hp = 20))), 'medicus.leech-line', 'e1');
    expect(m.units.gladiator!.hp).toBe(25);
  });

  it('Scutum Slam scales with Block, up to its cap', () => {
    const slam = (b: number) => lost(use(board([['gladiator', ['scutum-slam']]], (x) => void (x.units.gladiator!.block = b)), 'gladiator.scutum-slam', 'e1'));
    expect([slam(0), slam(7), slam(40)]).toEqual([6, 13, 18]);
  });

  it('Numen Choir extends the Programs and runs them now', () => {
    const s = use(board([['augur', ['hush-daemon', 'numen-choir']], ['gladiator', []]], (x) => void (x.units.gladiator!.stress = 40)), 'augur.hush-daemon');
    const t = use(s, 'augur.numen-choir');
    expect(t.programs[0]!.expiresAt).toBe(s.programs[0]!.expiresAt + 6);
    expect(t.units.gladiator!.stress).toBeLessThan(40);
  });

  it('constructs: Fire Order, Range Table, Strip for Parts, Assembly Line, Last Order', () => {
    const turret = (hand: string[]) => use(board([['faber', ['deploy-turret', ...hand]]], (x) => {
      x.active!.tempoLeft = x.active!.tempoMax = 20;
      for (const u of Object.values(x.units)) if (u.construct) delete x.units[u.id]; // the Field Rig drone
    }), 'faber.deploy-turret');
    const total = (s: CombatState) => lost(s) + lost(s, 'e2');
    const base = turret(['fire-order', 'range-table', 'strip-for-parts', 'assembly-line', 'last-order']);
    const nextAt = Object.values(base.units).find((u) => u.construct)!.nextAt;
    const fired = use(base, 'faber.fire-order');
    const shot = total(fired);
    expect(shot).toBeGreaterThan(0);
    expect(Object.values(fired.units).find((u) => u.construct)!.nextAt).toBe(nextAt);
    const aimed = use(base, 'faber.range-table');
    set(aimed, 'e2', 'marked', 1);
    expect(lost(use(aimed, 'faber.fire-order'), 'e2')).toBeGreaterThanOrEqual(shot + 3);
    const stripped = use(use(base, 'faber.assembly-line'), 'faber.strip-for-parts');
    expect(Object.values(stripped.units).some((u) => u.construct && !u.dead)).toBe(false);
    expect(stripped.units.faber!.block).toBe(7);
    expect(total(use(base, 'faber.last-order'))).toBe(shot + 18);
    expect(engine.playability(stripped, stripped.units.faber!.deck!.hand.find((i) => stripped.cards[i]!.defId === 'faber.last-order')!).playable).toBe(false);
  });

  it('The Whole City needs 12 Clamor; Requiem turns relief into damage; Hired Knife is paid from the pocket', () => {
    const can = (s: CombatState) => engine.playability(s, s.units[s.active!.unitId]!.deck!.hand[0]!).playable;
    expect(can(board([['mimus', ['the-whole-city']]], (x) => void (x.clamor = 11)))).toBe(false);
    expect(can(board([['mimus', ['the-whole-city']]], (x) => void (x.clamor = 12)))).toBe(true);
    const r = use(board([['mimus', ['requiem']], ['gladiator', []]], (x) => { x.clamor = 5; x.units.gladiator!.stress = 40; x.units.mimus!.stress = 40; }), 'mimus.requiem', 'e1');
    expect(lost(r)).toBe(16);
    expect(can(board([['speculator', ['hired-knife']]], (x) => void (x.loot = 29)))).toBe(false);
    const k = use(board([['speculator', ['hired-knife']]], (x) => void (x.loot = 50)), 'speculator.hired-knife', 'e1');
    expect([lost(k), k.loot]).toEqual([13, 20]);
  });
});

describe('builds B9: talents and ready-made kits', () => {
  it('every build has a talent at levels 2, 4 and 6', () => {
    for (const b of Object.values(builds))
      expect(Object.values(catalog.talents).filter((t) => t.build === b.id && t.classId === b.classId).map((t) => t.level).sort(), b.id).toEqual([2, 4, 6]);
  });

  it('Fence Pockets adds denars to every loot card; Aliptes Measure takes 2 Stress off a Dose', () => {
    const give = (talent: string, crew: Crew, patch?: (s: CombatState) => void) => {
      const s = board(crew, patch);
      s.units[crew[0]![0]]!.talents = [talent];
      return s;
    };
    expect(use(give('speculator.fence-pockets', [['speculator', ['skim']]]), 'speculator.skim').loot).toBe(25);
    const dose = Object.values(catalog.cards).find((c) => c.classId === 'medicus' && !c.baseId && c.target === 'ally' && c.effects.some((e) => e.op === 'stress' && e.amount > 0))!;
    const plain = use(board([['medicus', [dose.id]], ['gladiator', []]]), dose.id, 'gladiator').units.gladiator!.stress;
    const eased = use(give('medicus.aliptes-measure', [['medicus', [dose.id]], ['gladiator', []]]), dose.id, 'gladiator').units.gladiator!.stress;
    expect(plain - eased).toBe(2);
  });

  it('a ready-made kit holds only owned cards of the build, keeps every Core, and changes with one tap', () => {
    const g0 = newGame(catalog, loadNewGame(catalog), 5);
    g0.profile.lifetime.munusZeroAttempts = 1;
    const own = Object.values(catalog.cards).filter((c) => !c.baseId && c.classId === 'gladiator' && c.builds?.length);
    for (const c of own) g0.profile.collection[c.id] = 1;
    const setup = reduceGame(catalog, g0, { type: 'startRun', munusId: 'munus-zero', seed: 2 }).state;
    const varro = setup.domus.roster.find((c) => c.classId === 'gladiator')!;
    for (const b of ['secutor', 'retiarius', 'dimachaerus']) {
      const g = reduceGame(catalog, setup, { type: 'packKit', characterId: varro.id, buildId: b }).state;
      const deck = g.run!.party.find((m) => m.characterId === varro.id)!.deck.map((c) => c.defId);
      const added = deck.filter((id) => catalog.cards[id]!.source !== 'core');
      expect(added.length).toBeGreaterThan(0);
      expect(added.every((id) => catalog.cards[id]!.builds!.includes(b))).toBe(true);
      expect(added.filter((id) => catalog.cards[id]!.anchor).length).toBe(1);
      expect(new Set(deck.filter((id) => catalog.cards[id]!.source === 'core'))).toEqual(new Set(catalog.classes.gladiator!.starterDeck));
    }
    const none = structuredClone(setup);
    none.profile.collection = {};
    expect(kitForBuild(catalog, none, varro, 'secutor')).toEqual(catalog.classes.gladiator!.starterDeck);
  });
});

describe('builds B10: Foedera', () => {
  const pacts = Object.values(catalog.cards).filter((c) => c.pact && !c.baseId);

  it('one card per pair of classes, for either of the two, never in the class pools', () => {
    expect(pacts.length).toBe(15);
    expect(new Set(pacts.map((c) => [...c.pact!].sort().join())).size).toBe(15);
    for (const c of pacts) {
      for (const k of Object.keys(catalog.classes)) expect(fitsClass(catalog, c.id, k), `${c.id} ${k}`).toBe(c.pact!.includes(k as ClassId));
      expect(c.pact!.flatMap((k) => prototypePool(catalog, k, 'rare'))).not.toContain(c.id);
    }
  });

  it('every Foedus plays from both sides, does something for the partner, and is dead weight without them', () => {
    for (const c of pacts)
      for (const [me, other] of [c.pact!, [...c.pact!].reverse()] as [ClassId, ClassId][]) {
        const ready = (x: CombatState) => { x.clamor = 0; x.units[other]!.stress = 30; x.units[me]!.stress = 30; };
        const crew: Crew = c.pact!.includes('faber') ? [[me, [c.id]], [other, []]] : [[me, [c.id]], [other, []], ['faber', []]];
        const s = board(crew, ready);
        const v = engine.playability(s, s.units[me]!.deck!.hand[0]!);
        expect(v.playable, `${c.id} from ${me}: ${v.reason}`).toBe(true);
        const r = play(s, me, c.id, v.needsTarget ? 'e1' : undefined);
        const a = s.units[other]!, b = r.units[other]!;
        expect(b.block > a.block || b.stress < a.stress || b.nextAt < a.nextAt || !!b.cue, `${c.id}: nothing for the ${other}`).toBe(true);
        const alone = board(crew, (x) => { ready(x); x.units[other]!.flatline = { nextAt: 9 } as never; });
        expect(engine.playability(alone, alone.units[me]!.deck!.hand[0]!).playable, c.id).toBe(false);
      }
  });

  it('elites may offer one the crew can use, once, and it does not come home', () => {
    const g = newGame(catalog, loadNewGame(catalog), 5);
    const run = { party: g.domus.roster.map((c) => ({ characterId: c.id, deck: [] as Array<{ defId: string; origin: 'run' }> })), alert: 0 } as never as Parameters<typeof addFoedus>[2];
    const classes = g.domus.roster.map((c) => c.classId);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const rng = { seed, cursor: 0 };
      const bundles = drawBundles(catalog, g, run, rng);
      addFoedus(catalog, g, run, rng, bundles);
      const on = bundles.flatMap((b) => b.cards.filter((id) => catalog.cards[id]!.pact).map((id) => ({ id, who: b.characterId })));
      expect(on.length).toBe(1);
      const pact = catalog.cards[on[0]!.id]!.pact!;
      expect(pact.every((k) => classes.includes(k))).toBe(true);
      expect(pact).toContain(g.domus.roster.find((c) => c.id === on[0]!.who)!.classId);
      seen.add(on[0]!.id);
    }
    expect(seen.size).toBe(3);
  });
});
