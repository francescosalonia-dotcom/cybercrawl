import { tutorial } from '@aes/content';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { artUrl } from '../game/assets';
import { catalog } from '../game/engine';
import { sceneOf, spokenText } from '../game/guide';
import { useGuide } from '../game/guide-store';
import { guideSelector } from '../game/guide-targets';
import { useMeta } from '../game/meta-store';
import { useGame } from '../game/store';
import { STAGE_H, STAGE_W } from './Stage';

/** The Lares' face (portrait.lares, REQ-061): beside everything it says. */
function LaresFace({ size }: { size: 'small' | 'large' }) {
  return (
    <span className={`face face--${size}`} data-art-key="portrait.lares" aria-hidden="true">
      <img src={artUrl('portrait.lares')} alt="" draggable={false} />
    </span>
  );
}

/** The house voice: one short line, dismissed by a click or after a few seconds. */
export function LaresBar() {
  const line = useMeta((s) => s.lares);
  const dismiss = useMeta((s) => s.dismissLares);
  const lesson = useGuide((s) => !!s.lesson);
  useEffect(() => {
    if (!line || lesson) return;
    const t = setTimeout(dismiss, 9000);
    return () => clearTimeout(t);
  }, [line, lesson, dismiss]);
  if (!line || lesson) return null;
  return (
    <button type="button" className="lares" onClick={dismiss} aria-live="polite" title="Click to dismiss">
      <LaresFace size="small" />
      <span className="lares__say">
        <span className="lares__who">LARES</span>
        <span className="lares__text">{line.text}</span>
      </span>
    </button>
  );
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PAD = 10;
const GAP = 22;
const EDGE = 20;
/** How long a target may take to appear before its step is skipped. */
const PATIENCE_MS = 700;

/** Union of every visible match, in stage coordinates (the stage is CSS-scaled). */
function measure(stage: Element, selector: string): Rect | undefined {
  const s = stage.getBoundingClientRect();
  const k = s.width / STAGE_W || 1;
  let box: { l: number; t: number; r: number; b: number } | undefined;
  for (const el of stage.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    box = box
      ? { l: Math.min(box.l, r.left), t: Math.min(box.t, r.top), r: Math.max(box.r, r.right), b: Math.max(box.b, r.bottom) }
      : { l: r.left, t: r.top, r: r.right, b: r.bottom };
  }
  if (!box) return undefined;
  const x = Math.max(4, (box.l - s.left) / k - PAD);
  const y = Math.max(4, (box.t - s.top) / k - PAD);
  return { x, y, w: Math.min(STAGE_W - 4, (box.r - s.left) / k + PAD) - x, h: Math.min(STAGE_H - 4, (box.b - s.top) / k + PAD) - y };
}

/** Panel corner: below, above, right or left of the light, wherever it fits; else over the light's far corner. */
export function placePanel(r: Rect | undefined, w: number, h: number): { x: number; y: number } {
  if (!r) return { x: (STAGE_W - w) / 2, y: (STAGE_H - h) / 2 };
  const cx = Math.min(Math.max(EDGE, r.x + r.w / 2 - w / 2), STAGE_W - w - EDGE);
  const cy = Math.min(Math.max(EDGE, r.y + r.h / 2 - h / 2), STAGE_H - h - EDGE);
  if (r.y + r.h + GAP + h <= STAGE_H - EDGE) return { x: cx, y: r.y + r.h + GAP };
  if (r.y - GAP - h >= EDGE) return { x: cx, y: r.y - GAP - h };
  if (r.x + r.w + GAP + w <= STAGE_W - EDGE) return { x: r.x + r.w + GAP, y: cy };
  if (r.x - GAP - w >= EDGE) return { x: r.x - GAP - w, y: cy };
  return { x: STAGE_W - w - EDGE, y: STAGE_H - h - EDGE };
}

const sameRect = (a: Rect | undefined, b: Rect | undefined) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);

/** First-run tutorial (DECISIONS C75): the Lares lights one component at a time and explains it. */
export function Coach() {
  const game = useMeta((s) => s.game);
  const finale = useMeta((s) => s.finale);
  const hush = useMeta((s) => s.hushLares);
  const mode = useGame((s) => s.mode);
  const combat = useGame((s) => s.combat);
  const place = useGuide((s) => s.place);
  const lesson = useGuide((s) => s.lesson);
  const step = useGuide((s) => s.step);
  const replaying = useGuide((s) => s.replaying);
  const off = useGuide((s) => s.off);
  const seen = useGuide((s) => s.seen);
  const heard = useGuide((s) => s.heard);
  const { look, next, close, turnOff, replay } = useGuide.getState();
  const ctx = useMemo(() => (mode === 'sandbox' && game?.run?.phase.kind === 'combat' ? undefined : sceneOf({ game, combat, finale, place, cards: catalog.cards })), [game, combat, finale, place, mode]);

  useEffect(() => look(ctx), [ctx, lesson, seen, heard, off, look]);
  useEffect(() => {
    if (lesson) hush();
  }, [lesson, hush]);

  const cur = lesson?.steps[step];
  const panel = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<Rect | undefined>();
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(230);

  // Follow the target while the step lasts: screens animate, cards move, panels fold.
  useLayoutEffect(() => {
    setReady(!cur?.target);
    setRect(undefined);
    if (!cur) return;
    const since = performance.now();
    const tick = () => {
      const stage = panel.current?.closest('.stage');
      if (!stage) return;
      if (cur.until?.startsWith('see:') && stage.querySelector(guideSelector(cur.until.slice(4)) ?? ':not(*)')) return next();
      if (!cur.target) return;
      const r = measure(stage, guideSelector(cur.target) ?? ':not(*)');
      if (r) {
        setRect((old) => (sameRect(old, r) ? old : r));
        setReady(true);
      } else if (performance.now() - since > PATIENCE_MS) next(true);
    };
    tick();
    const t = setInterval(tick, 100);
    return () => clearInterval(t);
  }, [cur, next]);

  useLayoutEffect(() => {
    if (panel.current) setHeight(panel.current.offsetHeight);
  }, [cur, ready]);

  // While the Lares talks, the keyboard is hers: Enter or Space goes on, Escape ends the lesson.
  const talking = !!cur && !cur.until;
  useEffect(() => {
    if (!talking) return;
    const back = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopImmediatePropagation();
      const buttons = [...(panel.current?.querySelectorAll('button') ?? [])];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      if (e.key === 'Tab') buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      else if (e.key === 'Escape') close();
      else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) (at >= 0 ? buttons[at] : buttons[buttons.length - 1])?.click();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [talking, close]);
  useEffect(() => {
    if (talking && ready) panel.current?.querySelector<HTMLButtonElement>('.coach__next')?.focus({ preventScroll: true });
  }, [talking, ready, cur]);

  if (!ctx) return null;
  if (!lesson || !cur) {
    const again = (off && !ctx.campaign) || seen.some((id) => tutorial.some((l) => l.id === id && l.scene === ctx.scene && !!l.campaign === !!ctx.campaign));
    return again ? (
      <button type="button" className="coach__tab" onClick={() => replay(ctx)} title="The Lares explains this screen again">
        ASK THE LARES
      </button>
    ) : null;
  }
  const w = 660;
  const pos = cur.at ? { x: cur.at[0], y: cur.at[1] } : placePanel(rect, w, height);
  const last = step === lesson.steps.length - 1;
  return (
    <div className={`coach ${talking ? 'coach--talking' : 'coach--waiting'}`} data-lesson={lesson.id} data-step={step}>
      {rect ? <div className="coach__light" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} /> : <div className="coach__dark" />}
      <div
        ref={panel}
        className="coach__panel"
        role="dialog"
        aria-label="The Lares explains"
        style={{ left: pos.x, top: pos.y, width: w, visibility: ready ? 'visible' : 'hidden' }}
      >
        <LaresFace size="large" />
        <div className="coach__body">
          <span className="lares__who">
            THE LARES <i>{lesson.steps.length > 1 ? `${step + 1} / ${lesson.steps.length}` : ''}</i>
          </span>
          <p aria-live="polite">{spokenText(cur.text, ctx.names)}</p>
          <div className="coach__actions">
            <button type="button" className="link" onClick={turnOff}>
              NO MORE LESSONS
            </button>
            {last && talking ? null : (
              <button type="button" className="link" onClick={close}>
                SKIP THIS ONE
              </button>
            )}
            {talking ? (
              <button type="button" className="aes-action coach__next" onClick={() => next()}>
                {last ? (replaying ? 'CLOSE' : 'GOT IT') : 'NEXT'}
              </button>
            ) : (
              <span className="coach__your">YOUR MOVE</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
