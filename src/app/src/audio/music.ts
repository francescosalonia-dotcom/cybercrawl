/**
 * Plays the score: the stems of a piece start on the same sample and loop for ever, only their
 * levels move. A new piece fades in while the old one fades out, then its memory is given back.
 */
import list from '../../../../public/assets/audio/music/music.json';
import { catalog } from '../game/engine';
import { useMeta } from '../game/meta-store';
import { useGame } from '../game/store';
import { onSoundReady } from './play';
import { lustrumOf, scoreFor, type Layer, type Piece, type Scene, type Score } from './score';

const urls = import.meta.glob('../../../../public/assets/audio/music/*.ogg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (file: string) => Object.entries(urls).find(([p]) => p.endsWith(`/${file}`))?.[1];

const FADE_IN_S = 1.2;
const FADE_OUT_S = 1.6;
/** Layers enter fast enough to mean something and leave slowly. */
const LAYER_UP_S = 0.5;
const LAYER_DOWN_S = 1.8;

interface Playing {
  piece: Piece;
  bus: GainNode;
  layers: Partial<Record<Layer, { src: AudioBufferSourceNode; gain: GainNode; level: number }>>;
}

let ctx: AudioContext | undefined;
let out: AudioNode;
let now: Playing | undefined;
/** The piece on its way: a newer request cancels an older one. */
let wanted: Piece | undefined;
let target: Score | undefined;

const facts = {
  boss: (id: string) => !!catalog.enemies[id]?.boss,
  heavy: (id: string) => !!catalog.intents[id]?.heavy,
};

/** `?encounter=` opens straight on the fight; otherwise the game decides, and the title counts as home. */
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
const sandbox = params.has('encounter') || params.has('sandbox');
export const fighting = () => sandbox || (useMeta.getState().game?.run?.phase.kind === 'combat' && useGame.getState().mode === 'run');
function scene(background: string | undefined): Scene {
  const game = useMeta.getState().game;
  if (sandbox || !game) return { lustrum: lustrumOf(background) };
  const { lustrum, cursus } = game.domus;
  const phase = game.run?.phase;
  return {
    lustrum,
    ...(game.run && phase ? { run: { alert: game.run.alert, failed: phase.kind === 'debrief' && phase.outcome === 'failed' } } : {}),
    ...(cursus.ended ? { over: 'fallen' as const } : cursus.finished ? { over: cursus.finished.won ? ('won' as const) : ('lost' as const) } : {}),
  };
}
function read(): Score {
  const g = useGame.getState();
  return scoreFor(fighting() ? g.combat : undefined, facts, scene(g.background));
}

function level() {
  if (!ctx || !now || !target || now.piece !== target.piece) return;
  for (const [name, l] of Object.entries(now.layers) as Array<[Layer, NonNullable<Playing['layers'][Layer]>]>) {
    const to = target.mix[name];
    if (to === l.level) continue;
    l.gain.gain.setTargetAtTime(to, ctx.currentTime, (to > l.level ? LAYER_UP_S : LAYER_DOWN_S) / 3);
    l.level = to;
  }
}

function stop(p: Playing) {
  if (!ctx) return;
  const t = ctx.currentTime;
  p.bus.gain.cancelScheduledValues(t);
  p.bus.gain.setTargetAtTime(0, t, FADE_OUT_S / 4);
  for (const l of Object.values(p.layers)) l.src.stop(t + FADE_OUT_S);
  setTimeout(() => p.bus.disconnect(), (FADE_OUT_S + 0.2) * 1000);
}

async function change(piece: Piece) {
  if (!ctx || wanted === piece) return;
  wanted = piece;
  const c = ctx;
  const def = list.pieces.find((p) => p.key === piece);
  const loaded = await Promise.all(
    (def?.layers ?? []).map(async (l) => {
      try {
        const url = urlOf(l.file);
        if (!url) return undefined;
        const res = await fetch(url);
        return { ...l, buffer: await c.decodeAudioData(await res.arrayBuffer()) };
      } catch {
        return undefined; // This layer stays silent.
      }
    }),
  );
  if (wanted !== piece) return;
  if (now) stop(now);
  const bus = c.createGain();
  bus.gain.value = 0;
  bus.connect(out);
  const start = c.currentTime + 0.06;
  bus.gain.setTargetAtTime(1, start, FADE_IN_S / 3);
  now = { piece, bus, layers: {} };
  for (const l of loaded) {
    if (!l) continue;
    const name = l.name as Layer;
    const src = c.createBufferSource();
    src.buffer = l.buffer;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = Math.min(l.loop, l.buffer.duration);
    const gain = c.createGain();
    const first = target?.piece === piece ? target.mix[name] : 0;
    gain.gain.value = first;
    src.connect(gain).connect(bus);
    src.start(start);
    now.layers[name] = { src, gain, level: first };
  }
  level();
}

function follow() {
  try {
    target = read();
    if (target.piece !== wanted) void change(target.piece);
    else level();
  } catch {
    // Silence is better than a broken game.
  }
}

// Called once, when the browser has let the sound start and the effects are loaded.
onSoundReady('music', (context, bus) => {
  if (ctx) return;
  ctx = context;
  out = bus;
  useGame.subscribe(follow);
  useMeta.subscribe(follow);
  follow();
});

// Test hook (Playwright): the piece and the level of its layers.
if (typeof window !== 'undefined')
  (window as unknown as { __aesMusic: () => object }).__aesMusic = () => ({ piece: now?.piece, layers: Object.fromEntries(Object.entries(now?.layers ?? {}).map(([k, l]) => [k, l.level])) });
