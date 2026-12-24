/** Adapter: Interlude state → view model (tesserae, locations, Prototypes, Kalends). Pure; no rules here. */
import { openOpera, opusProgress, OPUS_STEP, activeThresholds, testStat, chromeLoad, imagoProblem, pastHouses, talentChoices, implantProblem, raiseProblem, placeOpen, actionClosed, actionComponents, bandFor, hireProblem, householdUpkeep, kalendsToPay, livingClients, RULES, standInsDue, starterTrioTerms, upgradableInCollection, type Catalog, type GameState, type Stats, type TesseraBand } from '@aes/engine';
import { GAUGE_LABEL } from './present-event';

export const BAND_LABEL: Record<TesseraBand, string> = {
  complication: 'COMPLICATION',
  costly: 'SUCCESS AT A COST',
  success: 'SUCCESS',
  exceptional: 'EXCEPTIONAL',
};

export interface TesseraVM {
  id: string;
  ownerId: string;
  owner: string;
  value: number;
  quality: 'healthy' | 'cracked' | 'unstable' | 'burned';
  used: boolean;
}

export interface OpusVM {
  id: string;
  place: string;
  name: string;
  text: string;
  stat: keyof Stats;
  statLabel: string;
  progress: number;
  segments: number;
  /** Interludes left before the deadline, this one included. */
  left?: number;
  rival?: { name: string; filled: number; segments: number };
  once: boolean;
  investedNow: boolean;
  started: boolean;
  /** Names of the Opera that starting this one closes. */
  closes: string[];
  /** Redesign I4: untouched, it lapses without consequences. */
  lapses: boolean;
  bands: Array<{ band: TesseraBand; range: string; text: string; step: number }>;
  successText: string;
  failureText?: string;
}

/** Segments a band adds to an Opus (shown before committing). */
export const opusStep = (band: TesseraBand) => OPUS_STEP[band];

export interface ActionVM {
  id: string;
  name: string;
  text: string;
  stat?: keyof Stats;
  statLabel?: string;
  cost?: string;
  closed?: string;
  needsPrototype: boolean;
  needsCard: boolean;
  /** Campaign L12: needs an implant from the catalogue, one fitted on the client, or one of their Scars. */
  needs?: 'implant' | 'fitted' | 'scar' | 'fallen';
  free: boolean;
  bands?: Array<{ band: TesseraBand; range: string; text: string }>;
  times: number;
}

export interface InterludeVM {
  /** Honores M1: principal bought back in one payment; undefined before Lustrum I. */
  payStep?: number;
  denars: number;
  gauges: Array<{ key: string; label: string; value: number }>;
  components: number;
  tesserae: TesseraVM[];
  clients: Array<{
    id: string;
    name: string;
    stats: Stats;
    load: number;
    implants: Array<{ id: string; name: string; pegged: boolean }>;
    scars: Array<{ id: string; name: string }>;
    /** Implants this client could take now, with the reason when not. */
    fit: Record<string, string | undefined>;
  }>;
  /** Campaign L12: the Valetudinarium's catalogue. */
  implants: Array<{ id: string; name: string; slot: string; kind: 'ferro' | 'aurum'; load: number; price: number; text: string }>;
  locations: Array<{
    id: string;
    name: string;
    actions: ActionVM[];
    /** Redesign I1: pin, art and host (presentation data from locations.json). */
    view?: { pin: [number, number]; tagline: string; art: string; fallback?: string; host?: { name: string; portrait: string; line: string } };
    /** Why the whole place is shut (every action closed), or undefined. */
    shut?: string;
    /** Something waits there (a Prototype, a recruit, a talent). */
    waiting: boolean;
  }>;
  /** Interlude redesign I2: Opera open now (multi-success actions), by place. */
  opera: OpusVM[];
  /** World clocks, threats first (shown on the city ribbon and in their place). */
  clocks: Array<{ id: string; name: string; text: string; filled: number; segments: number; kind: 'threat' | 'story' }>;
  prototypes: Array<{ index: number; name: string; owner: string; text: string }>;
  /** Campaign L10: Fortuna token left this Interlude, and what burning costs. */
  fortuna: boolean;
  burn: { denars: number; mens: number };
  /** Atrium (campaign L11): roster size and recruits waiting. */
  atrium: {
    roster: string;
    recruits: Array<{ index: number; name: string; className: string; origin: string; level: number; traits: Array<{ name: string; text: string; good: boolean }>; hook: string; price: number; upkeep?: number; blocked?: string }>;
  };
  /** Lararium (campaign L13): the fallen, their Engrams, Memoria and the Imagines. */
  lararium: {
    memoria: number;
    fullBuildCards: number;
    manes: Array<{ name: string; className: string; level: number; lastWords: string }>;
    engrams: Array<{ name: string; card: string }>;
    imagines: Array<{ id: string; name: string; branch: string; cost: number; text: string; owned: boolean; blocked?: string; /** C100: past houses it still waits for. */ after?: number }>;
  };
  /** Catacombs (Honores M11): the fallen, and why one cannot come back. */
  fallen: Array<{ id: string; name: string; className: string; level: number; blocked?: string }>;
  /** Gauge thresholds in force (campaign L14, §9.1). */
  thresholds: Array<{ id: string; label: string; text: string; bad: boolean }>;
  /** Campaign L18 (D6): a class unlocked by the last munus. */
  unlocked?: string;
  /** Talents waiting to be chosen, per client (levels 2 and 4). */
  talents: Array<{ clientId: string; client: string; choices: Array<{ id: string; name: string; text: string }> }>;
  /** Collection cards the Fabrica can upgrade for good (campaign L8). */
  upgradable: Array<{ id: string; name: string; upText: string }>;
  kalends: { state: 'due' | 'paid' | 'missed'; toPay: number; upkeep: number; canPay: boolean; deferred: string[]; missedInARow: number; exactores: string };
  last?: string;
  /** Munus Zero: who the Publican will send on credit for the dead (plan §2.1). */
  standIns?: string;
  /** One more missed Kalends ends the house (Lustrum I on). */
  lastChance?: boolean;
  done: boolean;
}

const THRESHOLD: Record<string, { label: string; text: string; bad: boolean }> = {
  devotio: { label: 'DEVOTIO', text: 'First Flatline of each munus is stabilized free. Invidia +3 each Interlude.', bad: false },
  mutiny: { label: 'MUTINY', text: 'Fides under 20: a client may walk out.', bad: true },
  unrest: { label: 'UNREST', text: 'Mens under 20: one tessera turns Unstable.', bad: true },
  breakdown: { label: 'BREAKDOWN', text: 'Mens at 0: every tessera Unstable, Stress for all.', bad: true },
  ataraxia: { label: 'ATARAXIA', text: 'Mens over 85: −1 to every Voice test.', bad: true },
  invidia40: { label: 'ENVIED', text: 'Invidia 40: rival prices +10%.', bad: true },
  sabotage: { label: 'SABOTAGE', text: 'Invidia 70: implants recalled, Curios trapped.', bad: true },
  vendetta: { label: 'VENDETTA', text: 'Invidia 100: they come for the heir. Fides under 40 ends the house.', bad: true },
  tribune: { label: 'TRIBUNE', text: 'Dignitas under −60: Collegia pay more, the Curia shuts its doors.', bad: false },
  patrician: { label: 'PATRICIAN', text: 'Dignitas over 60: the Curia pays more, the Collegia shut theirs.', bad: false },
  wealth: { label: 'RICH', text: 'Over 5,000 denars: Invidia +2 at each Kalends.', bad: true },
  uprising: { label: 'UPRISING', text: 'The Subura is in revolt and closed.', bad: true },
  purge: { label: 'PURGE', text: 'The Curia and the Collegia hire nobody until the next munus is over.', bad: true },
  eclipse: { label: 'ECLIPSE', text: 'The Numinet is dark: programs +2 Strain, digital Curios −2.', bad: true },
};

const ORIGIN = { nexus: 'NEXUS', auctoratus: 'AUCTORATUS', vet: 'VET' } as const;

const RANGES: Record<TesseraBand, string> = { complication: '≤3', costly: '4–5', success: '6–8', exceptional: '9+' };

/** What a tessera would give with this client on this action (shown before committing). */
export function forecastTessera(t: TesseraVM, stat: number): { total: number; band: TesseraBand } {
  const total = t.value + stat - (t.quality === 'unstable' ? 1 : 0);
  return { total, band: bandFor(total) };
}

export function buildInterlude(cat: Catalog, g: GameState): InterludeVM | undefined {
  const il = g.domus.interlude;
  if (!il) return undefined;
  const first = (id: string) => (id === 'domus' ? 'House' : (g.domus.roster.find((c) => c.id === id)?.name.split(' ')[0] ?? id));
  const statName = (s?: string) => (s ? s.toUpperCase() : undefined);
  const toPay = kalendsToPay(g);
  const standIns = standInsDue(cat, g);
  const trio = g.domus.lustrum > 0 && !g.domus.roster.some((c) => c.status === 'active');
  const terms = starterTrioTerms(g);
  const last = il.last;
  const lastOpus = last?.actionId.startsWith('opus.') ? cat.opera[last.actionId.slice(5)] : undefined;
  const lastAction = lastOpus
    ? { name: lastOpus.name, bandText: lastOpus.bandText }
    : last
      ? Object.values(cat.locations).flatMap((l) => l.actions).find((a) => a.id === last.actionId)
      : undefined;
  return {
    ...(g.domus.lustrum > 0 ? { payStep: RULES.payPrincipalStep } : {}),
    denars: g.domus.gauges.denars,
    gauges: (Object.keys(GAUGE_LABEL) as Array<keyof typeof GAUGE_LABEL>).map((key) => ({ key, label: GAUGE_LABEL[key], value: g.domus.gauges[key] })),
    components: g.domus.components,
    tesserae: il.tesserae.map((t) => ({ id: t.id, ownerId: t.ownerId, owner: first(t.ownerId), value: t.value, quality: t.quality, used: t.used })),
    clients: g.domus.roster
      .filter((c) => c.status === 'active')
      .map((c) => ({
        id: c.id,
        name: c.name.split(' ')[0] ?? c.name,
        // Ataraxia shows in the forecast: Voice is dulled for Domus tests.
        stats: { ...c.stats, voice: testStat(g, 'voice', c.stats.voice) },
        load: chromeLoad(cat, c),
        implants: (c.implants ?? []).map((f) => ({ id: f.id, name: cat.implants[f.id]?.name ?? f.id, pegged: !!f.pegged })),
        scars: c.scars.map((id) => ({ id, name: id.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()) })),
        fit: Object.fromEntries(Object.keys(cat.implants).map((id) => [id, implantProblem(cat, c, id)])),
      })),
    implants: Object.values(cat.implants).map((i) => ({ id: i.id, name: i.name, slot: i.slot.toUpperCase(), kind: i.kind, load: i.load, price: i.price, text: i.text })),
    locations: Object.values(cat.locations).filter((l) => placeOpen(g, l)).map((l) => ({
      id: l.id,
      name: l.name,
      ...(l.view ? { view: l.view } : {}),
      ...(l.actions.length && l.actions.every((a) => actionClosed(g, a)) ? { shut: actionClosed(g, l.actions[0]!)! } : {}),
      waiting:
        (l.id === 'catacombe' && g.domus.roster.some((c) => !raiseProblem(g, c.id))) ||
        (l.id === 'fabrica' && g.domus.prototypes.length > 0) ||
        (l.id === 'atrium' && ((il.recruits?.length ?? 0) > 0 || livingClients(g).some((c) => talentChoices(cat, c).length > 0))),
      actions: l.actions.map((a) => ({
        id: a.id,
        name: a.name,
        text: a.text,
        ...(a.stat ? { stat: a.stat, statLabel: statName(a.stat)! } : {}),
        ...(actionComponents(g, a) ? { cost: `${actionComponents(g, a)} Component${actionComponents(g, a) > 1 ? 's' : ''}` } : {}),
        ...(actionClosed(g, a) ? { closed: actionClosed(g, a)! } : {}),
        needsPrototype: a.target === 'prototype',
        needsCard: a.target === 'card',
        ...(a.target === 'implant' || a.target === 'fitted' || a.target === 'scar' || a.target === 'fallen' ? { needs: a.target } : {}),
        free: !a.stat && !actionClosed(g, a),
        ...(a.bandText ? { bands: (['complication', 'costly', 'success', 'exceptional'] as const).map((b) => ({ band: b, range: RANGES[b], text: a.bandText![b] })) } : {}),
        times: il.done.filter((d) => d === a.id).length,
      })),
    })),
    opera: openOpera(cat, g).map((o) => {
      const st = g.domus.opera?.[o.id];
      return {
        id: o.id,
        place: o.place,
        name: o.name,
        text: o.text,
        stat: o.stat,
        statLabel: o.stat.toUpperCase(),
        progress: opusProgress(g, o),
        segments: o.segments,
        ...(o.deadline ? { left: st?.left ?? o.deadline } : {}),
        ...(o.rival ? { rival: { name: o.rival.name, filled: st?.rival ?? 0, segments: o.rival.segments } } : {}),
        once: !!o.oncePerInterlude,
        investedNow: !!st?.investedNow,
        started: !!st?.started,
        lapses: !!o.lapses && !st?.started,
        closes: st?.started ? [] : (o.excludes ?? []).filter((x) => (g.domus.opera?.[x]?.status ?? 'open') === 'open').map((x) => cat.opera[x]?.name ?? x),
        bands: (['complication', 'costly', 'success', 'exceptional'] as const).map((b) => ({ band: b, range: RANGES[b], text: o.bandText[b], step: OPUS_STEP[b] })),
        successText: o.successText,
        ...(o.failureText ? { failureText: o.failureText } : {}),
      };
    }),
    clocks: g.domus.clocks
      .filter((c) => (cat.clocks[c.id]?.lustrum ?? 1) <= Math.max(1, g.domus.lustrum))
      .map((c) => {
        const def = cat.clocks[c.id];
        return { id: c.id, name: def?.name ?? c.id, text: def?.text ?? '', filled: c.filled, segments: c.segments, kind: (def?.kind === 'threat' ? 'threat' : 'story') as 'threat' | 'story' };
      })
      .sort((a, b) => (a.kind === b.kind ? b.filled / b.segments - a.filled / a.segments : a.kind === 'threat' ? -1 : 1)),
    atrium: {
      roster: `${livingClients(g).length} / ${RULES.rosterMax}`,
      recruits: (il.recruits ?? []).map((r, index) => {
        const blocked = hireProblem(g, r);
        return {
          index,
          name: r.name,
          className: cat.classes[r.classId]?.name ?? r.classId,
          origin: ORIGIN[r.origin],
          level: r.level,
          traits: r.traits.map((t) => ({ name: cat.traits[t]?.name ?? t, text: cat.traits[t]?.text ?? '', good: cat.traits[t]?.polarity === 'good' })),
          hook: r.hook,
          price: r.price,
          ...(r.upkeep ? { upkeep: r.upkeep } : {}),
          ...(blocked ? { blocked } : {}),
        };
      }),
    },
    lararium: {
      memoria: g.profile.memoria,
      fullBuildCards: RULES.fullBuildCards,
      manes: (g.domus.manes ?? []).map((m) => ({ name: m.name, className: cat.classes[m.classId]?.name ?? m.classId, level: m.level, lastWords: m.lastWords })),
      engrams: (g.profile.engrams ?? []).map((e) => ({ name: e.characterName, card: `${cat.cards[e.cardId]?.name ?? e.cardId}+` })),
      imagines: Object.values(cat.imagines).map((i) => {
        const owned = !!g.profile.imagines?.includes(i.id);
        const blocked = owned ? undefined : imagoProblem(cat, g, i.id);
        return { id: i.id, name: i.name, branch: i.branch.toUpperCase(), cost: i.cost, text: i.text, owned, ...(blocked ? { blocked } : {}), ...(!owned && i.houses && pastHouses(g) < i.houses ? { after: i.houses } : {}) };
      }),
    },
    fallen: g.domus.roster
      .filter((c) => c.status === 'dead')
      .map((c) => ({ id: c.id, name: c.name, className: cat.classes[c.classId]?.name ?? c.classId, level: g.domus.manes?.find((m) => m.characterId === c.id)?.level ?? c.level, ...(raiseProblem(g, c.id) ? { blocked: raiseProblem(g, c.id)! } : {}) })),
    thresholds: activeThresholds(g).map((id) => ({ id, ...THRESHOLD[id]! })),
    ...(il.unlocked ? { unlocked: cat.classes[il.unlocked]?.name ?? il.unlocked } : {}),
    talents: livingClients(g)
      .map((c) => ({ clientId: c.id, client: c.name.split(' ')[0] ?? c.name, choices: talentChoices(cat, c).map((id) => ({ id, name: cat.talents[id]?.name ?? id, text: cat.talents[id]?.text ?? '' })) }))
      .filter((t) => t.choices.length > 0),
    fortuna: !il.fortunaUsed,
    burn: { denars: RULES.burnDenars, mens: RULES.burnMens },
    upgradable: upgradableInCollection(cat, g).map((id) => ({ id, name: cat.cards[id]?.name ?? id, upText: cat.cards[`${id}+`]?.text ?? '' })),
    prototypes: g.domus.prototypes.map((p, index) => ({
      index,
      name: cat.cards[p.cardId]?.name ?? p.cardId,
      owner: first(p.ownerId),
      text: cat.cards[p.cardId]?.text ?? '',
    })),
    kalends: {
      state: il.kalends,
      toPay,
      upkeep: householdUpkeep(g),
      canPay: toPay <= g.domus.gauges.denars,
      deferred: il.deferred,
      missedInARow: g.domus.cursus.missedInARow,
      exactores: (() => {
        const c = g.domus.clocks.find((x) => x.id === 'exactores-arrive');
        return c ? `Exactores Arrive ${c.filled}/${c.segments}` : '';
      })(),
    },
    ...(last && lastAction
      ? { last: `${first(last.characterId)} · ${lastAction.name}: ${last.roll} + ${last.stat}${last.total !== last.roll + last.stat ? ' − 1' : ''} = ${last.total} · ${BAND_LABEL[last.band]}. ${lastAction.bandText?.[last.band] ?? ''}` }
      : {}),
    ...(standIns.length
      ? {
          standIns: `The Publican will send ${standIns.map((c) => `a ${cat.classes[c]?.name ?? c}`).join(', ')} on credit. Debt +${(RULES.standInDebt * standIns.length).toLocaleString('en-US')}.`,
        }
      : {}),
    ...(trio
      ? { standIns: `No client is left. The Publican will send a Starter Trio${terms.level > 1 ? ` of level ${terms.level}` : ''} on credit. Debt +${(terms.debt * 3).toLocaleString('en-US')}.` }
      : {}),
    ...(g.domus.lustrum > 0 && il.kalends === 'due' && g.domus.cursus.missedInARow >= RULES.damnatioMissed - 1 ? { lastChance: true } : {}),
    done: il.kalends !== 'due',
  };
}
