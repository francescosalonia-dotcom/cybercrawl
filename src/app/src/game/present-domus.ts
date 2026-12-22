/** Adapter: GameState → what the Domus screen shows. Pure; no rules here. */
import { MUNERA_PER_LUSTRUM, awaitingContract, characterMaxHp, kalendsDue, totalDebt, type Catalog, type Faction, type GameState } from '@aes/engine';

const CREDITOR: Record<string, string> = { flavia: 'Gens Flavia', claudia: 'Gens Claudia', cornelia: 'Gens Cornelia', collegia: 'The Collegia' };
const COLLATERAL: Record<string, string> = {
  flavia: 'Your face, on every Spectacast',
  claudia: 'Every Ferro implant, pegged',
  cornelia: 'The deed to the Domus',
};

export interface DomusVM {
  title: string;
  gauges: Array<{ id: string; label: string; value: string }>;
  roster: Array<{
    id: string;
    name: string;
    className: string;
    level: number;
    hook?: string;
    hp: number;
    stress: number;
    art?: string;
    stats: Array<{ label: string; value: number }>;
    deck: Array<{ name: string; count: number }>;
  }>;
  debt: Array<{ id: Faction; creditor: string; collateral: string; principal: number; interest: number; ratePct: string }>;
  totalDebt: number;
  kalendsDue: number;
  attempts: number;
  munusZeroDone: boolean;
  /** Lustrum cycle (campaign L0): null during the Munus Zero. */
  cursus: null | { lustrum: string; munus: number; of: number; missedInARow: number };
  /** The Publican has contracts for the house (Lustrum not yet closed). */
  contractsOpen: boolean;
  /** World clocks that matter in this Lustrum (§8.4). */
  clocks: Array<{ id: string; name: string; text: string; filled: number; segments: number; kind: 'story' | 'threat' }>;
}

const ROMAN = ['', 'I', 'II', 'III'];

export function buildDomusView(cat: Catalog, g: GameState): DomusVM {
  const d = g.domus;
  return {
    title: d.lustrum === 0 ? 'MUNUS ZERO' : `LUSTRUM ${['', 'I', 'II', 'III'][d.lustrum]}`,
    gauges: [
      { id: 'denars', label: 'DENARS', value: d.gauges.denars.toLocaleString('en-US') },
      { id: 'fides', label: 'FIDES', value: String(d.gauges.fides) },
      { id: 'mens', label: 'MENS', value: String(d.gauges.mens) },
      { id: 'dignitas', label: 'DIGNITAS', value: `${d.gauges.dignitas > 0 ? '+' : ''}${d.gauges.dignitas}` },
      { id: 'invidia', label: 'INVIDIA', value: String(d.gauges.invidia) },
    ],
    roster: d.roster
      .filter((c) => c.status !== 'dead' && c.status !== 'gone')
      .map((c) => {
        const counts = new Map<string, number>();
        for (const id of c.baseDeck) counts.set(id, (counts.get(id) ?? 0) + 1);
        return {
          id: c.id,
          name: c.name,
          className: cat.classes[c.classId]?.name ?? c.classId,
          level: c.level,
          ...(c.hook ? { hook: c.hook } : {}),
          hp: characterMaxHp(cat, c),
          stress: c.stressCarry,
          ...(cat.classes[c.classId]?.art ? { art: cat.classes[c.classId]!.art! } : {}),
          stats: [
            { label: 'BRAWN', value: c.stats.brawn },
            { label: 'CRAFT', value: c.stats.craft },
            { label: 'VOICE', value: c.stats.voice },
            { label: 'STREETS', value: c.stats.streets },
            { label: 'RESOLVE', value: c.stats.resolve },
          ],
          deck: [...counts].map(([id, count]) => ({ name: cat.cards[id]?.name ?? id, count })),
        };
      }),
    debt: d.debt.map((l) => ({
      id: l.creditor,
      creditor: CREDITOR[l.creditor] ?? l.creditor,
      collateral: COLLATERAL[l.creditor] ?? '',
      principal: l.principal,
      interest: Math.round(l.principal * l.rate),
      ratePct: `${(l.rate * 100).toFixed(1).replace(/\.0$/, '')}%`,
    })),
    totalDebt: totalDebt(g),
    kalendsDue: kalendsDue(g),
    attempts: g.profile.lifetime.munusZeroAttempts,
    munusZeroDone: !!g.profile.flags.munusZeroDone,
    cursus:
      d.lustrum === 0
        ? null
        : { lustrum: ROMAN[d.lustrum] ?? String(d.lustrum), munus: Math.min(d.cursus.munus + 1, MUNERA_PER_LUSTRUM), of: MUNERA_PER_LUSTRUM, missedInARow: d.cursus.missedInARow },
    contractsOpen: awaitingContract(g),
    clocks: d.clocks
      .map((c) => ({ c, def: cat.clocks[c.id] }))
      .filter(({ c, def }) => def && (def.lustrum <= Math.max(1, d.lustrum) || c.filled > 0))
      .map(({ c, def }) => ({ id: c.id, name: def!.name, text: def!.text, filled: c.filled, segments: c.segments, kind: c.kind })),
  };
}
