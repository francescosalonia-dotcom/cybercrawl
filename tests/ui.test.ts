import { describe, expect, it } from 'vitest';
import { buildCatalog, buildDeck, builds, loadEncounter } from '@aes/content';
import { createEngine } from '@aes/engine';
import { fanLayout, CARD_W, HAND_WIDTH } from '../src/app/src/game/layout';
import { buildInspect, buildView } from '../src/app/src/game/present';
import { cardKeywords, splitTerms } from '../src/app/src/game/keywords';

const cat = buildCatalog();
const eng = createEngine(cat);

describe('hand layout', () => {
  it('keeps up to 4 cards side by side', () => {
    expect(fanLayout(4).fanned).toBe(false);
  });
  it('fans 5+ cards inside the hand column', () => {
    for (const n of [5, 6, 7, 10]) {
      const { fanned, step } = fanLayout(n);
      expect(fanned).toBe(true);
      expect(step * (n - 1) + CARD_W).toBeLessThanOrEqual(HAND_WIDTH + 0.001);
    }
  });
});

describe('tooltips', () => {
  it('explains every keyword a card uses', () => {
    const ids = (defId: string) => cardKeywords(cat.cards[defId]!).map((k) => k.id);
    expect(ids('augur.somnus')).toEqual(expect.arrayContaining(['interrupt', 'heavy', 'delay', 'strain', 'stress']));
    expect(ids('medicus.stabilize')).toEqual(expect.arrayContaining(['reaction', 'flatline', 'toll']));
  });
  it('marks glossary terms inside card text', () => {
    const parts = splitTerms('Interrupt. Delay 3. Strain 3.');
    expect(parts.filter((p) => p.kw).map((p) => p.kw!.id)).toEqual(['interrupt', 'delay', 'strain']);
  });
});

describe('planning view', () => {
  it('shows an off-turn ally hand read-only and hides draw order', () => {
    const { state } = eng.start(loadEncounter('subura-opening', cat));
    const other = Object.values(state.units).find((u) => u.side === 'ally' && u.id !== state.active?.unitId)!;
    const ins = buildInspect(eng, state, other.id)!;
    expect(ins.acting).toBe(false);
    expect(ins.hand.every((c) => !c.playable)).toBe(true);
    expect(ins.hand.length).toBe(other.deck!.hand.length);
    expect(ins.drawCount).toBe(other.deck!.draw.length);
    const names = ins.drawPile.map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
  it('returns nothing for enemies', () => {
    const { state } = eng.start(loadEncounter('subura-opening', cat));
    const enemy = Object.values(state.units).find((u) => u.side === 'enemy')!;
    expect(buildInspect(eng, state, enemy.id)).toBeUndefined();
  });
});

describe('combos in sight (builds B2)', () => {
  const start = () => {
    const enc = loadEncounter('subura-opening', cat);
    const crew = ['spy', 'tinker', 'dimachaerus'];
    enc.allies = crew.map((b, i) => ({ unitId: builds[b]!.classId, classId: builds[b]!.classId as never, slot: i + 1, nextAt: i, deck: buildDeck(cat, b) }));
    const s = structuredClone(eng.start(enc).state);
    const give = (u: string, ids: string[]) => {
      s.units[u]!.deck!.hand = ids.map((defId, i) => {
        s.cards[`${u}.x${i}`] = { id: `${u}.x${i}`, defId, ownerId: u };
        return `${u}.x${i}`;
      });
    };
    give('speculator', ['speculator.trip-wire', 'speculator.sell-the-file']);
    give('gladiator', ['gladiator.drag-under', 'gladiator.scutum-up']);
    return s;
  };
  it('a card lights up when its combo holds, on any target or on the chosen one', () => {
    const s = start();
    const enemy = Object.values(s.units).filter((u) => u.side === 'enemy');
    expect(buildView(eng, s, {}).hand.map((c) => c.lit)).toEqual([undefined, undefined]);
    enemy[0]!.statuses.push({ id: 'marked', stacks: 1 });
    expect(buildView(eng, s, {}).hand.map((c) => c.lit)).toEqual([undefined, 'combo']);
    expect(buildView(eng, s, { cardId: 'speculator.x1', targetId: enemy[1]!.id }).hand[1]!.lit).toBeUndefined();
  });
  it('choosing a card shows whom it sets up, before it is played', () => {
    const s = start();
    const e = Object.values(s.units).find((u) => u.side === 'enemy')!;
    expect(buildView(eng, s, {}).mates).toEqual({});
    const vm = buildView(eng, s, { cardId: 'speculator.x0', targetId: e.id });
    expect(vm.mates.gladiator).toEqual(['gladiator.x0']);
    expect(vm.confirm!.lines.some((l) => /^Sets up .*Drag Under/.test(l))).toBe(true);
    expect(buildInspect(eng, s, 'gladiator', vm.mates.gladiator)!.hand.map((c) => c.lit)).toEqual(['combo', undefined]);
  });
  it('a Cue shows on the client, on the timeline and on the card it waits for', () => {
    const s = start();
    s.units.speculator!.cue = { bonus: [{ op: 'damage', amount: 6 }], fromId: 'faber', cardId: 'faber.keen-edge' };
    const vm = buildView(eng, s, {});
    expect(vm.units.find((u) => u.id === 'speculator')!.statuses[0]).toMatchObject({ id: 'cue', text: 'The next attack gets: +6 damage per hit.' });
    expect(vm.timeline.find((t) => t.unitId === 'speculator')!.cue).toBe(true);
  });
});
