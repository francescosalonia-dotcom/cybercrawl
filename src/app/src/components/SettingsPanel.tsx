import { useEffect, useRef } from 'react';
import { playUi } from '../audio/play';
import { useSettings, type SettingsData } from '../game/settings';

function Slider({ label, name, value, hint }: { label: string; name: 'master' | 'sfx' | 'music' | 'ambience' | 'shake'; value: number; hint?: string }) {
  const set = useSettings((s) => s.set);
  return (
    <label className="settings__row">
      <span>
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        onChange={(e) => {
          set({ [name]: Number(e.target.value) / 100 } as Partial<SettingsData>);
          if (name === 'master' || name === 'sfx') playUi('target');
        }}
      />
      <output>{Math.round(value * 100)}</output>
    </label>
  );
}

function Toggle({ label, name, checked, hint }: { label: string; name: 'muted' | 'flashes' | 'reducedMotion'; checked: boolean; hint?: string }) {
  const set = useSettings((s) => s.set);
  return (
    <label className="settings__row">
      <span>
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => set({ [name]: e.target.checked } as Partial<SettingsData>)} />
    </label>
  );
}

/** Sound and motion, one panel for every screen. The O key opens and closes it. */
export function SettingsPanel() {
  const s = useSettings();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { open, setOpen } = useSettings.getState();
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName) && !open;
      if (!typing && (e.key === 'o' || e.key === 'O') && !e.ctrlKey && !e.metaKey && !e.altKey) setOpen(!open);
      else if (open && e.key === 'Escape') setOpen(false);
      else return;
      // The screen below must not read the same key.
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  useEffect(() => {
    if (s.open) close.current?.focus();
  }, [s.open]);
  if (!s.open) return null;
  return (
    <div className="settings" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="settings__box">
        <h2 id="settings-title">SETTINGS</h2>
        <Toggle label="Mute" name="muted" checked={s.muted} />
        <Slider label="Volume" name="master" value={s.master} />
        <Slider label="Effects" name="sfx" value={s.sfx} />
        <Slider label="Music" name="music" value={s.music} />
        <Slider label="Places" name="ambience" value={s.ambience} hint="Rain, machines, crowds." />
        <Slider label="Screen shake" name="shake" value={s.shake} />
        <Toggle label="Hit flashes" name="flashes" checked={s.flashes} />
        <Toggle label="Reduced motion" name="reducedMotion" checked={s.reducedMotion} hint="No shake, lunges, sparks or rain. Numbers and sound stay." />
        <button ref={close} type="button" className="aes-action" onClick={() => s.setOpen(false)}>
          DONE
        </button>
      </div>
    </div>
  );
}

/** Door to the panel on every screen but the fight, which has it in its own menu. */
export function SettingsButton() {
  const setOpen = useSettings((s) => s.setOpen);
  return (
    <button type="button" className="settings-door" aria-label="Settings" title="Settings [ O ]" onClick={() => setOpen(true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
        <path d="M4 7h9M18 7h2M4 17h2M11 17h9M13 4v6h5V4zM6 14v6h5v-6z" />
      </svg>
    </button>
  );
}
