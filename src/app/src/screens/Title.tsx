import { useMeta } from '../game/meta-store';

export function TitleScreen() {
  const status = useMeta((s) => s.status);
  const error = useMeta((s) => s.error);
  const start = useMeta((s) => s.newGame);
  return (
    <main className="title">
      <h1 className="title__name">AES ALIENUM</h1>
      <p className="title__tag">Rome, 2111. The house is yours. So is the debt.</p>
      {status === 'loading' ? <p className="title__status">Opening the ledger…</p> : null}
      {status === 'error' ? <p className="title__status">Saves unavailable: {error}</p> : null}
      {status === 'empty' || status === 'error' ? (
        <div className="title__actions">
          <button type="button" className="aes-action" autoFocus onClick={() => void start()}>
            TAKE THE SEAL
          </button>
          <a className="link" href="?encounter=subura-opening">
            COMBAT SANDBOX
          </a>
        </div>
      ) : null}
    </main>
  );
}
