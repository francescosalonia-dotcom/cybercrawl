import { useMemo } from 'react';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildFerrer, buildMarket } from '../game/present-shop';
import { PartyStrip } from './Run';

/** Black Market (GDD §7.7, campaign L8): spend the run's denars on Prototypes, consumables, salvage. */
export function MarketScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildMarket(catalog, game), [game]);
  if (!vm) return null;
  const bg = artUrl('bg.node.market');
  return (
    <main className="shop" data-art-key="bg.node.market" style={bg ? { backgroundImage: `linear-gradient(rgba(20,30,43,.6), rgba(20,30,43,.94)), url(${bg})` } : undefined}>
      <header className="map__head">
        <div>
          <span className="domus__kicker">BLACK MARKET</span>
          <h1>Under the Arches</h1>
        </div>
        <div className="shop__purse">
          <b>{vm.denars}</b> denars{vm.envied ? <small>The house is envied: +10%</small> : null}
        </div>
      </header>
      <p className="kit__intro">A fence with a tarp, a lamp and no questions.</p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      <ul className="shop__stock" aria-label="Stock">
        {vm.stock.map((o) => {
          const art = o.artKey ? artUrl(o.artKey) : undefined;
          return (
            <li key={o.index} className={`shop__item shop__item--${o.kind} ${o.sold ? 'shop__item--sold' : ''}`}>
              <div className="shop__art" data-art-key={o.artKey} style={art ? { backgroundImage: `url(${art})` } : undefined}>
                {art ? null : <span>{o.name.slice(0, 2).toUpperCase()}</span>}
              </div>
              <span className="shop__tag">
                {o.tag}
                {o.rarity ? ` · ${o.rarity}` : ''}
              </span>
              <b>{o.name}</b>
              <small>{o.text}</small>
              <button type="button" className="aes-action" disabled={!!o.blocked} onClick={() => void act({ type: 'buy', index: o.index })}>
                {o.sold ? 'SOLD' : o.blocked ? o.blocked.toUpperCase() : `BUY · ${o.price}`}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="link shop__leave" onClick={() => void act({ type: 'leaveShop' })}>
        Walk on
      </button>
      <footer className="map__foot">
        <PartyStrip party={vm.party} />
      </footer>
    </main>
  );
}

/** Ferrer (campaign L8): one paid job per client. Implants arrive with the chrome slice. */
export function FerrerScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildFerrer(catalog, game), [game]);
  if (!vm) return null;
  const bg = artUrl('bg.node.ferrer');
  return (
    <main className="shop" data-art-key="bg.node.ferrer" style={bg ? { backgroundImage: `linear-gradient(rgba(20,30,43,.6), rgba(20,30,43,.94)), url(${bg})` } : undefined}>
      <header className="map__head">
        <div>
          <span className="domus__kicker">FERRER</span>
          <h1>The Back-Room Surgeon</h1>
        </div>
        <div className="shop__purse">
          <b>{vm.denars}</b> denars{vm.envied ? <small>The house is envied: +10%</small> : null}
        </div>
      </header>
      <p className="kit__intro">One job per client. Cash first.</p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      <ul className="ferrer" aria-label="Clients">
        {vm.clients.map((c) => (
          <li key={c.id} className={`ferrer__client ${c.served ? 'ferrer__client--served' : ''}`}>
            <b>{c.name}</b>
            <span>
              {c.hp}/{c.maxHp} HP · {c.stress} Stress
            </span>
            {vm.services.map((s) => (
              <button
                key={s.service}
                type="button"
                className="ferrer__job"
                disabled={c.served || s.price > vm.denars}
                onClick={() => void act({ type: 'ferrer', service: s.service, characterId: c.id })}
              >
                <b>
                  {s.title} · {s.price}
                </b>
                <small>{s.line}</small>
              </button>
            ))}
            {c.served ? <small className="ferrer__done">Done for this visit.</small> : null}
          </li>
        ))}
      </ul>
      <button type="button" className="link shop__leave" onClick={() => void act({ type: 'leaveShop' })}>
        Walk on
      </button>
      <footer className="map__foot">
        <PartyStrip party={vm.party} />
      </footer>
    </main>
  );
}
