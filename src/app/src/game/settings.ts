/**
 * Device settings (Phase 5, E0): volumes, shake, flashes, reduced motion. They belong to the device,
 * not to the house, so they live in localStorage and never enter the save file.
 */
import { create } from 'zustand';

export interface SettingsData {
  /** 0–1. */
  master: number;
  sfx: number;
  music: number;
  /** The place: rain, machines, crowd. */
  ambience: number;
  muted: boolean;
  /** 0–1: how far a blow shakes the stage. */
  shake: number;
  flashes: boolean;
  reducedMotion: boolean;
}

interface SettingsStore extends SettingsData {
  open: boolean;
  set(patch: Partial<SettingsData>): void;
  setOpen(open: boolean): void;
}

const KEY = 'aes-alienum.settings';
export const DEFAULT_SETTINGS: SettingsData = { master: 0.8, sfx: 0.9, music: 0.7, ambience: 0.8, muted: false, shake: 1, flashes: true, reducedMotion: false };

const unit = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : or);
const flag = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);

/** Reads what a device stored, whatever its age or shape. */
export function readSettings(raw: string | null | undefined, systemReduced = false): SettingsData {
  const base = { ...DEFAULT_SETTINGS, reducedMotion: systemReduced };
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object') v = parsed as Record<string, unknown>;
  } catch {
    return base;
  }
  return {
    master: unit(v.master, base.master),
    sfx: unit(v.sfx, base.sfx),
    music: unit(v.music, base.music),
    ambience: unit(v.ambience, base.ambience),
    muted: flag(v.muted, base.muted),
    shake: unit(v.shake, base.shake),
    flashes: flag(v.flashes, base.flashes),
    reducedMotion: flag(v.reducedMotion, base.reducedMotion),
  };
}

function stored(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
  } catch {
    return null; // storage blocked (private window, file://): the defaults hold for this session
  }
}

const systemReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?motion=reduced (tests, screenshots) wins for this page only: it is never written down.
const forced = typeof location !== 'undefined' && new URLSearchParams(location.search).get('motion') === 'reduced';
const saved = readSettings(stored(), systemReduced);

export const useSettings = create<SettingsStore>((set, get) => ({
  ...saved,
  reducedMotion: forced || saved.reducedMotion,
  open: false,
  set(patch) {
    set(patch);
    const { master, sfx, music, ambience, muted, shake, flashes, reducedMotion } = get();
    const keep = forced && patch.reducedMotion === undefined ? saved.reducedMotion : reducedMotion;
    try {
      localStorage.setItem(KEY, JSON.stringify({ master, sfx, music, ambience, muted, shake, flashes, reducedMotion: keep }));
    } catch {
      /* not remembered, still applied */
    }
  },
  setOpen(open) {
    set({ open });
  },
}));
