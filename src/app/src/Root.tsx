import { useEffect } from 'react';
import { App } from './App';
import { Stage } from './components/Stage';
import { useMeta } from './game/meta-store';
import { DomusScreen } from './screens/Domus';
import { TitleScreen } from './screens/Title';

const params = new URLSearchParams(location.search);
/** ?encounter=… keeps the Gate 1 combat sandbox (tests, screenshots, balance work). */
const sandbox = params.has('encounter') || params.has('sandbox');
const reduced = params.get('motion') === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function GameRoot() {
  const status = useMeta((s) => s.status);
  const boot = useMeta((s) => s.boot);
  useEffect(() => {
    void boot();
  }, [boot]);
  return (
    <Stage reduced={reduced} className="stage--meta">
      {status === 'ready' ? <DomusScreen /> : <TitleScreen />}
    </Stage>
  );
}

export function Root() {
  return sandbox ? <App /> : <GameRoot />;
}
