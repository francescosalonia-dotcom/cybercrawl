/**
 * pnpm audio: writes public/assets/audio/*.ogg (Opus) and its manifest from recipes.ts and cc0/.
 * Needs ffmpeg. The samples only depend on the recipes; replacing a sound by hand = put the new file in
 * place, set its origin in audio.json to "file" and it is left alone from then on.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loudness, master, peak, rng, SR, type Buf } from './dsp';
import { CC0, RECIPES } from './recipes';

interface Entry {
  key: string;
  files: string[];
  origin: 'synth' | 'cc0' | 'file';
  licence: string;
  source: string;
  idea: string;
}

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../public/assets/audio');
const list = join(out, 'audio.json');
mkdirSync(out, { recursive: true });
const old: Entry[] = existsSync(list) ? (JSON.parse(readFileSync(list, 'utf8')) as { sounds: Entry[] }).sounds : [];
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

function write(file: string, b: Buf) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags', '+bitexact', '-c:a', 'libopus', '-b:a', '72k', join(out, file)], {
    input: Buffer.from(b.buffer, b.byteOffset, b.byteLength),
  });
  if (r.status !== 0) throw new Error(`ffmpeg: ${String(r.stderr)}`);
}

const sounds: Entry[] = [];
const report: string[] = [];
const add = (e: Omit<Entry, 'files'>, bufs: Buf[]) => {
  const kept = old.find((o) => o.key === e.key && o.origin === 'file');
  if (kept) return void sounds.push(kept);
  const files = bufs.map((_, i) => `${e.key.replace('.', '-')}${bufs.length > 1 ? `-${i + 1}` : ''}.ogg`);
  if (!only || e.key.startsWith(only)) bufs.forEach((b, i) => write(files[i]!, b));
  sounds.push({ key: e.key, files, origin: e.origin, licence: e.licence, source: e.source, idea: e.idea });
  report.push(`${e.key.padEnd(14)} ${bufs.map((b) => `${(b.length / SR).toFixed(2)}s ${loudness(b).toFixed(1)}dB pk${peak(b).toFixed(2)}`).join('  ')}`);
};

for (const [key, r] of Object.entries(RECIPES))
  add(
    { key, origin: 'synth', licence: 'own', source: 'tools/audio/recipes.ts', idea: r.idea },
    Array.from({ length: r.variants }, (_, v) => master(r.make(rng(hash(key) + v * 7919), v), r.level)),
  );
for (const [key, c] of Object.entries(CC0)) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(here, 'cc0', c.file), '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-'], { maxBuffer: 1 << 28 });
  const b = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  add({ key, origin: 'cc0', licence: 'CC0-1.0', source: `Kenney, Interface Sounds 1.0 (${c.file})`, idea: c.idea }, [master(b, c.level)]);
}
writeFileSync(list, `{ "sounds": [\n${sounds.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n] }\n`);
console.log(report.join('\n'));
console.log(`${sounds.length} sounds, ${sounds.reduce((n, s) => n + s.files.length, 0)} files`);
