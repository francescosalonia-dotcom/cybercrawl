import { describe, expect, it } from 'vitest';
import { buildCatalog, loadEncounter } from '@aes/content';
import { createEngine } from '@aes/engine';
import { fanLayout, CARD_W, HAND_WIDTH } from '../src/app/src/game/layout';
import { buildInspect } from '../src/app/src/game/present';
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
