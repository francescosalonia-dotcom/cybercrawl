/** Adapter: long scenes, Comitia and the epilogue (Honores M2). Pure. */
import { currentScene, pathStatus, RULES, sceneChoiceProblem, totalDebt, type Catalog, type EventEffect, type GameState } from '@aes/engine';
import { arrowsFor, type ArrowVM } from './present-event';

export interface SceneVM {
  id: string;
  kicker: string;
  title: string;
  speakerName: string;
  portraitKey: string;
  lines: string[];
  /** A figure the choice turns on (the debt at Comitia I). */
  fact?: string;
  choices: Array<{ id: string; label: string; name?: string; note: string; arrows: ArrowVM[]; missing: string[]; blocked?: string }>;
}

export function buildScene(cat: Catalog, g: GameState): SceneVM | undefined {
  const def = currentScene(cat, g);
  if (!def) return undefined;
  const paths = pathStatus(cat, g);
  return {
    id: def.id,
    kicker: def.kicker,
    title: def.title,
    speakerName: def.speakerName,
    portraitKey: `portrait.${def.speaker}`,
    lines: def.lines,
    ...(def.id === 'comitia-1' ? { fact: `The ledger tonight: ${totalDebt(g).toLocaleString('en-US')} denars. It becomes one line at ${(RULES.comitiaRate * 100).toFixed(1)}%.` } : {}),
    choices: def.choices.map((c) => {
      const road = c.effects.find((e) => e.op === 'path');
      const ending = road?.op === 'path' ? cat.endings[road.ending] : undefined;
      const blocked = sceneChoiceProblem(cat, g, c);
      const shown = c.effects.flatMap((e): EventEffect[] => (e.op === 'path' ? [] : e.op === 'debtCut' ? [{ op: 'debt', creditor: g.domus.debt[0]?.creditor ?? 'collegia', delta: -e.amount }] : e.op === 'sellDebt' ? [{ op: 'alliance', faction: e.patron, delta: RULES.comitiaAlliance }] : [e]));
      return {
        id: c.id,
        label: c.label,
        ...(ending ? { name: ending.name } : {}),
        note: c.note ?? ending?.text ?? '',
        arrows: arrowsFor(shown),
        missing: ending ? (paths.find((p) => p.id === ending.id)?.requires ?? []).filter((r) => !r.met).map((r) => (r.hidden ? '?' : r.label)) : [],
        ...(blocked ? { blocked } : {}),
      };
    }),
  };
}

export interface EpilogueVM {
  id: string;
  ending: string;
  won: boolean;
  /** The road that was lost, when the house set out for something better than Exile (Honores M16). */
  road?: string;
  lines: string[];
  /** Every ending, and whether a house of this profile has won it. */
  reached: Array<{ id: string; name: string; reached: boolean }>;
  clients: Array<{ id: string; name: string; className: string; fate: 'alive' | 'scarred' | 'dead'; line: string; words?: string; art?: string }>;
}

export function buildEpilogue(cat: Catalog, g: GameState): EpilogueVM | undefined {
  const end = g.domus.cursus.finished;
  const def = end && cat.endings[end.ending];
  if (!end || !def?.epilogue) return undefined;
  const ep = def.epilogue;
  // A final munus lost is Exile (H5), but the house remembers which road it lost.
  const road = end.road ? cat.endings[end.road] : undefined;
  const told = { alive: 0, scarred: 0, dead: 0 };
  return {
    id: end.road ?? def.id,
    ending: def.name,
    won: end.won,
    ...(road ? { road: road.name } : {}),
    lines: end.won ? ep.won : (road?.epilogue?.lost ?? ep.lost ?? ep.won),
    reached: Object.values(cat.endings).map((e) => ({ id: e.id, name: e.name, reached: !!g.profile.endings?.includes(e.id) })),
    clients: g.domus.roster
      .filter((c) => c.status !== 'gone')
      .map((c) => {
        const fate = c.status === 'dead' ? 'dead' : c.scars.length ? 'scarred' : 'alive';
        const pool = ep.clients[fate];
        const art = cat.classes[c.classId]?.art;
        const words = fate === 'dead' ? g.domus.manes?.find((m) => m.characterId === c.id)?.lastWords : undefined;
        return {
          id: c.id,
          name: c.name,
          className: cat.classes[c.classId]?.name ?? c.classId,
          fate,
          line: pool[told[fate]++ % pool.length]!.replaceAll('{name}', c.name.split(' ')[0] ?? c.name),
          ...(words ? { words } : {}),
          ...(art ? { art } : {}),
        };
      }),
  };
}
