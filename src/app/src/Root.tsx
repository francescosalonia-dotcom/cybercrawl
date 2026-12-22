import { useEffect } from 'react';
import { App } from './App';
import { Coach, LaresBar } from './components/Lares';
import { Stage } from './components/Stage';
import { useMeta } from './game/meta-store';
import { ItemsScreen } from './screens/Backpack';
import { ComitiaScreen } from './screens/Comitia';
import { CurioScreen } from './screens/Curio';
import { DamnatioScreen } from './screens/Damnatio';
import { DomusScreen } from './screens/Domus';
import { EventScreen } from './screens/Event';
import { FinaleScreen, InterludeScreen } from './screens/Interlude';
import { DebriefScreen, MapScreen, RefugeScreen, RunCombat, StubScreen } from './screens/Run';
import { RewardScreen, SetupScreen } from './screens/Kit';
import { FerrerScreen, MarketScreen } from './screens/Shop';
import { TitleScreen } from './screens/Title';

const params = new URLSearchParams(location.search);
/** ?encounter=… keeps the Gate 1 combat sandbox (tests, screenshots, balance work). */
const sandbox = params.has('encounter') || params.has('sandbox');
const reduced = params.get('motion') === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function GameRoot() {
  const status = useMeta((s) => s.status);
  const phase = useMeta((s) => s.game?.run?.phase.kind);
  const interlude = useMeta((s) => !!s.game?.domus.interlude);
  const homeEvent = useMeta((s) => !s.game?.run && !!s.game?.domus.interlude?.events?.length);
  const finale = useMeta((s) => s.finale);
  const lustrum = useMeta((s) => s.game?.domus.lustrum ?? 0);
  const fallen = useMeta((s) => !!s.game?.domus.cursus.ended);
  const comitia = useMeta((s) => !s.game?.run && !s.game?.domus.interlude && !!s.game?.domus.cursus.comitiaDue);
  const closeFinale = useMeta((s) => s.closeFinale);
  const boot = useMeta((s) => s.boot);
  useEffect(() => {
    void boot();
  }, [boot]);
  // The combat screen brings its own stage (the Gate 1 App).
  if (status === 'ready' && phase === 'combat') return <RunCombat />;
  return (
    <Stage reduced={reduced} className="stage--meta">
      {status !== 'ready' ? (
        <TitleScreen />
      ) : fallen ? (
        <DamnatioScreen />
      ) : phase === 'setup' ? (
        <SetupScreen />
      ) : phase === 'reward' ? (
        <RewardScreen />
      ) : phase === 'curio' ? (
        <CurioScreen />
      ) : phase === 'market' ? (
        <MarketScreen />
      ) : phase === 'ferrer' ? (
        <FerrerScreen />
      ) : phase === 'items' ? (
        <ItemsScreen />
      ) : phase === 'map' ? (
        <MapScreen />
      ) : phase === 'event' ? (
        <EventScreen />
      ) : phase === 'latibulum' ? (
        <RefugeScreen />
      ) : phase === 'stub' ? (
        <StubScreen />
      ) : phase === 'debrief' ? (
        <DebriefScreen />
      ) : finale ? (
        <FinaleScreen kind={finale} lustrum={lustrum} onClose={closeFinale} />
      ) : homeEvent ? (
        <EventScreen />
      ) : interlude ? (
        <InterludeScreen />
      ) : comitia ? (
        <ComitiaScreen />
      ) : (
        <DomusScreen />
      )}
      <LaresBar />
      <Coach />
    </Stage>
  );
}

export function Root() {
  return sandbox ? <App /> : <GameRoot />;
}
