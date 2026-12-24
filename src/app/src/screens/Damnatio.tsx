import { pastHouses, rebuildDebtCut } from '@aes/engine';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';

const ROMAN = ['', 'I', 'II', 'III'];
const REASON = {
  kalends: 'Two Kalends missed in a row. The Exactores took the door.',
  vendetta: 'Rome turned on the house, and no friend stood at the door.',
} as const;

/** Damnatio Memoriae (GDD §11, campaign L3): the house falls; the profile goes on (D2). */
export function DamnatioScreen() {
  const game = useMeta((s) => s.game)!;
  const rebuild = useMeta((s) => s.rebuild);
  const end = game.domus.cursus.ended!;
  const bg = artUrl('bg.damnatio');
  const cut = Math.round(rebuildDebtCut(game) * 100);
  const kept = Object.values(game.profile.collection).reduce((n, k) => n + k, 0);
  // C100: the masks this fall makes ready for the next house.
  const masks = Object.values(catalog.imagines).filter((i) => i.houses === pastHouses(game) + 1).map((i) => i.name);
  return (
    <main className="stub finale damnatio" data-art-key="bg.damnatio" style={bg ? { backgroundImage: `linear-gradient(90deg, rgba(13,12,10,.92) 0%, rgba(13,12,10,.75) 38%, rgba(13,12,10,.1) 70%), url(${bg})` } : undefined}>
      <span className="domus__kicker">
        DAMNATIO MEMORIAE · LUSTRUM {ROMAN[end.lustrum]} · MUNUS {end.munus} OF 4
      </span>
      <h1>The house is erased</h1>
      <p>{REASON[end.reason]}</p>
      <p>
        What the family learned stays: {kept} stabilized card{kept === 1 ? '' : 's'}, {game.profile.memoria} Memoria.
      </p>
      {cut > 0 ? <p>The creditors settle for less: the next debt opens {cut}% lower.</p> : null}
      {masks.length ? <p>New masks wait in the Atrium: {masks.join(', ')}.</p> : null}
      <button type="button" className="aes-action" autoFocus onClick={() => void rebuild()}>
        FOUND A NEW HOUSE
      </button>
    </main>
  );
}
