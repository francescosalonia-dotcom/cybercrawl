import { glossary, type GlossaryEntry } from '@aes/content';
import type { CardDef } from '@aes/engine';
import { engine } from './engine';

/** Keywords a card touches, in reading order, each with its glossary entry. */
export function cardKeywords(def: CardDef): GlossaryEntry[] {
  const ids: string[] = [];
  const add = (id: string) => {
    if (glossary[id] && !ids.includes(id)) ids.push(id);
  };
  if (def.pact) add('foedus');
  if (def.type === 'reaction') add('reaction');
  if (def.type === 'program') add('program');
  if (def.type === 'glitch') add('glitch');
  for (const e of def.effects) {
    switch (e.op) {
      case 'block': add('block'); break;
      case 'delay': add('delay'); break;
      case 'accelerate': add('accelerate'); break;
      case 'interrupt': add('interrupt'); add('heavy'); break;
      case 'status': add(e.status); break;
      case 'removeStatuses': e.statuses.forEach(add); break;
      case 'draw': add('draw'); break;
      case 'cue': add('cue'); break;
      case 'stance': add('stance'); break;
      case 'stress': add('stress'); break;
      case 'revive': add('flatline'); add('toll'); break;
      case 'install': add('program'); break;
      case 'damage': if (e.killBelowPct !== undefined) add('execute'); break;
      default: break;
    }
  }
  if (def.combo) add('combo');
  if (def.sync) add('sync');
  if (def.strain) { add('strain'); add('stress'); }
  for (const k of def.keywords) add(k);
  return ids.map((id) => glossary[id] as GlossaryEntry);
}

export function term(id: string): GlossaryEntry | undefined {
  return glossary[id];
}

/** Description of an Affliction/Virtue by display name (chips show names). */
export function conditionInfo(name: string): { name: string; text: string; kind: string } | undefined {
  const c = Object.values(engine.catalog.conditions).find((x) => x.name === name);
  return c ? { name: c.name, text: c.text, kind: c.kind === 'virtue' ? 'Virtue' : 'Affliction' } : undefined;
}

const TERM_RE = new RegExp(
  `\\b(${Object.values(glossary)
    .map((g) => g.name)
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})\\b`,
  'gi',
);

/** Splits card text so glossary terms can be emphasised. */
export function splitTerms(text: string): { t: string; kw?: GlossaryEntry }[] {
  const out: { t: string; kw?: GlossaryEntry }[] = [];
  let last = 0;
  for (const m of text.matchAll(TERM_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ t: text.slice(last, i) });
    const kw = Object.values(glossary).find((g) => g.name.toLowerCase() === m[0].toLowerCase());
    out.push({ t: m[0], kw });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}
