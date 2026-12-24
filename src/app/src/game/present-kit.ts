import { PATRON } from './present-contracts';
/** Adapter: run-start kit and card rewards. Pure; the rules live in engine/deck.ts. */
import { builds } from '@aes/content';
import { feeds, fullBuild, kitBaseSize, kitForBuild, loadoutSlots, type Catalog, type CardDef, type GameState } from '@aes/engine';
import { buildNames, type CardVM } from './present';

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
  /** Ready-made kits (builds B9): one per build of the class; `cards` = how many owned cards go in. */
  packs: Array<{ buildId: string; name: string; text: string; cards: number; on: boolean }>;
  /** C100: the build this deck has in full, by name. */
  fullBuild?: string;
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
  return { id: def.id, def, cost: def.cost, baseCost: def.cost, playable: true, selected, owner, builds: buildNames(def) };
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
      const full = fullBuild(cat, m.deck.map((c) => c.defId));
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
        packs: Object.values(builds)
          .filter((b) => b.classId === ch.classId)
          .map((b) => {
            const kit = kitForBuild(cat, g, ch, b.id);
            const cards = kit.filter((id) => cat.cards[id]?.source !== 'core').length;
            return { buildId: b.id, name: b.name, text: b.text, cards, on: cards > 0 && kit.join() === ch.baseDeck.join() };
          }),
        preset,
        ...(full ? { fullBuild: builds[full]?.name ?? full } : {}),
      };
    }),
  };
}

export interface RewardVM {
  /** One bundle per living client (C90): one card each. */
  bundles: Array<{
    characterId: string;
    name: string;
    deck: DeckRowVM[];
    cards: Array<{ cardId: string; card: CardVM; rarity: string; anchor?: boolean; works?: string }>;
    /** The card already taken from this bundle. */
    taken?: string;
  }>;
  /** Offers still waiting after this one (elites give two, §7.6). */
  more: number;
}

/** Builds B2: the teammate's card this one plays best with in the decks as they are now, either way round. */
function worksWith(cat: Catalog, g: GameState, characterId: string, cardId: string): string | undefined {
  const def = cat.cards[cardId]!;
  const found = g.run!.party
    .filter((m) => !m.dead && m.characterId !== characterId)
    .flatMap((m) => {
      const name = (g.domus.roster.find((c) => c.id === m.characterId)?.name ?? '').split(' ')[0];
      return [...new Set(m.deck.map((c) => c.defId))].flatMap((id) => {
        const mate = cat.cards[id];
        const why = mate && (feeds(cat, def, mate) ?? feeds(cat, mate, def));
        return why ? [`${name}'s ${mate.name}: ${why}`] : [];
      });
    });
  return found.length ? `Works with ${found[0]}${found.length > 1 ? `, and ${found.length - 1} more` : ''}` : undefined;
}

/** Under a card on offer: an anchor says how its build plays, the others whom they play with. */
function hint(cat: Catalog, g: GameState, characterId: string, cardId: string): { works?: string } {
  const def = cat.cards[cardId]!;
  if (def.pact) {
    const names = def.pact.map((k) => g.run!.party.flatMap((m) => g.domus.roster.find((c) => c.id === m.characterId && c.classId === k) ?? [])[0]?.name.split(' ')[0] ?? cat.classes[k]?.name ?? k);
    return { works: `Foedus: binds ${names.join(' and ')}. It ends with the munus.` };
  }
  const build = def.anchor ? builds[def.builds?.[0] ?? ''] : undefined;
  const works = build ? `${build.name}: ${build.text}` : worksWith(cat, g, characterId, cardId);
  return works ? { works } : {};
}

export function buildRewardView(cat: Catalog, g: GameState): RewardVM | undefined {
  const run = g.run!;
  const offer = run.offers[0];
  if (!offer) return undefined;
  const bundles = offer.bundles.map((b) => {
    const ch = g.domus.roster.find((c) => c.id === b.characterId)!;
    const deck = run.party.find((m) => m.characterId === b.characterId)!.deck;
    return {
      characterId: b.characterId,
      name: ch.name,
      deck: deck.map((c, i) => row(cat, c.defId, i, c.origin)),
      // Two clients of one class can be offered the same card: the hover id must tell them apart.
      cards: b.cards.map((id) => ({
        cardId: id,
        card: { ...cardVM(cat.cards[id]!, ch.name.split(' ')[0] ?? ch.name), id: `${b.characterId}:${id}` },
        rarity: cat.cards[id]!.rarity.toUpperCase(),
        ...(cat.cards[id]!.anchor ? { anchor: true } : {}),
        ...hint(cat, g, b.characterId, id),
      })),
      ...(b.taken ? { taken: b.taken } : {}),
    };
  });
  return { bundles, more: run.offers.length - 1 };
}
