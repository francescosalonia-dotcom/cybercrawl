import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { RULES } from '@aes/engine';
import { artMeta, artStatus, artUrl } from '../game/assets';
import { cardKeywords, conditionInfo, splitTerms, term } from '../game/keywords';
import { pad2, type CardVM, type InspectVM, type PileEntry, type ViewModel } from '../game/present';
import { CARD_W, fanLayout } from '../game/layout';
import { useGame } from '../game/store';
import { Icon } from './icons';
import { Tip } from './Tip';

/* ------------------------------------------------------------------ */
/* Timeline                                                           */
/* ------------------------------------------------------------------ */

const CERTAINTY_TITLE = {
  now: 'Acting now',
  scheduled: 'Scheduled',
  projected: 'Projected from current choices',
  estimate: 'Estimate: depends on future choices',
} as const;

/** Chip size in px (.tl__portrait) and sprite zoom (.tl__portrait--sprite background-size). */
const CHIP_PX = 28;
const CHIP_ZOOM = 4;
const headTop = new Map<string, number>();

/** Top of the figure (first mostly opaque row near the centre), as a fraction of the canvas height. */
function measureHead(url: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 96;
      const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return resolve(0.04);
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      for (let y = 0; y < h; y++)
        for (let x = Math.floor(w * 0.3); x < Math.ceil(w * 0.7); x++) if ((data[(y * w + x) * 4 + 3] ?? 0) > 40) return resolve(y / h);
      resolve(0.04);
    };
    img.onerror = () => resolve(0.04);
    img.src = url;
  });
}

/** Timeline chip cut from a unit sprite, framed on the head whatever the margin above the figure. */
function SpriteChip({ url }: { url: string }) {
  const [top, setTop] = useState(headTop.get(url));
  useEffect(() => {
    if (top !== undefined) return;
    let live = true;
    void measureHead(url).then((t) => {
      headTop.set(url, t);
      if (live) setTop(t);
    });
    return () => {
      live = false;
    };
  }, [url, top]);
  const [ratio, setRatio] = useState<number>();
  useEffect(() => {
    const img = new Image();
    img.onload = () => setRatio(img.naturalHeight / img.naturalWidth);
    img.src = url;
  }, [url]);
  // background-position-y % = offset / (chip − image): place the head two pixels below the chip's top edge.
  const imgH = ratio ? CHIP_PX * CHIP_ZOOM * ratio : undefined;
  const y = top !== undefined && imgH ? Math.min(100, Math.max(0, ((top * imgH - 2) / (imgH - CHIP_PX)) * 100)) : 4;
  return <span className="tl__portrait tl__portrait--sprite" style={{ backgroundImage: `url(${url})`, backgroundPositionY: `${y}%` }} />;
}

export function Timeline({ vm }: { vm: ViewModel }) {
  const setHover = useGame((s) => s.setHoverUnit);
  const hover = useGame((s) => s.hoverUnitId);
  const nudges = useGame((s) => s.nudges);
  return (
    <header className="timeline" aria-label="Timeline: next 10 actions">
      <div className="timeline__tick">
        <span>TICK</span>
        <b>{pad2(vm.tick)}</b>
      </div>
      <div className="timeline__tick timeline__clamor" title="Clamor: Sync +2, Interrupt +2, Delay +1, kill +1, Furor −3. Spectacle munera pay for it.">
        <span>CLAMOR</span>
        <b>
          {vm.clamor.value}
          {vm.clamor.after !== undefined ? <small className="timeline__after"> → {vm.clamor.after}</small> : null}
        </b>
      </div>
      <ol className="timeline__list">
        {vm.timeline.map((e, i) => {
          const u = vm.units.find((x) => x.id === e.unitId);
          // A delivered portrait wins; otherwise the runtime sprite, cropped on the head; otherwise the old portrait crop.
          const portraitKey = u?.art?.replace('unit.', 'portrait.');
          const status = artStatus(portraitKey);
          const delivered = status === 'runtime' || status === 'final' || status === 'available';
          const meta = artMeta(u?.art);
          const sprite = !delivered && meta?.pivot ? meta : undefined;
          const portrait = sprite ? sprite.url : artUrl(portraitKey);
          return (
            <li
              key={`${e.kind}-${e.unitId}-${e.tick}-${i}`}
              className={[
                'tl',
                `tl--${e.kind}`,
                `tl--${e.certainty}`,
                e.changed ? 'tl--changed' : '',
                hover === e.unitId ? 'tl--hover' : '',
                nudges[e.unitId] ? `tl--${nudges[e.unitId]}` : '',
              ].join(' ')}
              title={`${e.kind === 'toll' ? 'Toll: death if it reaches the head. ' : e.kind === 'vote' ? 'The crowd votes: Clamor 10+ holds the boss back, less heals it. ' : e.kind === 'order' ? `${e.order?.law ? 'New law' : 'Standing Order'}: ${e.order?.text ?? ''} ${e.order?.law ? 'It stays until his heavy is interrupted. ' : 'Interrupt his heavy to cancel it. '}` : ''}${CERTAINTY_TITLE[e.certainty]}${e.intentId ? ` · ${e.intentId}` : ''}`}
              onMouseEnter={() => setHover(e.unitId)}
              onMouseLeave={() => setHover(undefined)}
            >
              <span className="tl__tick">
                {e.certainty === 'estimate' ? '~' : ''}
                {pad2(e.tick)}
              </span>
              {e.kind === 'vote' ? <b className="tl__vote">VOTE</b> : null}
              {e.kind === 'order' ? <b className="tl__vote">{e.order?.law ? 'LAW' : 'ORDER'}</b> : null}
              {portrait && e.kind !== 'toll' && e.kind !== 'vote' && e.kind !== 'order' ? sprite?.pivot ? (
                  <SpriteChip url={sprite.url} />
                ) : (
                  <img className="tl__portrait" src={portrait} alt="" />
                ) : null}
              {e.kind === 'toll' ? <Icon name="toll" size={18} /> : null}
              {e.cue || e.sync ? <b className="tl__combo">{e.cue ? 'CUE' : 'SYNC'}</b> : null}
              <span className="tl__name">{(e.order?.name ?? e.name).toUpperCase()}</span>
            </li>
          );
        })}
      </ol>
      {vm.rules.length ? (
        <ul className={`rules${vm.rules.length > 2 ? ' rules--many' : ''}`} aria-label="Rules in force">
          {vm.rules.map((r) => (
            <li key={r.id}>
              <Icon name="rule" size={16} /> <b>{r.name}</b> {r.text}
              {r.note ? <em>{r.note}</em> : null}
              {r.left !== undefined ? <span>{pad2(r.left)}t</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                              */
/* ------------------------------------------------------------------ */

const TYPE_GLYPH: Record<string, string> = {
  attack: 'marked',
  skill: 'block',
  program: 'numen',
  reaction: 'toll',
  implant: 'overclocked',
  glitch: 'corrupt',
};

/** Card text with glossary terms emphasised (their meaning is in the keyword panel). */
function CardText({ text }: { text: string }) {
  return (
    <>
      {splitTerms(text).map((p, i) =>
        p.kw ? (
          <em key={i} className="kw">
            {p.t}
          </em>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </>
  );
}

/** Floating explanation of every keyword the card uses (hover or selection). */
function KeywordPanel({ c }: { c: CardVM }) {
  const kws = cardKeywords(c.def);
  return (
    <div className="kwpanel" role="tooltip">
      <div className="kwpanel__head">
        {c.def.name.toUpperCase()} <span>/</span> {c.def.type.toUpperCase()}
      </div>
      {kws.length === 0 ? <p className="kwpanel__none">No keywords: the text says it all.</p> : null}
      {kws.map((k) => (
        <p key={k.id}>
          <b>{k.name.toUpperCase()}</b> {k.text}
        </p>
      ))}
      {!c.playable && c.reason ? <p className="kwpanel__reason">{c.reason}</p> : null}
    </div>
  );
}

export function CardView({
  c,
  index,
  readOnly = false,
  style,
}: {
  c: CardVM;
  index: number;
  readOnly?: boolean;
  style?: CSSProperties;
}) {
  const select = useGame((s) => s.selectCard);
  const setHover = useGame((s) => s.setHoverCard);
  const hoverCard = useGame((s) => s.hoverCardId);
  const hoverUnit = useGame((s) => s.hoverUnitId);
  const art = artUrl(c.def.art);
  const hovered = hoverCard === c.id;
  // Hover wins; a selected card keeps its panel until the pointer is on a target.
  const showKeys = hovered || (c.selected && !hoverCard && !hoverUnit);
  const cls = [
    'card',
    c.selected ? 'card--selected' : '',
    c.playable || readOnly ? '' : 'card--blocked',
    readOnly ? 'card--readonly' : '',
    `card--${c.def.type}`,
    c.lit ? 'card--lit' : '',
  ].join(' ');
  return (
    <div
      className={`slot ${hovered ? 'slot--hover' : ''} ${c.selected ? 'slot--selected' : ''}`}
      style={style}
      data-card={c.def.id}
      onMouseEnter={() => setHover(c.id)}
      onMouseLeave={() => setHover(undefined)}
    >
      {showKeys ? <KeywordPanel c={c} /> : null}
      <button
        type="button"
        className={cls}
        aria-pressed={readOnly ? undefined : c.selected}
        aria-label={`${c.def.name}, cost ${c.cost}${c.def.clamorCost ? ` and ${c.def.clamorCost} Clamor` : ''}. ${c.def.text}${c.lit ? ` ${c.lit === 'cue' ? 'Cue' : c.lit === 'sync' ? 'Sync' : 'Combo'} ready.` : ''}${c.builds?.length ? ` Build: ${c.builds.join(', ')}.` : ''}${c.playable || readOnly ? '' : ` Unavailable: ${c.reason}`}${readOnly ? ` (${c.owner}'s hand, planning view)` : ''}`}
        onClick={() => !readOnly && c.playable && select(c.id)}
        onFocus={() => setHover(c.id)}
        onBlur={() => setHover(undefined)}
      >
        <span className={`card__cost ${c.cost < c.baseCost ? 'card__cost--down' : ''}`}>{c.cost}</span>
        {c.def.clamorCost ? (
          <span className="card__clamor" title={`Spends ${c.def.clamorCost} Clamor`}>
            {c.def.clamorCost}
            <small>CL</small>
          </span>
        ) : null}
        {readOnly ? null : <span className="card__key">{index + 1}</span>}
        <span className="card__art">
          {art ? (
            <img src={art} alt="" draggable={false} />
          ) : (
            <span className="card__art-fallback">
              <Icon name={TYPE_GLYPH[c.def.type] ?? 'numen'} size={56} />
              <small>ART PENDING</small>
            </span>
          )}
        </span>
        <span className="card__title">{c.def.name.toUpperCase()}</span>
        <span className="card__meta">
          {c.def.type.toUpperCase()}
          {c.def.tags.length ? ` / ${c.def.tags.join(' ').toUpperCase()}` : ''}
        </span>
        {c.lit ? <span className="card__lit">{c.lit === 'cue' ? 'CUE READY' : c.lit === 'sync' ? 'SYNC OPEN' : 'COMBO READY'}</span> : null}
        <span className="card__text">
          <CardText text={c.def.text} />
        </span>
        <span className="card__foot">
          {c.def.pact ? (
            <span className="card__builds">{c.def.pact.join(' + ').toUpperCase()}</span>
          ) : c.builds?.length ? (
            <span className="card__builds">
              {c.def.anchor ? '◆ ' : ''}
              {c.builds.join(' · ').toUpperCase()}
            </span>
          ) : (
            <>
              <span>{c.owner.toUpperCase()}</span>
              <span>///</span>
            </>
          )}
        </span>
        {!c.playable && !readOnly ? <span className="card__reason">{c.reason}</span> : null}
      </button>
    </div>
  );
}

function CardRow({ cards, readOnly }: { cards: CardVM[]; readOnly?: boolean }) {
  const { fanned, step } = fanLayout(cards.length);
  const mid = (cards.length - 1) / 2;
  return (
    <>
      {cards.map((c, i) => {
        const d = i - mid;
        const style = fanned
          ? ({
              marginLeft: i === 0 ? 0 : step - CARD_W,
              zIndex: i + 1,
              ['--rot' as string]: `${(d * 1.2).toFixed(2)}deg`,
              ['--drop' as string]: `${(d * d * 1.5).toFixed(1)}px`,
            } as CSSProperties)
          : undefined;
        return <CardView key={c.id} c={c} index={i} readOnly={!!readOnly} {...(style ? { style } : {})} />;
      })}
    </>
  );
}

export function Hand({ vm, inspect }: { vm: ViewModel; inspect?: InspectVM | undefined }) {
  if (inspect) {
    return (
      <div className={`hand hand--inspect ${fanLayout(inspect.hand.length).fanned ? 'hand--fanned' : ''}`} role="group" aria-label={`${inspect.name} hand (planning view)`}>
        {inspect.hand.length === 0 ? (
          <div className="hand__empty hand__empty--inspect">
            <b>{inspect.name.toUpperCase()} HOLDS NO CARDS</b>
            {inspect.flatline
              ? 'Flatlined: no turn until stabilized.'
              : `Draws ${RULES.handSize} from the draw pile listed on the right before acting at tick ${pad2(inspect.nextAt)}.`}
          </div>
        ) : (
          <CardRow cards={inspect.hand} readOnly />
        )}
      </div>
    );
  }
  return (
    <div className={`hand ${fanLayout(vm.hand.length).fanned ? 'hand--fanned' : ''}`} role="group" aria-label="Hand">
      {vm.hand.length === 0 ? <div className="hand__empty">{vm.active ? 'No cards in hand.' : 'Waiting…'}</div> : null}
      <CardRow cards={vm.hand} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Squad tabs: planning view of every ally's hand                     */
/* ------------------------------------------------------------------ */

export function SquadTabs({ vm, inspectId }: { vm: ViewModel; inspectId?: string | undefined }) {
  const inspect = useGame((s) => s.inspect);
  const combat = useGame((s) => s.combat);
  const allies = vm.units.filter((u) => u.side === 'ally' && !u.construct);
  const shown = inspectId ?? vm.active?.unitId;
  return (
    <nav className="squad" aria-label="Squad: inspect hands">
      <Tip title="Planning view" text="Each ally draws the next hand as soon as its turn ends: inspect it here to plan. Click a tab or the ally on the field. [ I ] cycles, [ ESC ] returns." side="top">
        <span className="squad__label">
          SQUAD <span>/</span> HANDS
        </span>
      </Tip>
      {allies.map((u) => {
        const cards = combat.units[u.id]?.deck?.hand.length ?? 0;
        const status = u.active ? 'ACTING' : u.dead ? 'GONE' : u.flatlineTollAt !== undefined ? 'FLAT' : `T${pad2(u.nextAt)}`;
        return (
          <button
            key={u.id}
            type="button"
            className={`squad__tab ${shown === u.id ? 'squad__tab--on' : ''} ${u.active ? 'squad__tab--acting' : ''}`}
            aria-pressed={shown === u.id}
            onClick={() => inspect(u.active ? undefined : u.id)}
          >
            {u.shortName.toUpperCase()}{vm.mates[u.id] ? <b className="squad__lit" title="Cards ready to combo">{vm.mates[u.id]!.length}</b> : null} <small>{cards} CARDS · {status}</small>
          </button>
        );
      })}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Active unit panel                                                  */
/* ------------------------------------------------------------------ */

function TermRow({ id, icon, label, children }: { id: string; icon: string; label: string; children: ReactNode }) {
  const g = term(id);
  const inner = (
    <span>
      <Icon name={icon} size={16} /> {label}
    </span>
  );
  return (
    <div className="active__row" data-guide={id}>
      {g ? (
        <Tip title={g.name} text={g.text} side="top">
          {inner}
        </Tip>
      ) : (
        inner
      )}
      <b>{children}</b>
    </div>
  );
}

function InspectPanel({ ins }: { ins: InspectVM }) {
  return (
    <aside className="active active--inspect" aria-label={`${ins.name}, planning view`}>
      <div className="active__tag">PLANNING VIEW</div>
      <h2>{ins.name.toUpperCase()}</h2>
      <div className="active__row">
        <span>
          <Icon name="delay" size={16} /> ACTS AT
        </span>
        <b>{ins.flatline ? 'FLATLINE' : `TICK ${pad2(ins.nextAt)}`}</b>
      </div>
      <TermRow id="tempo" icon="tempo" label="NEXT TEMPO">
        {ins.tempoNext}
      </TermRow>
      <TermRow id="stress" icon="stress" label="STRESS">
        {pad2(ins.stress)} / 100
      </TermRow>
      <div className="active__piles">
        DRAW <b>{ins.drawCount}</b> <span>·</span> DISCARD <b>{ins.discard.reduce((a, p) => a + p.count, 0)}</b> <span>·</span> EXHAUSTED{' '}
        <b>{ins.exhaustedCount}</b>
      </div>
    </aside>
  );
}

export function ActivePanel({ vm, inspect }: { vm: ViewModel; inspect?: InspectVM | undefined }) {
  if (inspect) return <InspectPanel ins={inspect} />;
  const a = vm.active;
  if (!a) {
    return (
      <aside className="active active--idle">
        <h2>{vm.waitingOn ? vm.waitingOn.name.toUpperCase() : '—'}</h2>
        <p className="active__note">{vm.waitingOn ? 'Enemy action resolving.' : ''}</p>
        <p className="active__note">Click an ally or a squad tab to plan with their hand.</p>
      </aside>
    );
  }
  const pips = Array.from({ length: a.tempoMax }, (_, i) => {
    const spent = i >= a.tempoLeft;
    const pending = !spent && i >= a.tempoLeft - a.tempoPending;
    return <span key={i} className={`pip ${spent ? 'pip--spent' : ''} ${pending ? 'pip--pending' : ''}`} />;
  });
  return (
    <aside className="active" aria-label="Acting unit">
      <h2>{a.name.toUpperCase()}</h2>
      <TermRow id="tempo" icon="tempo" label="TEMPO">
        {a.tempoLeft} / {a.tempoMax}
      </TermRow>
      <div className="active__pips" aria-hidden>
        {pips}
      </div>
      <TermRow id="stress" icon="stress" label="STRESS">
        {pad2(a.stress)} / 100
      </TermRow>
      {a.numenSlots > 0 ? (
        <TermRow id="program" icon="numen" label="NUMEN">
          {a.numenUsed} / {a.numenSlots}
        </TermRow>
      ) : null}
      {a.conditions.length ? (
        <div className="active__conditions">
          {a.conditions.map((name) => {
            const info = conditionInfo(name);
            return info ? (
              <Tip key={name} title={`${info.name} · ${info.kind}`} text={info.text} side="top">
                <span>{name}</span>
              </Tip>
            ) : (
              <span key={name}>{name}</span>
            );
          })}
        </div>
      ) : null}
      <Tip
        className="active__return-tip"
        title="Return tick"
        text="When this unit acts again: now + 3 + Tempo spent. Each card you add pushes it later."
        side="top"
      >
        <div className="active__return">
          RETURN <span>/</span> TICK {pad2(a.returnTick)}
          {a.returnTickAfter !== undefined ? <b> → {pad2(a.returnTickAfter)}</b> : null}
        </div>
      </Tip>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Confirm panel                                                      */
/* ------------------------------------------------------------------ */

function PileList({ title, entries, note }: { title: string; entries: PileEntry[]; note?: string }) {
  const total = entries.reduce((a, p) => a + p.count, 0);
  return (
    <div className="pile">
      <div className="pile__head">
        {title} <span>/</span> {total}
        {note ? <small> {note}</small> : null}
      </div>
      {entries.length ? (
        <ul>
          {entries.map((p) => (
            <li key={p.name}>
              {p.name}
              {p.count > 1 ? <b> ×{p.count}</b> : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="pile__empty">Empty</div>
      )}
    </div>
  );
}

function InspectConfirm({ vm, ins }: { vm: ViewModel; ins: InspectVM }) {
  const inspect = useGame((s) => s.inspect);
  return (
    <aside className="confirm confirm--inspect" aria-label={`${ins.name} deck`}>
      <PileList title="DRAW PILE" entries={ins.drawPile} note="(order hidden)" />
      <PileList title="DISCARD" entries={ins.discard} />
      <button type="button" className="aes-action confirm__play confirm__back" onClick={() => inspect(undefined)}>
        {vm.active ? `BACK TO ${vm.active.name.toUpperCase()}` : 'CLOSE'} <span>[ ESC ]</span>
      </button>
    </aside>
  );
}

export function ConfirmPanel({ vm, inspect }: { vm: ViewModel; inspect?: InspectVM | undefined }) {
  const confirm = useGame((s) => s.confirm);
  const cancel = useGame((s) => s.cancel);
  const endTurn = useGame((s) => s.endTurn);
  if (inspect) return <InspectConfirm vm={vm} ins={inspect} />;
  const c = vm.confirm;
  return (
    <aside className="confirm" aria-label="Confirm" aria-live="polite">
      {c ? (
        <>
          <div className="confirm__target">
            TARGET <span>/</span> {c.targetName ? c.targetName.toUpperCase() : c.needsTarget ? 'CHOOSE' : 'AUTO'}
          </div>
          <div className="confirm__headline">{c.headline.toUpperCase()}</div>
          <ul className="confirm__lines">
            {c.lines.slice(0, 5).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          <button type="button" className="aes-action confirm__play" disabled={!c.canPlay} onClick={confirm}>
            PLAY {c.cardName.toUpperCase()} <span>///</span>
          </button>
          <div className="confirm__keys">
            <button type="button" className="link" onClick={cancel}>
              CANCEL [ ESC ]
            </button>
            {c.returnTick !== undefined ? <span>THEN RETURN AT {pad2(c.returnTick)}</span> : null}
          </div>
        </>
      ) : vm.active ? (
        <>
          <div className="confirm__target">
            NO CARD <span>/</span> SELECTED
          </div>
          <div className="confirm__headline confirm__headline--muted">YOUR MOVE</div>
          <ul className="confirm__lines">
            <li>Pick a card (1–{Math.max(1, vm.hand.length)}), then a target.</li>
            <li>Passing now returns you at tick {pad2(vm.active.returnTick)}.</li>
          </ul>
          <button type="button" className="aes-action confirm__play confirm__end" onClick={endTurn}>
            END TURN <span>[ SPACE ]</span>
          </button>
        </>
      ) : (
        <div className="confirm__headline confirm__headline--muted">{vm.result ? 'COMBAT OVER' : 'ENEMY TURN'}</div>
      )}
      {c && !c.reaction ? (
        <button type="button" className="link confirm__endlink" onClick={endTurn}>
          END TURN [ SPACE ]
        </button>
      ) : null}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Reaction window                                                    */
/* ------------------------------------------------------------------ */

export function ReactionBar({ vm, onContinue }: { vm: ViewModel; onContinue: () => void }) {
  const select = useGame((s) => s.selectCard);
  if (!vm.reactions.length) return null;
  return (
    <div className="reactions" role="region" aria-label="Reaction window">
      <span className="reactions__title">
        <Icon name="toll" size={16} /> REACTION WINDOW
      </span>
      {vm.reactions.map((r) => (
        <button key={r.cardId} type="button" className="reactions__btn" onClick={() => select(r.cardId, r.unitId)}>
          {r.cardName.toUpperCase()} · {r.unitName.toUpperCase()} → {r.targetNames.join(', ').toUpperCase()}
          <small> costs {r.cost} from next turn (min 2 left)</small>
        </button>
      ))}
      {!vm.active ? (
        <button type="button" className="link" onClick={onContinue}>
          LET THE TOLL RUN [ ENTER ]
        </button>
      ) : null}
    </div>
  );
}
