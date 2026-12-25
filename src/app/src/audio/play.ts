/**
 * The sound engine: native Web Audio, one bus. It starts at the first click or key (browsers ask for
 * that) and every failure ends in silence, never in an error: the game is complete without sound.
 */
import list from '../../../../public/assets/audio/audio.json';
import type { Cue } from '../fx/cues';
import { figureAt } from '../fx/bus';
import { useSettings, type SettingsData } from '../game/settings';
import { voicesFor, type UiSound, type Voice } from './sounds';

const urls = import.meta.glob('../../../../public/assets/audio/*.ogg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const byFile = new Map(Object.entries(urls).map(([p, u]) => [p.slice(p.lastIndexOf('/') + 1), u]));
const files = new Map(list.sounds.map((s) => [s.key, s.files]));

/** More than this at once is mud: the oldest voice makes room. */
const MAX_VOICES = 24;
/** The same sound twice within this time is one louder sound to the ear: play it once. */
const THROTTLE_S = 0.045;

interface Rig {
  ctx: AudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
  ambience: GainNode;
  /** Score and place behind a wall: closed when the fight stops breathing (E3). */
  veil: BiquadFilterNode;
  dip: GainNode;
}

type Loops = (ctx: AudioContext, bus: AudioNode) => void;
/** Score and ambience register here instead of being imported: they read the stores, and the stores import this file. */
const waiting = new Map<'music' | 'ambience', Loops>();
export const onSoundReady = (bus: 'music' | 'ambience', f: Loops): void => void waiting.set(bus, f);

let rig: Rig | undefined;
let dead = false;
const buffers = new Map<string, AudioBuffer>();
const lastVariant = new Map<string, number>();
const lastTime = new Map<string, number>();
const voices: Array<{ src: AudioBufferSourceNode; out: GainNode }> = [];

/** A slider moves loudness, so the gain follows its square. */
const level = (v: number) => v * v;

function applyLevels(s: SettingsData) {
  if (!rig) return;
  const t = rig.ctx.currentTime;
  rig.master.gain.setTargetAtTime(s.muted ? 0 : level(s.master), t, 0.02);
  rig.sfx.gain.setTargetAtTime(level(s.sfx), t, 0.02);
  rig.music.gain.setTargetAtTime(level(s.music), t, 0.05);
  rig.ambience.gain.setTargetAtTime(level(s.ambience), t, 0.05);
}

async function load(ctx: AudioContext) {
  // UI first: it answers the very next click.
  const order = [...byFile.entries()].sort(([a], [b]) => Number(b.startsWith('ui-')) - Number(a.startsWith('ui-')));
  const next = async (): Promise<void> => {
    const job = order.shift();
    if (!job) return;
    try {
      const res = await fetch(job[1]);
      buffers.set(job[0], await ctx.decodeAudioData(await res.arrayBuffer()));
    } catch {
      // This sound stays silent.
    }
    return next();
  };
  await Promise.all(Array.from({ length: 6 }, next));
}

function wake() {
  if (dead) return;
  try {
    if (!rig) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      const master = ctx.createGain();
      const sfx = ctx.createGain();
      const glue = ctx.createDynamicsCompressor();
      glue.threshold.value = -14;
      glue.ratio.value = 4;
      glue.attack.value = 0.004;
      glue.release.value = 0.16;
      sfx.connect(glue).connect(master).connect(ctx.destination);
      const music = ctx.createGain();
      const ambience = ctx.createGain();
      const veil = ctx.createBiquadFilter();
      veil.type = 'lowpass';
      veil.frequency.value = OPEN_HZ;
      const dip = ctx.createGain();
      ambience.connect(veil);
      music.connect(veil).connect(dip).connect(master);
      rig = { ctx, master, sfx, music, ambience, veil, dip };
      const s = useSettings.getState();
      master.gain.value = s.muted ? 0 : level(s.master);
      sfx.gain.value = level(s.sfx);
      music.gain.value = level(s.music);
      ambience.gain.value = level(s.ambience);
      useSettings.subscribe(applyLevels);
      // The effects first, then the loops.
      void load(ctx).then(() => {
        for (const [bus, f] of waiting) attempt(() => f(ctx, bus === 'music' ? music : ambience));
      });
    }
    if (rig.ctx.state !== 'running') void rig.ctx.resume().catch(() => undefined);
  } catch {
    dead = true;
  }
}

/** A different take each time, never the same one twice in a row. */
function pick(key: string): AudioBuffer | undefined {
  const takes = files.get(key);
  if (!takes?.length) return undefined;
  const prev = lastVariant.get(key);
  let i = Math.floor(Math.random() * takes.length);
  if (i === prev) i = (i + 1) % takes.length;
  lastVariant.set(key, i);
  return buffers.get(takes[i]!);
}

function sound(v: Voice, pan: number) {
  const s = useSettings.getState();
  if (!rig || rig.ctx.state !== 'running' || s.muted || !s.master || !s.sfx) return;
  const { ctx, sfx } = rig;
  const now = ctx.currentTime;
  if (now - (lastTime.get(v.key) ?? -1) < THROTTLE_S) return;
  const buffer = pick(v.key);
  if (!buffer) return;
  lastTime.set(v.key, now);
  if (voices.length >= MAX_VOICES) {
    const old = voices.shift()!;
    old.out.gain.setTargetAtTime(0, now, 0.01);
    old.src.stop(now + 0.05);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = (v.rate ?? 1) * (0.97 + Math.random() * 0.06);
  const out = ctx.createGain();
  out.gain.value = v.gain;
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  src.connect(out).connect(side).connect(sfx);
  const voice = { src, out };
  voices.push(voice);
  src.onended = () => {
    const i = voices.indexOf(voice);
    if (i >= 0) voices.splice(i, 1);
    side.disconnect();
  };
  src.start(now + (v.delay ?? 0));
}

const attempt = (f: () => void) => {
  try {
    f();
  } catch {
    // Silence is better than a broken fight.
  }
};

const OPEN_HZ = 20000;
/** What score and place do at each moment: how low it goes, how muffled, how long before it comes back. */
const HUSH: Partial<Record<Cue['kind'], { gain: number; hz: number; hold: number; back: number }>> = {
  flatline: { gain: 0.3, hz: 320, hold: 0.7, back: 0.9 },
  death: { gain: 0.08, hz: 200, hold: 1.3, back: 1.4 },
  stabilize: { gain: 0.35, hz: 500, hold: 0.32, back: 0.12 },
  entrance: { gain: 0.3, hz: 600, hold: 1, back: 0.6 },
  phase: { gain: 0.2, hz: 360, hold: 0.9, back: 0.3 },
  furor: { gain: 0.45, hz: 900, hold: 0.7, back: 0.5 },
  interrupt: { gain: 0.4, hz: 1200, hold: 0.12, back: 0.2 },
};
function hush(cue: Cue) {
  const h = HUSH[cue.kind];
  if (!rig || !h) return;
  const t = rig.ctx.currentTime;
  for (const [p, low, open] of [[rig.dip.gain, h.gain, 1], [rig.veil.frequency, h.hz, OPEN_HZ]] as const) {
    p.cancelScheduledValues(t);
    p.setTargetAtTime(low, t, 0.02);
    p.setTargetAtTime(open, t + h.hold, h.back / 2);
  }
}

export function playCue(cue: Cue): void {
  attempt(() => {
    hush(cue);
    const at = cue.unitId ? figureAt(cue.unitId) : undefined;
    // The stage is 1920 wide; never hard left or right.
    const pan = at === undefined ? 0 : Math.max(-0.6, Math.min(0.6, ((at - 960) / 960) * 0.7));
    for (const v of voicesFor(cue)) sound(v, pan);
  });
}

let lastUi = 0;
export function playUi(k: UiSound): void {
  lastUi = performance.now();
  attempt(() => sound({ key: `ui.${k}`, gain: 1 }, 0));
}

if (typeof document !== 'undefined') {
  for (const type of ['pointerdown', 'keydown'] as const) document.addEventListener(type, wake, { capture: true, passive: true });
  // Any button without a sound of its own gets a plain press.
  document.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element) || !e.target.closest('button:not(:disabled)')) return;
      const t = performance.now();
      setTimeout(() => lastUi < t && playUi('press'), 0);
    },
    { capture: true },
  );
  document.addEventListener('visibilitychange', () => {
    if (!rig) return;
    if (document.hidden) void rig.ctx.suspend().catch(() => undefined);
    else void rig.ctx.resume().catch(() => undefined);
  });
  // Test hook (Playwright): what is loaded and playing.
  (window as unknown as { __aesAudio: () => object }).__aesAudio = () => ({ state: rig?.ctx.state ?? 'off', loaded: buffers.size, files: byFile.size, voices: voices.length, played: [...lastTime.keys()] });
}
