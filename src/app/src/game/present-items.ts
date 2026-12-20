/** Backpack adapter (campaign L6): slots, items, Votives and the found item when the backpack is full. */
import { hasRoomFor, RULES, slotsUsed, type Catalog, type GameState } from '@aes/engine';

export interface BackpackVM {
  used: number;
  cap: number;
  items: Array<{ id: string; name: string; qty: number; kind: string; text: string; art: string }>;
  components: number;
  votives: Array<{ id: string; name: string; text: string; art: string }>;
  /** Backpack full: what was found, and whether it fits now. */
  offer?: { id: string; name: string; text: string; art: string; fits: boolean };
}

export function buildBackpack(cat: Catalog, g: GameState): BackpackVM | undefined {
  const run = g.run;
  if (!run) return undefined;
  const found = run.itemOffers?.[0];
  const fdef = found ? cat.items[found] : undefined;
  return {
    used: slotsUsed(cat, run),
    cap: RULES.backpackSlots,
    components: run.components,
    items: (run.backpack ?? []).map((b) => {
      const d = cat.items[b.itemId];
      return { id: b.itemId, name: d?.name ?? b.itemId, qty: b.qty, kind: d?.kind ?? 'consumable', text: d?.text ?? '', art: d?.art ?? `item.${b.itemId}` };
    }),
    votives: (run.votives ?? []).map((id) => ({ id, name: cat.items[id]?.name ?? id, text: cat.items[id]?.text ?? '', art: cat.items[id]?.art ?? `item.${id}` })),
    ...(found && fdef ? { offer: { id: found, name: fdef.name, text: fdef.text, art: fdef.art ?? `item.${found}`, fits: hasRoomFor(cat, run, found) } } : {}),
  };
}
