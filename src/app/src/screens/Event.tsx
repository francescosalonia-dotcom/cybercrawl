import { useMemo } from 'react';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { buildEvent, type ArrowVM, type EventChoiceVM } from '../game/present-event';

function Arrow({ a }: { a: ArrowVM }) {
  const mark = a.dir === 'up' ? '▲' : '▼';
  return (
    <li className={`ev__arrow ${a.good ? 'ev__arrow--good' : 'ev__arrow--bad'}`} aria-label={`${a.label} ${a.dir}${a.size > 1 ? `, ${a.size === 2 ? 'a fair amount' : 'a lot'}` : ', a little'}`}>
      <span className="ev__marks" aria-hidden="true">
        {mark.repeat(a.size)}
      </span>
      <span>{a.label}</span>
    </li>
  );
}

function Choice({ c, onPick }: { c: EventChoiceVM; onPick: () => void }) {
  return (
    <div className={`ev__choice ev__choice--${c.side}`}>
      <button type="button" className="aes-action" onClick={onPick}>
        {c.label.replace(/\.$/, '').toUpperCase()}
      </button>
      <ul className="ev__arrows" aria-label={`If you ${c.label.replace(/\.$/, '').toLowerCase()}`}>
        {c.arrows.map((a) => (
          <Arrow key={a.label} a={a} />
        ))}
        {c.hidden ? <li className="ev__hidden">Someone will remember.</li> : null}
      </ul>
    </div>
  );
}

export function EventScreen() {
  const game = useMeta((s) => s.game)!;
  const act = useMeta((s) => s.act);
  const vm = useMemo(() => buildEvent(catalog, game), [game]);
  if (!vm) return null;
  const portrait = artUrl(vm.portraitKey);
  const initials = vm.speakerName
    .split(' ')
    .map((w) => w[0])
    .join('');
  return (
    <main className="ev">
      <header className="ev__gauges" aria-label="House">
        <span className="domus__kicker">{vm.domus ? `AT HOME${vm.domus.more ? ` · ${vm.domus.more} MORE` : ''}` : 'HOUSE'}</span>
        {vm.gauges.map((gg) => (
          <div key={gg.key} className="ev__gauge">
            <span>{gg.label.toUpperCase()}</span>
            <b>{gg.value}</b>
          </div>
        ))}
      </header>
      <section className="ev__card" aria-label={`${vm.speakerName} speaks`}>
        <div className="ev__portrait">{portrait ? <img src={portrait} alt="" /> : <span aria-hidden="true">{initials}</span>}</div>
        <div className="ev__body">
          <span className="domus__kicker">{vm.speakerRole?.toUpperCase() ?? 'STREET'}</span>
          <h1>{vm.speakerName}</h1>
          <blockquote>“{vm.text}”</blockquote>
        </div>
      </section>
      <div className="ev__choices">
        {vm.choices.map((c) => (
          <Choice key={c.side} c={c} onPick={() => void act(vm.domus ? { type: 'chooseDomusEvent', side: c.side } : { type: 'chooseEvent', side: c.side })} />
        ))}
      </div>
    </main>
  );
}
