# AES ALIENUM · istruzioni per gli agenti

Repo condiviso da due agenti: **codice** (Claude: `src/`, `tests/`, `docs/`, `tools/`) e **arte** (GPT/Codex: `art/`, `public/assets/{characters,environments,cards,effects,...}`). Ognuno modifica solo la propria parte, lavora su branch e apre PR; mai push su `main`.

## Coda delle richieste di asset: `art/REQUESTS.md`

- **Agente arte:** all'inizio di ogni sessione leggi `art/REQUESTS.md`. Lavora le richieste `open` in ordine di priorità (P1 prima), segna `in progress` quando inizi e `delivered` (con data e branch/PR) quando l'asset è esportato e registrato in `art/*.runtime.json`. Le specifiche di ogni chiave sono in `public/assets/manifest.json`.
- **Agente codice:** ogni volta che introduci un asset nuovo (voce nel manifest), aggiungi una richiesta in `art/REQUESTS.md`. Quando un asset `delivered` funziona in gioco, segnalo `verified`.
- Il file è l'unica eccezione alla separazione: entrambi gli agenti possono modificarlo, ma solo la tabella della coda e i dettagli delle richieste.

## Riferimenti

- `CLAUDE.md`: architettura, comandi, regole di voce (testi di gioco in inglese, documentazione in italiano).
- `docs/ART.md`, `art/art-bible/`: identità visiva. Un solo accento giallo acido `#d5eb19`, niente testo nelle immagini.
- `docs/ASSET-INVENTORY.md`: stato di ogni asset (`pnpm assets` lo rigenera).
