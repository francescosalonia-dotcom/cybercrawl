import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canvasHeight, figureHeight, HEAD_TOP, STATURE } from '../src/app/src/game/stature';

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const enemies = read('../src/content/src/data/enemies.json') as { id: string; art: string }[];
const runtime = Object.assign(
  {},
  ...readdirSync(new URL('../art/', import.meta.url))
    .filter((f) => f.endsWith('.runtime.json'))
    .map((f) => read(`../art/${f}`)),
) as Record<string, { pivot?: [number, number] }>;

/** C73: sprites are scaled by the character's size, never by how full the canvas is. */
describe('stature on the battlefield', () => {
  it('knows the size of every enemy', () => {
    expect(enemies.map((e) => e.art).filter((a) => !STATURE[a])).toEqual([]);
  });

  it('knows where the head is in every delivered unit sprite', () => {
    expect(Object.keys(runtime).filter((k) => k.endsWith('.idle') && HEAD_TOP[k] === undefined)).toEqual([]);
  });

  it('keeps heavies above street enemies, and elites above heavies', () => {
    const h = figureHeight;
    for (const street of ['cutter', 'lookout', 'junkie', 'leech', 'smuggler', 'janus']) expect(h('unit.enforcer')).toBeGreaterThan(h(`unit.${street}`));
    expect(h('unit.optio')).toBeGreaterThan(h('unit.enforcer'));
    expect(h('unit.foreman')).toBeGreaterThan(h('unit.dockhand'));
    expect(h('unit.brutus')).toBe(Math.max(...enemies.map((e) => h(e.art))));
  });

  it('puts the drawn head at the character height, also with a borrowed sprite', () => {
    const pivot = runtime['enforcer.idle']!.pivot![1];
    const canvas = canvasHeight('unit.optio', 'enforcer.idle', pivot);
    expect(Math.abs(canvas * (pivot - HEAD_TOP['enforcer.idle']!) - figureHeight('unit.optio'))).toBeLessThan(1);
  });
});
