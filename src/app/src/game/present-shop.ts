/** Black Market and Ferrer adapters (campaign L8): stock and services with prices, from the engine. */
import { ferrerPrice, hasRoomFor, componentRoom, RULES, type Catalog, type GameState } from '@aes/engine';
import { buildParty, type PartyVM } from './present-run';

export interface StockVM {
  index: number;
  kind: 'card' | 'item' | 'components';
  name: string;
  text: string;
  /** Who carries a card, or the item kind. */
  tag: string;
  rarity?: string;
  price: number;
  sold: boolean;
  /** Why it cannot be bought now. */
  blocked?: string;
  artKey?: string;
}

export interface MarketVM {
  denars: number;
  envied: boolean;
  stock: StockVM[];
  party: PartyVM[];
}

export function buildMarket(cat: Catalog, g: GameState): MarketVM | undefined {
  const run = g.run;
  if (run?.phase.kind !== 'market') return undefined;
  const name = (id: string) => g.domus.roster.find((c) => c.id === id)?.name.split(' ')[0] ?? id;
  const stock = run.phase.stock.map((o, index): StockVM => {
    const blocked = o.sold ? 'Sold' : o.price > run.denars ? 'Not enough denars' : undefined;
    if (o.kind === 'card') {
      const def = cat.cards[o.cardId]!;
      return { index, kind: 'card', name: def.name, text: def.text, tag: `FOR ${name(o.ownerId).toUpperCase()}`, rarity: def.rarity.toUpperCase(), price: o.price, sold: !!o.sold, ...(blocked ? { blocked } : {}), ...(def.art ? { artKey: def.art } : {}) };
    }
    if (o.kind === 'item') {
      const def = cat.items[o.itemId]!;
      const full = !hasRoomFor(cat, run, o.itemId) ? 'Backpack full' : undefined;
      const b = blocked ?? full;
      return { index, kind: 'item', name: def.name, text: def.text, tag: def.kind.toUpperCase(), price: o.price, sold: !!o.sold, ...(b ? { blocked: b } : {}), artKey: def.art ?? `item.${def.id}` };
    }
    const b = blocked ?? (componentRoom(cat, run) < o.qty ? 'Backpack full' : undefined);
    return { index, kind: 'components', name: `${o.qty} Components`, text: 'Salvage for the Fabrica.', tag: 'SALVAGE', price: o.price, sold: !!o.sold, ...(b ? { blocked: b } : {}), artKey: 'item.components' };
  });
  return { denars: run.denars, envied: g.domus.gauges.invidia >= RULES.marketInvidiaAt, stock, party: buildParty(cat, g) };
}

export interface FerrerVM {
  denars: number;
  envied: boolean;
  services: Array<{ service: 'patch' | 'calm'; title: string; line: string; price: number }>;
  clients: Array<{ id: string; name: string; hp: number; maxHp: number; stress: number; served: boolean }>;
  party: PartyVM[];
}

export function buildFerrer(cat: Catalog, g: GameState): FerrerVM | undefined {
  const run = g.run;
  if (run?.phase.kind !== 'ferrer') return undefined;
  const served = run.phase.served;
  return {
    denars: run.denars,
    envied: g.domus.gauges.invidia >= RULES.marketInvidiaAt,
    services: [
      { service: 'patch', title: 'PATCH UP', line: `Staples and synth-skin: +${Math.round(RULES.ferrerPatchPct * 100)}% HP.`, price: ferrerPrice(g, 'patch') },
      { service: 'calm', title: 'DAMP THE NERVES', line: `A cheap neural damper: −${RULES.ferrerCalmStress} Stress.`, price: ferrerPrice(g, 'calm') },
    ],
    clients: run.party
      .filter((m) => !m.dead)
      .map((m) => ({
        id: m.characterId,
        name: g.domus.roster.find((c) => c.id === m.characterId)?.name.split(' ')[0] ?? m.characterId,
        hp: m.hp,
        maxHp: m.maxHp,
        stress: m.stress,
        served: served.includes(m.characterId),
      })),
    party: buildParty(cat, g),
  };
}
