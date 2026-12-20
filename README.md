# Cybercrawl

AES ALIENUM — shared game workspace.

- `src/`, `tests/` — game development
- `public/assets/` — runtime graphics when exported
- `art/character-sheets/` — current concept sheets
- `art/references/` — visual references and historical sheets
- `art/art-bible/` — art direction document (web-optimized PDF)
- `art/manifest.json`, `art/combat.plan.json` — provenance and planned assets
- `docs/asset-contract.md` — proposed integration contract

Art direction is maintained on dedicated branches.

---

## AES ALIENUM · prototipo di combattimento

Primo combattimento giocabile del GDD v0.1: Augur, Gladiator e Medicus contro Subura Cutter e Vigiles Enforcer, con la mano iniziale fissa dello scenario §5.8.

### Avvio senza terminale

Lancia `pnpm build:single` e apri `AES-ALIENUM.html` con un doppio clic (Chrome, Edge, Firefox o Safari recenti). È un unico file con codice, arte segnaposto e font inclusi, funziona anche offline.

### Avvio per sviluppo

Requisiti: Node.js 22 o superiore e pnpm 10 (`npm i -g pnpm` oppure `corepack enable`).

```bash
pnpm install
pnpm dev          # apri http://localhost:5173
```

Parametri URL utili: `?encounter=vigiles-optio` (scontro élite), `?encounter=subura-crowd` (4 nemici, test di leggibilità), `?seed=123`, `?motion=reduced`.

### Comandi

| Comando | Cosa fa |
|---|---|
| `pnpm test` | Test senza browser: regressione `tests/scenarios/opening.json`, una prova per regola, bot |
| `pnpm typecheck` | TypeScript strict su motore, contenuti, simulatore e app |
| `pnpm sim --runs=1000` | Bot random, greedy ed euristico, report confrontabile con §5.9 |
| `pnpm replay` | Stampa l'apertura §5.8 evento per evento |
| `pnpm validate:content` | Valida i JSON dei contenuti |
| `pnpm assets` | Rigenera `docs/ASSET-INVENTORY.md` e controlla i file |
| `pnpm screenshots:ui` | Con `pnpm dev` attivo: screenshot di tooltip, mano a ventaglio e vista pianificazione |
| `pnpm screenshots` | Con `pnpm dev` attivo: smoke test Playwright e screenshot in `screenshots/` (serve Chrome: `CHROME_PATH=/percorso/chrome`) |
| `pnpm build` | Build di produzione in `src/app/dist` |

### Comandi di gioco

| Input | Azione |
|---|---|
| Clic su una carta, oppure `1`–`9` | Seleziona la carta. Il passaggio del mouse mostra solo la previsione |
| Clic su un'unità evidenziata, oppure `←` `→` `Tab` | Sceglie il bersaglio provvisorio (anteprima completa) |
| Secondo clic sul bersaglio, `Invio` o PLAY | Conferma |
| `Esc` | Annulla |
| `Spazio` | Fine turno |
| `L` | Registro del combattimento |
| Clic su un alleato non di turno, schede SQUAD, oppure `I` | Vista pianificazione: mano, mazzo e scarti di quell'alleato (sola lettura). `Esc` torna al personaggio di turno |
| Mouse su carta, chip o etichetta | Tooltip con la spiegazione delle parole chiave |

Quando un alleato è in Flatline e qualcuno ha Stabilize in mano, il tempo si ferma su una finestra di Reaction.

### Documenti

- `CLAUDE.md` memoria del progetto per Claude Code
- `docs/PLAN.md` struttura e piano
- `docs/DECISIONS.md` incongruenze del GDD, interpretazioni, scelte tecniche, risultati delle simulazioni
- `docs/ASSET-INVENTORY.md` asset necessari con dimensioni, ancoraggi, stati e priorità

### Struttura del repository

| Cartella | Contenuto | Proprietario |
|---|---|---|
| `src/engine` | Regole pure e deterministiche (`reduce(state, action)`), nessun import da UI o browser | codice |
| `src/content` | Carte, nemici, intenti, incontri, glossario in JSON validati con Zod | codice / design |
| `src/sim` | Bot e simulazioni di bilanciamento | codice |
| `src/app` | Frontend Vite + React + Zustand | codice |
| `tests/` | Regressione `opening.json`, regole, UI | codice |
| `public/assets/` | Grafica runtime. `manifest.json` elenca ogni asset atteso; `placeholders/` sono ritagli temporanei delle reference | arte + codice |
| `art/` | Direzione artistica, reference, manifest di produzione | arte |
| `docs/` | GDD, decisioni, piano, inventario asset, contratti di integrazione | tutti |

### Come entra l'arte nel gioco

1. File runtime in `public/assets/{environments,characters,cards,icons,effects}/`.
2. Se esiste un file `art/*.runtime.json` (formato di `art/subura.runtime.json`: `src`, `width`, `height`, `pivot` normalizzato, `facing`), il gioco lo legge da solo: la chiave `runtime` nel manifest (es. `unit.medicus` → `medicus.idle`, `bg.subura-causeway` → `subura`) collega l'asset all'unità. Il pivot finisce sul punto d'appoggio dell'unità e lo sprite viene specchiato se guarda dalla parte sbagliata.
3. In alternativa: salva il file nel percorso del manifest e imposta `"status": "final"`.
4. Senza file, il gioco usa il segnaposto o un disegno in codice. Nessuna modifica al motore.
