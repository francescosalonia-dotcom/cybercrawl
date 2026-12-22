import { PATRON } from './present-contracts';
/** Adapter: run-start kit and card rewards. Pure; the rules live in engine/deck.ts. */
import { kitBaseSize, loadoutSlots, ownerOf, type Catalog, type CardDef, type GameState } from '@aes/engine';
import type { CardVM } from './present';

export interface DeckRowVM {
  index: number;
  defId: string;
  name: string;
  text: string;
  cost: number;
  tag: 'core' | 'advanced' | 'run';
  /** A loadout slot (Honores M3): its card can go back to the collection. */
  slot?: boolean;
}

export interface KitMemberVM {
  id: string;
  name: string;
  className: string;
  deck: DeckRowVM[];
  /** Cards from the collection this client could take (owned copies). */
  collection: Array<{ cardId: string; name: string; text: string; owned: number }>;
  /** Index of the first free loadout slot, when the client's level has opened one (Honores M3). */
  freeSlot?: number;
  freeSlots: number;
  /** Lares preset swaps (first attempt). */
  preset: string[];
}

function row(cat: Catalog, defId: string, index: number, origin: 'base' | 'run'): DeckRowVM {
  const def = cat.cards[defId];
  return {
    index,
    defId,
    name: def?.name ?? defId,
    text: def?.text ?? '',
    cost: def?.cost ?? 0,
    tag: origin === 'run' ? 'run' : def?.source === 'core' ? 'core' : 'advanced',
  };
}

export function cardVM(def: CardDef, owner: string, selected = false): CardVM {
  return { id: def.id, def, cost: def.cost, baseCost: def.cost, playable: true, selected, owner };
}

export interface KitContractVM {
  name: string;
  patron: string;
  fee: number;
}

export function buildKitView(
  cat: Catalog,
  g: GameState,
): {
  members: KitMemberVM[];
  preset: boolean;
  contract?: KitContractVM;
  /** Preparation (campaign L2): who can go, when the roster has more than three active clients. */
  roster?: Array<{ id: string; name: string; className: string; picked: boolean }>;
} {
  const run = g.run!;
  const m = cat.munera[run.munusId];
  const active = g.domus.roster.filter((c) => c.status === 'active');
  return {
    ...(run.contract && m
      ? { contract: { name: m.name, patron: PATRON[run.contract.patron]?.name ?? run.contract.patron, fee: run.contract.denars } }
      : {}),
    ...(!m?.party.length && active.length > 3
      ? {
          roster: active.map((c) => ({
            id: c.id,
            name: c.name,
            className: cat.classes[c.classId]?.name ?? '',
            picked: run.party.some((p) => p.characterId === c.id),
          })),
        }
      : {}),
    preset: !!run.presetKit,
    members: run.party.map((m) => {
      const ch = g.domus.roster.find((c) => c.id === m.characterId)!;
      const base = kitBaseSize(cat, ch);
      const freeSlots = run.presetKit ? 0 : Math.max(0, base + loadoutSlots(ch) - ch.baseDeck.length);
      const preset = m.deck
        .map((c, i) => (c.defId !== ch.baseDeck[i] ? `${cat.cards[c.defId]?.name} for ${cat.cards[ch.baseDeck[i] ?? '']?.name}` : ''))
        .filter(Boolean);
      return {
        id: m.characterId,
        name: ch.name,
        className: cat.classes[ch.classId]?.name ?? '',
        deck: m.deck.map((c, i) => ({ ...row(cat, c.defId, i, c.origin), ...(i >= base ? { slot: true } : {}) })),
        freeSlots,
        ...(freeSlots ? { freeSlot: ch.baseDeck.length } : {}),
        collection: Object.entries(g.profile.collection)
          .filter(([id, n]) => n > 0 && cat.cards[id]?.classId === ch.classId)
          .map(([id, n]) => ({ cardId: id, name: cat.cards[id]!.name, text: cat.cards[id]!.text, owned: n })),
        preset,
      };
    }),
  };
}

export interface RewardVM {
  cards: Array<{ card: CardVM; ownerId: string; ownerName: string; rarity: string }>;
  owners: Record<string, { name: string; deck: DeckRowVM[] }>;
  /** Offers still waiting after this one (elites give two, §7.6). */
  more: number;
}

export function buildRewardView(cat: Catalog, g: GameState): RewardVM | undefined {
  const run = g.run!;
  const offer = run.offers[0];
  if (!offer) return undefined;
  const owners: RewardVM['owners'] = {};
  const cards = offer.cards.map((id) => {
    const owner = ownerOf(cat, g, id)!;
    const ch = g.domus.roster.find((c) => c.id === owner.characterId)!;
    owners[owner.characterId] = { name: ch.name, deck: owner.deck.map((c, i) => row(cat, c.defId, i, c.origin)) };
    const rarity = cat.cards[id]!.rarity;
    return { card: cardVM(cat.cards[id]!, ch.name.split(' ')[0] ?? ch.name), ownerId: owner.characterId, ownerName: ch.name, rarity: rarity.toUpperCase() };
  });
  return { cards, owners, more: run.offers.length - 1 };
}
