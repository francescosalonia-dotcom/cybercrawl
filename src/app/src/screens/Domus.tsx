import { useMemo, useState } from 'react';
import { RULES } from '@aes/engine';
import { PathsButton } from '../components/Paths';
import { artMeta, artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildDomusView, type DomusVM } from '../game/present-domus';
import { ContractBoard } from './Contracts';

function savedLabel(iso?: string): string {
  if (!iso) return 'NOT SAVED';
  const d = new Date(iso);
  return `SAVED ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function DomusScreen() {
  const game = useMeta((s) => s.game);
  const savedAt = useMeta((s) => s.savedAt);
  const error = useMeta((s) => s.error);
  const abandon = useMeta((s) => s.abandon);
  const act = useMeta((s) => s.act);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [board, setBoard] = useState(false);
  const vm = useMemo(() => (game ? buildDomusView(catalog, game) : undefined), [game]);
  if (!vm) return null;
  if (board && vm.cursus) return <ContractBoard onBack={() => setBoard(false)} />;
  return (
    <main className="domus">
      <header className="domus__head">
        <div>
          <span className="domus__kicker">
            DOMUS VETTIA · {vm.title}
            {vm.cursus ? ` · MUNUS ${vm.cursus.munus} OF ${vm.cursus.of}` : ''}
          </span>
          <h1>
            {vm.cursus
              ? `Lustrum ${vm.cursus.lustrum}: the house waits for a contract`
              : vm.attempts > 0
                ? `The house after ${vm.attempts} ${vm.attempts === 1 ? 'attempt' : 'attempts'}`
                : 'The house before the first contract'}
          </h1>
        </div>
        <ul className="gauges" aria-label="House gauges">
          {vm.gauges.map((g) => (
            <li key={g.id} className={`gauge gauge--${g.id}`}>
              <span>{g.label}</span>
              <b>{g.value}</b>
            </li>
          ))}
        </ul>
      </header>

      <section className="roster" aria-label="Clients">
        {vm.roster.map((c) => {
          const sprite = artMeta(c.art);
          const url = sprite?.url ?? artUrl(c.art);
          return (
            <article key={c.id} className="client">
              <div className="client__art" style={url ? { backgroundImage: `url(${url})` } : undefined} aria-hidden="true" />
              <div className="client__body">
                <span className="client__class">
                  {c.className.toUpperCase()} · LV {c.level}
                </span>
                <h2>{c.name}</h2>
                {c.hook ? <p className="client__hook">{c.hook}</p> : null}
                <dl className="client__vitals">
                  <div>
                    <dt>HP</dt>
                    <dd>{c.hp}</dd>
                  </div>
                  <div>
                    <dt>STRESS</dt>
                    <dd>{c.stress}</dd>
                  </div>
                </dl>
                <dl className="client__stats">
                  {c.stats.map((s) => (
                    <div key={s.label}>
                      <dt>{s.label}</dt>
                      <dd>{s.value}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="client__deck" aria-label={`${c.name}'s base kit`}>
                  {c.deck.map((d) => (
                    <li key={d.name}>
                      <b>{d.count}×</b> {d.name}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </section>

      <aside className="ledger" aria-label="Debt ledger">
        <h2>THE LEDGER</h2>
        <table>
          <thead>
            <tr>
              <th>Creditor</th>
              <th>Owed</th>
              <th>Rate</th>
              <th>Due</th>
            </tr>
          </thead>
          <tbody>
            {vm.debt.map((l) => (
              <tr key={l.creditor}>
                <td>
                  {l.creditor}
                  <small>{l.collateral}</small>
                </td>
                <td>{l.principal.toLocaleString('en-US')}</td>
                <td>{l.ratePct}</td>
                <td>{l.interest}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>{vm.totalDebt.toLocaleString('en-US')}</td>
              <td />
              <td>{vm.kalendsDue}</td>
            </tr>
          </tfoot>
        </table>
        <p className="ledger__next">
          Next Kalends: <b>{vm.kalendsDue} denars</b> in interest.
        </p>
        {vm.cursus && vm.cursus.missedInARow > 0 ? (
          <p className="ledger__warn" role="status">
            Kalends missed in a row: <b>{vm.cursus.missedInARow} of {RULES.damnatioMissed}</b>. {vm.cursus.missedInARow >= RULES.damnatioMissed - 1 ? 'Miss the next and the house falls.' : null}
          </p>
        ) : null}
        {vm.cursus ? <Clocks clocks={vm.clocks} /> : null}
      </aside>

      <footer className="domus__foot">
        <button
          type="button"
          className="aes-action"
          disabled={vm.roster.length === 0 || (!!vm.cursus && !vm.contractsOpen)}
          onClick={() =>
            vm.cursus ? setBoard(true) : void act({ type: 'startRun', munusId: 'munus-zero', seed: Math.floor(Math.random() * 2 ** 31) })
          }
        >
          {vm.cursus ? (vm.contractsOpen ? "THE PUBLICAN'S BOARD" : 'LUSTRUM CLOSED · NEXT BUILD') : vm.attempts > 0 ? 'TRY MUNUS ZERO AGAIN' : 'BEGIN MUNUS ZERO'}
        </button>
        <PathsButton />
        <a className="link" href="?encounter=subura-opening">
          COMBAT SANDBOX
        </a>
        <span className="domus__saved" role="status">
          {error ? error : savedLabel(savedAt)}
        </span>
        {confirmAbandon ? (
          <span className="domus__abandon">
            Burn the ledger and start over?{' '}
            <button type="button" className="link" onClick={() => void abandon()}>
              YES, NEW HOUSE
            </button>{' '}
            <button type="button" className="link" onClick={() => setConfirmAbandon(false)}>
              NO
            </button>
          </span>
        ) : (
          <button type="button" className="link" onClick={() => setConfirmAbandon(true)}>
            NEW HOUSE
          </button>
        )}
      </footer>
    </main>
  );
}

/** World clocks (§8.4): a bar of segments each, threats in sulfur once they start to fill. */
export function Clocks({ clocks }: { clocks: DomusVM['clocks'] }) {
  return (
    <section className="clocks" aria-label="World clocks">
      <h2>CLOCKS</h2>
      <ul>
        {clocks.map((c) => (
          <li key={c.id} className={`clock clock--${c.kind}`} title={c.text}>
            <span className="clock__name">{c.name}</span>
            <span className="clock__bar" role="meter" aria-valuemin={0} aria-valuemax={c.segments} aria-valuenow={c.filled} aria-label={`${c.name}: ${c.filled} of ${c.segments}`}>
              {Array.from({ length: c.segments }, (_, i) => (
                <i key={i} className={i < c.filled ? 'on' : ''} />
              ))}
            </span>
            <small>{c.text}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
