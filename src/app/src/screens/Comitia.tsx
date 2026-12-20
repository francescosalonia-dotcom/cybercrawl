import { RULES, totalDebt, type Faction } from '@aes/engine';
import { useMeta } from '../game/meta-store';

/** Who each patron is, and what buying the debt binds the house to (GDD §4, §9.2). Presentation only. */
const BIDS: Record<string, { name: string; line: string; binds: string }> = {
  flavia: { name: 'Gens Flavia', line: 'The arena family. Your face is already on their screens.', binds: 'Spectacle and the crowd.' },
  cornelia: { name: 'Gens Cornelia', line: 'Old money. They hold the deed to the house.', binds: 'The Curia and the old names.' },
  claudia: { name: 'Gens Claudia', line: 'They own the chrome in your clients.', binds: 'Steel, implants, the Legio.' },
  collegia: { name: 'The Collegia', line: 'The street guilds. Sextus says they look after their own.', binds: 'The Plebs and the Subura.' },
};

/** Comitia I (campaign L16): one patron buys the whole debt at 1.5%. Lustrum II follows (provisional). */
export function ComitiaScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const debt = totalDebt(game);
  return (
    <main className="stub comitia" aria-label="Comitia I">
      <span className="domus__kicker">COMITIA I · END OF LUSTRUM I</span>
      <h1>Who buys your debt?</h1>
      <p>
        Four houses bid for the ledger: {debt.toLocaleString('en-US')} denars. The winner holds all of it at {(RULES.comitiaRate * 100).toFixed(1)}%, and holds you
        with it. There is no taking it back.
      </p>
      <ul className="comitia__bids" aria-label="Bids">
        {RULES.comitiaPatrons.map((p) => (
          <li key={p} className="comitia__bid">
            <b>{BIDS[p]!.name}</b>
            <span>{BIDS[p]!.line}</span>
            <small>Binds you to: {BIDS[p]!.binds}</small>
            <button type="button" className="aes-action" onClick={() => void act({ type: 'chooseComitia', patron: p as Faction })}>
              SELL TO {BIDS[p]!.name.toUpperCase()}
            </button>
          </li>
        ))}
      </ul>
      <p className="comitia__note">Lustrum II begins after the vote. Its contracts are still being written: the board reuses Lustrum I's for now.</p>
    </main>
  );
}
