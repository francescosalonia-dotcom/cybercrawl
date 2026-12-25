import { useEffect, type CSSProperties } from 'react';
import { artMeta, poseMeta, type ArtMeta } from '../game/assets';
import { canvasHeight, figureHeight } from '../game/stature';
import { pad2, type UnitVM, type ViewModel } from '../game/present';
import { useSettings } from '../game/settings';
import { useGame, type FxItem, type Lag } from '../game/store';
import { FxCanvas } from '../fx/FxCanvas';
import { placeFigures } from '../fx/bus';
import type { Anchor } from '../fx/marks';
import { Backdrop } from './Backdrop';
import { WeatherCanvas } from '../fx/WeatherCanvas';
import { conditionInfo, term } from '../game/keywords';
import { Icon } from './icons';
import { Tip } from './Tip';

/**
 * Screen placement is presentation-only: engine slots stay logical (A1 G2 M3),
 * the screen shows Medicus, Augur, Gladiator from the left (reference layout).
 */
const ALLY_X: Record<string, number> = { medicus: 150, augur: 420, gladiator: 720 };
const ENEMY_X: Record<number, number[]> = {
  1: [1450],
  2: [1230, 1600],
  3: [1120, 1410, 1700],
  4: [1020, 1270, 1520, 1770],
};

/** Constructs (L19) stand between the crew and the enemy line, which steps back to make room. */
const CONSTRUCT_X = [932, 1086];
const ENEMY_LINE_END = 1700;
const ENEMY_LINE_START_WITH_CONSTRUCTS = 1240;

function unitX(u: UnitVM, enemyIndex: number, enemyCount: number, allyIndex: number, constructs = 0): number {
  if (u.construct) return CONSTRUCT_X[allyIndex] ?? 932 + allyIndex * 154;
  if (u.side === 'ally') return ALLY_X[u.id] ?? 150 + allyIndex * 280;
  if (constructs > 0) {
    if (enemyCount <= 1) return 1470;
    const step = (ENEMY_LINE_END - ENEMY_LINE_START_WITH_CONSTRUCTS) / (enemyCount - 1);
    return ENEMY_LINE_START_WITH_CONSTRUCTS + enemyIndex * Math.min(step, 270);
  }
  return ENEMY_X[enemyCount]?.[enemyIndex] ?? 1100 + enemyIndex * 200;
}

function ConstructSilhouette({ name }: { name: string }) {
  return (
    <svg className="unit__fallback unit__fallback--construct" viewBox="0 0 200 200" aria-hidden>
      <g fill="#2b3746" stroke="#141e2b" strokeWidth="3">
        <rect x="46" y="70" width="108" height="66" rx="6" />
        <rect x="20" y="58" width="56" height="8" fill="#697c8d" />
        <rect x="124" y="58" width="56" height="8" fill="#697c8d" />
        <circle cx="100" cy="103" r="14" fill="#d5eb19" />
        <path d="M70 136 l-14 44 M130 136 l14 44 M100 136 v44" fill="none" strokeWidth="6" stroke="#2b3746" />
      </g>
      <text x="100" y="196" textAnchor="middle" className="unit__fallback-label">
        {name.toUpperCase()} · ART PENDING
      </text>
    </svg>
  );
}

function Silhouette({ name, side }: { name: string; side: 'ally' | 'enemy' }) {
  return (
    <svg className="unit__fallback" viewBox="0 0 200 320" aria-hidden>
      <g transform={side === 'enemy' ? 'translate(200 0) scale(-1 1)' : undefined} fill="#2b3746" stroke="#141e2b" strokeWidth="3">
        <circle cx="96" cy="48" r="26" />
        <path d="M58 82 h76 l14 104 h-22 l-6 -60 l-6 74 l10 116 h-26 l-16 -98 l-16 98 h-26 l10 -116 l-6 -74 l-6 60 h-22z" />
        <rect x="140" y="110" width="44" height="10" fill="#697c8d" />
        <rect x="70" y="96" width="52" height="6" fill="#d5eb19" />
      </g>
      <text x="100" y="312" textAnchor="middle" className="unit__fallback-label">
        {name.toUpperCase()} · ART PENDING
      </text>
    </svg>
  );
}

/** The Spectacast Drone hovers at head height until its sprite arrives (REQ-009). */
function DroneSilhouette({ name }: { name: string }) {
  return (
    <svg className="unit__fallback unit__fallback--drone" viewBox="0 0 200 130" aria-hidden>
      <g fill="#2b3746" stroke="#141e2b" strokeWidth="3">
        <rect x="6" y="26" width="76" height="8" fill="#697c8d" />
        <rect x="118" y="26" width="76" height="8" fill="#697c8d" />
        <path d="M44 34 L74 58 M156 34 L126 58" fill="none" strokeWidth="7" stroke="#2b3746" />
        <rect x="56" y="44" width="88" height="44" rx="8" />
        <circle cx="84" cy="66" r="13" fill="#d5eb19" />
      </g>
      <text x="100" y="118" textAnchor="middle" className="unit__fallback-label">
        {name.toUpperCase()} · ART PENDING
      </text>
    </svg>
  );
}

/**
 * Runtime sprites carry a normalized ground pivot: place it on the unit's ground
 * point, and mirror the sprite when its facing is not the side's (allies face right).
 */
function pivotStyle(art: ArtMeta, side: 'ally' | 'enemy', artKey: string): CSSProperties {
  if (!art.pivot) return { height: canvasHeight(artKey, art.source, 1) };
  const [px, py] = art.pivot;
  const want = side === 'ally' ? 'right' : 'left';
  const flip = art.facing && art.facing !== want ? ' scaleX(-1)' : '';
  return {
    height: canvasHeight(artKey, art.source, py),
    transform: `translate(${(-px * 100).toFixed(2)}%, ${((1 - py) * 100).toFixed(2)}%)${flip}`,
    transformOrigin: `${(px * 100).toFixed(2)}% ${(py * 100).toFixed(2)}%`,
  };
}

function FxLayer({ items }: { items: FxItem[] }) {
  return (
    <div className="fx">
      {items.map((f, i) => (
        <span key={f.id} className={`fx__pop fx__pop--${f.kind}`} style={{ ['--i' as string]: i }}>
          {f.text}
        </span>
      ))}
    </div>
  );
}

/**
 * The enemy's next move, in the band under its plate: plates line up with the crew's and
 * the moves line up with each other, never over the art (DECISIONS C73, C74).
 */
function IntentBadge({ u }: { u: UnitVM }) {
  const it = u.intent;
  if (!it) return null;
  const changed = it.after;
  const heavy = changed ? changed.heavy : it.heavy;
  return (
    <div className={`intent ${it.heavy ? 'intent--heavy' : ''} ${changed ? 'intent--changed' : ''}`}>
      <div className={`intent__row ${changed?.cancelled ? 'intent__row--struck' : ''}`}>
        <span className="intent__label" title={it.label}>
          {it.label}
        </span>
        <span className="intent__tick" title="Resolves at tick">
          <Icon name="delay" size={14} /> {pad2(it.tick)}
        </span>
      </div>
      <div className={`intent__row intent__row--sub ${changed ? 'intent__row--after' : ''}`}>
        {changed ? (
          <>
            <span className="intent__arrow">▸</span>
            <span className="intent__label" title={changed.label}>
              {changed.label}
            </span>
          </>
        ) : (
          <span className="intent__target">{it.targetName ? `→ ${it.targetName.toUpperCase()}` : ''}</span>
        )}
        {heavy ? (
          <Tip title="Heavy" text={term('heavy')?.text ?? ''}>
            <span className="intent__heavy">
              <Icon name="heavy" size={13} /> HEAVY
            </span>
          </Tip>
        ) : null}
        {changed ? (
          <span className="intent__tick">
            <Icon name="delay" size={14} /> {pad2(changed.tick)}
          </span>
        ) : null}
      </div>
      {it.ahead?.length ? (
        <div className="intent__ahead" title={it.ahead.join(' · ')}>
          then {it.ahead.join(' · ')}
        </div>
      ) : null}
    </div>
  );
}

function withLag(u: UnitVM, lag: Lag): UnitVM {
  const { flatlineTollAt, ...rest } = u;
  return { ...rest, hp: lag.hp, block: lag.block, dead: lag.dead, ...(lag.down && flatlineTollAt !== undefined ? { flatlineTollAt } : {}) };
}

function chipCount(u: UnitVM): number {
  return u.statuses.length + u.conditions.length + (u.block || u.preview?.block ? 1 : 0) + (u.side === 'ally' ? 1 : 0) + (u.preview?.nextAt !== undefined ? 1 : 0);
}

/** Rows of chips the busiest enemy needs: every enemy plate reserves them, so the moves below stay level. */
function enemyChipRows(enemies: UnitVM[]): 1 | 2 | 3 {
  const most = Math.max(0, ...enemies.map(chipCount));
  return most > 4 ? 3 : most > 2 ? 2 : 1;
}

function UnitView({ u: now, x, compact }: { u: UnitVM; x: number; compact: boolean }) {
  // While blows are on their way the plate still reads what it read before they land.
  const lag = useGame((s) => s.lag[now.id]);
  const move = useGame((s) => s.moves[now.id]);
  const cut = useGame((s) => s.cuts[now.id]);
  const focus = useGame((s) => s.moment?.unitId === now.id);
  const furor = useGame((s) => s.combat.units[now.id]?.furor?.turnsLeft);
  // A boss past his turning point stays lit (E6).
  const unbound = useGame((s) => !!s.combat.units[now.id]?.phase || !!s.combat.units[now.id]?.alone);
  const flashed = useGame((s) => s.flash === now.id);
  const u: UnitVM = lag ? withLag(now, lag) : now;
  const setTarget = useGame((s) => s.setTarget);
  const inspect = useGame((s) => s.inspect);
  const choosing = useGame((s) => !!s.selection.cardId);
  const inspected = useGame((s) => s.inspectUnitId === u.id);
  // Off-target allies open the planning view of their hand instead.
  const canInspect = u.side === 'ally' && !u.construct && !u.targetable && !choosing && !u.dead;
  const setHover = useGame((s) => s.setHoverUnit);
  const hovered = useGame((s) => s.hoverUnitId === u.id);
  const fx = useGame((s) => s.fx).filter((f) => f.unitId === u.id);
  const glitch = useGame((s) => s.glitchUnits.includes(u.id));
  const down = u.dead || u.flatlineTollAt !== undefined;
  const flash = useGame((s) => s.poses[u.id]);
  // Delivered poses replace the idle sprite: whoever falls lies down, the actor strikes, the struck one reels.
  const pose = down ? poseMeta(u.art, 'down') : flash ? poseMeta(u.art, flash) : undefined;
  const art = pose ?? artMeta(u.art);
  const hpPct = Math.max(0, Math.min(100, (100 * u.hp) / u.maxHp));
  const hpAfterPct = u.preview?.hp !== undefined ? Math.max(0, (100 * u.preview.hp) / u.maxHp) : undefined;
  const chips = chipCount(u);
  const hovers = !art && u.art === 'unit.drone';
  const cls = [
    'unit',
    `unit--${u.side}`,
    compact ? 'unit--compact' : '',
    u.construct ? 'unit--construct' : '',
    hovers ? 'unit--hovers' : '',
    u.active ? 'unit--active' : '',
    u.targetable ? 'unit--targetable' : '',
    u.elite ? 'unit--elite' : '',
    canInspect ? 'unit--inspectable' : '',
    inspected ? 'unit--inspected' : '',
    u.targeted ? 'unit--targeted' : '',
    u.dimmed ? 'unit--dimmed' : '',
    down ? 'unit--down' : '',
    down && pose ? 'unit--posed' : '',
    u.dead ? 'unit--dead' : '',
    hovered ? 'unit--hover' : '',
    glitch ? 'unit--glitch' : '',
    flashed ? 'unit--flash' : '',
    focus ? 'unit--focus' : '',
    furor && !down ? 'unit--furor' : '',
    unbound && !down ? 'unit--unbound' : '',
  ].join(' ');
  const label = `${u.name}, ${u.hp} of ${u.maxHp} HP${u.block ? `, ${u.block} Block` : ''}${u.targetable ? ', valid target' : canInspect ? ', show hand' : ''}`;
  return (
    <div
      className={cls}
      style={{ left: x, ['--figure-h' as string]: `${figureHeight(u.art ?? '')}px` }}
      data-unit={u.id}
      onMouseEnter={() => setHover(u.id)}
      onMouseLeave={() => setHover(undefined)}
    >
      <button
        type="button"
        className="unit__hit"
        aria-label={label}
        aria-pressed={u.targeted}
        disabled={!u.targetable && !canInspect}
        onClick={() => (u.targetable ? setTarget(u.id) : inspect(u.active ? undefined : u.id))}
      >
        <span className="unit__shadow" />
        {/* Moves are drawn on this wrapper, so they work with any sprite and any pose (Phase 5, E1). */}
        <span
          key={move?.n ?? 0}
          className={`unit__body ${move ? `unit__body--${move.kind}` : ''}`}
          style={{ ['--power' as string]: move?.power ?? 0, ['--dir' as string]: u.side === 'ally' ? 1 : -1, ['--breath' as string]: `${-(x % 7) * 0.4}s` }}
        >
          {art ? (
            <img className={`unit__art ${art.pivot ? 'unit__art--pivot' : ''} ${pose ? 'unit__art--pose' : ''}`} src={art.url} alt="" draggable={false} style={pivotStyle(art, u.side, u.art ?? '')} />
          ) : u.construct ? (
            <ConstructSilhouette name={u.name} />
          ) : hovers ? (
            <DroneSilhouette name={u.name} />
          ) : (
            <Silhouette name={u.name} side={u.side} />
          )}
        </span>
        {u.targetable || u.targeted ? <span className="unit__brackets" /> : null}
      </button>
      <FxLayer items={fx} />
      <div className={`plate ${chips > (u.side === 'enemy' ? 2 : 4) ? 'plate--dense' : ''}`}>
        <div className="plate__top">
          <span className="plate__name" title={u.name}>
            {u.shortName.toUpperCase()}
          </span>
          {u.elite ? <span className="plate__elite">ELITE</span> : null}
          <span className="plate__hp">
            {u.preview?.hp !== undefined ? (
              <>
                <s>{u.hp}</s> <b>{u.preview.down ? (u.side === 'enemy' ? 'DOWN' : 'FLAT') : u.preview.hp}</b>
              </>
            ) : u.dead ? (
              u.side === 'enemy' || u.construct ? 'DOWN' : 'GONE'
            ) : (
              u.hp
            )}{' '}
            <small>HP</small>
          </span>
        </div>
        <div className="plate__bar" aria-hidden>
          <span className="plate__bar-fill" style={{ width: `${hpAfterPct ?? hpPct}%` }} />
          {hpAfterPct !== undefined ? (
            <span className="plate__bar-loss" style={{ left: `${hpAfterPct}%`, width: `${Math.max(0, hpPct - hpAfterPct)}%` }} />
          ) : null}
        </div>
        <div className="plate__chips">
          {u.block || u.preview?.block ? (
            <Tip title="Block" text={term('block')?.text ?? ''}>
              <span className="chip chip--block">
                <Icon name="block" size={13} /> BLK {u.preview?.block ?? u.block}
              </span>
            </Tip>
          ) : null}
          {u.construct ? (
            <Tip title="Construct" text={u.construct.text}>
              <span className="chip chip--construct">
                <Icon name="accelerate" size={13} /> {u.construct.every ? `EVERY ${u.construct.every}` : 'DECOY'}
              </span>
            </Tip>
          ) : u.side === 'ally' ? (
            <Tip title="Stress" text={term('stress')?.text ?? ''}>
              <span className="chip chip--stress">
                <Icon name="stress" size={13} /> STR {pad2(u.preview?.stress ?? u.stress)}
              </span>
            </Tip>
          ) : null}
          {u.statuses.map((st) => (
            <Tip key={st.id} title={st.title} text={st.text ?? term(st.id)?.text ?? ''}>
              <span className={`chip chip--status chip--${st.id}`}>
                <Icon name={st.id} size={13} /> {st.label} {st.value}
              </span>
            </Tip>
          ))}
          {furor && !down ? (
            <Tip title="Furor" text={term('furor')?.text ?? ''}>
              <span className="chip chip--furor">FUROR {furor}</span>
            </Tip>
          ) : null}
          {u.conditions.map((c) => (
            <Tip key={c} title={c} text={conditionInfo(c)?.text ?? ''}>
              <span className="chip chip--condition">{c}</span>
            </Tip>
          ))}
          {u.preview?.nextAt !== undefined ? (
            <span className="chip chip--next">
              <Icon name="accelerate" size={13} /> {pad2(u.nextAt)}→{pad2(u.preview.nextAt)}
            </span>
          ) : null}
        </div>
        {u.flatlineTollAt !== undefined ? (
          <Tip title="Flatline · Toll" text={`${term('flatline')?.text ?? ''} ${term('toll')?.text ?? ''}`}>
            <div className="plate__toll">
              <Icon name="toll" size={14} /> FLATLINE · TOLL AT {pad2(u.flatlineTollAt)}
              {u.preview?.revived ? <b> · STABILIZE</b> : null}
            </div>
          </Tip>
        ) : null}
      </div>
      {u.side === 'enemy' ? <div className="intent-band">
          {u.dead ? null : <IntentBadge u={u} />}
          {cut ? (
            <div key={cut.n} className="intent-cut" aria-hidden>
              <span>{cut.label}</span>
              <span>{cut.label}</span>
            </div>
          ) : null}
        </div> : null}
    </div>
  );
}

export function Battlefield({ vm, background }: { vm: ViewModel; background?: string }) {
  const shake = useGame((s) => s.shake);
  const motion = useSettings((s) => s.reducedMotion);
  const enemies = vm.units.filter((u) => u.side === 'enemy');
  const allies = vm.units.filter((u) => u.side === 'ally' && !u.construct);
  const constructs = vm.units.filter((u) => u.construct);
  const compact = enemies.length > 2;
  const nonce = useGame((s) => s.shakeNonce);
  const moment = useGame((s) => s.moment);
  const caption = useGame((s) => s.caption);
  // Where each figure stands, for the effect layer (stage px, ground line included).
  const anchors: Record<string, Anchor> = {};
  const place = (u: UnitVM, x: number) => {
    anchors[u.id] = { x, h: figureHeight(u.art ?? ''), lift: !artMeta(u.art) && u.art === 'unit.drone' ? 170 : 0, side: u.side };
    return x;
  };
  useEffect(() => placeFigures(anchors));
  return (
    <section className="field" aria-label="Battlefield">
      <div
        className={`field__stage field__stage--chips-${enemyChipRows(enemies)} ${shake > 0 && !motion ? `field__stage--shake-${nonce % 2}` : ''}`}
        style={{ ['--shake' as string]: `${(14 * shake).toFixed(1)}px` }}
      >
        <Backdrop {...(background ? { artKey: background } : {})} />
        {motion || !background ? null : <WeatherCanvas background={background} />}
        {allies.map((u, i) => (
          <UnitView key={u.id} u={u} x={place(u, unitX(u, 0, 0, i))} compact={false} />
        ))}
        {constructs.map((u, i) => (
          <UnitView key={u.id} u={u} x={place(u, unitX(u, 0, 0, i))} compact />
        ))}
        {enemies.map((u, i) => (
          <UnitView key={u.id} u={u} x={place(u, unitX(u, i, enemies.length, 0, constructs.length))} compact={compact || constructs.length > 0} />
        ))}
        {/* Everything but the one it happens to steps back into the dark. */}
        {moment && !motion ? <div key={moment.n} className={`field__hush field__hush--${moment.kind}`} aria-hidden /> : null}
        {motion ? null : <FxCanvas anchors={anchors} />}
        {caption ? (
          <div key={caption.n} className={`boss-call ${caption.title === undefined ? 'boss-call--line' : ''}`} role="status">
            {caption.title ? <b>{caption.title.toUpperCase()}</b> : null}
            <span>{caption.text}</span>
          </div>
        ) : null}
      </div>
      {vm.forecastLabel ? (
        <div className="forecast-tag">
          TURN FORECAST <span>/</span> {vm.forecastLabel.toUpperCase()}
        </div>
      ) : null}
      {vm.waitingOn ? (
        <div className="waiting" role="status">
          <span>{vm.waitingOn.kind === 'toll' ? 'TOLL' : vm.waitingOn.kind === 'vote' ? 'CROWD' : vm.waitingOn.kind === 'order' ? 'ORDER' : vm.waitingOn.kind === 'construct' ? 'CONSTRUCT' : 'ENEMY'}</span> {vm.waitingOn.name.toUpperCase()} · {vm.waitingOn.label}
        </div>
      ) : null}
    </section>
  );
}
