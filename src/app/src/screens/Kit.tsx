import { useMemo, useState } from 'react';
import { CardView } from '../components/Hud';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildKitView, buildRewardView, type DeckRowVM } from '../game/present-kit';

function DeckList({
  rows,
  pickLabel,
  onPick,
}: {
  rows: DeckRowVM[];
  pickLabel?: string;
  onPick?: (index: number) => void;
}) {
  return (
    <ol className="decklist">
      {rows.map((r) => (
        <li key={r.index} className={`decklist__row decklist__row--${r.tag}`}>
          {onPick ? (
            <button type="button" onClick={() => onPick(r.index)} aria-label={`${pickLabel ?? 'Pick'} ${r.name}`}>
              <span className="decklist__cost">{r.cost}</span>
              <b>{r.name}</b>
              <small>{r.tag === 'run' ? 'RUN' : r.tag === 'advanced' ? 'ADV' : 'CORE'}</small>
              <span className="decklist__act">{pickLabel}</span>
            </button>
          ) : (
            <span>
              <span className="decklist__cost">{r.cost}</span>
              <b>{r.name}</b>
              <small>{r.tag === 'run' ? 'RUN' : r.tag === 'advanced' ? 'ADV' : 'CORE'}</small>
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function SetupScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildKitView(catalog, game), [game]);
  const [picked, setPicked] = useState<{ member: string; cardId: string } | undefined>();
  return (
    <main className="kit">
      <header className="map__head kit__head">
        <div>
          <span className="domus__kicker">
            {vm.contract ? `${vm.contract.patron.toUpperCase()} · FEE ${vm.contract.fee.toLocaleString('en-US')}` : 'BEFORE SETTING OUT'}
          </span>
          <h1>{vm.contract ? vm.contract.name : 'The kit'}</h1>
        </div>
        <button type="button" className="aes-action" autoFocus onClick={() => void act({ type: 'setOut' })}>
          SET OUT
        </button>
      </header>
      <p className="kit__intro">
        {vm.preset
          ? 'The Lares packed the bags this time. Next time the kit is yours to choose.'
          : 'Swap Core cards for advanced ones you own. At least one copy of each Core stays. Levels 3 and 5 open a slot for one more card.'}
      </p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      {vm.roster ? (
        <div className="il__who" role="group" aria-label="Who goes">
          <span>Who goes? Pick three.</span>
          {vm.roster.map((c) => {
            const next = c.picked ? vm.roster!.filter((x) => x.picked && x.id !== c.id) : [...vm.roster!.filter((x) => x.picked).slice(-2), c];
            return (
              <button
                key={c.id}
                type="button"
                className={`kit__chip ${c.picked ? 'kit__chip--on' : ''}`}
                aria-pressed={c.picked}
                onClick={() => next.length === 3 && void act({ type: 'pickParty', characterIds: next.map((x) => x.id) })}
              >
                {c.name} · {c.className}
              </button>
            );
          })}
        </div>
      ) : null}
      <section className="kit__cols">
        {vm.members.map((m) => (
          <article key={m.id} className="kit__member">
            <span className="client__class">{m.className.toUpperCase()}</span>
            <h2>{m.name}</h2>
            {m.fullBuild ? <p className="kit__preset">◆ Full build: {m.fullBuild}</p> : null}
            {m.preset.length ? <p className="kit__preset">Lares: {m.preset.join(', ')}.</p> : null}
            <DeckList
              rows={m.deck}
              {...(picked?.member === m.id
                ? {
                    pickLabel: 'SWAP',
                    onPick: (index: number) => {
                      void act({ type: 'configureDeck', characterId: m.id, index, cardId: picked.cardId }).then((ok) => ok && setPicked(undefined));
                    },
                  }
                : {})}
            />
            {m.freeSlots || m.deck.some((r) => r.slot) ? (
              <div className="kit__slots" role="group" aria-label={`${m.name}'s loadout slots`}>
                {m.freeSlot !== undefined ? (
                  <button
                    type="button"
                    className="kit__chip"
                    disabled={picked?.member !== m.id}
                    onClick={() =>
                      picked && void act({ type: 'configureDeck', characterId: m.id, index: m.freeSlot!, cardId: picked.cardId }).then((ok) => ok && setPicked(undefined))
                    }
                  >
                    {picked?.member === m.id ? 'Put it in the slot' : `${m.freeSlots} free ${m.freeSlots === 1 ? 'slot' : 'slots'}`}
                  </button>
                ) : null}
                {m.deck.filter((r) => r.slot).map((r) => (
                  <button key={r.index} type="button" className="kit__chip" onClick={() => void act({ type: 'configureDeck', characterId: m.id, index: r.index, cardId: null })}>
                    Take out {r.name}
                  </button>
                ))}
              </div>
            ) : null}
            {!vm.preset && m.packs.some((p) => p.cards) ? (
              <div className="kit__packs" role="group" aria-label={`Ready-made kits for ${m.name}`}>
                <span className="kit__label">PACK FOR</span>
                {m.packs.map((p) => (
                  <button
                    key={p.buildId}
                    type="button"
                    className={`kit__chip ${p.on ? 'kit__chip--on' : ''}`}
                    aria-pressed={p.on}
                    disabled={!p.cards}
                    title={p.cards ? p.text : `${p.text} You own no card for it yet.`}
                    onClick={() => void act({ type: 'packKit', characterId: m.id, buildId: p.buildId }).then((ok) => ok && setPicked(undefined))}
                  >
                    {p.name}{p.cards ? ` · ${p.cards}` : ''}
                  </button>
                ))}
              </div>
            ) : null}
            {!vm.preset ? (
              <div className="kit__collection">
                <span className="kit__label">COLLECTION</span>
                {m.collection.length === 0 ? <p className="kit__empty">Nothing stabilized for this class yet.</p> : null}
                {m.collection.map((c) => (
                  <button
                    key={c.cardId}
                    type="button"
                    className={`kit__chip ${picked?.cardId === c.cardId && picked.member === m.id ? 'kit__chip--on' : ''}`}
                    title={c.text}
                    onClick={() => setPicked(picked?.cardId === c.cardId ? undefined : { member: m.id, cardId: c.cardId })}
                  >
                    {c.name} ×{c.owned}
                  </button>
                ))}
              </div>
            ) : null}
          </article>
        ))}
      </section>
    </main>
  );
}

export function RewardScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const notice = useMeta((s) => s.notice);
  const vm = useMemo(() => buildRewardView(catalog, game), [game]);
  /** Card looked at in each client's bundle, by character id. */
  const [picks, setPicks] = useState<Record<string, string | undefined>>({});
  if (!vm) return null;
  const take = (characterId: string, cardId: string, replaceIndex?: number) =>
    void act({ type: 'takeCard', characterId, cardId, ...(replaceIndex === undefined ? { mode: 'add' } : { mode: 'replace', replaceIndex }) }).then(
      (ok) => ok && setPicks((p) => ({ ...p, [characterId]: undefined })),
    );
  return (
    <main className="kit reward">
      <header className="map__head kit__head">
        <div>
          <span className="domus__kicker">SPOILS{vm.more ? ` · ${vm.more} MORE AFTER THIS` : ''}</span>
          <h1>Take one card each</h1>
        </div>
        <button type="button" className="link" onClick={() => void act({ type: 'skipCard' }).then((ok) => ok && setPicks({}))}>
          {vm.bundles.some((b) => b.taken) ? 'LEAVE THE REST' : 'LEAVE THEM'}
        </button>
      </header>
      <p className="kit__intro">They stay in the deck until the munus ends. Add a card, or let it take another's place.</p>
      {notice ? <p className="kit__notice" role="alert">{notice}</p> : null}
      <section className="reward__bundles">
        {vm.bundles.map((b) => {
          const pick = b.taken ? undefined : b.cards.find((c) => c.cardId === picks[b.characterId]);
          const lit = b.taken ?? pick?.cardId;
          return (
            <article key={b.characterId} className={`reward__bundle ${b.taken ? 'reward__bundle--done' : ''}`} aria-label={`Cards for ${b.name}`}>
              <h2>{b.name}</h2>
              <div className="reward__cards">
                {b.cards.map((c, i) => (
                  <div
                    key={c.cardId}
                    className={`reward__pick ${lit === c.cardId ? 'reward__pick--on' : ''} ${c.anchor ? 'reward__pick--anchor' : ''}`}
                    onClickCapture={() => !b.taken && setPicks((p) => ({ ...p, [b.characterId]: c.cardId }))}
                  >
                    <CardView c={{ ...c.card, selected: lit === c.cardId }} index={i} readOnly />
                    <span className="reward__rarity">
                      <b className={`rarity rarity--${c.rarity.toLowerCase()}`}>{b.taken === c.cardId ? 'TAKEN' : c.rarity}</b>
                      {c.works ? <small className="reward__works">{c.works}</small> : null}
                    </span>
                  </div>
                ))}
              </div>
              <div className="reward__deck">
                <div className="reward__deckhead">
                  <span className="kit__label">DECK · {b.deck.length} CARDS</span>
                  {pick ? (
                    <>
                      <button type="button" className="aes-action" onClick={() => take(b.characterId, pick.cardId)}>
                        ADD {pick.card.def.name.toUpperCase()}
                      </button>
                      <span className="kit__label">or replace:</span>
                    </>
                  ) : null}
                </div>
                <DeckList rows={b.deck} pickLabel="REPLACE" {...(pick ? { onPick: (index: number) => take(b.characterId, pick.cardId, index) } : {})} />
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
