/**
 * First-run tutorial (DECISIONS C75): which lesson is open and which ones were already given.
 * Presentation only: it never touches the game state. Progress lives in localStorage beside the save.
 */
import { tutorial, type TutorialLesson } from '@aes/content';
import type { GameEvent } from '@aes/engine';
import { create } from 'zustand';
import { lessonFits, nextLesson, type SceneContext } from './guide';

const KEY = 'aes.tutorial';

interface Progress {
  seen: string[];
  off: boolean;
}

function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Progress>;
    return { seen: Array.isArray(p.seen) ? p.seen : [], off: p.off === true };
  } catch {
    return { seen: [], off: false };
  }
}

function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode: progress lasts for this visit only */
  }
}

interface GuideStore extends Progress {
  lesson?: TutorialLesson;
  step: number;
  /** Replayed lessons only talk: steps that wait for the player are left out. */
  replaying: boolean;
  /** Domain events fired on the current screen (lessons with `on`). */
  heard: string[];
  scene?: string;
  /** Interlude place on screen (local to InterludeScreen). */
  place?: string;
  /** Steps skipped because their target was not on screen (read by the smoke test). */
  missed: string[];
  /** The screen changed: open the next lesson that fits, or close one that no longer does. */
  look(ctx: SceneContext | undefined): void;
  hear(events: readonly GameEvent[]): void;
  next(missing?: boolean): void;
  close(): void;
  turnOff(): void;
  replay(ctx: SceneContext): void;
  setPlace(place?: string): void;
  /** A new house starts from the first lesson. */
  reset(): void;
}

export const useGuide = create<GuideStore>((set, get) => ({
  ...load(),
  step: 0,
  replaying: false,
  heard: [],
  missed: [],

  look(ctx) {
    const st = get();
    if (st.scene !== ctx?.scene) set({ scene: ctx?.scene, heard: st.scene === undefined ? st.heard : [] });
    if (st.lesson) {
      if (!ctx || (!st.replaying && !lessonFits(st.lesson, ctx))) st.close();
      return;
    }
    if (!ctx || st.off) return;
    const lesson = nextLesson(tutorial, ctx, new Set(st.seen), new Set(get().heard));
    if (lesson) set({ lesson, step: 0, replaying: false });
  },

  hear(events) {
    const { lesson, step, heard } = get();
    const types = events.map((e) => e.type);
    set({ heard: [...new Set([...heard, ...types])] });
    const until = lesson?.steps[step]?.until;
    if (until && types.includes(until)) get().next();
  },

  next(missing) {
    const { lesson, step, replaying, missed } = get();
    if (!lesson) return;
    if (missing) set({ missed: [...missed, `${lesson.id}#${step}`] });
    let n = step + 1;
    while (replaying && lesson.steps[n]?.until) n += 1;
    if (n >= lesson.steps.length) return get().close();
    set({ step: n });
    // All said: a reload while the player makes the last move does not start the lesson over.
    if (n === lesson.steps.length - 1 && lesson.steps[n]!.until) save({ seen: [...new Set([...get().seen, lesson.id])], off: get().off });
  },

  close() {
    const { lesson, seen, off } = get();
    if (!lesson) return;
    const now = seen.includes(lesson.id) ? seen : [...seen, lesson.id];
    save({ seen: now, off });
    set({ lesson: undefined, step: 0, replaying: false, seen: now });
  },

  turnOff() {
    get().close();
    save({ seen: get().seen, off: true });
    set({ off: true });
  },

  replay(ctx) {
    const { seen, heard } = get();
    save({ seen, off: false });
    // Lessons were off and one is due here: that one comes first.
    if (nextLesson(tutorial, ctx, new Set(seen), new Set(heard))) return set({ off: false });
    // The latest lesson given on this kind of screen; with none yet, lessons simply start again.
    const id = [...seen].reverse().find((s) => {
      const l = tutorial.find((x) => x.id === s);
      return l?.scene === ctx.scene && !!l.campaign === !!ctx.campaign && (!l.place || l.place === ctx.place);
    });
    const lesson = tutorial.find((l) => l.id === id);
    set({ off: false, ...(lesson ? { lesson, step: Math.max(0, lesson.steps.findIndex((s) => !s.until)), replaying: true } : {}) });
  },

  setPlace(place) {
    set({ place });
  },

  reset() {
    save({ seen: [], off: false });
    set({ seen: [], off: false, lesson: undefined, step: 0, heard: [], missed: [] });
  },
}));

// Test hook (Playwright smoke), like window.__aes.
if (typeof window !== 'undefined') (window as unknown as { __guide: typeof useGuide }).__guide = useGuide;
