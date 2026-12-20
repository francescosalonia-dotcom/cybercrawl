/**
 * Backpack, consumables and Votives (GDD §7.5, §11.5; campaign plan slice L6).
 * 12 shared slots; consumables stack 3 per slot, shards 1, Components 10 per slot, Votives none.
 */
import type { GameState, NodeDef, RunState } from './meta';
import { nextInt } from './rng';
import { RULES } from './rules';
import type { Catalog, GameEvent, Id } from './types';

/** Slots in use: items by stack size plus Components (10 per slot). */
export function slotsUsed(cat: Catalog, run: Pick<RunState, 'backpack' | 'components'>, extra?: { itemId: Id; qty: number }): number {
  const list = [...(run.backpack ?? []).map((b) => ({ ...b }))];
  if (extra) {
    const same = list.find((b) => b.itemId === extra.itemId);
    if (same) same.qty += extra.qty;
    else list.push({ ...extra });
  }
  const items = list.reduce((n, b) => {
    const stack = cat.items[b.itemId]?.stack ?? 1;
    return n + (stack > 0 ? Math.ceil(b.qty / stack) : 0);
  }, 0);
  return items + Math.ceil(run.components / RULES.componentsPerSlot);
}

export function hasRoomFor(cat: Catalog, run: RunState, itemId: Id): boolean {
  return slotsUsed(cat, run, { itemId, qty: 1 }) <= RULES.backpackSlots;
}

/** Components that still fit in the backpack. */
export function componentRoom(cat: Catalog, run: RunState): number {
  const itemSlots = slotsUsed(cat, { ...run, components: 0 });
  return Math.max(0, (RULES.backpackSlots - itemSlots) * RULES.componentsPerSlot - run.components);
}

/** Put one item in the run. Votives go on at once; a full backpack queues the item for a choice. Mutates `run`. */
export function gainItem(cat: Catalog, game: GameState, run: RunState, itemId: Id): GameEvent[] {
  const def = cat.items[itemId];
  if (!def) return [];
  if (def.kind === 'votive') {
    if (run.votives?.includes(itemId)) return [];
    run.votives = [...(run.votives ?? []), itemId];
    return [{ type: 'VotiveGained', payload: { itemId } }, ...votiveOnGain(cat, run, itemId)];
  }
  if (!hasRoomFor(cat, run, itemId)) {
    run.itemOffers = [...(run.itemOffers ?? []), itemId];
    return [{ type: 'BackpackFull', payload: { itemId } }];
  }
  addItem(run, itemId);
  void game;
  return [{ type: 'ItemGained', payload: { itemId } }];
}

export function addItem(run: RunState, itemId: Id): void {
  const bp = (run.backpack ??= []);
  const same = bp.find((b) => b.itemId === itemId);
  if (same) same.qty += 1;
  else bp.push({ itemId, qty: 1 });
}

export function dropOne(run: RunState, itemId: Id): boolean {
  const same = run.backpack?.find((b) => b.itemId === itemId);
  if (!same) return false;
  same.qty -= 1;
  run.backpack = run.backpack!.filter((b) => b.qty > 0);
  return true;
}

/** munusStart Votives act the moment they are found (the munus is already under way). Mutates `run`. */
function votiveOnGain(cat: Catalog, run: RunState, itemId: Id): GameEvent[] {
  const v = cat.items[itemId]?.votive;
  if (!v || v.trigger !== 'munusStart') return [];
  for (const eff of v.effects) {
    if (eff.op === 'stress') for (const m of run.party) if (!m.dead) m.stress = Math.max(0, Math.min(RULES.stressMax, m.stress + eff.amount));
    if (eff.op === 'heal') for (const m of run.party) if (!m.dead) m.hp = Math.min(m.maxHp, m.hp + eff.amount);
  }
  if (v.alert) run.alert = Math.max(0, Math.min(100, run.alert + v.alert));
  return [{ type: 'VotiveTriggered', payload: { itemId, trigger: 'munusStart' } }];
}

/**
 * What a won fight drops besides loot and cards (§7.5–7.6, campaign L6): a Votive from elites,
 * patrols and Targets; a consumable or a shard by chance. Rolled on the run's rng. Generated munera only.
 */
export function rollDrops(cat: Catalog, run: RunState, node: NodeDef): Id[] {
  const out: Id[] = [];
  const big = node.type === 'elite' || node.type === 'target' || !!run.patrols?.includes(node.id);
  const all = Object.values(cat.items);
  if (big) {
    const free = all.filter((i) => i.kind === 'votive' && !run.votives?.includes(i.id));
    if (free.length) out.push(free[nextInt(run.rng, free.length)]!.id);
  }
  const consumables = all.filter((i) => i.kind === 'consumable');
  if (consumables.length && nextInt(run.rng, 100) < (big ? RULES.dropConsumableBig : RULES.dropConsumable))
    out.push(consumables[nextInt(run.rng, consumables.length)]!.id);
  const shards = all.filter((i) => i.kind === 'shard').sort((a, b) => (a.value ?? 0) - (b.value ?? 0));
  if (shards.length && nextInt(run.rng, 100) < RULES.dropShard) out.push((nextInt(run.rng, 100) < RULES.dropDataurum ? shards.at(-1) : shards[0])!.id);
  return out;
}

/** Denars the shards in the backpack fetch at home (kept on success and Extract). */
export function shardValue(cat: Catalog, run: RunState): number {
  return (run.backpack ?? []).reduce((n, b) => n + (cat.items[b.itemId]?.kind === 'shard' ? (cat.items[b.itemId]?.value ?? 0) * b.qty : 0), 0);
}

/** Consumables handed to a fight. */
export function consumablesOf(cat: Catalog, run: RunState): Array<{ itemId: Id; qty: number }> {
  return (run.backpack ?? []).filter((b) => cat.items[b.itemId]?.kind === 'consumable').map((b) => ({ ...b }));
}

/** After a fight: consumables left are what the fight says; other items unchanged. Mutates `run`. */
export function returnConsumables(cat: Catalog, run: RunState, left: Array<{ itemId: Id; qty: number }> | undefined): void {
  const keep = (run.backpack ?? []).filter((b) => cat.items[b.itemId]?.kind !== 'consumable');
  run.backpack = [...keep, ...(left ?? []).filter((b) => b.qty > 0).map((b) => ({ ...b }))];
}
