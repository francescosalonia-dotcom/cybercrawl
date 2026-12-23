import { useMemo } from 'react';
import { artMeta, artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildEpilogue, buildScene } from '../game/present-scene';
import { PathsButton } from '../components/Paths';

/** Long scenes and the three Comitia (Honores M2): a speaker, a few lines, one choice with no way back. */
export function SceneScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const vm = useMemo(() => buildScene(catalog, game), [game]);
  if (!vm) return null;
  const portrait = artUrl(vm.portraitKey);
  const bg = artUrl('bg.comitia');
  return (
    <main
      className="scene"
      aria-label={vm.title}
      data-art-key="bg.comitia"
      style={bg ? { backgroundImage: `linear-gradient(rgba(20,30,43,.72), rgba(20,30,43,.92)), url(${bg})` } : undefined}
    >
      <header className="scene__head">
        <span className="domus__kicker">{vm.kicker}</span>
        <h1>{vm.title}</h1>
      </header>
      <section className="scene__speech" aria-label={`${vm.speakerName} speaks`}>
        <div className="scene__portrait" data-art-key={vm.portraitKey}>
          {portrait ? <img src={portrait} alt="" /> : <span aria-hidden="true">{vm.speakerName.split(' ').map((w) => w[0]).join('')}</span>}
        </div>
        <blockquote>
          <b>{vm.speakerName}</b>
          {vm.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          {vm.fact ? <small>{vm.fact}</small> : null}
          <PathsButton />
        </blockquote>
      </section>
      <ul className="scene__choices" aria-label="Choices" style={{ gridTemplateColumns: `repeat(${vm.choices.length}, 1fr)` }}>
        {vm.choices.map((c) => (
          <li key={c.id} className={c.blocked ? 'scene__choice scene__choice--shut' : 'scene__choice'}>
            {c.name ? <b>{c.name}</b> : null}
            <span>{c.note}</span>
            {c.arrows.length ? (
              <ul className="ev__arrows" aria-label="What moves">
                {c.arrows.map((a) => (
                  <li key={a.label} className={`ev__arrow ${a.good ? 'ev__arrow--good' : 'ev__arrow--bad'}`} aria-label={`${a.label} ${a.dir}`}>
                    <span className="ev__marks" aria-hidden="true">
                      {(a.dir === 'up' ? '▲' : '▼').repeat(a.size)}
                    </span>
                    <span>{a.label}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {c.missing.length ? <small>Missing: {c.missing.join(' · ')}</small> : null}
            <button type="button" className="aes-action" disabled={!!c.blocked} onClick={() => void act({ type: 'chooseScene', choice: c.id })}>
              {c.label.toUpperCase()}
            </button>
            {c.blocked && !c.missing.length ? <small>{c.blocked}.</small> : null}
          </li>
        ))}
      </ul>
    </main>
  );
}

const FATE = { alive: 'WALKED OUT', scarred: 'SCARRED', dead: 'DEAD' } as const;

/** The end of a campaign (Honores M2, M16): closing lines, the heir, every client's fate and the endings found so far. */
export function EpilogueScreen() {
  const game = useMeta((s) => s.game)!;
  const rebuild = useMeta((s) => s.rebuild);
  const vm = useMemo(() => buildEpilogue(catalog, game), [game]);
  if (!vm) return null;
  const bg = artUrl(`epilogue.${vm.id}`);
  const heir = artUrl('portrait.decima');
  return (
    <main
      className="scene epilogue"
      aria-label={`Epilogue: ${vm.ending}`}
      data-art-key={`epilogue.${vm.id}`}
      style={bg ? { backgroundImage: `linear-gradient(90deg, rgba(20,30,43,.9), rgba(20,30,43,.72)), url(${bg})` } : undefined}
    >
      <div className="epilogue__top">
        <div className="scene__portrait" data-art-key="portrait.decima">
          {heir ? <img src={heir} alt="" /> : <span aria-hidden="true">DV</span>}
        </div>
        <div>
          <header className="scene__head">
            <span className="domus__kicker">EPILOGUE · {vm.won ? 'THE LAST MUNUS WON' : vm.road ? `THE ROAD TO ${vm.road.toUpperCase()}, LOST` : 'THE LAST MUNUS LOST'}</span>
            <h1>{vm.ending}</h1>
          </header>
          <section className="epilogue__lines">
            {vm.lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </section>
        </div>
      </div>
      <ul className="epilogue__clients" aria-label="Clients" tabIndex={0}>
        {vm.clients.map((c) => {
          const url = artMeta(c.art)?.url ?? artUrl(c.art);
          return (
            <li key={c.id} className={`fate fate--${c.fate}`}>
              <div className="fate__art" style={url ? { backgroundImage: `url(${url})` } : undefined} aria-hidden="true" />
              <div className="fate__body">
                <small>
                  {c.className.toUpperCase()} · {FATE[c.fate]}
                </small>
                <b>{c.name}</b>
                <span>{c.line}</span>
                {c.words ? <q>{c.words}</q> : null}
              </div>
            </li>
          );
        })}
      </ul>
      <footer className="epilogue__foot">
        <button type="button" className="aes-action epilogue__next" autoFocus onClick={() => void rebuild()}>
          FOUND A NEW HOUSE
        </button>
        <ul className="epilogue__endings" aria-label="Endings reached">
          {vm.reached.map((e) => (
            <li key={e.id} className={e.reached ? 'epilogue__reached' : ''} aria-label={`${e.name}: ${e.reached ? 'reached' : 'not reached'}`}>
              <i aria-hidden="true">{e.reached ? '■' : '□'}</i> {e.name}
            </li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
