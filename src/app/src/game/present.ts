/**
 * Adapter: engine state → presentation data (INTERFACE.md).
 * No rules here: everything numeric comes from the engine (playability, preview,
 * timeline). This file only decides what is public and how it is worded.
 */
import {
  RULES,
  alliesOf,
  enemiesOf,
  isUp,
  returnTickIfEnd,
  type CardDef,
  type Catalog,
  type CombatAction,
  type CombatState,
  type GameEvent,
  type Preview,
  type StatusId,
  type TimelineEntry,
  type Unit, cardLit, crewSight, intentLabel, upcomingIntents, wardOf } from '@aes/engine';
import { builds } from '@aes/content';
import type { Engine } from './engine';

export const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, '0');

export interface Selection {
  cardId?: string;
  /** Out-of-turn reaction: who plays it. */
  reactionBy?: string;
  targetId?: string;
}

export interface StatusVM {
  /** A status, or what the builds hang on a client (B2): their Stance, the Cue waiting for them. */
  id: StatusId | 'stance' | 'cue' | 'ward' | 'voice';
  label: string;
  value: string;
  title: string;
  /** What it does, when the glossary has no entry for it. */
  text?: string;
}

export interface IntentVM {
  label: string;
  tick: number;
  heavy: boolean;
  kind: string;
  targetName?: string;
  /** Campaign L12: Argus Optics shows what comes after (intent labels). */
  ahead?: string[];
  /** Campaign L12: hidden by a Blind Eye. */
  hidden?: boolean;
  /** Present while previewing a change to this intent. */
  after?: { label: string; tick: number; heavy: boolean; cancelled: boolean };
}

export interface UnitVM {
  id: string;
  side: 'ally' | 'enemy';
  name: string;
  shortName: string;
  elite: boolean;
  /** Faber construct (L19): compact, no Stress, no hand. */
  construct?: { text: string; every?: number };
  art?: string;
  hp: number;
  maxHp: number;
  block: number;
  stress: number;
  statuses: StatusVM[];
  flatlineTollAt?: number;
  dead: boolean;
  active: boolean;
  nextAt: number;
  intent?: IntentVM;
  conditions: string[];
  scars: string[];
  /** Target state for the current selection. */
  targetable: boolean;
  targeted: boolean;
  dimmed: boolean;
  preview?: { hp?: number; block?: number; nextAt?: number; stress?: number; down?: boolean; revived?: boolean };
}

export interface CardVM {
  id: string;
  def: CardDef;
  cost: number;
  baseCost: number;
  playable: boolean;
  reason?: string;
  selected: boolean;
  owner: string;
  /** Builds B2: the builds the card belongs to; `anchor` starts one. */
  builds?: string[];
  /** Its Combo, Sync or Cue would go off now (on the chosen target, or on any). */
  lit?: 'combo' | 'sync' | 'cue';
}

export interface ConfirmVM {
  cardName: string;
  headline: string;
  targetName?: string;
  needsTarget: boolean;
  lines: string[];
  canPlay: boolean;
  blockedReason?: string;
  returnTick?: number;
  reaction: boolean;
}

export interface ReactionOfferVM {
  cardId: string;
  cardName: string;
  unitId: string;
  unitName: string;
  cost: number;
  targetNames: string[];
}

export interface ViewModel {
  tick: number;
  /** Honores M4: rules an enemy has imposed on the crew. */
  rules: Array<{ id: string; name: string; text: string; left?: number; note?: string }>;
  /** Campaign L15: the crowd's Clamor, and what the selected action would leave it at (exact preview). */
  clamor: { value: number; max: number; after?: number };
  timeline: Array<TimelineEntry & { name: string; changed: boolean; cue?: boolean; sync?: boolean; order?: { name: string; text: string; law?: boolean } }>;
  forecastLabel?: string;
  units: UnitVM[];
  active?: {
    unitId: string;
    name: string;
    tempoLeft: number;
    tempoMax: number;
    tempoPending: number;
    stress: number;
    numenUsed: number;
    numenSlots: number;
    returnTick: number;
    returnTickAfter?: number;
    conditions: string[];
  };
  hand: CardVM[];
  /** Cards in teammates' hands that would go off now, by client; with a card selected, after it. */
  mates: Record<string, string[]>;
  confirm?: ConfirmVM;
  reactions: ReactionOfferVM[];
  result?: 'victory' | 'defeat';
  waitingOn?: { name: string; label: string; kind: 'enemy' | 'toll' | 'vote' | 'order' | 'construct' };
}

const STATUS_LABEL: Record<StatusId, string> = {
  marked: 'Marked',
  bleed: 'Bleed',
  corrupt: 'Corrupt',
  overclocked: 'Overclocked',
  taunt: 'Taunt',
  weak: 'Weak',
  exposed: 'Exposed',
  empowered: 'Empowered',
  riposte: 'Riposte',
  challenged: 'Challenged',
};

/** Builds of a card by name, for its foot. */
export const buildNames = (def: CardDef): string[] => (def.builds ?? []).map((b) => builds[b]?.name ?? b);

/** Cards in each teammate's visible hand whose Combo, Sync or Cue would go off in this state. */
function litHands(cat: Catalog, s: CombatState): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const u of alliesOf(s)) {
    if (!isUp(u) || u.construct || u.id === s.active?.unitId) continue;
    const lit = (u.deck?.hand ?? []).filter((id) => cardLit(cat, s, u.id, cat.cards[s.cards[id]!.defId]!));
    if (lit.length) out[u.id] = lit;
  }
  return out;
}

const cueText = (u: Unit) => `The next ${u.cue?.tag ? `${u.cue.tag[0]!.toUpperCase()}${u.cue.tag.slice(1)} card` : 'attack'} gets: ${u.cue!.bonus.map((e) => (e.op === 'damage' ? `+${e.amount} damage per hit` : e.op === 'status' ? `${STATUS_LABEL[e.status]} ${e.stacks}` : e.op)).join(', ')}.`;

function statusVMs(cat: Catalog, s: CombatState, u: Unit): StatusVM[] {
  const extra: StatusVM[] = [];
  const stance = u.stance ? cat.stances[u.stance.id] : undefined;
  if (stance) extra.push({ id: 'stance', label: stance.name, value: '', title: `Stance: ${stance.name}`, text: stance.text });
  if (u.cue) extra.push({ id: 'cue', label: 'Cue', value: '', title: `Cue from ${s.units[u.cue.fromId]?.name ?? ''}`, text: cueText(u) });
  if (u.voices?.length && u.hp > 0) extra.push({ id: 'voice', label: u.shade?.name ? `Voice: ${u.shade.name}` : 'Voice: a Vettius', value: '', title: 'Whose voice', text: `He speaks with the dead, one card each. Next: ${cat.cards[u.shade?.cardId ?? '']?.name ?? ''}.` });
  const ward = wardOf(cat, s, u);
  if (ward) extra.push({ id: 'ward', label: 'Guarded', value: '', title: 'Guarded', text: `While a guard stands, hits on this enemy deal ${ward}% less. Bleed and Corrupt go through.` });
  return [...extra, ...u.statuses.map((st) => {
    const timed = st.expiresAt !== undefined;
    // Riposte says how hard it bites and for how long; a challenge has no number.
    const value = st.id === 'challenged' ? '' : st.id === 'riposte' && timed ? `${st.stacks} · ${pad2((st.expiresAt ?? 0) - s.tick)}t` : timed ? `${pad2((st.expiresAt ?? 0) - s.tick)}t` : String(st.stacks);
    return {
      id: st.id,
      label: STATUS_LABEL[st.id],
      value,
      title: timed ? `${STATUS_LABEL[st.id]}: ${(st.expiresAt ?? 0) - s.tick} ticks left` : `${STATUS_LABEL[st.id]} ${st.stacks}`,
    };
  })];
}

function intentVM(cat: Catalog, s: CombatState, u: Unit): IntentVM | undefined {
  if (!u.intent || !isUp(u)) return undefined;
  const def = cat.intents[u.intent.intentId];
  if (!def) return undefined;
  const target = u.intent.targetId ? s.units[u.intent.targetId] : undefined;
  return {
    label: intentLabel(cat, s, u.intent.intentId, u.id),
    tick: u.nextAt,
    heavy: !!def.heavy,
    kind: def.kind,
    ...(target ? { targetName: target.name } : {}),
  };
}

/** What the current selection would do, simulated on a copy. */
/** The action a selection stands for: a card, a reaction, or a backpack item (`item:<id>`, L6). */
export function selectionAction(sel: Selection): CombatAction | undefined {
  if (!sel.cardId) return undefined;
  const target = sel.targetId ? { targetId: sel.targetId } : {};
  if (sel.cardId.startsWith('item:')) return { type: 'useItem', itemId: sel.cardId.slice(5), ...target };
  return sel.reactionBy ? { type: 'playReaction', unitId: sel.reactionBy, cardId: sel.cardId, ...target } : { type: 'playCard', cardId: sel.cardId, ...target };
}

export interface ItemVM {
  id: string;
  name: string;
  qty: number;
  text: string;
  usable: boolean;
  reason?: string;
  selected: boolean;
}

/** Consumables carried into the fight (campaign L6). */
export function buildItems(eng: Engine, s: CombatState, sel: Selection): ItemVM[] {
  return (s.items ?? []).map((i) => {
    const def = eng.catalog.items[i.itemId];
    const p = eng.playability(s, `item:${i.itemId}`);
    return {
      id: i.itemId,
      name: def?.name ?? i.itemId,
      qty: i.qty,
      text: def?.text ?? '',
      usable: p.playable,
      ...(p.playable ? {} : { reason: p.reason ?? 'Unavailable' }),
      selected: sel.cardId === `item:${i.itemId}`,
    };
  });
}

export function selectionPreview(eng: Engine, s: CombatState, sel: Selection): { action?: CombatAction; preview?: Preview } {
  if (!sel.cardId) return {};
  const p = eng.playability(s, sel.cardId, sel.reactionBy ? { asReaction: true, unitId: sel.reactionBy } : {});
  if (!p.playable) return {};
  if (p.needsTarget && !sel.targetId) return {};
  if (sel.cardId.startsWith('item:')) {
    const action = selectionAction(sel)!;
    return { action, preview: eng.preview(s, action) };
  }
  const action: CombatAction = sel.reactionBy
    ? { type: 'playReaction', unitId: sel.reactionBy, cardId: sel.cardId, ...(sel.targetId ? { targetId: sel.targetId } : {}) }
    : { type: 'playCard', cardId: sel.cardId, ...(sel.targetId ? { targetId: sel.targetId } : {}) };
  return { action, preview: eng.preview(s, action) };
}

function headline(def: CardDef, events: GameEvent[]): string {
  const ops = new Set(def.effects.map((e) => e.op));
  if (ops.has('interrupt')) {
    return events.some((e) => e.type === 'IntentInterrupted') ? 'Interrupt' : 'Delay';
  }
  if (ops.has('revive')) return 'Stabilize';
  if (ops.has('install')) return 'Program';
  if (ops.has('accelerate')) return 'Accelerate';
  if (ops.has('delay')) return 'Delay';
  if (ops.has('heal')) return 'Heal';
  if (ops.has('damage') || ops.has('status')) return def.type === 'attack' ? 'Attack' : 'Debuff';
  if (ops.has('block')) return 'Guard';
  return def.type;
}

/** Human-readable consequences, public information only (draws show counts, never card names). */
export function describeChanges(cat: Catalog, before: CombatState, after: CombatState, events: GameEvent[]): string[] {
  const lines: string[] = [];
  if (events.some((e) => e.type === 'SyncTriggered')) lines.push('Sync active: bonus applies.');
  if (events.some((e) => e.type === 'ComboTriggered')) lines.push('Combo active: bonus applies.');
  if (events.some((e) => e.type === 'CueTriggered')) lines.push('Cue taken: bonus applies.');
  const was = litHands(cat, before);
  for (const [id, cards] of Object.entries(litHands(cat, after))) {
    const fresh = [...new Set(cards.filter((c) => !was[id]?.includes(c)).map((c) => cat.cards[after.cards[c]!.defId]!.name))];
    if (fresh.length) lines.push(`Sets up ${after.units[id]!.name}: ${fresh.join(', ')}.`);
  }
  for (const e of events) {
    if (e.type === 'IntentInterrupted') {
      const cancelled = cat.intents[String(e.payload.cancelled)]?.name;
      const next = cat.intents[String(e.payload.next)]?.name;
      const at = after.units[String(e.payload.unitId)]?.nextAt ?? Number(e.payload.resolveAt);
      lines.push(`Cancel ${cancelled}. ${next} at tick ${pad2(at)}.`);
    }
    if (e.type === 'InterruptIgnored') lines.push('No heavy intent: Interrupt has no effect.');
    if (e.type === 'Executed') lines.push(`${before.units[String(e.payload.unitId)]?.name} is executed.`);
    if (e.type === 'ProgramInstalled') lines.push(`Install ${cat.programs[String(e.payload.programId)]?.name} until tick ${pad2(Number(e.payload.expiresAt))}.`);
  }
  for (const u of Object.values(after.units)) {
    const b = before.units[u.id];
    if (!b) continue;
    if (b.flatline && !u.flatline && !u.dead) lines.push(`${u.name} is back at ${u.hp} HP. Toll removed.`);
    if (b.hp !== u.hp && !(b.flatline && !u.flatline)) {
      lines.push(u.hp <= 0 ? `${u.name}: ${b.hp} → ${u.side === 'enemy' ? 'DOWN' : 'FLATLINE'}.` : `${u.name}: ${b.hp} → ${u.hp} HP.`);
    }
    if (u.block > b.block) lines.push(`${u.name}: +${u.block - b.block} Block.`);
    for (const st of u.statuses) {
      const prev = b.statuses.find((x) => x.id === st.id);
      if (!prev || prev.stacks !== st.stacks || prev.expiresAt !== st.expiresAt) {
        const val = st.expiresAt !== undefined ? `${st.expiresAt - after.tick} ticks` : String(st.stacks);
        lines.push(`${u.name}: ${STATUS_LABEL[st.id]} ${val}.`);
      }
    }
    const interrupted = events.some((e) => e.type === 'IntentInterrupted' && e.payload.unitId === u.id);
    if (!interrupted && b.nextAt !== u.nextAt && after.active?.unitId !== u.id && isUp(u) && !(b.flatline && !u.flatline)) {
      lines.push(`${u.name} acts at ${pad2(u.nextAt)} (was ${pad2(b.nextAt)}).`);
    }
    if (u.stress !== b.stress) lines.push(`${u.name}: Stress ${u.stress > b.stress ? '+' : ''}${u.stress - b.stress}.`);
  }
  const drawn = events.filter((e) => e.type === 'CardsDrawn').reduce((n, e) => n + Number(e.payload.count), 0);
  if (drawn) lines.push(`Draw ${drawn}.`);
  return lines;
}

/** Keep 10 entries but never hide a pending Toll (INTERFACE.md: show the Toll). */
function withTolls(long: TimelineEntry[], n = 10): TimelineEntry[] {
  const head = long.slice(0, n);
  for (const t of long.slice(n).filter((e) => e.kind === 'toll')) {
    const idx = head.map((e) => e.kind).lastIndexOf('ally') >= 0 ? findLastReplaceable(head) : -1;
    if (idx >= 0) head.splice(idx, 1);
    head.push(t);
  }
  return head;
}

function findLastReplaceable(head: TimelineEntry[]): number {
  for (let i = head.length - 1; i >= 0; i--) if (head[i]!.kind !== 'toll' && head[i]!.certainty !== 'now') return i;
  return -1;
}

function shortName(cat: Catalog, s: CombatState, unitId: string, toll = false): string {
  const u = s.units[unitId];
  const n = u ? (u.side === 'enemy' ? (u.shade?.name && !u.voices ? `${u.shade.name}'s Shade` : (cat.enemies[u.defId]?.shortName ?? u.name)) : u.name) : unitId;
  return n; // Toll entries are marked by icon, dashed border and title, not by a longer label.
}

export function buildView(eng: Engine, s: CombatState, sel: Selection, hoverCardId?: string): ViewModel {
  const cat = eng.catalog;
  const a = s.active;
  const activeUnit = a ? s.units[a.unitId] : undefined;

  // Selection / preview.
  const selCard = sel.cardId;
  const p = selCard ? eng.playability(s, selCard, sel.reactionBy ? { asReaction: true, unitId: sel.reactionBy } : {}) : undefined;
  const { preview } = selectionPreview(eng, s, sel);

  // Hover-only forecast: cost-based return tick (no target needed).
  const hoverDef = !selCard && hoverCardId ? cat.cards[s.cards[hoverCardId]?.defId ?? ''] : undefined;
  const hoverP = hoverCardId && !selCard ? eng.playability(s, hoverCardId) : undefined;

  const baseTimeline = withTolls(eng.timeline(s, 30));
  const timelineSrc = preview?.ok ? withTolls(eng.timeline(preview.after, 30)) : baseTimeline;
  const key = (e: TimelineEntry) => `${e.kind}:${e.unitId}:${e.tick}`;
  const baseKeys = new Set(baseTimeline.map(key));
  // Builds B2: on each client's next turn, whether a Cue waits for them or a Sync will still be open.
  const then = preview?.ok ? preview.after : s;
  const seen = new Set<string>();
  const combos = (e: TimelineEntry) => {
    const u = then.units[e.unitId];
    if (e.kind !== 'ally' || !u || seen.has(e.unitId)) return {};
    seen.add(e.unitId);
    const sync = e.certainty !== 'now' && (u.deck?.hand ?? []).some((id) => cardLit(cat, { ...then, tick: e.tick }, u.id, cat.cards[then.cards[id]!.defId]!) === 'sync');
    return { ...(u.cue ? { cue: true } : {}), ...(sync ? { sync: true } : {}) };
  };
  const timeline = timelineSrc.map((e) => ({
    ...e,
    ...combos(e),
    name: shortName(cat, s, e.unitId, e.kind === 'toll'),
    changed: !!preview?.ok && !baseKeys.has(key(e)),
    ...(e.ruleId && cat.rules[e.ruleId] ? { order: { name: cat.rules[e.ruleId]!.name.replace(/^(Order: |Law of )/, ''), text: cat.rules[e.ruleId]!.text, ...(s.orders?.laws ? { law: true } : {}) } } : {}),
  }));

  const units: UnitVM[] = [...alliesOf(s).filter((u) => !(u.construct && u.dead)), ...enemiesOf(s)].map((u) => {
    const after = preview?.ok ? preview.after.units[u.id] : undefined;
    const targetable = !!p?.playable && p.needsTarget && p.targets.includes(u.id);
    const vm: UnitVM = {
      id: u.id,
      side: u.side,
      name: u.name,
      shortName: shortName(cat, s, u.id),
      elite: u.side === 'enemy' && !!cat.enemies[u.defId]?.elite,
      ...(u.construct ? { construct: { text: cat.constructs[u.defId]?.text ?? '', ...(u.actsEvery ? { every: u.actsEvery } : {}) } } : {}),
      art: u.construct ? cat.constructs[u.defId]?.art : u.side === 'ally' ? cat.classes[u.defId]?.art : cat.enemies[u.defId]?.art,
      hp: u.hp,
      maxHp: u.maxHp,
      block: u.block,
      stress: u.stress,
      statuses: statusVMs(cat, s, u),
      ...(u.flatline ? { flatlineTollAt: u.flatline.tollAt } : {}),
      dead: !!u.dead || (u.side === 'enemy' && u.hp <= 0),
      active: a?.unitId === u.id,
      nextAt: u.nextAt,
      conditions: [...u.afflictions, ...u.virtues].map((c) => cat.conditions[c]?.name ?? c),
      scars: u.scars,
      targetable,
      targeted: sel.targetId === u.id,
      dimmed: !!p?.playable && p.needsTarget && !targetable,
    };
    let intent = intentVM(cat, s, u);
    // Campaign L12 (§6.5–6.6): a Blind Eye hides the farthest enemy's intent; Argus Optics reads ahead.
    if (intent && u.side === 'enemy') {
      const sight = crewSight(cat, s);
      const far = Math.max(...Object.values(s.units).filter((x) => x.side === 'enemy' && isUp(x)).map((x) => x.slot));
      if (sight.hideFar && u.slot === far) intent = { label: '?', tick: intent.tick, heavy: false, kind: 'hidden', hidden: true };
      else if (sight.ahead > 0) intent.ahead = upcomingIntents(cat, s, u.id, sight.ahead).map((id, i, all) => intentLabel(cat, s, id, u.id, [u.intent!.intentId, ...all.slice(0, i)].filter((x) => cat.intents[x]?.effects.some((e) => e.op === 'echo')).length));
    }
    if (intent) {
      if (after && preview?.ok) {
        const ai = after.intent;
        const changed = !isUp(after) || ai?.intentId !== u.intent?.intentId || after.nextAt !== u.nextAt;
        if (changed) {
          const def = ai ? cat.intents[ai.intentId] : undefined;
          intent.after = {
            label: ai ? intentLabel(cat, preview.after, ai.intentId, u.id) : '—',
            tick: after.nextAt,
            heavy: !!def?.heavy,
            cancelled: !isUp(after) || ai?.intentId !== u.intent?.intentId,
          };
        }
      }
      vm.intent = intent;
    }
    if (after) {
      const pv: NonNullable<UnitVM['preview']> = {};
      if (after.hp !== u.hp) pv.hp = after.hp;
      if (after.block !== u.block) pv.block = after.block;
      if (after.stress !== u.stress) pv.stress = after.stress;
      if (after.nextAt !== u.nextAt && after.side === 'ally' && !u.flatline && preview?.after.active?.unitId !== u.id) pv.nextAt = after.nextAt;
      if (isUp(u) && !isUp(after)) pv.down = true;
      if (u.flatline && !after.flatline) pv.revived = true;
      if (Object.keys(pv).length) vm.preview = pv;
    }
    return vm;
  });

  const hand: CardVM[] = (activeUnit?.deck?.hand ?? []).map((id) => {
    const def = cat.cards[s.cards[id]!.defId]!;
    const pl = eng.playability(s, id);
    const lit = cardLit(cat, s, activeUnit!.id, def, selCard === id ? sel.targetId : undefined);
    return {
      id,
      def,
      builds: buildNames(def),
      ...(lit ? { lit } : {}),
      cost: pl.cost,
      baseCost: def.cost,
      playable: pl.playable,
      ...(pl.reason ? { reason: pl.reason } : {}),
      selected: selCard === id,
      owner: activeUnit?.name ?? '',
    };
  });

  let confirm: ConfirmVM | undefined;
  if (selCard && p) {
    const item = selCard.startsWith('item:') ? cat.items[selCard.slice(5)] : undefined;
    const def: CardDef = item
      ? { id: item.id, name: item.name, classId: 'neutral', type: 'skill', cost: item.use?.tempo ?? 0, target: item.use?.target ?? 'none', tags: [], rarity: 'common', effects: item.use?.effects ?? [], keywords: [], source: 'system', text: item.text }
      : cat.cards[s.cards[selCard]!.defId]!;
    const target = sel.targetId ? s.units[sel.targetId] : undefined;
    const lines = preview?.ok ? describeChanges(cat, s, preview.after, preview.events) : [];
    confirm = {
      cardName: def.name,
      headline: headline(def, preview?.events ?? []),
      ...(target ? { targetName: target.name } : {}),
      needsTarget: p.needsTarget,
      lines: lines.length ? lines : [p.needsTarget && !target ? 'Pick a highlighted target.' : def.text],
      canPlay: !!p.playable && (!p.needsTarget || !!target) && preview?.ok !== false,
      ...(p.playable ? {} : { blockedReason: p.reason ?? 'Unavailable' }),
      ...(preview?.ok && preview.after.active && !sel.reactionBy ? { returnTick: returnTickIfEnd(preview.after) } : {}),
      reaction: !!sel.reactionBy,
    };
  }

  const reactions: ReactionOfferVM[] = [];
  for (const u of alliesOf(s).filter(isUp)) {
    for (const id of u.deck?.hand ?? []) {
      const def = cat.cards[s.cards[id]!.defId]!;
      if (def.type !== 'reaction' || a?.unitId === u.id) continue;
      const rp = eng.playability(s, id, { asReaction: true, unitId: u.id });
      if (!rp.playable) continue;
      reactions.push({
        cardId: id,
        cardName: def.name,
        unitId: u.id,
        unitName: u.name,
        cost: rp.cost,
        targetNames: rp.targets.map((t) => s.units[t]?.name ?? t),
      });
    }
  }

  let activeVM: ViewModel['active'];
  if (a && activeUnit) {
    const pendingCost = p?.playable && !sel.reactionBy ? p.cost : hoverP?.playable ? hoverP.cost : 0;
    const returnTick = returnTickIfEnd(s) ?? s.tick;
    const after = preview?.ok && preview.after.active ? returnTickIfEnd(preview.after) : hoverP?.playable ? returnTick + hoverP.cost : undefined;
    activeVM = {
      unitId: a.unitId,
      name: activeUnit.name,
      tempoLeft: a.tempoLeft,
      tempoMax: a.tempoMax,
      tempoPending: pendingCost,
      stress: activeUnit.stress,
      numenUsed: s.programs.filter((pr) => pr.ownerId === a.unitId).length,
      numenSlots: cat.classes[activeUnit.defId]?.numenSlots ?? 0,
      returnTick,
      ...(after !== undefined && after !== returnTick ? { returnTickAfter: after } : {}),
      conditions: [...activeUnit.afflictions, ...activeUnit.virtues].map((c) => cat.conditions[c]?.name ?? c),
    };
  }

  let waitingOn: ViewModel['waitingOn'];
  if (!a && !s.result) {
    const next = baseTimeline[0];
    if (next) {
      const u = s.units[next.unitId];
      waitingOn = {
        kind: next.kind === 'toll' ? 'toll' : next.kind === 'vote' ? 'vote' : next.kind === 'order' ? 'order' : next.kind === 'construct' ? 'construct' : 'enemy',
        name: next.kind === 'vote' ? 'The crowd' : (u?.name ?? ''),
        label:
          next.kind === 'toll'
            ? 'Toll comes due'
            : next.kind === 'construct'
              ? (cat.constructs[u?.defId ?? '']?.text ?? 'Acts')
              : next.kind === 'order'
              ? `${s.orders?.laws ? 'New law' : 'Standing Order'}: ${cat.rules[next.ruleId ?? '']?.name ?? ''}`
              : next.kind === 'vote'
              ? `Votes on ${u?.name ?? ''}: Clamor ${s.clamor ?? 0}/${RULES.crowdThreshold}`
              : (u?.intent ? intentLabel(cat, s, u.intent.intentId, u.id) : ''),
      };
    }
  }

  const forecastName = selCard ? (selCard.startsWith('item:') ? cat.items[selCard.slice(5)]?.name : cat.cards[s.cards[selCard]?.defId ?? '']?.name) : hoverDef?.name;
  const clamorNow = s.clamor ?? 0;
  const clamorAfter = preview?.ok ? (preview.after.clamor ?? 0) : clamorNow;
  return {
    tick: s.tick,
    clamor: { value: clamorNow, max: RULES.clamorMax, ...(clamorAfter !== clamorNow ? { after: clamorAfter } : {}) },
    timeline,
    rules: (s.rules ?? []).map((r, i, all) => ({ id: r.id, name: r.name, text: r.text, ...(s.orders && r.sourceId === s.orders.unitId ? { note: s.orders.laws ? (all.findIndex((x) => x.sourceId === r.sourceId) === i ? 'Interrupt his heavy to end them.' : '') : 'Interrupt his heavy to end it.' } : {}), ...(r.expiresAt !== undefined ? { left: r.expiresAt - s.tick } : {}) })),
    ...(forecastName ? { forecastLabel: forecastName } : {}),
    units,
    ...(activeVM ? { active: activeVM } : {}),
    hand,
    mates: litHands(cat, then),
    ...(confirm ? { confirm } : {}),
    reactions,
    ...(s.result ? { result: s.result } : {}),
    ...(waitingOn ? { waitingOn } : {}),
  };
}

/** Event → one English log line (null = not worth a line). */
export function logLine(cat: Catalog, s: CombatState, e: GameEvent): string | null {
  const n = (id: unknown) => s.units[String(id)]?.name ?? String(id);
  const p = e.payload;
  switch (e.type) {
    case 'TurnStarted':
      return `${n(p.unitId)} acts. Tempo ${p.tempo}.`;
    case 'CardPlayed':
      return `${n(p.unitId)} plays ${cat.cards[String(p.defId)]?.name}${p.targetId ? ` on ${n(p.targetId)}` : ''}${p.reaction ? ' (reaction)' : ''}.`;
    case 'DamageDealt':
      return `${n(p.targetId)} takes ${p.hpLoss}${Number(p.blocked) ? ` (${p.blocked} blocked)` : ''}${p.cause !== 'hit' ? ` from ${p.cause}` : ''}.`;
    case 'IntentResolved':
      return `${n(p.unitId)}: ${intentLabel(cat, s, String(p.intentId), String(p.unitId))}.`;
    case 'IntentInterrupted':
      return `${n(p.unitId)} interrupted. Next: ${cat.intents[String(p.next)]?.name} at ${pad2(Number(p.resolveAt))}.`;
    case 'Delayed':
      return `${n(p.unitId)} delayed ${p.ticks}${p.diminished ? ' (halved)' : ''}.`;
    case 'Accelerated':
      return `${n(p.unitId)} accelerated.`;
    case 'TurnEnded':
      return p.flatlined ? null : `${n(p.unitId)} returns at ${pad2(Number(p.nextAt))}.`;
    case 'UnitFlatlined':
      return `${n(p.unitId)} FLATLINES. Toll at ${pad2(Number(p.tollAt))}.`;
    case 'UnitStabilized':
      return `${n(p.unitId)} stabilized at ${p.hp} HP.`;
    case 'UnitDied':
      return `${n(p.unitId)} is gone. The Toll is paid.`;
    case 'EnemyKilled':
      return `${n(p.unitId)} is down.`;
    case 'CrowdVoted':
      return p.vote === 'down' ? `Thumbs down! ${n(p.unitId)} is held back ${p.delay} ticks.` : `Thumbs up. ${n(p.unitId)} heals ${p.heal} and is Overclocked.`;
    case 'OrderCancelled':
      return `${p.name} is never read. The Prefect loses his place.`;
    case 'RuleImposed':
      return `${String(p.name)}: ${String(p.text)}`;
    case 'RuleEnded':
      return `${String(p.name)} is lifted.`;
    case 'Mustered':
      return `${n(p.unitId)} calls the step. The line moves as one.`;
    case 'TollHastened':
      return `${n(p.by)} collects early. ${n(p.unitId)}: Toll at ${pad2(Number(p.tollAt))}.`;
    case 'Purified':
      return `${n(p.unitId)} is scoured clean: no Block, no programs.`;
    case 'LootStolen':
      return `${n(p.unitId)} pockets ${p.denars} denars.`;
    case 'LootRecovered':
      return `${p.denars} stolen denars recovered.`;
    case 'EnemyFled':
      return `${n(p.unitId)} slips away${Number(p.denars) ? ` with ${p.denars} denars` : ''}.`;
    case 'EnemyRaised':
      return `${n(p.unitId)} gets up again.`;
    case 'Warded':
      return `The guards take ${p.amount} for ${n(p.unitId)}.`;
    case 'ShadePlayed':
      return s.units[String(p.unitId)]?.voices && p.name ? `He says it in ${p.name}'s voice.` : null;
    case 'BossPhase':
      return p.line ? String(p.line) : `${n(p.unitId)} changes tactics.`;
    case 'EnemySummoned':
      return `${n(p.unitId)} joins the fight.`;
    case 'ClamorChanged':
      return `The crowd ${Number(p.delta) > 0 ? 'roars' : 'turns'}: Clamor ${p.clamor}.`;
    case 'ResolveCheck':
      return `${n(p.unitId)} Resolve check: ${p.roll} → ${String(p.outcome)}${p.condition ? ` (${cat.conditions[String(p.condition)]?.name})` : ''}.`;
    case 'FurorStarted':
      return `${n(p.unitId)} snaps. FUROR.`;
    case 'SyncTriggered':
      return `Sync ${String(p.tag).toUpperCase()}.`;
    case 'ComboTriggered':
      return `Combo: ${cat.cards[s.cards[String(p.cardId)]?.defId ?? '']?.name ?? ''}.`;
    case 'CueTriggered':
      return `${n(p.unitId)} takes the Cue from ${n(p.fromId)}.`;
    case 'StanceTaken':
      return `${n(p.unitId)} takes a stance: ${cat.stances[String(p.stance)]?.name}.`;
    case 'AuraAnswered':
      return `${cat.stances[String(p.aura)]?.name ?? cat.programs[String(p.aura)]?.name} answers.`;
    case 'CombatEnded':
      return p.result === 'victory' ? 'The street is quiet. Victory.' : 'All flatlined. Defeat.';
    case 'AlertRaised':
      return `Vigiles Alert +${p.amount}.`;
    case 'ScarRolled':
      return `${n(p.unitId)} gains a Scar: ${String(p.scar)}.`;
    default:
      return null;
  }
}

export interface PileEntry {
  name: string;
  count: number;
}

export interface InspectVM {
  unitId: string;
  name: string;
  acting: boolean;
  nextAt: number;
  flatline: boolean;
  hand: CardVM[];
  drawPile: PileEntry[];
  drawCount: number;
  discard: PileEntry[];
  exhaustedCount: number;
  tempoNext: number;
  stress: number;
}

function pile(cat: Catalog, s: CombatState, ids: string[]): PileEntry[] {
  const counts = new Map<string, number>();
  for (const id of ids) {
    const name = cat.cards[s.cards[id]?.defId ?? '']?.name ?? id;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  // Sorted by name: the draw order is hidden information (INTERFACE.md).
  return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count }));
}

/** Read-only planning view of any ally: hand, deck composition, discard. */
export function buildInspect(eng: Engine, s: CombatState, unitId: string, lit: string[] = []): InspectVM | undefined {
  const cat = eng.catalog;
  const u = s.units[unitId];
  if (!u || u.side !== 'ally' || !u.deck) return undefined;
  const acting = s.active?.unitId === unitId;
  const base = cat.classes[u.defId]?.tempo ?? 6;
  return {
    unitId,
    name: u.name,
    acting,
    nextAt: u.nextAt,
    flatline: !!u.flatline || !!u.dead,
    hand: u.deck.hand.map((id) => {
      const def = cat.cards[s.cards[id]!.defId]!;
      const pl = eng.playability(s, id, def.type === 'reaction' ? { asReaction: true, unitId } : {});
      return {
        id,
        def,
        cost: pl.cost,
        baseCost: def.cost,
        playable: false,
        reason: acting ? (pl.reason ?? '') : u.flatline ? 'In Flatline' : `Plays at tick ${pad2(u.nextAt)}`,
        selected: false,
        owner: u.name,
        builds: buildNames(def),
        ...(lit.includes(id) ? { lit: cardLit(cat, s, unitId, def) ?? ('combo' as const) } : {}),
      };
    }),
    drawPile: pile(cat, s, u.deck.draw),
    drawCount: u.deck.draw.length,
    discard: pile(cat, s, u.deck.discard),
    exhaustedCount: u.deck.exhausted.length,
    tempoNext: u.reactionDebt > 0 ? Math.max(2, base - u.reactionDebt) : base,
    stress: u.stress,
  };
}
