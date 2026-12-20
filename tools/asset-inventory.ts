/**
 * Generates docs/ASSET-INVENTORY.md from public/assets/manifest.json and checks which
 * files actually exist. Run: pnpm assets
 * Status: final/available = file present · placeholder = temporary file in use · code = drawn in code · missing = code fallback.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface Entry {
  key: string; file: string; group: string; subject: string; size: [number, number] | null; ratio: string; format: string;
  alpha: boolean; orientation: string; anchor: string; states: string[]; variants: string[]; priority: string;
  status: string; placeholder: string | null; notes: string; runtime?: string; standIn?: string;
}
const root = process.cwd();
const m = JSON.parse(readFileSync(join(root, 'public/assets/manifest.json'), 'utf8')) as { assets: Entry[] };
const problems: string[] = [];
// Art runtime files (art/*.runtime.json) from the art workspace: an entry whose file exists counts as available.
const runtime = new Map<string, { src: string }>();
const artDir = join(root, 'art');
if (existsSync(artDir))
  for (const f of readdirSync(artDir).filter((n) => n.endsWith('.runtime.json')))
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(join(artDir, f), 'utf8')) as Record<string, { src: string }>)) runtime.set(k, v);
const rows = m.assets.map((a) => {
  const rt = runtime.get(a.runtime ?? a.key);
  const rtExists = !!rt && existsSync(join(root, 'public', rt.src.replace(/^\//, '')));
  if (rtExists) a.file = `${rt!.src.replace(/^\/assets\//, '')} (art runtime: ${a.runtime ?? a.key})`;
  const finalExists = rtExists || existsSync(join(root, 'public/assets', a.file));
  const phExists = a.placeholder ? existsSync(join(root, 'public/assets', a.placeholder)) : false;
  if (a.placeholder && !phExists) problems.push(`${a.key}: placeholder missing (${a.placeholder})`);
  if ((a.status === 'final' || a.status === 'available') && !finalExists) problems.push(`${a.key}: marked ${a.status} but ${a.file} is missing`);
  const standIn = !finalExists && !!a.standIn && runtime.has(a.standIn);
  if (standIn) a.notes = `${a.notes} In gioco ora: sprite sostitutivo ${a.standIn}.`;
  const state = finalExists ? 'AVAILABLE' : standIn ? 'STAND-IN' : a.status === 'placeholder' ? 'PLACEHOLDER' : a.status === 'code' ? 'CODE STAND-IN' : 'TO PRODUCE';
  return { ...a, state };
});
const count = (s: string) => rows.filter((r) => r.state === s).length;
const esc = (s: string) => s.replace(/\|/g, '\\|');
let md = `# Inventario asset · AES ALIENUM\n\n_Generato da \`public/assets/manifest.json\` con \`pnpm assets\`. Non modificare a mano: modifica il manifest._\n\n`;
md += `Stage di riferimento 1920 × 1080, scalato fino a 3840 × 2160. Tutte le dimensioni sono in pixel del file sorgente.\n\n`;
md += `| Stato | Numero |\n|---|---|\n| Disponibile (file definitivo presente) | ${count('AVAILABLE')} |\n| Segnaposto temporaneo in uso | ${count('PLACEHOLDER')} |\n| Sprite di un'altra unità in uso (STAND-IN) | ${count('STAND-IN')} |\n| Disegnato in codice, da sostituire | ${count('CODE STAND-IN')} |\n| Da produrre (fallback in codice) | ${count('TO PRODUCE')} |\n\n`;
md += `Le richieste aperte all'arte stanno in \`art/REQUESTS.md\`. Per sostituire un asset: salva il file nel percorso indicato sotto \`public/assets/\`, imposta \`"status": "final"\` nel manifest, rilancia \`pnpm assets\`. Il motore non cambia.\n\n`;
for (const pr of ['P1', 'P2', 'P3']) {
  const list = rows.filter((r) => r.priority === pr);
  if (!list.length) continue;
  md += `## ${pr}\n\n| Stato | Chiave | File (sotto public/assets/) | Soggetto | Dimensioni · proporzioni | Formato · alpha | Orientamento · ancoraggio | Pose / stati · varianti | Note |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (const r of list) {
    md += `| ${r.state} | \`${r.key}\` | \`${r.file}\` | ${esc(r.subject)} | ${r.size ? `${r.size[0]}×${r.size[1]}` : '—'} · ${r.ratio} | ${r.format} · ${r.alpha ? 'sì' : 'no'} | ${esc(r.orientation)} · ${esc(r.anchor)} | ${esc(r.states.join(', '))}${r.variants.length ? ` · ${esc(r.variants.join(', '))}` : ''} | ${esc(r.notes)}${r.placeholder ? ` Segnaposto: \`${r.placeholder}\`.` : ''} |\n`;
  }
  md += '\n';
}
writeFileSync(join(root, 'docs/ASSET-INVENTORY.md'), md);
console.log(`Assets: ${rows.length} · available ${count('AVAILABLE')} · placeholder ${count('PLACEHOLDER')} · stand-in ${count('STAND-IN')} · code ${count('CODE STAND-IN')} · to produce ${count('TO PRODUCE')}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
