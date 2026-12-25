import { ItemBar } from './components/Items';
import type { EncounterKey } from '@aes/content';
import { useEffect, useMemo, useState } from 'react';
import { STAGE_H, STAGE_W, useStageScale } from './components/Stage';
import { Battlefield } from './components/Battlefield';
import { ActivePanel, ConfirmPanel, Hand, ReactionBar, SquadTabs, Timeline } from './components/Hud';
import { encounterFor, engine } from './game/engine';
import { buildInspect, buildView } from './game/present';
import { useGame } from './game/store';
import { useMeta } from './game/meta-store';
import { Coach, LaresBar } from './components/Lares';
import { SettingsPanel } from './components/SettingsPanel';
import { useSettings } from './game/settings';
import { useGuide } from './game/guide-store';

function EndOverlay({ result }: { result: 'victory' | 'defeat' }) {
  const mode = useGame((s) => s.mode);
  if (mode === 'run') return <RunEndOverlay result={result} />;
  return <SandboxEndOverlay result={result} />;
}

function RunEndOverlay({ result }: { result: 'victory' | 'defeat' }) {
  const combat = useGame((s) => s.combat);
  const collect = useMeta((s) => s.collect);
  return (
    <div className="end" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <div className="end__box">
        <h1 id="end-title" className={result === 'victory' ? '' : 'end__title--defeat'}>
          {result === 'victory' ? 'THE STREET GOES QUIET' : 'ALL FLATLINED'}
        </h1>
        <p>{result === 'victory' ? `Cleared at tick ${combat.tick}.` : 'Nobody walks home from this one.'}</p>
        <div className="end__actions">
          <button type="button" className="aes-action" autoFocus onClick={() => void collect(combat)}>
            CONTINUE
          </button>
        </div>
      </div>
    </div>
  );
}

function SandboxEndOverlay({ result }: { result: 'victory' | 'defeat' }) {
  const start = useGame((s) => s.start);
  const seed = useGame((s) => s.seed);
  const combat = useGame((s) => s.combat);
  const lost = Object.values(combat.units)
    .filter((u) => u.side === 'ally')
    .reduce((n, u) => n + (u.maxHp - (u.dead ? 0 : u.hp)), 0);
  return (
    <div className="end" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <div className="end__box">
        <h1 id="end-title" className={result === 'victory' ? '' : 'end__title--defeat'}>
          {result === 'victory' ? 'THE STREET GOES QUIET' : 'ALL FLATLINED'}
        </h1>
        <p>
          {result === 'victory' ? 'Victory' : 'Defeat'} at tick {combat.tick}. Party HP lost: {lost}. Seed {seed}.
        </p>
        <div className="end__actions">
          <button type="button" className="aes-action" autoFocus onClick={() => start(undefined, seed)}>
            RESTART · SAME SEED
          </button>
          <button type="button" className="aes-action aes-action--ghost" onClick={() => start(undefined, seed + 1)}>
            NEW SEED
          </button>
        </div>
      </div>
    </div>
  );
}

function Menu() {
  const mode = useGame((s) => s.mode);
  const start = useGame((s) => s.start);
  const key = useGame((s) => s.encounterKey);
  const seed = useGame((s) => s.seed);
  const [logOpen, setLogOpen] = useState(false);
  const log = useGame((s) => s.log);
  return (
    <div className="menu">
      {mode === 'sandbox' ? (
      <>
      <select
        aria-label="Encounter"
        value={key}
        onChange={(e) => {
          const k = e.target.value as EncounterKey;
          start(k, encounterFor(k).seed);
        }}
      >
        <option value="subura-opening">Opening · Cutter, Enforcer + reinforcements</option>
        <option value="vigiles-optio">Elite · Vigiles Optio + Enforcer</option>
        <option value="subura-crowd">Crowd · 4 enemies (UI test)</option>
      </select>
      <button type="button" className="link" onClick={() => start(undefined, seed)} title="Deterministic restart">
        RESTART
      </button>
      </>
      ) : null}
      <button type="button" className="link" onClick={() => useSettings.getState().setOpen(true)}>
        SETTINGS [ O ]
      </button>
      <button type="button" className="link" aria-expanded={logOpen} onClick={() => setLogOpen((v) => !v)}>
        LOG [ L ]
      </button>
      {mode === 'sandbox' ? (
        <a className="link" href="./" title="Back to the house (saved game)">
          HOUSE
        </a>
      ) : null}
      {logOpen ? (
        <ol className="log" aria-label="Combat log">
          {log.slice(-40).map((l) => (
            <li key={l.id}>
              <span>{String(l.tick).padStart(2, '0')}</span> {l.text}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function Feed() {
  const log = useGame((s) => s.log);
  return (
    <div className="feed" aria-live="polite">
      {log.slice(-3).map((l) => (
        <div key={l.id}>{l.text}</div>
      ))}
    </div>
  );
}

export function App() {
  const k = useStageScale();
  const combat = useGame((s) => s.combat);
  const selection = useGame((s) => s.selection);
  const hoverCardId = useGame((s) => s.hoverCardId);
  const reduced = useSettings((s) => s.reducedMotion);
  const settingsOpen = useSettings((s) => s.open);
  const playing = useGame((s) => s.playing);
  const cueMs = useGame((s) => s.cueMs);
  // Once the field is on screen, whoever rules it walks in (E6).
  const fightNo = useGame((s) => s.fightNo);
  useEffect(() => useGame.getState().enter(), [fightNo]);
  const dispatch = useGame((s) => s.dispatch);
  const background = useGame((s) => s.background);
  const inspectId = useGame((s) => s.inspectUnitId);
  const vm = useMemo(() => buildView(engine, combat, selection, hoverCardId), [combat, selection, hoverCardId]);
  const inspectVm = useMemo(() => (inspectId ? buildInspect(engine, combat, inspectId, vm.mates[inspectId]) : undefined), [combat, inspectId, vm]);

  // Enemy / Toll entries resolve on their own, one by one, so each can be read.
  // A reaction window (e.g. Stabilize while an ally is down) pauses the clock.
  const reactionWindow = vm.reactions.length > 0 && !combat.active;
  // So does the Lares while a lesson is open.
  const lesson = useGuide((s) => !!s.lesson);
  useEffect(() => {
    if (combat.active || combat.result || reactionWindow || lesson || settingsOpen) return;
    // A long exchange is seen to its end before the next enemy moves.
    const t = setTimeout(() => dispatch({ type: 'advance' }), Math.max(reduced ? 450 : 950, cueMs + 300));
    return () => clearTimeout(t);
  }, [combat, reduced, dispatch, reactionWindow, lesson, settingsOpen, cueMs]);

  // Keyboard: 1–9 cards, ←/→ or Tab targets, Enter confirm, Esc cancel, Space end turn, L log.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useGame.getState();
      if ((e.target as HTMLElement)?.tagName === 'SELECT' || useSettings.getState().open) return;
      if (/^[1-9]$/.test(e.key) && !st.inspectUnitId) {
        const card = vm.hand[Number(e.key) - 1];
        if (card?.playable) st.selectCard(card.id);
        return;
      }
      if (e.key === 'Escape') return st.inspectUnitId ? st.inspect(undefined) : st.cancel();
      if (e.key === 'i' || e.key === 'I') {
        // Cycle the planning view through allies (acting unit = normal view).
        const ids = vm.units.filter((u) => u.side === 'ally' && !u.dead).map((u) => u.id);
        const cur = st.inspectUnitId ?? combat.active?.unitId ?? '';
        const next = ids[(ids.indexOf(cur) + 1) % ids.length];
        return st.inspect(next);
      }
      if (e.key === 'Enter') {
        if (st.selection.cardId) {
          e.preventDefault();
          return st.confirm();
        }
        if (reactionWindow) return dispatch({ type: 'advance' }) as unknown as void;
      }
      if (e.key === ' ' && !st.selection.cardId && combat.active) {
        e.preventDefault();
        return st.endTurn();
      }
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Tab') && st.selection.cardId) {
        const targets = vm.units.filter((u) => u.targetable).map((u) => u.id);
        if (!targets.length) return;
        e.preventDefault();
        const i = targets.indexOf(st.selection.targetId ?? '');
        const dir = e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
        const next = targets[(i + dir + targets.length) % targets.length] as string;
        useGame.setState({ selection: { ...st.selection, targetId: next } });
      }
      if (e.key === 'l' || e.key === 'L') (document.querySelector('.menu .link[aria-expanded]') as HTMLButtonElement | null)?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [vm, combat, dispatch, reactionWindow]);

  return (
    <div className="viewport">
      <div
        className="aes-ui stage"
        data-motion={reduced ? 'reduced' : 'full'}
        style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${k})` }}
      >
        <Timeline vm={vm} />
        <Battlefield vm={vm} {...(background ? { background } : {})} />
        <ReactionBar vm={vm} onContinue={() => dispatch({ type: 'advance' })} />
        <Feed />
        <ItemBar />
        <SquadTabs vm={vm} inspectId={inspectVm?.unitId} />
        <section className={`dock ${inspectVm ? 'dock--inspect' : ''}`}>
          <ActivePanel vm={vm} inspect={inspectVm} />
          <Hand vm={vm} inspect={inspectVm} />
          <ConfirmPanel vm={vm} inspect={inspectVm} />
        </section>
        <Menu />
        <LaresBar />
        {vm.result && !playing ? <EndOverlay result={vm.result} /> : null}
        <Coach />
        <SettingsPanel />
      </div>
    </div>
  );
}
