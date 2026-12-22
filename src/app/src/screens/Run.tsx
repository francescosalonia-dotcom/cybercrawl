import { useEffect, useMemo, useState } from 'react';
import { App } from '../App';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildBackpack } from '../game/present-items';
import { BackpackPanel } from './Backpack';
import { buildDebrief, buildMapView, buildRefuge, stubNode, type PartyVM } from '../game/present-run';
import { useGame } from '../game/store';

/** Vigiles Alert with its §7.4 thresholds marked (campaign L4). */
function AlertGauge({ value, note }: { value: number; note: string }) {
  const tier = value >= 100 ? 'lockdown' : value >= 90 ? '90' : value >= 60 ? '60' : value >= 30 ? '30' : '';
  const icon = tier ? artUrl(`icon.alert.${tier}`) : undefined;
  return (
    <div className={`gauge gauge--alert ${value >= 100 ? 'gauge--lockdown' : ''}`} title="Vigiles Alert: the city notices you">
      <span>VIGILES ALERT</span>
      <b>{value}</b>
      <div className="alert__bar" role="meter" aria-label="Vigiles Alert" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
        <i style={{ width: `${Math.min(100, value)}%` }} />
        {[30, 60, 90].map((t) => (
          <em key={t} className={value >= t ? 'on' : ''} style={{ left: `${t}%` }} />
        ))}
      </div>
      <small className="alert__note">
        {icon ? <img src={icon} alt="" width={28} height={28} /> : null}
        {note}
      </small>
    </div>
  );
}

export function PartyStrip({ party }: { party: PartyVM[] }) {
  return (
    <ul className="party" aria-label="Party">
      {party.map((p) => (
        <li key={p.id} className={`party__m ${p.dead ? 'party__m--dead' : ''}`}>
          <span className="party__class">{p.className.toUpperCase()}</span>
          <b>{p.name}</b>
          {p.dead ? (
            <span className="party__dead">DEAD</span>
          ) : (
            <span className="party__vitals">
              <span title="Hit points">
                HP {p.hp}/{p.maxHp}
              </span>
              <span className="party__bar" aria-hidden="true">
                <i style={{ width: `${(100 * p.hp) / p.maxHp}%` }} />
              </span>
              <span title="Stress">STRESS {p.stress}</span>
            </span>
          )}
          {p.scars.length ? (
            <span className="party__scars">
              Scars:{' '}
              {p.scars.map((sc, i) => (
                <span key={sc.id} title={sc.text}>
                  {i ? ', ' : ''}
                  {sc.name} <small>({sc.text})</small>
                </span>
              ))}
            </span>
          ) : null}
          {p.afflictions.length ? <span className="party__afflictions">Afflicted: {p.afflictions.join(', ')}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Campaign L20: the Speculator's way out, two clicks so it is never taken by accident. */
function EmergencyExit({ who, line }: { who: string; line: string }) {
  const act = useMeta((s) => s.act);
  const [armed, setArmed] = useState(false);
  return (
    <div className="map__exit" role="group" aria-label="Emergency extraction">
      {armed ? (
        <>
          <p>{line}</p>
          <button type="button" className="aes-action" onClick={() => void act({ type: 'emergencyExtract' })}>
            SLIP OUT NOW
          </button>
          <button type="button" className="aes-action aes-action--ghost" onClick={() => setArmed(false)}>
            STAY
          </button>
        </>
      ) : (
        <button type="button" className="aes-action aes-action--ghost" title={line} onClick={() => setArmed(true)}>
          SLIP OUT · {who.toUpperCase()}
        </button>
      )}
    </div>
  );
}

export function MapScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const vm = useMemo(() => buildMapView(catalog, game), [game]);
  const bp = useMemo(() => buildBackpack(catalog, game), [game]);
  const bg = artUrl(vm.background);
  return (
    <main className={`map ${vm.wide ? 'map--wide' : ''}`} style={bg ? { backgroundImage: `linear-gradient(rgba(20,30,43,.86), rgba(20,30,43,.94)), url(${bg})` } : undefined}>
      <header className="map__head">
        <div>
          <span className="domus__kicker">MUNUS</span>
          <h1>{vm.name}</h1>
        </div>
        <div className="gauge gauge--loot" title="Loot carried: lost if the whole crew falls">
          <span>LOOT</span>
          <b>
            {vm.loot.denars} <small>DENARS</small> · {vm.loot.components} <small>COMP.</small>
          </b>
        </div>
        <AlertGauge value={vm.alert} note={vm.alertNote} />
        {vm.emergency ? <EmergencyExit who={vm.emergency.who} line={vm.emergency.line} /> : null}
      </header>
      {vm.acts ? (
        <ol className="map__acts" aria-label="Acts">
          {vm.acts.map((a) => (
            <li key={a.act} className={a.current ? 'map__act--on' : ''} style={{ left: a.x0, width: a.x1 - a.x0 }}>
              <span>ACT {['', 'I', 'II', 'III'][a.act]}</span> {a.name}
            </li>
          ))}
        </ol>
      ) : null}
      <svg className="map__edges" width="1920" height="1080" aria-hidden="true">
        {vm.edges.map((e, i) => (
          <line
            key={i}
            x1={e.from.x}
            y1={e.from.y}
            x2={e.to.x}
            y2={e.to.y}
            className={`map__edge ${e.dashed ? 'map__edge--sealed' : ''} ${e.walked ? 'map__edge--walked' : ''}`}
          />
        ))}
      </svg>
      <ol className="map__nodes" aria-label="Map">
        {vm.nodes.map((n) => (
          <li key={n.id} className={`node node--${n.state} node--${n.hidden ? 'hidden' : n.type}`} style={{ left: n.x, top: n.y }}>
            <button
              type="button"
              disabled={n.state !== 'reachable'}
              aria-label={`${n.hidden ? 'Unknown stop' : n.kind}${n.label ? `: ${n.label}` : ''}${n.state === 'sealed' ? ' (sealed)' : ''}`}
              onClick={() => void act({ type: 'enterNode', nodeId: n.id })}
            >
              <span className="node__kind">{n.state === 'sealed' ? 'SEALED' : n.kind}</span>
            </button>
            {n.label ? <span className="node__label">{n.label}</span> : null}
          </li>
        ))}
      </ol>
      {bp && game.run?.map ? <BackpackPanel vm={bp} compact /> : null}
      <footer className="map__foot">
        <PartyStrip party={vm.party} />
      </footer>
    </main>
  );
}

/** Loads the run's combat into the combat store once per node, then shows the Gate 1 combat screen. */
export function RunCombat() {
  const game = useMeta((s) => s.game)!;
  const run = game.run!;
  const nodeId = run.phase.kind === 'combat' ? run.phase.nodeId : '';
  const loaded = useGame((s) => s.mode === 'run' && s.combat.encounterId === run.combat?.encounterId);
  useEffect(() => {
    if (!run.combat) return;
    const enc = catalog.encounters[run.combat.encounterId];
    useGame.getState().loadRun(run.combat, enc?.background);
  }, [nodeId]);
  return loaded ? <App /> : null;
}

export function StubScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const n = stubNode(catalog, game);
  return (
    <main className="stub">
      <span className="domus__kicker">{n?.kind}</span>
      <h1>{n?.label}</h1>
      <p>This stop opens in a later build. The crew walks on.</p>
      <button type="button" className="aes-action" autoFocus onClick={() => void act({ type: 'continue' })}>
        MOVE ON
      </button>
    </main>
  );
}

export function RefugeScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildRefuge(catalog, game), [game]);
  const bp = useMemo(() => buildBackpack(catalog, game), [game]);
  const [leaving, setLeaving] = useState(false);
  const [refining, setRefining] = useState(false);
  if (!vm) return null;
  const bg = artUrl('bg.latibulum');
  return (
    <main
      className="refuge"
      style={bg ? { backgroundImage: `linear-gradient(rgba(20,30,43,.55), rgba(20,30,43,.92)), url(${bg})` } : undefined}
    >
      <header className="map__head">
        <div>
          <span className="domus__kicker">REFUGE</span>
          <h1>{vm.label}</h1>
        </div>
        <AlertGauge value={vm.alert} note={vm.alertNote} />
      </header>
      <p className="kit__intro">{refining ? 'Pick one card. It plays as + until the munus ends.' : 'One night here. Choose one.'}</p>
      {notice ? (
        <p className="kit__notice" role="alert">
          {notice}
        </p>
      ) : null}
      {refining ? (
        <section className="refine" aria-label="Refine a card">
          <ul className="refine__cards">
            {vm.refine.map((c) => (
              <li key={`${c.characterId}-${c.cardIndex}`}>
                <button type="button" className="refine__card" onClick={() => void act({ type: 'latibulum', choice: 'refine', characterId: c.characterId, cardIndex: c.cardIndex })}>
                  <span className="refine__owner">{c.owner.toUpperCase()}</span>
                  <b>{c.name}</b>
                  <small>{c.text}</small>
                  <b className="refine__up">{c.upName}</b>
                  <small>{c.upText}</small>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="refuge__stay" onClick={() => setRefining(false)}>
            Back
          </button>
        </section>
      ) : null}
      <ul className="refuge__options" aria-label="Refuge choices" style={refining ? { display: 'none' } : undefined}>
        {vm.options.map((o) => (
          <li key={o.choice} className={`refuge__opt refuge__opt--${o.choice} ${o.closed ? 'refuge__opt--closed' : ''}`}>
            {o.choice === 'extract' && leaving ? (
              <div className="refuge__confirm">
                <b>Leave the munus?</b>
                <span>You keep {vm.denars} denars. No fee, no contract XP.</span>
                <button type="button" className="aes-action" autoFocus onClick={() => void act({ type: 'latibulum', choice: 'extract' })}>
                  PULL OUT
                </button>
                <button type="button" className="refuge__stay" onClick={() => setLeaving(false)}>
                  Stay
                </button>
              </div>
            ) : (
              <button
                type="button"
                aria-disabled={o.closed ? true : undefined}
                autoFocus={o.choice === 'rest'}
                onClick={() =>
                  o.choice === 'extract'
                    ? setLeaving(true)
                    : o.choice === 'refine'
                      ? o.closed
                        ? void act({ type: 'latibulum', choice: 'refine' })
                        : setRefining(true)
                      : void act({ type: 'latibulum', choice: o.choice })
                }
              >
                <span className="refuge__title">{o.title}</span>
                <span className="refuge__line">{o.closed ?? o.line}</span>
                {o.effects.length ? (
                  <ul className="refuge__fx">
                    {o.effects.map((e) => (
                      <li key={e.id}>{e.text}</li>
                    ))}
                  </ul>
                ) : null}
              </button>
            )}
          </li>
        ))}
      </ul>
      {bp && game.run?.map && !refining ? <BackpackPanel vm={bp} compact /> : null}
      <footer className="map__foot">
        <PartyStrip party={vm.party} />
      </footer>
    </main>
  );
}

const OUTCOME = {
  success: { title: 'CONTRACT CLOSED', line: 'The Optio is down. The Publican will pay.' },
  extracted: { title: 'PULLED OUT', line: 'Alive, with what you carried. No fee.' },
  failed: { title: 'ALL FLATLINED', line: 'The street keeps them. The debt stays.' },
} as const;

export function DebriefScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const vm = useMemo(() => buildDebrief(catalog, game), [game]);
  if (!vm) return null;
  const o = OUTCOME[vm.outcome];
  return (
    <main className="stub debrief">
      <span className="domus__kicker">DEBRIEF</span>
      <h1 className={vm.outcome === 'failed' ? 'end__title--defeat' : ''}>{o.title}</h1>
      <p>{o.line}</p>
      <dl className="debrief__take">
        <div>
          <dt>FEE</dt>
          <dd>{vm.fee ? `${vm.fee} denars` : 'none'}</dd>
        </div>
        {vm.clamor ? (
          <div>
            <dt>CROWD</dt>
            <dd>
              Clamor {vm.clamor.mean}
              {vm.clamor.bonus ? ` · Spectacle +${vm.clamor.bonus}` : ''}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>LOOT</dt>
          <dd>
            {vm.loot.denars} denars · {vm.loot.components} Components
          </dd>
        </div>
        {vm.standing ? (
          <div>
            <dt>STANDING</dt>
            <dd>{vm.standing}</dd>
          </div>
        ) : null}
        <div>
          <dt>XP</dt>
          <dd>
            {vm.clients.map((c) => (
              <span key={c.id} className={c.dead ? 'debrief__dead' : ''}>
                {c.name} {c.dead ? '†' : `+${c.xp}`}
                {c.levelUp ? <b> · LEVEL {c.levelUp}</b> : null}
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt>PROTOTYPES</dt>
          <dd>
            {vm.prototypes.length
              ? vm.prototypes.map((p, i) => (
                  <span key={i}>
                    {p.name} <small>({p.owner})</small>
                  </span>
                ))
              : 'none'}
            {vm.prototypes.length ? <small className="debrief__note">Street cards wait in the Fabrica until the next munus.</small> : null}
          </dd>
        </div>
      </dl>
      <PartyStrip party={vm.party} />
      <button type="button" className="aes-action" autoFocus onClick={() => void act({ type: 'closeRun' })}>
        BACK TO THE DOMUS
      </button>
    </main>
  );
}
