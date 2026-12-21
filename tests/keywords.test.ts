/** Unit tests for each keyword and rule of GDD §5 (one rule, one test). */
import { describe, expect, it } from 'vitest';
import { forecastTimeline, getStatus, peekNext, RULES, type CombatState, type EncounterDef } from '@aes/engine';
import { cardInHand, catalog, engine, play, startOpening, step } from './support';

function custom(patch: (e: EncounterDef) => void): CombatState {
  const enc: EncounterDef = {
    id: 'test',
    name: 'test',
    seed: 1,
    allies: [
      { unitId: 'augur', classId: 'augur', slot: 1, nextAt: 0, openingHand: ['augur.ping', 'augur.somnus', 'augur.mercurius', 'augur.vulcanus'] },
      { unitId: 'gladiator', classId: 'gladiator', slot: 2, nextAt: 1, openingHand: ['gladiator.execute', 'gladiator.gladius-thrust', 'gladiator.scutum-up', 'gladiator.arena-roar'] },
      { unitId: 'medicus', classId: 'medicus', slot: 3, nextAt: 3, openingHand: ['medicus.scalpel', 'medicus.patch', 'medicus.stabilize', 'medicus.triage'] },
    ],
    enemies: [
      { unitId: 'cutter', enemyId: 'subura-cutter', slot: 1, nextAt: 2, firstTarget: 'gladiator' },
      { unitId: 'enforcer', enemyId: 'vigiles-enforcer', slot: 2, nextAt: 5 },
    ],
  };
  patch(enc);
  return engine.start(enc).state;
}

/** Give a unit a specific hand (test helper; mutates a clone). */
function withHand(s: CombatState, unitId: string, defs: string[]): CombatState {
  const c = structuredClone(s);
  const u = c.units[unitId]!;
  u.deck!.hand = defs.map((d, i) => {
    const id = `${unitId}.t${i}`;
    c.cards[id] = { id, defId: d, ownerId: unitId };
    return id;
  });
  return c;
}

const endTurn = (s: CombatState) => step(s, { type: 'endTurn' }).state;
const advance = (s: CombatState) => step(s, { type: 'advance' }).state;
/** Pass turns / resolve enemies until `unitId` is acting. */
function until(s: CombatState, unitId: string): CombatState {
  let t = s;
  for (let i = 0; i < 30 && t.active?.unitId !== unitId && !t.result; i++) t = t.active ? endTurn(t) : advance(t);
  return t;
}

describe('Tempo and timeline (§5.1–5.2)', () => {
  it('starting hand has 4 cards and budget 6', () => {
    const s = startOpening().state;
    expect(s.units.augur!.deck!.hand).toHaveLength(4);
    expect(s.active).toMatchObject({ unitId: 'augur', tempoMax: 6, tempoLeft: 6 });
  });
  it('nextAt = tick + 3 + Tempo spent', () => {
    let s = startOpening().state;
    s = endTurn(s);
    expect(s.units.augur!.nextAt).toBe(3);
  });
  it('rejects a card that costs more than the Tempo left, with a reason', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.somnus', 'augur.somnus', 'augur.somnus', 'augur.somnus']);
    s = play(s, 'augur', 'Somnus', 'enforcer');
    s = play(s, 'augur', 'Somnus', 'cutter');
    s = play(s, 'augur', 'Somnus', 'cutter');
    const last = s.units.augur!.deck!.hand[0]!;
    const p = engine.playability(s, last);
    expect(p.playable).toBe(false);
    expect(p.reason).toMatch(/Not enough Tempo/);
  });
  it('ties: allies by slot, then enemies', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Mercurius', 'medicus'); // M 3 → 1, tie with G at 1
    s = endTurn(s);
    expect(s.active?.unitId).toBe('gladiator');
  });
  it('unused hand is discarded, reactions stay, next hand is drawn at once', () => {
    let s = until(startOpening().state, 'medicus');
    const before = [...s.units.medicus!.deck!.hand];
    s = endTurn(s);
    const d = s.units.medicus!.deck!;
    const kept = d.hand.filter((i) => before.includes(i)).map((i) => s.cards[i]!.defId);
    expect(kept).toEqual(['medicus.stabilize']);
    expect(d.hand.length).toBe(1 + RULES.handSize);
    for (const id of before) if (s.cards[id]!.defId !== 'medicus.stabilize') expect(d.discard).toContain(id);
  });
  it('the hand drawn at end of turn is the one played next turn (no draw at turn start)', () => {
    let s = until(startOpening().state, 'medicus');
    s = endTurn(s);
    const planned = [...s.units.medicus!.deck!.hand];
    s = until(s, 'medicus');
    expect(s.units.medicus!.deck!.hand).toEqual(planned);
  });
});

describe('Keywords (§5.3)', () => {
  it('Delay pushes the enemy and halves within 8 ticks', () => {
    let s = withHand(startOpening().state, 'augur', ['gladiator.retiarius-net', 'gladiator.retiarius-net']);
    s = play(s, 'augur', 'Retiarius Net', 'enforcer');
    expect(s.units.enforcer!.nextAt).toBe(8);
    s = play(s, 'augur', 'Retiarius Net', 'enforcer');
    expect(s.units.enforcer!.nextAt).toBe(9); // floor(3/2)
  });
  it('Accelerate never moves an ally before the next tick', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.mercurius', 'augur.mercurius']);
    s = play(s, 'augur', 'Mercurius', 'gladiator');
    expect(s.units.gladiator!.nextAt).toBe(1);
  });
  it('Accelerate on the active unit shortens its own return', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.mercurius']);
    s = play(s, 'augur', 'Mercurius', 'augur');
    s = endTurn(s);
    expect(s.units.augur!.nextAt).toBe(2); // 0 + 3 + 1 - 2
  });
  it('Interrupt only cancels heavy intents', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Somnus', 'cutter');
    expect(catalog.intents[s.units.cutter!.intent!.intentId]!.name).toBe('Slash');
    expect(s.units.cutter!.nextAt).toBe(5); // Delay 3 only
  });
  it('Sync needs another ally’s tagged card within 6 ticks', () => {
    let s = withHand(startOpening().state, 'augur', []);
    s = endTurn(s); // A spends nothing
    s = play(s, 'gladiator', 'Execute', 'enforcer');
    expect(s.units.enforcer!.hp).toBe(44 - 9);
  });
  it('Clamor (D7, L15): Interrupt +2 and Delay +1, then Sync +2; the preview shows it exactly', () => {
    let s = withHand(startOpening().state, 'gladiator', ['gladiator.execute']);
    const card = cardInHand(s, 'augur', 'Somnus');
    const pv = engine.preview(s, { type: 'playCard', cardId: card, targetId: 'enforcer' });
    s = play(s, 'augur', 'Somnus', 'enforcer');
    expect(s.clamor).toBe(RULES.clamorInterrupt + RULES.clamorDelay);
    expect(pv.ok && pv.after.clamor).toBe(s.clamor);
    s = endTurn(s);
    s = play(s, 'gladiator', 'Execute', 'enforcer');
    expect(s.clamor).toBe(RULES.clamorInterrupt + RULES.clamorDelay + RULES.clamorSync);
  });
  it('Clamor: a kill +1, a Furor −3, never below 0 or above 20; a Showman adds 1 to Sync', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.ping']);
    s.units.cutter!.hp = 1;
    s = play(s, 'augur', 'Ping', 'cutter');
    expect(s.clamor).toBe(RULES.clamorKill);
    let f = withHand(startOpening().state, 'augur', ['augur.vulcanus']);
    f.clamor = 5;
    f.units.augur!.stress = RULES.stressMax - 1;
    f = play(f, 'augur', 'Vulcanus', 'cutter');
    expect(f.clamor).toBe(5 + RULES.clamorFuror);
    let m = withHand(startOpening().state, 'gladiator', ['gladiator.execute']);
    m.clamor = 19;
    m.units.gladiator!.traits = ['showman'];
    m = play(m, 'augur', 'Ping', 'cutter');
    m = endTurn(m);
    m = play(m, 'gladiator', 'Execute', 'enforcer');
    expect(m.clamor).toBe(RULES.clamorMax);
  });
  it('Strain adds Stress to the caster', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Vulcanus', 'cutter');
    expect(s.units.augur!.stress).toBe(3);
  });
  it('Overclocked makes the next card cost 1 less', () => {
    let s = custom((e) => {
      e.allies[0]!.openingHand = ['medicus.stim-dart', 'augur.somnus', 'augur.ping', 'augur.ping'];
    });
    s = play(s, 'augur', 'Stim Dart', 'augur');
    expect(getStatus(s.units.augur!, 'overclocked')?.stacks).toBe(1);
    s = play(s, 'augur', 'Somnus', 'enforcer');
    expect(s.active!.tempoSpent).toBe(2); // 1 + (2-1)
    expect(getStatus(s.units.augur!, 'overclocked')).toBeUndefined();
  });
  it('Exhaust removes the card until the end of combat', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.libitina']);
    s = play(s, 'augur', 'Libitina', 'enforcer');
    expect(s.units.augur!.deck!.exhausted).toHaveLength(1);
  });
});

describe('Statuses (§5.4)', () => {
  it('Marked adds 4 to the next N hits', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Ping', 'cutter');
    expect(s.units.cutter!.hp).toBe(27);
    expect(getStatus(s.units.cutter!, 'marked')?.stacks).toBe(2);
  });
  it('Bleed ticks at the owner’s turn start, is absorbed by Block, then decays', () => {
    const c = structuredClone(until(startOpening().state, 'gladiator'));
    c.units.cutter!.block = 10;
    c.units.cutter!.statuses.push({ id: 'bleed', stacks: 3 });
    const s = advance(endTurn(c)); // cutter acts at 2
    expect(s.units.cutter!.hp).toBe(30);
    expect(s.units.cutter!.block).toBe(0); // remaining Block expired at its turn start
    expect(getStatus(s.units.cutter!, 'bleed')?.stacks).toBe(2);
  });
  it('Corrupt ignores Block', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Vulcanus', 'cutter');
    const c = structuredClone(s);
    c.units.cutter!.block = 10;
    s = endTurn(c); // G at 1
    s = endTurn(s);
    s = advance(s); // cutter acts at 2: corrupt 6 ignores 10 block
    expect(s.units.cutter!.hp).toBe(24);
    expect(getStatus(s.units.cutter!, 'corrupt')?.stacks).toBe(5);
  });
  it('Block absorbs damage and expires at the owner’s next turn', () => {
    let s = until(startOpening().state, 'gladiator');
    s = play(s, 'gladiator', 'Scutum Up');
    s = play(s, 'gladiator', 'Arena Roar'); // 5 + 4 Block
    s = endTurn(s);
    s = advance(s); // cutter slashes gladiator for 6, all blocked
    expect(s.units.gladiator!.hp).toBe(48);
    expect(s.units.gladiator!.block).toBe(3);
    s = until(s, 'gladiator');
    expect(s.units.gladiator!.block).toBe(0);
  });
  it('Taunt forces enemy targeting', () => {
    const c = structuredClone(endTurn(until(startOpening().state, 'gladiator')));
    c.units.augur!.statuses.push({ id: 'taunt', stacks: 1, expiresAt: 20 });
    const s = advance(c);
    expect(s.units.augur!.hp).toBe(34 - 6);
  });
  it('Weak and Exposed scale damage by 25%', () => {
    let s = startOpening().state;
    const c = structuredClone(s);
    c.units.cutter!.statuses.push({ id: 'exposed', stacks: 1, expiresAt: 10 });
    c.units.augur!.statuses.push({ id: 'weak', stacks: 1, expiresAt: 10 });
    s = play(c, 'augur', 'Ping', 'cutter'); // floor(3 * .75 * 1.25) = 2
    expect(s.units.cutter!.hp).toBe(28);
  });
});

describe('Flatline and Toll (§5.7)', () => {
  function flatlineGladiator(medicusUp = true): CombatState {
    let s = startOpening().state;
    const c = structuredClone(s);
    c.units.gladiator!.hp = 6;
    if (!medicusUp) c.units.medicus!.flatline = { tollAt: 50 };
    s = endTurn(c); // A
    s = endTurn(s); // G
    return advance(s); // cutter slash 6 on G → flatline at tick 2
  }
  it('Flatline places a Toll at tick + 8 (+2 with a Medicus up) and stresses allies', () => {
    const s = flatlineGladiator();
    expect(s.units.gladiator!.flatline?.tollAt).toBe(2 + 8 + 2);
    expect(s.units.augur!.stress).toBe(20);
  });
  it('Devotio (§9.1, L14): the first Flatline of the munus is stabilized at once, then the boon is spent', () => {
    let s = startOpening().state;
    const c = structuredClone(s);
    c.units.gladiator!.hp = 6;
    c.boons = { devotio: true };
    s = endTurn(c);
    s = endTurn(s);
    const r = step(s, { type: 'advance' });
    expect(r.events.some((e) => e.type === 'DevotioStabilized')).toBe(true);
    expect(r.state.units.gladiator!.flatline).toBeUndefined();
    expect(r.state.units.gladiator!.hp).toBe(Math.max(1, Math.floor((r.state.units.gladiator!.maxHp * RULES.devotioReviveHp) / 100)));
    expect(r.state.boons?.devotio).toBeUndefined();
  });
  it('without a Medicus the Toll is at +8', () => {
    const s = flatlineGladiator(false);
    expect(s.units.gladiator!.flatline?.tollAt).toBe(10);
  });
  it('Toll appears on the timeline', () => {
    const s = flatlineGladiator();
    const tl = forecastTimeline(catalog, s, 20);
    expect(tl.some((e) => e.kind === 'toll' && e.unitId === 'gladiator' && e.tick === 12)).toBe(true);
  });
  it('Stabilize as a Reaction revives at 10% and taxes the next budget (min 2)', () => {
    let s = until(flatlineGladiator(), 'medicus');
    s = endTurn(s); // Stabilize is kept in hand
    const stab = cardInHand(s, 'medicus', 'Stabilize');
    expect(engine.playability(s, stab, { asReaction: true, unitId: 'medicus' }).playable).toBe(true);
    const ordinary = engine.playability(s, stab, { asReaction: true, unitId: 'medicus' }).targets;
    expect(ordinary).toEqual(['gladiator']);
    s = step(s, { type: 'playReaction', unitId: 'medicus', cardId: stab, targetId: 'gladiator' }).state;
    const g = s.units.gladiator!;
    expect(g.flatline).toBeUndefined();
    expect(g.hp).toBe(Math.floor(48 * 0.1));
    expect(g.stress).toBeGreaterThanOrEqual(15);
    expect(g.scars).toHaveLength(1);
    expect(s.units.medicus!.reactionDebt).toBe(1);
  });
  it('the Toll reaching the head kills the unit permanently', () => {
    let s = flatlineGladiator();
    for (let i = 0; i < 40 && !s.units.gladiator!.dead && !s.result; i++) {
      s = s.active ? endTurn(s) : advance(s);
    }
    expect(s.units.gladiator!.dead).toBe(true);
  });
  it('all allies down = defeat', () => {
    const s = startOpening().state;
    const c = structuredClone(s);
    c.units.gladiator!.flatline = { tollAt: 30 };
    c.units.gladiator!.hp = 0;
    c.units.medicus!.flatline = { tollAt: 30 };
    c.units.medicus!.hp = 0;
    c.units.augur!.hp = 1;
    const r = engine.reduce(c, { type: 'playCard', cardId: cardInHand(c, 'augur', 'Ping'), targetId: 'cutter' });
    expect(r.state.result).toBeUndefined();
    let t = endTurn(r.state);
    for (let i = 0; i < 30 && !t.result; i++) t = t.active ? endTurn(t) : advance(t);
    expect(t.result).toBe('defeat');
  });
  it('killing every enemy = victory', () => {
    const c = structuredClone(startOpening().state);
    c.units.cutter!.hp = 2;
    c.units.enforcer!.hp = 3;
    // Reinforcements (junkie, lookout) are out of this test: they never entered the fight.
    for (const id of ['junkie', 'lookout']) if (c.units[id]) c.units[id]!.dead = true;
    let s = play(c, 'augur', 'Ping', 'cutter');
    s = play(s, 'augur', 'Vulcanus', 'enforcer');
    s = endTurn(s);
    for (let i = 0; i < 20 && !s.result; i++) s = s.active ? endTurn(s) : advance(s);
    expect(s.result).toBe('victory');
  });
});

describe('Stress and Resolve (§5.6)', () => {
  it('crossing the Resolve threshold triggers a check', () => {
    const c = structuredClone(startOpening().state);
    c.units.augur!.stress = 60;
    const r = engine.reduce(c, { type: 'playCard', cardId: cardInHand(c, 'augur', 'Vulcanus'), targetId: 'cutter' });
    expect(r.events.some((e) => e.type === 'ResolveCheck')).toBe(true);
  });
  it('100 Stress starts Furor and the unit plays by itself', () => {
    const c = structuredClone(startOpening().state);
    c.units.gladiator!.stress = 99;
    c.units.gladiator!.resolveStepsCrossed = 2;
    c.units.gladiator!.furor = { turnsLeft: 3 };
    const s = endTurn(c);
    // Gladiator turn auto-played and ended.
    expect(s.active?.unitId).not.toBe('gladiator');
    expect(s.units.gladiator!.furor?.turnsLeft).toBe(2);
  });
});

describe('Programs', () => {
  it('Terminus grants 3 Block at each ally turn start and uses a Numen slot', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.terminus', 'augur.terminus', 'augur.terminus']);
    s = play(s, 'augur', 'Terminus');
    s = play(s, 'augur', 'Terminus');
    const third = s.units.augur!.deck!.hand[0]!;
    expect(engine.playability(s, third).reason).toMatch(/Numen slots full/);
    s = endTurn(s);
    expect(s.units.gladiator!.block).toBe(6);
  });
  it('Janus Gate reduces the first enemy hit on each ally by 6', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.janus-gate']);
    s = play(s, 'augur', 'Janus Gate');
    s = endTurn(s);
    s = endTurn(s);
    s = advance(s); // slash 6 on gladiator → 0
    expect(s.units.gladiator!.hp).toBe(48);
  });
});

describe('Preview and forecast (INTERFACE.md)', () => {
  it('preview never mutates the real state or its RNG', () => {
    const s = startOpening().state;
    const before = JSON.stringify(s);
    const p = engine.preview(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'Mercurius'), targetId: 'medicus' });
    expect(p.ok).toBe(true);
    expect(JSON.stringify(s)).toBe(before);
    expect(p.after.rng.cursor).toBeGreaterThanOrEqual(s.rng.cursor);
  });
  it('Somnus alone: Augur returns at 5; Shock Net at 7', () => {
    const s = startOpening().state;
    const p = engine.preview(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'Somnus'), targetId: 'enforcer' });
    const tl = engine.timeline(p.after);
    expect(tl.find((e) => e.unitId === 'augur' && e.certainty === 'projected')?.tick).toBe(5);
    const net = tl.find((e) => e.unitId === 'enforcer');
    expect(net?.tick).toBe(7);
    expect(catalog.intents[net!.intentId!]!.name).toBe('Shock Net');
  });
  it('Ping + Somnus + Mercurius: Augur returns at 7', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Ping', 'enforcer');
    s = play(s, 'augur', 'Somnus', 'enforcer');
    s = play(s, 'augur', 'Mercurius', 'medicus');
    const tl = engine.timeline(s);
    expect(tl).toHaveLength(RULES.timelineLength);
    expect(tl.find((e) => e.unitId === 'augur' && e.certainty === 'projected')?.tick).toBe(7);
  });
  it('Mercurius draws immediately, even if the player then passes', () => {
    let s = startOpening().state;
    s = play(s, 'augur', 'Mercurius', 'medicus');
    expect(s.units.augur!.deck!.hand).toHaveLength(4); // 4 - 1 + 1
  });
  it('a rejected action returns the same state with a reason', () => {
    const s = startOpening().state;
    const r = engine.reduce(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'Ping'), targetId: 'gladiator' });
    expect(r.state).toBe(s);
    expect(r.events[0]?.type).toBe('ActionRejected');
  });
  it('the next entry after ally turns is the enemy, waiting for advance', () => {
    let s = startOpening().state;
    s = endTurn(s);
    s = endTurn(s);
    expect(s.active).toBeUndefined();
    expect(peekNext(s)).toMatchObject({ kind: 'enemy', unitId: 'cutter', tick: 2 });
  });
});

describe('Design decisions 2026-12-20 (DECISIONS A1–A11)', () => {
  it('A1: Shield Bash deals 4 and applies Weak for 4 ticks', () => {
    let s = until(withHand(startOpening().state, 'gladiator', ['gladiator.shield-bash']), 'gladiator');
    const hp = s.units.cutter!.hp;
    s = play(s, 'gladiator', 'Shield Bash', 'cutter');
    expect(s.units.cutter!.hp).toBe(hp - 4);
    const weak = getStatus(s.units.cutter!, 'weak');
    expect(weak?.expiresAt).toBe(s.tick + 4);
  });
  it('A2: every starter deck is 8 cards, two copies of each Core', () => {
    for (const cls of Object.values(catalog.classes)) {
      expect(cls.starterDeck).toHaveLength(8);
      const counts = new Map<string, number>();
      for (const id of cls.starterDeck) counts.set(id, (counts.get(id) ?? 0) + 1);
      expect([...counts.values()]).toEqual([2, 2, 2, 2]);
      for (const id of counts.keys()) expect(catalog.cards[id]!.source).toBe('core');
    }
  });
  it('A11: installing a Program costs its printed Strain plus the install Strain', () => {
    let s = withHand(startOpening().state, 'augur', ['augur.janus-gate']);
    const before = s.units.augur!.stress;
    s = play(s, 'augur', 'Janus Gate');
    expect(s.units.augur!.stress).toBe(before + catalog.cards['augur.janus-gate']!.strain! + RULES.programInstallStrain);
  });
  it('Cold (§6.9, L11): the client takes 10% less Stress, rounded down', () => {
    const base = withHand(startOpening().state, 'augur', ['augur.janus-gate']);
    const cold = structuredClone(base);
    cold.units.augur!.traits = ['cold'];
    // Printed Strain and install Strain land as two separate gains, each cut on its own.
    const cut = (n: number) => Math.floor(n * (1 - RULES.traitColdStressCut));
    const s = play(cold, 'augur', 'Janus Gate');
    expect(s.units.augur!.stress - base.units.augur!.stress).toBe(cut(catalog.cards['augur.janus-gate']!.strain!) + cut(RULES.programInstallStrain));
  });
  it('Echo (§6.7, L13): an Engram card sometimes drags a Glitch in after it', () => {
    let glitches = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = withHand(startOpening().state, 'augur', ['augur.janus-gate']);
      s.units.augur!.echo = ['augur.janus-gate'];
      s.rng = { seed, cursor: 0 };
      const r = step(s, { type: 'playCard', cardId: cardInHand(s, 'augur', 'Janus Gate') });
      if (r.events.some((e) => e.type === 'EchoGlitch')) glitches += 1;
    }
    expect(glitches).toBeGreaterThan(0);
    expect(glitches).toBeLessThan(40);
  });
  it('A9: the Vigiles Enforcer belongs to the Vigiles faction', () => {
    expect(catalog.enemies['vigiles-enforcer']!.faction).toBe('vigiles');
  });
});

describe('purgeGlitches (campaign L6, Cooling Gel)', () => {
  it('removes every Glitch from the target ally’s draw, hand and discard', () => {
    let s = structuredClone(startOpening().state);
    while (!s.active) s = engine.reduce(s, { type: 'advance' }).state;
    const a = s.units[s.active.unitId]!;
    for (const [i, pile] of (['draw', 'hand', 'discard'] as const).entries()) {
      const id = `${a.id}.g${i}`;
      s.cards[id] = { id, defId: 'glitch.static', ownerId: a.id };
      a.deck![pile].push(id);
    }
    s.items = [{ itemId: 'cooling-gel', qty: 1 }];
    const r = engine.reduce(s, { type: 'useItem', itemId: 'cooling-gel', targetId: a.id });
    expect(r.events).toContainEqual({ type: 'GlitchesPurged', payload: expect.objectContaining({ unitId: a.id, count: 3 }) });
    const d = r.state.units[a.id]!.deck!;
    for (const id of [...d.draw, ...d.hand, ...d.discard]) expect(r.state.cards[id]!.defId).not.toBe('glitch.static');
  });
});

describe('Clamor as a cost (campaign L18, Mimus)', () => {
  it('a card with clamorCost is refused below it and spends it when played; op clamor adds', () => {
    const enc = structuredClone(catalog.encounters['subura-opening']!) as EncounterDef;
    enc.allies[0] = { unitId: 'mimus', classId: 'mimus', slot: 1, nextAt: 0, openingHand: ['mimus.stage-dive', 'mimus.crowd-work'] };
    let s: CombatState = engine.start(enc).state;
    expect(engine.playability(s, cardInHand(s, 'mimus', 'mimus.stage-dive')).playable).toBe((s.clamor ?? 0) >= 3);
    s = { ...s, clamor: 2 };
    expect(engine.playability(s, cardInHand(s, 'mimus', 'mimus.stage-dive')).reason).toBe('Not enough Clamor (3 needed, 2 now)');
    s = play(s, 'mimus', 'mimus.crowd-work');
    expect(s.clamor).toBe(5);
    const hp = s.units.cutter!.hp;
    s = play(s, 'mimus', 'mimus.stage-dive', 'cutter');
    expect(s.clamor).toBe(2);
    expect(s.units.cutter!.hp).toBeLessThan(hp);
  });
});
