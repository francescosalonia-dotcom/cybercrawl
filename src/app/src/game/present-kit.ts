/** Adapter: run-start kit and card rewards. Pure; the rules live in engine/deck.ts. */
import { ownerOf, type Catalog, type CardDef, type GameState } from '@aes/engine';
import type { CardVM } from './present';

export interface DeckRowVM {
  index: number;
  defId: string;
  name: string;
  text: string;
  cost: number;
  tag: 'core' | 'advanced' | 'run';
}

export interface KitMemberVM {
  id: string;
  name: string;
  className: string;
  deck: DeckRowVM[];
  /** Cards from the collection this client could take (owned copies). */
  collection: Array<{ cardId: string; name: string; text: string; owned: number }>;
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

export function buildKitView(cat: Catalog, g: GameState): { members: KitMemberVM[]; preset: boolean } {
  const run = g.run!;
  return {
    preset: !!run.presetKit,
    members: run.party.map((m) => {
      const ch = g.domus.roster.find((c) => c.id === m.characterId)!;
      const preset = m.deck
        .map((c, i) => (c.defId !== ch.baseDeck[i] ? `${cat.cards[c.defId]?.name} for ${cat.cards[ch.baseDeck[i] ?? '']?.name}` : ''))
        .filter(Boolean);
      return {
        id: m.characterId,
        name: ch.name,
        className: cat.classes[ch.classId]?.name ?? '',
        deck: m.deck.map((c, i) => row(cat, c.defId, i, c.origin)),
        collection: Object.entries(g.profile.collection)
          .filter(([id, n]) => n > 0 && cat.cards[id]?.classId === ch.classId)
          .map(([id, n]) => ({ cardId: id, name: cat.cards[id]!.name, text: cat.cards[id]!.text, owned: n })),
        preset,
      };
    }),
  };
}

export interface RewardVM {
  cards: Array<{ card: CardVM; ownerId: string; ownerName: string }>;
  owners: Record<string, { name: string; deck: DeckRowVM[] }>;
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
    return { card: cardVM(cat.cards[id]!, ch.name.split(' ')[0] ?? ch.name), ownerId: owner.characterId, ownerName: ch.name };
  });
  return { cards, owners };
}
