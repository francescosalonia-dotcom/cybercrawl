import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildPaths } from '../game/present-paths';

/** Honores M1 (H10): from Lustrum II the Tablinum shows every road to an ending and what it still asks. */
export function PathsButton() {
  const game = useMeta((s) => s.game);
  const vm = useMemo(() => (game ? buildPaths(catalog, game) : undefined), [game]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  if (!vm) return null;
  return (
    <>
      <button type="button" className="link paths__open" onClick={() => setOpen(true)}>
        PATHS · WHERE THIS ENDS
      </button>
      {open ? createPortal(
        <div className="paths" role="dialog" aria-modal="true" aria-labelledby="paths-title">
          <header className="paths__head">
            <h2 id="paths-title">Where this ends</h2>
            <button type="button" className="aes-action" autoFocus onClick={() => setOpen(false)}>
              CLOSE
            </button>
          </header>
          <ul className="paths__forces" aria-label="Standing">
            {vm.forces.map((f) => (
              <li key={f.id}>
                <span>{f.name}</span>
                <b>{f.value}</b>
              </li>
            ))}
          </ul>
          <ul className="paths__list" aria-label="Paths">
            {vm.paths.map((p) => (
              <li key={p.id} className={p.open ? 'path path--open' : 'path'}>
                <h3>{p.name}</h3>
                <p>{p.text}</p>
                {p.reached ? <small className="path__reached">A house of yours ended here.</small> : null}
                {p.requires.length ? (
                  <ul>
                    {p.requires.map((r, i) => (
                      <li key={i} className={r.met ? 'path__met' : ''} aria-label={`${r.label === '?' ? 'Unknown' : r.label}: ${r.met ? 'met' : 'missing'}`}>
                        <i aria-hidden="true">{r.met ? '■' : '□'}</i> {r.label}
                        {r.now !== undefined ? <small> now {r.now}</small> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <small>Always open.</small>
                )}
              </li>
            ))}
          </ul>
        </div>,
        // Over the whole stage: the button also sits inside positioned panels.
        document.querySelector('.stage') ?? document.body,
      ) : null}
    </>
  );
}
