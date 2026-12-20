import type { CSSProperties } from 'react';
import { artMeta, type ArtMeta } from '../game/assets';
import { pad2, type UnitVM, type ViewModel } from '../game/present';
import { useGame, type FxItem } from '../game/store';
import { Backdrop } from './Backdrop';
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
  2: [1230, 1560],
  3: [1120, 1390, 1660],
  4: [1010, 1240, 1470, 1700],
};

function unitX(u: UnitVM, enemyIndex: number, enemyCount: number, allyIndex: number): number {
  if (u.side === 'ally') return ALLY_X[u.id] ?? 150 + allyIndex * 280;
  return ENEMY_X[enemyCount]?.[enemyIndex] ?? 1100 + enemyIndex * 200;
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

/**
 * Runtime sprites carry a normalized ground pivot: place it on the unit's ground
 * point, and mirror the sprite when its facing is not the side's (allies face right).
 */
function pivotStyle(art: ArtMeta, side: 'ally' | 'enemy'): CSSProperties | undefined {
  if (!art.pivot) return undefined;
  const [px, py] = art.pivot;
  const want = side === 'ally' ? 'right' : 'left';
  const flip = art.facing && art.facing !== want ? ' scaleX(-1)' : '';
  return {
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

function IntentBadge({ u }: { u: UnitVM }) {
  const it = u.intent;
  if (!it) return null;
  const changed = it.after;
  return (
    <div className={`intent ${it.heavy ? 'intent--heavy' : ''} ${changed ? 'intent--changed' : ''}`}>
      <div className={`intent__row ${changed?.cancelled ? 'intent__row--struck' : ''}`}>
        <span className="intent__label">{it.label}</span>
        <span className="intent__tick" title="Resolves at tick">
          <Icon name="delay" size={14} /> {pad2(it.tick)}
        </span>
        {it.heavy ? (
          <Tip title="Heavy" text={term('heavy')?.text ?? ''} side="bottom">
            <span className="intent__heavy">
              <Icon name="heavy" size={14} /> HEAVY
            </span>
          </Tip>
        ) : null}
      </div>
      {it.targetName && !changed ? <div className="intent__target">→ {it.targetName.toUpperCase()}</div> : null}
      {it.ahead?.length ? <div className="intent__ahead">then {it.ahead.join(' · ')}</div> : null}
      {changed ? (
        <div className="intent__row intent__row--after">
          <span className="intent__arrow">▸</span>
          <span className="intent__label">{changed.label}</span>
          <span className="intent__tick">
            <Icon name="delay" size={14} /> {pad2(changed.tick)}
          </span>
          {changed.heavy ? <span className="intent__heavy">HEAVY</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function UnitView({ u, x, compact, stagger }: { u: UnitVM; x: number; compact: boolean; stagger?: boolean }) {
  const setTarget = useGame((s) => s.setTarget);
  const inspect = useGame((s) => s.inspect);
  const choosing = useGame((s) => !!s.selection.cardId);
  const inspected = useGame((s) => s.inspectUnitId === u.id);
  // Off-target allies open the planning view of their hand instead.
  const canInspect = u.side === 'ally' && !u.targetable && !choosing && !u.dead;
  const setHover = useGame((s) => s.setHoverUnit);
  const hovered = useGame((s) => s.hoverUnitId === u.id);
  const fx = useGame((s) => s.fx).filter((f) => f.unitId === u.id);
  const glitch = useGame((s) => s.glitchUnits.includes(u.id));
  const art = artMeta(u.art);
  const down = u.dead || u.flatlineTollAt !== undefined;
  const hpPct = Math.max(0, Math.min(100, (100 * u.hp) / u.maxHp));
  const hpAfterPct = u.preview?.hp !== undefined ? Math.max(0, (100 * u.preview.hp) / u.maxHp) : undefined;
  const cls = [
    'unit',
    `unit--${u.side}`,
    compact ? 'unit--compact' : '',
    stagger ? 'unit--stagger' : '',
    u.active ? 'unit--active' : '',
    u.targetable ? 'unit--targetable' : '',
    u.elite ? 'unit--elite' : '',
    canInspect ? 'unit--inspectable' : '',
    inspected ? 'unit--inspected' : '',
    u.targeted ? 'unit--targeted' : '',
    u.dimmed ? 'unit--dimmed' : '',
    down ? 'unit--down' : '',
    u.dead ? 'unit--dead' : '',
    hovered ? 'unit--hover' : '',
    glitch ? 'unit--glitch' : '',
  ].join(' ');
  const label = `${u.name}, ${u.hp} of ${u.maxHp} HP${u.block ? `, ${u.block} Block` : ''}${u.targetable ? ', valid target' : canInspect ? ', show hand' : ''}`;
  return (
    <div
      className={cls}
      style={{ left: x }}
      onMouseEnter={() => setHover(u.id)}
      onMouseLeave={() => setHover(undefined)}
    >
      {u.side === 'enemy' && !u.dead ? <IntentBadge u={u} /> : null}
      <button
        type="button"
        className="unit__hit"
        aria-label={label}
        aria-pressed={u.targeted}
        disabled={!u.targetable && !canInspect}
        onClick={() => (u.targetable ? setTarget(u.id) : inspect(u.active ? undefined : u.id))}
      >
        <span className="unit__shadow" />
        {art ? (
          <img className={`unit__art ${art.pivot ? 'unit__art--pivot' : ''}`} src={art.url} alt="" draggable={false} style={pivotStyle(art, u.side)} />
        ) : (
          <Silhouette name={u.name} side={u.side} />
        )}
        {u.targetable || u.targeted ? <span className="unit__brackets" /> : null}
      </button>
      <FxLayer items={fx} />
      <div className="plate">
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
              u.side === 'enemy' ? 'DOWN' : 'GONE'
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
          {u.side === 'ally' ? (
            <Tip title="Stress" text={term('stress')?.text ?? ''}>
              <span className="chip chip--stress">
                <Icon name="stress" size={13} /> STR {pad2(u.preview?.stress ?? u.stress)}
              </span>
            </Tip>
          ) : null}
          {u.statuses.map((st) => (
            <Tip key={st.id} title={st.title} text={term(st.id)?.text ?? ''}>
              <span className={`chip chip--status chip--${st.id}`}>
                <Icon name={st.id} size={13} /> {st.label} {st.value}
              </span>
            </Tip>
          ))}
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
    </div>
  );
}

export function Battlefield({ vm, background }: { vm: ViewModel; background?: string }) {
  const shake = useGame((s) => s.shake);
  const motion = useGame((s) => s.reducedMotion);
  const enemies = vm.units.filter((u) => u.side === 'enemy');
  const allies = vm.units.filter((u) => u.side === 'ally');
  const compact = enemies.length > 2;
  const nonce = useGame((s) => s.shakeNonce);
  return (
    <section className="field" aria-label="Battlefield">
      <div
        className={`field__stage ${shake > 0 && !motion ? `field__stage--shake-${nonce % 2}` : ''}`}
        style={{ ['--shake' as string]: `${Math.min(14, 2 + shake * 0.6)}px` }}
      >
        <Backdrop {...(background ? { artKey: background } : {})} />
        {allies.map((u, i) => (
          <UnitView key={u.id} u={u} x={unitX(u, 0, 0, i)} compact={false} />
        ))}
        {enemies.map((u, i) => (
          <UnitView key={u.id} u={u} x={unitX(u, i, enemies.length, 0)} compact={compact} stagger={compact && i % 2 === 1} />
        ))}
      </div>
      {vm.forecastLabel ? (
        <div className="forecast-tag">
          TURN FORECAST <span>/</span> {vm.forecastLabel.toUpperCase()}
        </div>
      ) : null}
      {vm.waitingOn ? (
        <div className="waiting" role="status">
          <span>{vm.waitingOn.kind === 'toll' ? 'TOLL' : vm.waitingOn.kind === 'vote' ? 'CROWD' : 'ENEMY'}</span> {vm.waitingOn.name.toUpperCase()} · {vm.waitingOn.label}
        </div>
      ) : null}
    </section>
  );
}
