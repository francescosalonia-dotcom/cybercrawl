import { useMemo, useState } from 'react';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildDomusView } from '../game/present-domus';
import { BAND_LABEL, buildInterlude, forecastTessera, type ActionVM, type InterludeVM, type TesseraVM } from '../game/present-interlude';

const QUALITY: Record<TesseraVM['quality'], string> = {
  healthy: '',
  cracked: 'CRACKED · max 4',
  unstable: 'UNSTABLE · −1',
  burned: 'BURNED',
};

function Action({
  a,
  vm,
  tessera,
  clientId,
  prototype,
  card,
  med,
  onUse,
}: {
  a: ActionVM;
  vm: InterludeVM;
  tessera?: TesseraVM;
  clientId?: string;
  prototype?: number;
  card?: string;
  /** Campaign L12: what the Valetudinarium form has picked for the acting client. */
  med?: { implant?: string; fitted?: string; scar?: string; pegged: boolean };
  onUse: () => void;
}) {
  const who = vm.clients.find((c) => c.id === (tessera?.ownerId === 'domus' ? clientId : tessera?.ownerId));
  const fc = tessera && who && a.stat ? forecastTessera(tessera, who.stats[a.stat]) : undefined;
  const medBlock = (): string | undefined => {
    if (!a.needs || !who) return undefined;
    if (a.needs === 'implant') {
      if (!med?.implant) return 'Pick an implant.';
      const price = vm.implants.find((i) => i.id === med.implant)?.price ?? 0;
      const denars = vm.gauges.find((g) => g.key === 'denars')?.value ?? 0;
      return who.fit[med.implant] ?? (!med.pegged && price > denars ? `Needs ${price} denars.` : undefined);
    }
    if (a.needs === 'fitted') return who.implants.length ? undefined : 'No implant to remove.';
    return who.scars.length ? undefined : 'No Scar to treat.';
  };
  const blocked =
    a.closed ??
    (a.needsPrototype && prototype === undefined ? 'No Prototype waiting.' : a.needsCard && !card ? 'No card to upgrade.' : medBlock());
  return (
    <article className={`act ${a.closed ? 'act--closed' : ''}`}>
      <header>
        <h3>{a.name}</h3>
        {a.statLabel ? <span className="act__stat">{a.statLabel}</span> : <span className="act__stat">FREE</span>}
      </header>
      <p>{a.closed ?? a.text}</p>
      {a.cost ? <p className="act__cost">Costs {a.cost}</p> : null}
      {a.bands ? (
        <ul className="act__bands">
          {a.bands.map((b) => (
            <li key={b.band} className={fc?.band === b.band ? 'act__band--on' : ''}>
              <b>{b.range}</b> {b.text}
            </li>
          ))}
        </ul>
      ) : null}
      {!a.free && !a.closed ? (
        <button type="button" className="aes-action" disabled={!fc || !!blocked} onClick={onUse}>
          {blocked ? blocked.toUpperCase() : fc && who ? `${who.name.toUpperCase()}: ${fc.total} · ${BAND_LABEL[fc.band]}` : 'PICK A TESSERA'}
        </button>
      ) : null}
    </article>
  );
}

export function InterludeScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildInterlude(catalog, game), [game]);
  const ledger = useMemo(() => buildDomusView(catalog, game), [game]);
  const [tid, setTid] = useState<string | undefined>();
  const [clientId, setClientId] = useState<string | undefined>();
  const [proto, setProto] = useState(0);
  const [upCard, setUpCard] = useState<string | undefined>();
  const [implant, setImplant] = useState<string | undefined>();
  const [pegged, setPegged] = useState(false);
  const [fittedPick, setFitted] = useState<string | undefined>();
  const [scarPick, setScar] = useState<string | undefined>();
  if (!vm) return null;
  const tessera = vm.tesserae.find((t) => t.id === tid && !t.used);
  const prototype = vm.prototypes[proto] ? proto : vm.prototypes[0] ? 0 : undefined;
  const card = vm.upgradable.find((c) => c.id === upCard)?.id ?? vm.upgradable[0]?.id;
  const patient = vm.clients.find((c) => c.id === (tessera?.ownerId === 'domus' ? clientId : tessera?.ownerId));
  const implantDef = vm.implants.find((i) => i.id === implant);
  const fitted = patient?.implants.find((f) => f.id === fittedPick)?.id ?? patient?.implants[0]?.id;
  const scar = patient?.scars.find((x) => x.id === scarPick)?.id ?? patient?.scars[0]?.id;
  const med = { implant, fitted, scar, pegged: pegged && implantDef?.kind === 'ferro' };
  const use = (a: ActionVM) => {
    if (!tessera) return;
    void act({
      type: 'assignTessera',
      tesseraId: tessera.id,
      actionId: a.id,
      ...(tessera.ownerId === 'domus' && clientId ? { characterId: clientId } : {}),
      ...(a.needsPrototype && prototype !== undefined ? { prototypeIndex: prototype } : {}),
      ...(a.needsCard && card ? { cardId: card } : {}),
      ...(a.needs === 'implant' && implant ? { implantId: implant, pegged: med.pegged } : {}),
      ...(a.needs === 'fitted' && fitted ? { implantId: fitted } : {}),
      ...(a.needs === 'scar' && scar ? { scarId: scar } : {}),
    });
    setTid(undefined);
  };
  const loc = (id: string) => vm.locations.find((l) => l.id === id)!;
  return (
    <main className="il">
      <header className="ev__gauges">
        <div className="il__title">
          <span className="domus__kicker">INTERLUDE · DOMUS VETTIA</span>
          <h1>Between munera</h1>
          {vm.thresholds.length ? (
            <ul className="il__thresholds" aria-label="Thresholds">
              {vm.thresholds.map((t) => (
                <li key={t.id} className={t.bad ? 'il__th il__th--bad' : 'il__th'} title={t.text}>
                  {t.label}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {vm.gauges.map((g) => (
          <div key={g.key} className="ev__gauge">
            <span>{g.label.toUpperCase()}</span>
            <b>{g.value}</b>
          </div>
        ))}
        <div className="ev__gauge">
          <span>COMPONENTS</span>
          <b>{vm.components}</b>
        </div>
      </header>

      <section className="il__tesserae" aria-label="Tesserae">
        <span className="kit__label">TESSERAE · pick one, then an action</span>
        <div className="il__dice">
          {vm.tesserae.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`die die--${t.quality} ${t.used ? 'die--used' : ''}`}
              aria-pressed={tid === t.id}
              aria-label={`${t.owner}'s tessera: ${t.value}${QUALITY[t.quality] ? `, ${QUALITY[t.quality]}` : ''}${t.used ? ', spent' : ''}`}
              disabled={t.used || t.quality === 'burned'}
              onClick={() => setTid(tid === t.id ? undefined : t.id)}
            >
              <b>{t.value}</b>
              <span>{t.owner}</span>
              {QUALITY[t.quality] ? <small>{QUALITY[t.quality]}</small> : null}
            </button>
          ))}
        </div>
        {tessera ? (
          <div className="il__nudge" role="group" aria-label="Change the die">
            <span>FORTUNA</span>
            <button type="button" className="kit__chip" disabled={!vm.fortuna} onClick={() => void act({ type: 'fortuna', tesseraId: tessera.id, mode: 'reroll' })}>
              Reroll
            </button>
            <button type="button" className="kit__chip" disabled={!vm.fortuna} onClick={() => void act({ type: 'fortuna', tesseraId: tessera.id, mode: 'up' })}>
              +1
            </button>
            <button type="button" className="kit__chip" disabled={!vm.fortuna} onClick={() => void act({ type: 'fortuna', tesseraId: tessera.id, mode: 'down' })}>
              −1
            </button>
            <span>BURN</span>
            <button type="button" className="kit__chip" onClick={() => void act({ type: 'burnTessera', tesseraId: tessera.id, pay: 'denars', dir: 1 })}>
              +1 · {vm.burn.denars} denars
            </button>
            <button type="button" className="kit__chip" onClick={() => void act({ type: 'burnTessera', tesseraId: tessera.id, pay: 'mens', dir: 1 })}>
              +1 · {vm.burn.mens} Mens
            </button>
          </div>
        ) : null}
        {tessera?.ownerId === 'domus' ? (
          <div className="il__who" role="group" aria-label="Who uses the house tessera">
            <span>House tessera: who acts?</span>
            {vm.clients.map((c) => (
              <button key={c.id} type="button" className={`kit__chip ${clientId === c.id ? 'kit__chip--on' : ''}`} onClick={() => setClientId(c.id)}>
                {c.name} · V{c.stats.voice} C{c.stats.craft}
              </button>
            ))}
          </div>
        ) : null}
        {notice ? (
          <p className="kit__notice il__notice" role="alert">
            {notice}
          </p>
        ) : vm.last ? (
          <p className="il__last" role="status">
            {vm.last}
          </p>
        ) : null}
      </section>

      <div className="il__places">
      <section className="il__loc il__loc--tablinum" aria-label="Tablinum">
        <h2>TABLINUM</h2>
        <table className="il__ledger">
          <tbody>
            {ledger.debt.map((l) => (
              <tr key={l.creditor}>
                <td>{l.creditor}</td>
                <td>{l.principal.toLocaleString('en-US')}</td>
                <td>{l.ratePct}</td>
                <td>{l.interest}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loc('tablinum')
          .actions.filter((a) => !a.free)
          .map((a) => (
            <Action key={a.id} a={a} vm={vm} tessera={tessera} clientId={clientId} prototype={prototype} onUse={() => use(a)} />
          ))}
      </section>

      <section className="il__loc il__loc--fabrica" aria-label="Fabrica">
        <h2>FABRICA</h2>
        {vm.prototypes.length ? (
          <ul className="il__protos" aria-label="Prototypes waiting">
            {vm.prototypes.map((p) => (
              <li key={p.index}>
                <label>
                  <input type="radio" name="proto" checked={prototype === p.index} onChange={() => setProto(p.index)} />
                  <em className="il__pname"><b>{p.name}</b> <small>({p.owner})</small></em>
                  <span>{p.text}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit__empty">No Prototype waiting.</p>
        )}
        {vm.upgradable.length ? (
          <label className="il__upgrade">
            <span>Card to upgrade</span>
            <select value={card} onChange={(e) => setUpCard(e.target.value)}>
              {vm.upgradable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}+ · {c.upText}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {loc('fabrica').actions.map((a) => (
          <Action key={a.id} a={a} vm={vm} tessera={tessera} clientId={clientId} prototype={prototype} card={card} onUse={() => use(a)} />
        ))}
      </section>

      <section className="il__loc il__loc--atrium" aria-label="Atrium">
        <h2>
          ATRIUM <small className="il__roster">ROSTER {vm.atrium.roster}</small>
        </h2>
        {vm.atrium.recruits.length ? (
          <ul className="il__recruits" aria-label="Recruits">
            {vm.atrium.recruits.map((r) => (
              <li key={r.index} className="recruit">
                <header>
                  <b>{r.name}</b>
                  <span>
                    {r.origin} · {r.className} · L{r.level}
                  </span>
                </header>
                <p className="recruit__hook">{r.hook}</p>
                <ul className="recruit__traits">
                  {r.traits.map((t) => (
                    <li key={t.name} className={t.good ? 'recruit__trait--good' : 'recruit__trait--bad'} title={t.text}>
                      {t.name}: {t.text}
                    </li>
                  ))}
                </ul>
                <button type="button" className="aes-action" disabled={!!r.blocked} onClick={() => void act({ type: 'hire', index: r.index })}>
                  {r.blocked ? r.blocked.toUpperCase() : `HIRE · ${r.price}${r.upkeep ? ` + ${r.upkeep}/KALENDS` : ''}`}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {vm.talents.length ? (
          <div className="il__talents" aria-label="Talents waiting">
            {vm.talents.map((t) => (
              <div key={t.clientId} className="il__talent">
                <b>{t.client} has earned a talent</b>
                {t.choices.map((c) => (
                  <button key={c.id} type="button" className="kit__chip" title={c.text} onClick={() => void act({ type: 'chooseTalent', characterId: t.clientId, talentId: c.id })}>
                    {c.name}: {c.text}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : null}
        <h3 className="il__sub">
          IMAGINES <small>MEMORIA {vm.lararium.memoria}</small>
        </h3>
        <ul className="il__imagines" aria-label="Imagines">
          {vm.lararium.imagines.map((i) => (
            <li key={i.id} className={i.owned ? 'imago imago--owned' : 'imago'}>
              <span>
                <b>{i.name}</b> <small>{i.branch}</small> {i.text}
              </span>
              {i.owned ? (
                <em>RAISED</em>
              ) : (
                <button type="button" className="kit__chip" disabled={!!i.blocked} title={i.blocked} onClick={() => void act({ type: 'buyImago', imagoId: i.id })}>
                  RAISE · {i.cost}
                </button>
              )}
            </li>
          ))}
        </ul>
        {loc('atrium').actions.map((a) => (
          <Action key={a.id} a={a} vm={vm} tessera={tessera} clientId={clientId} prototype={prototype} card={card} onUse={() => use(a)} />
        ))}
      </section>

      <section className="il__loc il__loc--lararium" aria-label="Lararium">
        <h2>LARARIUM</h2>
        {vm.lararium.manes.length ? (
          <ul className="il__manes" aria-label="Manes">
            {vm.lararium.manes.map((m, i) => (
              <li key={i}>
                <b>{m.name}</b> <small>{m.className} · L{m.level}</small>
                <q>{m.lastWords}</q>
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit__empty">No lamp burns here yet.</p>
        )}
        {vm.lararium.engrams.length ? (
          <p className="il__engrams">Engrams: {vm.lararium.engrams.map((e) => `${e.card} (${e.name})`).join(', ')}</p>
        ) : null}
        {loc('lararium').actions.map((a) => (
          <Action key={a.id} a={a} vm={vm} tessera={tessera} clientId={clientId} prototype={prototype} card={card} onUse={() => use(a)} />
        ))}
      </section>

      <section className="il__loc il__loc--valetudinarium" aria-label="Valetudinarium">
        <h2>VALETUDINARIUM</h2>
        <p className="il__patient">
          {patient
            ? `On the table: ${patient.name} · Load ${patient.load}${patient.implants.length ? ` · ${patient.implants.map((f) => f.name + (f.pegged ? ' (pledged)' : '')).join(', ')}` : ''}`
            : 'Pick a tessera: its client goes on the table.'}
        </p>
        <label className="il__upgrade">
          <span>Implant to fit</span>
          <select value={implant ?? ''} onChange={(e) => setImplant(e.target.value || undefined)}>
            <option value="">Choose…</option>
            {vm.implants.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} · {i.slot} · {i.kind === 'ferro' ? 'Ferro' : 'Aurum'} · Load {i.load} · {i.price}
              </option>
            ))}
          </select>
        </label>
        {implantDef ? <p className="il__implant">{implantDef.text}</p> : null}
        {implantDef?.kind === 'ferro' ? (
          <label className="il__pledge">
            <input type="checkbox" checked={pegged} onChange={(e) => setPegged(e.target.checked)} />
            <span>On the Claudia's pledge: free now, taken back at a missed Kalends.</span>
          </label>
        ) : null}
        {patient?.implants.length ? (
          <label className="il__upgrade">
            <span>Implant to remove</span>
            <select value={fitted} onChange={(e) => setFitted(e.target.value)}>
              {patient.implants.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {patient?.scars.length ? (
          <label className="il__upgrade">
            <span>Scar to treat</span>
            <select value={scar} onChange={(e) => setScar(e.target.value)}>
              {patient.scars.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {loc('valetudinarium').actions.map((a) => (
          <Action key={a.id} a={a} vm={vm} tessera={tessera} clientId={clientId} med={med} onUse={() => use(a)} />
        ))}
      </section>

      {(['subura', 'forum', 'thermae'] as const).map((id) =>
        vm.locations.some((l) => l.id === id) ? (
          <section key={id} className={`il__loc il__loc--${id}`} aria-label={loc(id).name}>
            <h2>{loc(id).name.toUpperCase()}</h2>
            {loc(id).actions.map((a) => (
              <Action key={a.id} a={a} vm={vm} tessera={tessera} clientId={clientId} prototype={prototype} card={card} onUse={() => use(a)} />
            ))}
          </section>
        ) : null,
      )}
      </div>

      <section className="il__kalends" aria-label="Kalends">
        <h2>KALENDS</h2>
        {vm.kalends.state === 'due' ? (
          <>
            <p>
              {vm.kalends.upkeep ? 'Due' : 'Interest due'}: <b>{vm.kalends.toPay} denars</b>
              {vm.kalends.upkeep ? <small className="il__upkeep"> (wages and debts {vm.kalends.upkeep})</small> : null}
              {vm.kalends.deferred.length ? <small> (deferred: {vm.kalends.deferred.join(', ')})</small> : null}
            </p>
            <button type="button" className="aes-action" disabled={!vm.kalends.canPay} onClick={() => void act({ type: 'payKalends' })}>
              PAY {vm.kalends.toPay}
            </button>
            <button type="button" className="link" onClick={() => void act({ type: 'missKalends' })}>
              Miss it (interest onto the debt)
            </button>
          </>
        ) : (
          <p>{vm.kalends.state === 'paid' ? 'Paid. The creditors are quiet, for now.' : 'Missed. The debt grew, and they noticed.'}</p>
        )}
        {vm.kalends.missedInARow > 0 ? (
          <p className="il__warn" role="status">
            Missed in a row: <b>{vm.kalends.missedInARow}</b> · {vm.kalends.exactores}
          </p>
        ) : null}
        {vm.lastChance ? (
          <p className="il__warn il__warn--last" role="alert">
            Miss this Kalends and the house falls.
          </p>
        ) : null}
        {vm.standIns ? <p className="il__standins">{vm.standIns}</p> : null}
        <button type="button" className="aes-action il__end" disabled={!vm.done} onClick={() => void act({ type: 'endInterlude' })}>
          END THE INTERLUDE
        </button>
        {vm.prototypes.length && vm.done ? <small>Prototypes not stabilized are lost when the Interlude ends.</small> : null}
      </section>
    </main>
  );
}

const ROMAN = ['', 'I', 'II', 'III'];

/** Closing screens: the end of the Munus Zero (Lustrum I begins) or of a Lustrum (L3). */
export function FinaleScreen({ kind, lustrum, onClose }: { kind: 'munus-zero' | 'lustrum'; lustrum: number; onClose: () => void }) {
  if (kind === 'lustrum')
    return (
      <main className="stub finale">
        <span className="domus__kicker">LUSTRUM {ROMAN[lustrum - 1]} · CLOSED</span>
        <h1>Lustrum {ROMAN[lustrum]} begins</h1>
        <p>Four munera paid in blood. The ledger turns a page.</p>
        <p>The Comitia and the new districts open in a later build.</p>
        <button type="button" className="aes-action" autoFocus onClick={onClose}>
          BACK TO THE DOMUS
        </button>
      </main>
    );
  return (
    <main className="stub finale">
      <span className="domus__kicker">MUNUS ZERO · CLOSED</span>
      <h1>Lustrum I begins</h1>
      <p>The seal still opens doors. The debt is still yours.</p>
      <p>The Publican's board is open.</p>
      <button type="button" className="aes-action" autoFocus onClick={onClose}>
        BACK TO THE DOMUS
      </button>
    </main>
  );
}
