import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build --mode single` → one self-contained index.html (art, fonts and code inlined)
// that opens from file:// with a double click. Art is resolved through public/assets/manifest.json (+ art/*.runtime.json).
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    plugins: [react(), ...(single ? [viteSingleFile()] : [])],
    publicDir: false,
    base: './',
    server: { port: 5173, host: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
    build: single
      ? { outDir: 'dist-single', assetsInlineLimit: Number.MAX_SAFE_INTEGER, cssCodeSplit: false }
      : // Sounds stay files: small ones would otherwise swell the script as base64.
        { outDir: 'dist', assetsInlineLimit: (file: string) => (file.endsWith('.ogg') ? false : undefined) },
  };
});
