import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { PathsButton } from '../components/Paths';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useGuide } from '../game/guide-store';
import { useMeta } from '../game/meta-store';
import { buildDomusView } from '../game/present-domus';
import { BAND_LABEL, buildInterlude, forecastTessera, type ActionVM, type InterludeVM, type OpusVM, type TesseraVM } from '../game/present-interlude';

const QUALITY: Record<TesseraVM['quality'], string> = {
  healthy: '',
  cracked: 'CRACKED · max 4',
  unstable: 'UNSTABLE · −1',
  burned: 'BURNED',
};

type LocationVM = InterludeVM['locations'][number];

/** Pick context shared by every action card (who acts, and the targets picked in the place panel). */
interface Picks {
  tessera?: TesseraVM;
  clientId?: string;
  prototype?: number;
  card?: string;
  /** Campaign L12: what the Valetudinarium form has picked for the acting client. */
  /** Honores M11: the fallen client the Catacombs would bring back. */
  fallen?: string;
  med?: { implant?: string; fitted?: string; scar?: string; pegged: boolean };
}

function Action({ a, vm, picks, onUse, style }: { a: ActionVM; vm: InterludeVM; picks: Picks; onUse: () => void; style?: CSSProperties }) {
  const { tessera, clientId, prototype, card, med } = picks;
  const who = vm.clients.find((c) => c.id === (tessera?.ownerId === 'domus' ? clientId : tessera?.ownerId));
  const fc = tessera && who && a.stat ? forecastTessera(tessera, who.stats[a.stat]) : undefined;
  const medBlock = (): string | undefined => {
    if (!a.needs || !who) return undefined;
    if (a.needs === 'fallen') return picks.fallen ? undefined : 'Nobody to raise.';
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
  const bandText = fc ? a.bands?.find((b) => b.band === fc.band)?.text : undefined;
  return (
    <article className={`act act--card ${a.closed ? 'act--closed' : ''}`} style={style}>
      <div className="act__tag">{a.free ? 'FREE ACTION' : a.times ? `REPEATABLE ACTION · DONE ${a.times}×` : 'REPEATABLE ACTION'}</div>
      <header>
        <h3>{a.name}</h3>
        <span className="act__stat">{a.statLabel ?? 'FREE'}</span>
      </header>
      <p>{a.closed ?? a.text}</p>
      {a.cost ? <p className="act__cost">Costs {a.cost}</p> : null}
      {fc && who && !a.closed ? (
        <p className={`act__fc act__fc--${fc.band}`} role="status">
          <b>
            {who.name.toUpperCase()} {tessera!.value} + {a.stat ? who.stats[a.stat] : 0}
            {tessera!.quality === 'unstable' ? ' − 1' : ''} = {fc.total} · {BAND_LABEL[fc.band]}
          </b>
          {bandText ? <span>{bandText}</span> : null}
        </p>
      ) : null}
      {a.bands ? (
        <ul className="act__bands" aria-label="Outcomes">
          {a.bands.map((b) => (
            <li key={b.band} className={fc?.band === b.band ? 'act__band--on' : ''}>
              <b>{b.range}</b> {b.text}
            </li>
          ))}
        </ul>
      ) : null}
      {!a.free && !a.closed ? (
        <button type="button" className="aes-action act__go" disabled={!fc || !!blocked} onClick={onUse}>
          {blocked ? blocked.toUpperCase() : fc && who ? `${who.name.toUpperCase()}: ${fc.total} · ${BAND_LABEL[fc.band]}` : 'PICK A TESSERA'}
        </button>
      ) : null}
    </article>
  );
}

/** Interlude redesign I2: an Opus card, with its progress clock and what this tessera would add. */
function OpusCard({ o, vm, picks, onUse, style }: { o: OpusVM; vm: InterludeVM; picks: Picks; onUse: () => void; style?: CSSProperties }) {
  const { tessera, clientId } = picks;
  const who = vm.clients.find((c) => c.id === (tessera?.ownerId === 'domus' ? clientId : tessera?.ownerId));
  const fc = tessera && who ? forecastTessera(tessera, who.stats[o.stat]) : undefined;
  const band = fc ? o.bands.find((b) => b.band === fc.band) : undefined;
  const blocked = o.once && o.investedNow ? 'One tessera per Interlude here.' : undefined;
  const tag = [
    'OPUS',
    o.left !== undefined ? `${o.left} INTERLUDE${o.left === 1 ? '' : 'S'} LEFT` : undefined,
    o.rival ? `VS ${o.rival.name.toUpperCase()} ${o.rival.filled}/${o.rival.segments}` : undefined,
    o.once ? 'ONE TESSERA PER INTERLUDE' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <article className="act act--card act--opus" style={style} aria-label={`Opus: ${o.name}`}>
      <div className="act__tag">{tag}</div>
      <header>
        <h3>{o.name}</h3>
        <span className="act__stat">{o.statLabel}</span>
      </header>
      <p>{o.text}</p>
      <div className="opus__prog">
        <span className="seg seg--opus" aria-label={`${o.progress} of ${o.segments}`}>
          {Array.from({ length: o.segments }, (_, i) => (
            <i key={i} className={i < o.progress ? 'seg--on' : band && i < o.progress + band.step ? 'seg--next' : ''} />
          ))}
        </span>
        <b>
          {o.progress}/{o.segments}
        </b>
      </div>
      {fc && who && band ? (
        <p className={`act__fc act__fc--${fc.band}`} role="status">
          <b>
            {who.name.toUpperCase()} {tessera!.value} + {who.stats[o.stat]}
            {tessera!.quality === 'unstable' ? ' − 1' : ''} = {fc.total} · {BAND_LABEL[fc.band]} · +{band.step}
          </b>
          <span>{band.text}</span>
        </p>
      ) : null}
      <ul className="act__bands" aria-label="Outcomes">
        {o.bands.map((b) => (
          <li key={b.band} className={fc?.band === b.band ? 'act__band--on' : ''}>
            <b>{b.range}</b> +{b.step} · {b.text}
          </li>
        ))}
        <li>
          <b>FULL</b> {o.successText}
        </li>
        {o.failureText ? (
          <li>
            <b>LATE</b> {o.failureText}
          </li>
        ) : null}
      </ul>
      {o.lapses && o.left !== undefined ? <p className="opus__excl">Left alone, it simply lapses.</p> : null}
      {o.closes.length ? <p className="opus__excl">Starting this closes {o.closes.map((n) => `"${n}"`).join(', ')}.</p> : null}
      <button type="button" className="aes-action act__go" disabled={!fc || !!blocked} onClick={onUse}>
        {blocked ? blocked.toUpperCase() : fc && who && band ? `${who.name.toUpperCase()}: ${fc.total} · +${band.step}` : 'PICK A TESSERA'}
      </button>
    </article>
  );
}

/** Card slots around the focal point of a place, by number of cards (1920×1080 stage). */
const FOCAL = { x: 1180, y: 250 };
const SLOTS: Record<number, Array<[number, number]>> = {
  1: [[880, 470]],
  2: [[480, 420], [1280, 420]],
  3: [[480, 290], [1280, 290], [880, 650]],
  4: [[480, 230], [1280, 230], [480, 640], [1280, 640]],
  // Redesign I3: places with Opera on top of their actions get three narrower columns.
  5: [[470, 230], [950, 230], [1430, 230], [470, 640], [1430, 640]],
  6: [[470, 230], [950, 230], [1430, 230], [470, 640], [950, 640], [1430, 640]],
};
const CARD_W = 600;
const CLOCKS_KEY = 'aes.city.clocks';
/** Rows the clocks panel holds before it hides the untouched world clocks. */
const CLOCK_ROWS = 7;
const CARD_W_NARROW = 450;
const cardW = (n: number) => (n >= 5 ? CARD_W_NARROW : CARD_W);

function slotsFor(n: number): Array<[number, number]> {
  return SLOTS[Math.min(6, Math.max(1, n))] ?? SLOTS[6]!;
}

/** Elbow lines from the focal point to each card's inner edge, like a schematic. */
function Leads({ slots, focal, w = CARD_W }: { slots: Array<[number, number]>; focal: { x: number; y: number }; w?: number }) {
  return (
    <svg className="place__leads" viewBox="0 0 1920 1080" aria-hidden="true">
      {slots.map(([x, y], i) => {
        const centred = Math.abs(x + w / 2 - focal.x) < 40;
        const end: [number, number] = centred ? [x + w / 2, y < focal.y ? y + 212 : y] : [x + w / 2 < focal.x ? x + w : x, y + 70];
        const d = centred ? `M${focal.x} ${focal.y} V${end[1]}` : `M${focal.x} ${focal.y} V${end[1]} H${end[0]}`;
        return (
          <g key={i}>
            <path d={d} />
            <circle cx={end[0]} cy={end[1]} r="7" />
          </g>
        );
      })}
      <circle className="place__focal" cx={focal.x} cy={focal.y} r="9" />
    </svg>
  );
}

function Segments({ filled, segments }: { filled: number; segments: number }) {
  return (
    <span className="seg" aria-label={`${filled} of ${segments}`}>
      {Array.from({ length: segments }, (_, i) => (
        <i key={i} className={i < filled ? 'seg--on' : ''} />
      ))}
    </span>
  );
}

/** Drawn stand-in for the city panorama until bg.domus.city is delivered (REQ-050). */
function CitySilhouette() {
  return (
    <svg className="city__sil" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g className="city__far">
        <path d="M840 640 V470 H890 V420 H930 V370 H950 V440 H1010 V510 H1060 V330 L1085 315 L1110 330 V510 H1180 V400 H1270 V370 L1290 350 L1310 370 V400 H1410 V490 H1510 V430 H1560 V500 H1680 V450 H1750 V520 H1920 V680 H840Z" />
        <path d="M1250 400 L1290 372 L1330 400Z M1256 400 h6 v70 h-6z M1278 400 h6 v70 h-6z M1300 400 h6 v70 h-6z M1322 400 h-6 v70 h6z" />
        <path d="M1560 500 Q1620 400 1680 500Z" />
      </g>
      <path className="city__low" d="M700 1080 V780 H760 V730 H830 V800 H900 V700 H950 V770 H1020 V720 H1090 V820 H1160 V750 H1230 V840 H1320 V1080Z" />
      <g className="city__house">
        <path d="M40 1080 V350 L140 280 H560 L660 350 V1080Z" />
        <path d="M40 500 H660 M40 700 H660 M350 350 V700 M40 880 H660" />
      </g>
      <g className="city__rain">
        {Array.from({ length: 14 }, (_, i) => (
          <line key={i} x1={80 + i * 140} y1="0" x2={50 + i * 140} y2="1080" />
        ))}
      </g>
    </svg>
  );
}

export function InterludeScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildInterlude(catalog, game), [game]);
  const ledger = useMemo(() => buildDomusView(catalog, game), [game]);
  const [place, setPlace] = useState<string | undefined>();
  // The Lares needs to know which place is on screen (tutorial lessons).
  const setGuidePlace = useGuide((s) => s.setPlace);
  useEffect(() => {
    setGuidePlace(place);
    return () => setGuidePlace(undefined);
  }, [place, setGuidePlace]);
  const [hover, setHover] = useState<string | undefined>();
  // The clocks panel folds away so the places under it stay reachable; the choice is kept between visits.
  const [clocksOpen, setClocksOpen] = useState(() => {
    try {
      return localStorage.getItem(CLOCKS_KEY) !== 'closed';
    } catch {
      return true;
    }
  });
  const toggleClocks = () =>
    setClocksOpen((open) => {
      try {
        localStorage.setItem(CLOCKS_KEY, open ? 'closed' : 'open');
      } catch {
        /* private mode: keep it for this visit only */
      }
      return !open;
    });
  const allOpusRows = vm ? vm.opera.filter((o) => o.left !== undefined || o.rival || o.progress > 0) : [];
  // Honores M11: when they outgrow the panel, the Opera under way stay, then the ones about to close; the rest show in their places.
  const movedClocks = vm ? vm.clocks.filter((c) => c.filled > 0 && !vm.opera.some((o) => o.id === c.id)).length : 0;
  const opusRows =
    allOpusRows.length + movedClocks <= CLOCK_ROWS
      ? allOpusRows
      : [...allOpusRows].sort((a, b) => Number(b.progress > 0) - Number(a.progress > 0) || (a.left ?? 9) - (b.left ?? 9)).slice(0, Math.max(3, CLOCK_ROWS - movedClocks));
  // Honores M6: with many Opera open, a world clock nobody has moved yet leaves its row (it still shows in its place).
  const worldRows = vm ? vm.clocks.filter((c) => !vm.opera.some((o) => o.id === c.id)).filter((c, _i, all) => c.filled > 0 || opusRows.length + all.length <= CLOCK_ROWS) : [];
  const clockRows = opusRows.length + worldRows.length;
  const [tid, setTid] = useState<string | undefined>();
  const [clientId, setClientId] = useState<string | undefined>();
  const [proto, setProto] = useState(0);
  const [upCard, setUpCard] = useState<string | undefined>();
  const [implant, setImplant] = useState<string | undefined>();
  const [pegged, setPegged] = useState(false);
  const [fittedPick, setFitted] = useState<string | undefined>();
  const [scarPick, setScar] = useState<string | undefined>();
  const [fallenPick, setFallen] = useState<string | undefined>();

  // Keyboard: digits pick a tessera, Escape leaves a place.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape' && place) {
        setPlace(undefined);
        e.preventDefault();
        return;
      }
      const n = Number(e.key);
      if (vm && Number.isInteger(n) && n >= 1 && n <= vm.tesserae.length) {
        const t = vm.tesserae[n - 1]!;
        if (!t.used && t.quality !== 'burned') setTid((cur) => (cur === t.id ? undefined : t.id));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [place, vm]);

  if (!vm) return null;
  const tessera = vm.tesserae.find((t) => t.id === tid && !t.used);
  const prototype = vm.prototypes[proto] ? proto : vm.prototypes[0] ? 0 : undefined;
  const card = vm.upgradable.find((c) => c.id === upCard)?.id ?? vm.upgradable[0]?.id;
  const patient = vm.clients.find((c) => c.id === (tessera?.ownerId === 'domus' ? clientId : tessera?.ownerId));
  const implantDef = vm.implants.find((i) => i.id === implant);
  const fitted = patient?.implants.find((f) => f.id === fittedPick)?.id ?? patient?.implants[0]?.id;
  const scar = patient?.scars.find((x) => x.id === scarPick)?.id ?? patient?.scars[0]?.id;
  const raisable = vm.fallen.filter((f) => !f.blocked);
  const fallen = raisable.find((f) => f.id === fallenPick)?.id ?? raisable[0]?.id;
  const med = { implant, fitted, scar, pegged: pegged && implantDef?.kind === 'ferro' };
  const picks: Picks = { ...(tessera ? { tessera } : {}), ...(clientId ? { clientId } : {}), ...(prototype !== undefined ? { prototype } : {}), ...(card ? { card } : {}), ...(fallen ? { fallen } : {}), med };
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
      ...(a.needs === 'fallen' && fallen ? { fallenId: fallen } : {}),
    });
    setTid(undefined);
  };
  const invest = (o: OpusVM) => {
    if (!tessera) return;
    void act({ type: 'investOpus', tesseraId: tessera.id, opusId: o.id, ...(tessera.ownerId === 'domus' && clientId ? { characterId: clientId } : {}) });
    setTid(undefined);
  };
  const here = place ? vm.locations.find((l) => l.id === place) : undefined;

  /** What a place shows beside its cards: the ledger, the Prototypes, the recruits, the fallen… */
  const details = (l: LocationVM) => {
    switch (l.id) {
      case 'tablinum':
        return (
          <>
          <table className="il__ledger">
            <tbody>
              {ledger.debt.map((d) => (
                <tr key={d.creditor}>
                  <td>{d.creditor}</td>
                  <td>{d.principal.toLocaleString('en-US')}</td>
                  <td>{d.ratePct}</td>
                  <td>{d.interest}</td>
                  {vm.payStep ? (
                  <td>
                    <button
                      type="button"
                      className="aes-action il__paydown"
                      title="Buy back part of the principal. Less debt, less interest."
                      disabled={d.principal <= 0 || vm.denars < Math.min(vm.payStep, d.principal)}
                      onClick={() => void act({ type: 'payPrincipal', creditor: d.id })}
                    >
                      PAY {Math.min(vm.payStep, d.principal)}
                    </button>
                  </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
          <PathsButton />
          </>
        );
      case 'fabrica':
        return (
          <>
            {vm.prototypes.length ? (
              <ul className="il__protos" aria-label="Prototypes waiting">
                {vm.prototypes.map((p) => (
                  <li key={p.index}>
                    <label>
                      <input type="radio" name="proto" checked={prototype === p.index} onChange={() => setProto(p.index)} />
                      <em className="il__pname">
                        <b>{p.name}</b> <small>({p.owner})</small>
                      </em>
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
          </>
        );
      case 'atrium':
        return (
          <>
            <p className="il__roster">ROSTER {vm.atrium.roster}</p>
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
            <p className="il__hint">Every past house leaves new masks. A full build is its ◆ card and {vm.lararium.fullBuildCards} more cards of that build.</p>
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
                      {i.after ? `AFTER ${i.after} ${i.after === 1 ? 'HOUSE' : 'HOUSES'}` : `RAISE · ${i.cost}`}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        );
      case 'lararium':
        return (
          <>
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
            {vm.lararium.engrams.length ? <p className="il__engrams">Engrams: {vm.lararium.engrams.map((e) => `${e.card} (${e.name})`).join(', ')}</p> : null}
          </>
        );
      case 'catacombe':
        return vm.fallen.length ? (
          <ul className="il__protos" aria-label="The fallen">
            {vm.fallen.map((f) => (
              <li key={f.id}>
                <label>
                  <input type="radio" name="fallen" disabled={!!f.blocked} checked={fallen === f.id} onChange={() => setFallen(f.id)} />
                  <em className="il__pname">
                    <b>{f.name}</b> <small>({f.className}, fell at level {f.level})</small>
                  </em>
                  <span>{f.blocked ? `${f.blocked}.` : 'Would come back at level 1, with Core cards.'}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit__empty">None of yours sleeps here yet.</p>
        );
      case 'valetudinarium':
        return (
          <>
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
          </>
        );
      default:
        return null;
    }
  };

  const tray = (
    <section className="il__tray" aria-label="Tesserae">
      <div className="il__dice">
        {vm.tesserae.map((t, i) => (
          <button
            key={t.id}
            type="button"
            className={`die die--${t.quality} ${t.used ? 'die--used' : ''}`}
            aria-pressed={tid === t.id}
            aria-label={`${t.owner}'s tessera: ${t.value}${QUALITY[t.quality] ? `, ${QUALITY[t.quality]}` : ''}${t.used ? ', spent' : ''}`}
            title={`Key ${i + 1}`}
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
      ) : (
        <p className="il__hint">{vm.tesserae.some((t) => !t.used && t.quality !== 'burned') ? 'Pick a tessera, then an action.' : 'Every tessera is spent.'}</p>
      )}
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
    </section>
  );

  const gauges = (
    <div className="il__gauges">
      {vm.gauges.map((g) => (
        <div key={g.key} className="il__gauge">
          <span>{g.label.toUpperCase()}</span>
          <b>{g.value}</b>
        </div>
      ))}
      <div className="il__gauge">
        <span>COMPONENTS</span>
        <b>{vm.components}</b>
      </div>
    </div>
  );

  const status = notice ? (
    <p className="kit__notice il__notice" role="alert">
      {notice}
    </p>
  ) : vm.last ? (
    <p className="il__last" role="status">
      {vm.last}
    </p>
  ) : null;

  if (here) {
    const actions = here.actions.filter((a) => !(a.free && a.id === 'tablinum.read-ledger'));
    const operaHere = vm.opera.filter((o) => o.place === here.id);
    const slots = slotsFor(actions.length + operaHere.length);
    const w = cardW(actions.length + operaHere.length);
    const focal = actions.length + operaHere.length >= 4 ? { x: FOCAL.x, y: 560 } : FOCAL;
    const bg = artUrl(here.view?.art) ?? artUrl(here.view?.fallback);
    const portrait = artUrl(here.view?.host?.portrait);
    const clocksHere = vm.clocks.filter((c) => (here.id === 'tablinum' && c.id === 'exactores-arrive') || (here.id === 'subura' && c.id === 'collegia-uprising') || (here.id === 'forum' && c.id === 'praetorian-purge') || (here.id === 'lararium' && c.id === 'numinet-eclipse'));
    return (
      <main className={`il il--place place place--${here.id}`} data-art-key={here.view?.art}>
        <div className="place__bg" style={bg ? { backgroundImage: `url(${bg})` } : undefined} />
        <div className="il__frame" />
        <header className="il__head">
          <span className="domus__kicker">{here.name.toUpperCase()}</span>
          <h1>{here.view?.tagline ?? here.name}</h1>
        </header>
        {gauges}
        {tray}
        <button type="button" className="place__leave" onClick={() => setPlace(undefined)}>
          LEAVE
        </button>
        <section className="place__stage" aria-label={here.name}>
          <aside className="place__side">
            {here.view?.host ? (
              <figure className="place__host">
                <div className="place__portrait" data-art-key={here.view.host.portrait} style={portrait ? { backgroundImage: `url(${portrait})` } : undefined}>
                  {portrait ? null : <span>{here.view.host.name}</span>}
                </div>
                <figcaption>
                  <b>{here.view.host.name.toUpperCase()}</b>
                  <q>{here.view.host.line}</q>
                </figcaption>
              </figure>
            ) : null}
            {clocksHere.map((c) => (
              <div key={c.id} className={`place__clock clk clk--${c.kind}`}>
                <b>{c.name.toUpperCase()}</b>
                <Segments filled={c.filled} segments={c.segments} />
                <p>{c.text}</p>
              </div>
            ))}
            <div className="place__details">{details(here)}</div>
            {status}
          </aside>
          <Leads slots={slots} focal={focal} w={w} />
          {actions.map((a, i) => (
            <Action key={a.id} a={a} vm={vm} picks={picks} onUse={() => use(a)} style={{ left: slots[i]![0], top: slots[i]![1], width: w }} />
          ))}
          {operaHere.map((o, j) => {
            const slot = slots[actions.length + j] ?? slots[slots.length - 1]!;
            return <OpusCard key={o.id} o={o} vm={vm} picks={picks} onUse={() => invest(o)} style={{ left: slot[0], top: slot[1], width: w }} />;
          })}
        </section>
      </main>
    );
  }

  const city = artUrl('bg.domus.city');
  return (
    <main className="il il--city city" data-art-key="bg.domus.city">
      <div className="city__bg" style={city ? { backgroundImage: `url(${city})` } : undefined}>
        {city ? null : <CitySilhouette />}
      </div>
      <div className="il__frame" />
      <header className="il__head">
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
        {vm.unlocked ? (
          <p className="il__unlocked" role="status">
            The crowd remembers you. A {vm.unlocked} now asks at the Atrium.
          </p>
        ) : null}
      </header>
      {gauges}
      {tray}

      <nav className="city__pins" aria-label="Places">
        {vm.locations
          .filter((l) => l.view)
          .map((l) => (
            <button
              key={l.id}
              type="button"
              className={`pin ${l.shut ? 'pin--shut' : ''} ${hover === l.id ? 'pin--hover' : ''}`}
              style={{ left: l.view!.pin[0] * 1920, top: l.view!.pin[1] * 1080 }}
              aria-label={`Enter ${l.name}${l.shut ? ` (${l.shut})` : ''}`}
              disabled={!!l.shut}
              onMouseEnter={() => setHover(l.id)}
              onMouseLeave={() => setHover(undefined)}
              onFocus={() => setHover(l.id)}
              onBlur={() => setHover(undefined)}
              onClick={() => setPlace(l.id)}
            >
              <span className="pin__ring">
                <PlaceIcon id={l.id} />
                {l.waiting ? <span className="pin__bang">!</span> : null}
                {vm.opera.some((o) => o.place === l.id) ? <span className="pin__opus" title="An Opus is open here" /> : null}
              </span>
              <span className="pin__label">
                {l.name.toUpperCase()}
                {hover === l.id ? <i>{l.shut ?? l.view!.tagline}</i> : null}
              </span>
            </button>
          ))}
      </nav>

      <section className={`city__clocks${clocksOpen ? '' : ' city__clocks--closed'}`} aria-label="Clocks">
        <button type="button" className="city__clocks-toggle" aria-expanded={clocksOpen} onClick={toggleClocks}>
          <span className="kit__label">CLOCKS · {clockRows}{allOpusRows.length > opusRows.length ? ` OF ${clockRows + allOpusRows.length - opusRows.length}` : ''}</span>
          <span aria-hidden="true">{clocksOpen ? '▾ HIDE' : '▸ SHOW'}</span>
        </button>
        {clocksOpen ? (
          <>
        {opusRows.map((o) => (
            <div key={`opus-${o.id}`} className="clk clk--opus" title={o.text}>
              <span>{o.name}</span>
              <Segments filled={o.progress} segments={o.segments} />
              <em>{o.left !== undefined ? `${o.left} left` : o.rival ? `${o.rival.name} ${o.rival.filled}/${o.rival.segments}` : ''}</em>
            </div>
          ))}
        {worldRows.map((c) => (
          <div key={c.id} className={`clk clk--${c.kind}`} title={c.text}>
            <span>{c.name}</span>
            <Segments filled={c.filled} segments={c.segments} />
          </div>
        ))}
          </>
        ) : null}
        {status}
      </section>

      <section className="il__kalends" aria-label="Kalends">
        <h2>KALENDS</h2>
        {vm.kalends.state === 'due' ? (
          <>
            <p>
              {vm.kalends.upkeep ? 'Due' : 'Interest due'}: <b>{vm.kalends.toPay} denars</b>
              {vm.kalends.upkeep ? <small className="il__upkeep"> (wages and debts {vm.kalends.upkeep})</small> : null}
              {vm.kalends.deferred.length ? <small> (deferred: {vm.kalends.deferred.join(', ')})</small> : null}
            </p>
            <div className="il__pay">
              <button type="button" className="aes-action" disabled={!vm.kalends.canPay} onClick={() => void act({ type: 'payKalends' })}>
                PAY {vm.kalends.toPay}
              </button>
              <button type="button" className="link" onClick={() => void act({ type: 'missKalends' })}>
                Miss it (interest onto the debt)
              </button>
            </div>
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
        {vm.prototypes.length && vm.done ? <small>Prototypes not stabilized are lost when the Interlude ends.</small> : null}
      </section>
      <button type="button" className="aes-action il__end" disabled={!vm.done} onClick={() => void act({ type: 'endInterlude' })}>
        END THE INTERLUDE
      </button>
    </main>
  );
}

/** Line icons for the pins (code-drawn, no art needed). */
function PlaceIcon({ id }: { id: string }) {
  const p: Record<string, string> = {
    tablinum: 'M7 7h14M7 12h14M7 17h10',
    atrium: 'M5 21V10l9-6 9 6v11M10 21v-6h8v6',
    lararium: 'M14 4v4M14 20v4M4 14h4M20 14h4M7 7l3 3M18 18l3 3M21 7l-3 3M10 18l-3 3',
    valetudinarium: 'M14 6v16M6 14h16',
    fabrica: 'M6 22l9-9M12 6l6 6 4-4-6-6zM6 6l4 4',
    subura: 'M5 22V12a9 9 0 0118 0v10M9 22v-6h10v6',
    forum: 'M4 9l10-5 10 5M6 10v10M11 10v10M17 10v10M22 10v10M4 22h20',
    catacombe: 'M6 23V13a8 8 0 0116 0v10M4 23h20M14 11v8M11 14h6',
    thermae: 'M4 18c2-2 4 2 6 0s4 2 6 0 4 2 6 0M7 12a7 7 0 0114 0',
  };
  return (
    <svg viewBox="0 0 28 28" className="pin__icon" aria-hidden="true">
      <path d={p[id] ?? 'M14 6v16M6 14h16'} />
    </svg>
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
        <p>The Comitia sits tonight. The city wants an answer.</p>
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
