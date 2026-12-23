/** Curio adapter (campaign L7): who can try it, the odds in plain words, and the result. */
import { curioStat, curioTesters, eclipseOn, RULES, type Catalog, type GameState } from '@aes/engine';

export interface CurioVM {
  name: string;
  text: string;
  stat: string;
  artKey: string;
  /** Honores M11: why this digital Curio is harder now. */
  eclipse?: string;
  testers: Array<{ id: string; name: string; stat: number; spent: boolean; odds: string }>;
  result?: { who: string; line: string; band: string; text: string };
}

const BAND: Record<string, string> = { complication: 'COMPLICATION', costly: 'SUCCESS, AT A COST', success: 'SUCCESS', exceptional: 'SUCCESS' };

/** §8.2 bands on d6 + stat: what the client needs on the die. */
function odds(stat: number): string {
  const clean = Math.max(1, 6 - stat);
  const any = Math.max(1, 4 - stat);
  if (any <= 1 && clean <= 1) return 'Cannot fail';
  if (clean > 6) return any > 6 ? 'Will fail' : `Needs ${any}+ (always at a cost)`;
  return `Needs ${any}+ · ${clean}+ clean`;
}

export function buildCurio(cat: Catalog, g: GameState): CurioVM | undefined {
  const run = g.run;
  if (run?.phase.kind !== 'curio') return undefined;
  const def = cat.curios[run.phase.curioId]!;
  const free = new Set(curioTesters(g));
  const name = (id: string) => g.domus.roster.find((c) => c.id === id)?.name.split(' ')[0] ?? id;
  const res = run.phase.result;
  return {
    name: def.name,
    text: def.text,
    stat: def.stat.toUpperCase(),
    artKey: def.art ?? 'bg.curio.room',
    ...(def.digital && eclipseOn(g) ? { eclipse: `Eclipse: the net is dark, ${RULES.eclipseCurio} less for everyone.` } : {}),
    testers: run.party
      .filter((m) => !m.dead)
      .map((m) => {
        const ch = g.domus.roster.find((c) => c.id === m.characterId)!;
        return { id: ch.id, name: name(ch.id), stat: curioStat(g, def, ch.id), spent: !free.has(ch.id), odds: odds(curioStat(g, def, ch.id)) };
      }),
    ...(res ? { result: { who: name(res.characterId), line: `${res.roll} + ${res.stat} = ${res.total}`, band: BAND[res.band] ?? res.band, text: res.text } } : {}),
  };
}
