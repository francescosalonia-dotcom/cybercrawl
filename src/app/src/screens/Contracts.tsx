import { lustrumTargetNext } from '@aes/engine';
import { useMemo } from 'react';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildContracts } from '../game/present-contracts';

/** Tablinum board (campaign L2): three contracts from the Publican, one to sign. */
export function ContractBoard({ onBack }: { onBack: () => void }) {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const offers = useMemo(() => buildContracts(catalog, game), [game]);
  const lustrum = ['', 'I', 'II', 'III'][game.domus.lustrum] ?? '';
  return (
    <main className="board">
      <header className="map__head">
        <div>
          <span className="domus__kicker">
            TABLINUM · LUSTRUM {lustrum} · MUNUS {game.domus.cursus.munus + 1} OF 4
          </span>
          <h1>The Publican's board</h1>
        </div>
        <button type="button" className="link" onClick={onBack}>
          BACK TO THE DOMUS
        </button>
      </header>
      <p className="board__intro">
        {lustrumTargetNext(game)
          ? game.domus.path
            ? 'The last contract the house will ever sign.'
            : "The Lustrum's Target. One contract, no choice: it closes the five years."
          : 'Three contracts tonight. Sign one; the other two go to someone else.'}
      </p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      <ol className="board__offers" aria-label="Contracts">
        {offers.map((o) => {
          const seal = artUrl(o.sealKey);
          return (
            <li key={o.index} className="offer">
              <div className={`offer__seal ${seal ? '' : 'placeholder'}`} aria-hidden="true" data-art-key={o.sealKey}>
                {seal ? <img src={seal} alt="" /> : <span>{o.seal}</span>}
              </div>
              <span className="offer__kind">
                {o.kind} · {o.district.toUpperCase()}
              </span>
              <h2>{o.name}</h2>
              <p className="offer__patron">{o.patron}</p>
              <blockquote className="offer__pitch">“{o.pitch}”</blockquote>
              <dl className="offer__terms">
                <div>
                  <dt>FEE</dt>
                  <dd>{o.denars.toLocaleString('en-US')}</dd>
                </div>
                <div>
                  <dt>XP</dt>
                  <dd>{o.xp}</dd>
                </div>
                <div>
                  <dt>RISK</dt>
                  <dd aria-label={`Risk ${o.risk} of 3`}>{'▲'.repeat(o.risk) + '△'.repeat(3 - o.risk)}</dd>
                </div>
              </dl>
              <p className="offer__standing">{o.standing}</p>
              <button type="button" className="aes-action" onClick={() => void act({ type: 'signContract', index: o.index })}>
                SIGN
              </button>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
