import { useEffect } from 'react';
import { useMeta } from '../game/meta-store';

/** The house voice: one short line, dismissed by a click or after a few seconds. */
export function LaresBar() {
  const line = useMeta((s) => s.lares);
  const dismiss = useMeta((s) => s.dismissLares);
  useEffect(() => {
    if (!line) return;
    const t = setTimeout(dismiss, 9000);
    return () => clearTimeout(t);
  }, [line, dismiss]);
  if (!line) return null;
  return (
    <button type="button" className="lares" onClick={dismiss} aria-live="polite" title="Click to dismiss">
      <span className="lares__who">LARES</span>
      <span className="lares__text">{line.text}</span>
    </button>
  );
}
