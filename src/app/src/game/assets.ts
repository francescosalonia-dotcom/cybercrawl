import manifest from '../../../../public/assets/manifest.json';

interface Entry {
  key: string;
  file: string;
  status: 'final' | 'available' | 'placeholder' | 'missing' | 'code';
  placeholder: string | null;
  /** Key in an art runtime file (art/*.runtime.json), e.g. "medicus.idle". */
  runtime?: string;
  /** Runtime key shown until `runtime` is delivered (e.g. unit.lookout borrows "cutter.idle"). */
  standIn?: string;
}

/** Entry of an art runtime file produced by the art pipeline (see docs/asset-contract.md). */
interface RuntimeEntry {
  src: string;
  width?: number;
  height?: number;
  /** Ground pivot in normalized canvas coordinates [x, y]. */
  pivot?: [number, number];
  facing?: 'left' | 'right';
}

export interface ArtMeta {
  url: string;
  /** Runtime key the art comes from (the stand-in's while one is used). */
  source?: string;
  width?: number;
  height?: number;
  pivot?: [number, number];
  facing?: 'left' | 'right';
}

/**
 * Every image under public/assets is bundled through Vite. In the single-file
 * build they become data URIs, so the game also opens from file:// with a double click.
 */
const files = import.meta.glob('../../../../public/assets/**/*.{png,webp,jpg,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const urlByPath = new Map(Object.entries(files).map(([p, url]) => [p.replace(/^.*\/public\/assets\//, ''), url]));

/** Art runtime files (art/*.runtime.json): their entries win over the manifest when the file exists. */
const runtimeFiles = import.meta.glob('../../../../art/*.runtime.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, RuntimeEntry>
>;
const runtime = new Map<string, RuntimeEntry>();
for (const table of Object.values(runtimeFiles)) for (const [k, v] of Object.entries(table)) runtime.set(k, v);

const byKey = new Map<string, Entry>((manifest.assets as Entry[]).map((a) => [a.key, a]));

function runtimeMeta(rtKey: string | undefined): ArtMeta | undefined {
  const r = rtKey ? runtime.get(rtKey) : undefined;
  if (!r) return undefined;
  const url = urlByPath.get(r.src.replace(/^\/?assets\//, ''));
  if (!url) return undefined;
  return { url, ...(rtKey ? { source: rtKey } : {}), ...(r.width ? { width: r.width } : {}), ...(r.height ? { height: r.height } : {}), ...(r.pivot ? { pivot: r.pivot } : {}), ...(r.facing ? { facing: r.facing } : {}) };
}

/** An art runtime entry matches the manifest's `runtime` field, or the manifest key itself (cards.runtime.json). */
function fromRuntime(e: Entry): ArtMeta | undefined {
  return runtimeMeta(e.runtime ?? e.key);
}

/**
 * Resolve an art key: runtime art (with pivot) → final file → placeholder → undefined (code fallback).
 * Swapping art = drop the file in public/assets and set status "final" in the manifest,
 * or ship an art/*.runtime.json entry whose key matches the manifest's "runtime" field.
 */
export function artMeta(key: string | undefined): ArtMeta | undefined {
  if (!key) return undefined;
  const e = byKey.get(key);
  if (!e) return undefined;
  const rt = fromRuntime(e);
  if (rt) return rt;
  const fileUrl = urlByPath.get(e.file);
  if ((e.status === 'final' || e.status === 'available') && fileUrl) return { url: fileUrl };
  // Stand-in sprite from another unit until the art request in art/REQUESTS.md is delivered.
  const standIn = runtimeMeta(e.standIn);
  if (standIn) return standIn;
  if (e.placeholder) {
    const url = urlByPath.get(e.placeholder);
    if (url) return { url };
  }
  return undefined;
}

export function artUrl(key: string | undefined): string | undefined {
  return artMeta(key)?.url;
}

export function artStatus(key: string | undefined): Entry['status'] | 'runtime' | 'unknown' {
  const e = key ? byKey.get(key) : undefined;
  if (e && fromRuntime(e)) return 'runtime';
  return e?.status ?? 'unknown';
}

export type Pose = 'attack' | 'hit' | 'down';

/**
 * A pose of a unit sprite (art/*.runtime.json "<unit>.attack|hit|down", REQ-028 follow-up).
 * The pose shares the idle canvas, so `source` stays the idle key: same scale and head line.
 */
export function poseMeta(artKey: string | undefined, pose: Pose): ArtMeta | undefined {
  const idle = artMeta(artKey);
  if (!idle?.source?.endsWith('.idle')) return undefined;
  const p = runtimeMeta(idle.source.replace(/\.idle$/, `.${pose}`));
  return p ? { ...p, source: idle.source } : undefined;
}
