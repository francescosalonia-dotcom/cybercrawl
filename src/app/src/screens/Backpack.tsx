import { useMemo } from 'react';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildBackpack, type BackpackVM } from '../game/present-items';

function Icon({ art, name }: { art: string; name: string }) {
  const url = artUrl(art);
  return (
    <span className={`bp__icon ${url ? '' : 'placeholder'}`} data-art-key={art} aria-hidden="true">
      {url ? <img src={url} alt="" /> : name.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** Backpack panel (campaign L6): slots, items with Drop, Votives. */
export function BackpackPanel({ vm, compact }: { vm: BackpackVM; compact?: boolean }) {
  const act = useMeta((s) => s.act);
  return (
    <section className={`bp ${compact ? 'bp--compact' : ''}`} aria-label="Backpack">
      <h2>
        BACKPACK <small>{vm.used} / {vm.cap} SLOTS</small>
      </h2>
      <ul className="bp__items">
        {vm.items.map((i) => (
          <li key={i.id} title={i.text}>
            <Icon art={i.art} name={i.name} />
            <span>
              {i.name} ×{i.qty}
            </span>
            <button type="button" className="link" aria-label={`Drop ${i.name}`} onClick={() => void act({ type: 'dropItem', itemId: i.id })}>
              DROP
            </button>
          </li>
        ))}
        {vm.components ? (
          <li>
            <Icon art="item.components" name="Components" />
            <span>Components ×{vm.components}</span>
          </li>
        ) : null}
        {!vm.items.length && !vm.components ? <li className="bp__empty">Empty</li> : null}
      </ul>
      {vm.votives.length ? (
        <ul className="bp__votives" aria-label="Votives">
          {vm.votives.map((v) => (
            <li key={v.id} title={v.text}>
              <Icon art={v.art} name={v.name} />
              <span>
                <b>{v.name}</b> {compact ? null : <small>{v.text}</small>}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** A find with the backpack full (campaign L6): drop something and take it, or leave it. */
export function ItemsScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildBackpack(catalog, game), [game]);
  if (!vm?.offer) return null;
  return (
    <main className="kit items-full">
      <header className="map__head kit__head">
        <div>
          <span className="domus__kicker">BACKPACK FULL</span>
          <h1>Found: {vm.offer.name}</h1>
        </div>
      </header>
      <p className="kit__intro">{vm.offer.text}</p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      <BackpackPanel vm={vm} />
      <div className="items-full__actions">
        <button type="button" className="aes-action" disabled={!vm.offer.fits} onClick={() => void act({ type: 'takeItem' })}>
          {vm.offer.fits ? 'TAKE IT' : 'DROP SOMETHING FIRST'}
        </button>
        <button type="button" className="link" onClick={() => void act({ type: 'leaveItem' })}>
          LEAVE IT
        </button>
      </div>
    </main>
  );
}
