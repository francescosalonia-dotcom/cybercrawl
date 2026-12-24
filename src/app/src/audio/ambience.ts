/**
 * Plays the place of the fight (Phase 5, E4): the loops named in fx/places.ts, each at its level.
 * They are fetched when the place opens; out of the fight they fade and give their memory back.
 */
import list from '../../../../public/assets/audio/ambience/ambience.json';
import { ambienceFor, type Bed } from '../fx/places';
import { useMeta } from '../game/meta-store';
import { useGame } from '../game/store';
import { fighting } from './music';
import { onSoundReady } from './play';

const urls = import.meta.glob('../../../../public/assets/audio/ambience/*.ogg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (file: string) => Object.entries(urls).find(([p]) => p.endsWith(`/${file}`))?.[1];

const FADE_S = 1.4;

interface Loop {
  level: number;
  gain: GainNode;
  src?: AudioBufferSourceNode;
}
const loops = new Map<Bed, Loop>();
let ctx: AudioContext;
let out: AudioNode;

async function open(bed: Bed, level: number) {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(out);
  const l: Loop = { level, gain };
  loops.set(bed, l);
  try {
    const def = list.beds.find((b) => b.key === bed);
    const url = def && urlOf(def.file);
    if (!url) return;
    const buffer = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
    if (loops.get(bed) !== l) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopEnd = Math.min(def.loop, buffer.duration);
    src.connect(gain);
    // Anywhere in the loop: two fights in the same street do not begin on the same drop.
    src.start(0, Math.random() * src.loopEnd);
    l.src = src;
    gain.gain.setTargetAtTime(l.level, ctx.currentTime, FADE_S / 3);
  } catch {
    // This loop stays silent.
  }
}

function close(bed: Bed, l: Loop) {
  loops.delete(bed);
  l.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE_S / 4);
  l.src?.stop(ctx.currentTime + FADE_S);
  setTimeout(() => l.gain.disconnect(), (FADE_S + 0.2) * 1000);
}

function follow() {
  try {
    const g = useGame.getState();
    const want = fighting() ? ambienceFor(g.background, g.combat?.clamor) : {};
    for (const [bed, l] of loops) if (!want[bed]) close(bed, l);
    for (const [bed, level] of Object.entries(want) as Array<[Bed, number]>) {
      const l = loops.get(bed);
      if (!l) void open(bed, level);
      else if (l.level !== level) {
        l.level = level;
        if (l.src) l.gain.gain.setTargetAtTime(level, ctx.currentTime, FADE_S / 3);
      }
    }
  } catch {
    // Silence is better than a broken game.
  }
}

onSoundReady('ambience', (context, bus) => {
  ctx = context;
  out = bus;
  useGame.subscribe(follow);
  useMeta.subscribe(follow);
  follow();
});

// Test hook (Playwright): the loops playing and their level.
if (typeof window !== 'undefined') (window as unknown as { __aesAmbience: () => object }).__aesAmbience = () => Object.fromEntries([...loops].map(([k, l]) => [k, l.src ? l.level : 'loading']));
