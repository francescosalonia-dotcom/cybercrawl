import { useMemo } from 'react';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildCurio } from '../game/present-curio';

/** Curio (GDD §7.7, campaign L7): send one client with their tessera, or walk past. */
export function CurioScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildCurio(catalog, game), [game]);
  if (!vm) return null;
  const bg = artUrl(vm.artKey);
  return (
    <main
      className="curio"
      data-art-key={vm.artKey}
      style={bg ? { backgroundImage: `linear-gradient(rgba(20,30,43,.6), rgba(20,30,43,.94)), url(${bg})` } : undefined}
    >
      <header className="map__head">
        <div>
          <span className="domus__kicker">CURIO · {vm.stat}</span>
          <h1>{vm.name}</h1>
        </div>
      </header>
      <p className="kit__intro">{vm.text}</p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      {vm.result ? (
        <section className="curio__result" role="status">
          <span className="domus__kicker">
            {vm.result.who.toUpperCase()} · {vm.result.line} · {vm.result.band}
          </span>
          <p>{vm.result.text}</p>
          <button type="button" className="aes-action" autoFocus onClick={() => void act({ type: 'continue' })}>
            MOVE ON
          </button>
        </section>
      ) : (
        <>
          <p className="curio__rule">One tessera per client each act. A night in a refuge gives it back.</p>
          {vm.eclipse ? <p className="curio__rule">{vm.eclipse}</p> : null}
          <ul className="curio__testers" aria-label="Who tries it">
            {vm.testers.map((t) => (
              <li key={t.id}>
                <button type="button" className="curio__who" disabled={t.spent} onClick={() => void act({ type: 'tryCurio', characterId: t.id })}>
                  <b>{t.name}</b>
                  <span>
                    {vm.stat} {t.stat}
                  </span>
                  <small>{t.spent ? 'Tessera spent this act' : t.odds}</small>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="link" onClick={() => void act({ type: 'leaveCurio' })}>
            WALK PAST
          </button>
        </>
      )}
    </main>
  );
}
