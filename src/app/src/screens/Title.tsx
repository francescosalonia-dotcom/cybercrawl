import { artStatus, artUrl } from '../game/assets';
import { useMeta } from '../game/meta-store';

export function TitleScreen() {
  const status = useMeta((s) => s.status);
  const error = useMeta((s) => s.error);
  const start = useMeta((s) => s.newGame);
  // Key art (REQ-053): the left 40% stays dark for the name and the menu. Until it is delivered the
  // Subura stand-in sits under a heavier veil so the title still reads.
  const art = artUrl('bg.title');
  const delivered = artStatus('bg.title') === 'runtime';
  const veil = delivered
    ? 'linear-gradient(90deg, rgba(8,11,16,.55) 0%, rgba(8,11,16,.25) 40%, rgba(8,11,16,0) 60%)'
    : 'linear-gradient(90deg, rgba(8,11,16,.92) 0%, rgba(8,11,16,.7) 45%, rgba(8,11,16,.35) 100%)';
  return (
    <main className={delivered ? 'title title--art' : 'title'} data-art-key="bg.title" style={art ? { backgroundImage: `${veil}, url(${art})` } : undefined}>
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
