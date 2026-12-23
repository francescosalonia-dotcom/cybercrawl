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
  ending: string;
  won: boolean;
  lines: string[];
  clients: Array<{ id: string; name: string; className: string; fate: 'alive' | 'scarred' | 'dead'; line: string; art?: string }>;
}

export function buildEpilogue(cat: Catalog, g: GameState): EpilogueVM | undefined {
  const end = g.domus.cursus.finished;
  const def = end && cat.endings[end.ending];
  if (!end || !def?.epilogue) return undefined;
  const ep = def.epilogue;
  return {
    ending: def.name,
    won: end.won,
    lines: end.won ? ep.won : (ep.lost ?? ep.won),
    clients: g.domus.roster
      .filter((c) => c.status !== 'gone')
      .map((c, i) => {
        const fate = c.status === 'dead' ? 'dead' : c.scars.length ? 'scarred' : 'alive';
        const pool = ep.clients[fate];
        const art = cat.classes[c.classId]?.art;
        return {
          id: c.id,
          name: c.name,
          className: cat.classes[c.classId]?.name ?? c.classId,
          fate,
          line: pool[i % pool.length]!.replace('{name}', c.name.split(' ')[0] ?? c.name),
          ...(art ? { art } : {}),
        };
      }),
  };
}
