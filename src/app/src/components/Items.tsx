import { useMemo } from 'react';
import { engine } from '../game/engine';
import { buildItems } from '../game/present';
import { useGame } from '../game/store';

/** Backpack consumables in a fight (campaign L6): pick one like a card, then its target. */
export function ItemBar() {
  const combat = useGame((s) => s.combat);
  const selection = useGame((s) => s.selection);
  const selectCard = useGame((s) => s.selectCard);
  const items = useMemo(() => buildItems(engine, combat, selection), [combat, selection]);
  if (!items.length) return null;
  return (
    <div className="items" role="group" aria-label="Backpack">
      <span className="items__label">BACKPACK</span>
      {items.map((i) => (
        <button
          key={i.id}
          type="button"
          className={`items__btn ${i.selected ? 'items__btn--on' : ''}`}
          disabled={!i.usable && !i.selected}
          title={i.usable ? `${i.text} Costs 1 Tempo.` : `${i.text} ${i.reason ?? ''}`}
          onClick={() => selectCard(`item:${i.id}`)}
        >
          {i.name} ×{i.qty}
        </button>
      ))}
    </div>
  );
}
