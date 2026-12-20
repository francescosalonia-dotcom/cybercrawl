# Richieste di asset · coda arte ↔ codice

Questo file è il canale tra chi scrive il codice (Claude) e chi produce l'arte (GPT/Codex).
**L'agente arte lo legge all'inizio di ogni sessione**, lavora le richieste `open` in ordine di priorità e le segna `delivered`.
**L'agente codice aggiunge una richiesta ogni volta che introduce un asset nuovo** (unità, carta, effetto, icona) e la chiude quando l'ha verificata in gioco.

Specifiche complete di ogni chiave: `public/assets/manifest.json` (fonte unica) e `docs/ASSET-INVENTORY.md`. Identità visiva: `docs/ART.md` / `art/art-bible`.

## Come si consegna

1. Esporta il file in `public/assets/<cartella>/` (es. `public/assets/characters/lookout-idle.png`).
2. Aggiungi la voce nel file runtime giusto: unità e sfondi in `art/subura.runtime.json` (o un nuovo `art/<nome>.runtime.json`), carte in `art/cards.runtime.json`.
   - Unità: chiave = campo `runtime` del manifest (es. `"lookout.idle"`), con `src`, `width`, `height`, `pivot` `[x, y]` normalizzato ai piedi, `facing`.
   - Carte: chiave = chiave del manifest (es. `"card.gladiator.shield-bash"`), con `src`.
3. Cambia lo stato della richiesta qui sotto in `delivered`, con data e branch/PR. Il gioco usa l'asset da solo: nessuna modifica al codice.
4. Il codice verifica in gioco e imposta `verified` (o riapre con una nota).

Stati: `open` → `in progress` → `delivered` → `verified`. Priorità: P1 = visibile nei combattimenti giocabili adesso · P2 = serve presto · P3 = quando c'è tempo.

## Specifiche comuni

| Tipo | Canvas | Formato | Orientamento · pivot | Note |
|---|---|---|---|---|
| Unità (sprite) | 960×1280 o simile, 3:4 | PNG-32 con alpha | nemici guardano a **sinistra**, alleati a destra · pivot ai piedi, al centro (≈ `[0.5, 0.98]`) | Stessa scala di tutte le unità (adulto ≈ 1150 px). Niente ombra a terra né testo. |
| Carta (illustrazione) | 768×768, 1:1 | PNG o WebP, opaco | soggetto al centro, dettagli nel 70% centrale | Niente testo, niente cornice. |
| Ritratto | 512×512, 1:1 | PNG opaco | 3/4, sguardo verso il lato avversario, occhi al 40% | Leggibile a 48 px. |
| Effetto | 512×512 | PNG-32 con alpha | centrato | Una sola tinta d'accento `#d5eb19`. |

## Coda

| ID | Chiave manifest | Chiave runtime / file | Scopo | Priorità | Stato | Richiesto da |
|---|---|---|---|---|---|---|
| REQ-001 | `unit.lookout` | `lookout.idle` → `characters/lookout-idle.png` | Subura Lookout, rinforzo nell'apertura. Ora usa lo sprite del Cutter. | P1 | verified | Claude, 2026-12-20 |
| REQ-002 | `unit.optio` | `optio.idle` → `characters/optio-idle.png` | Vigiles Optio, élite dello scontro `vigiles-optio`. Ora usa lo sprite dell'Enforcer. | P1 | verified | Claude, 2026-12-20 |
| REQ-003 | `unit.junkie` | `junkie.idle` → `characters/junkie-idle.png` | Garum Junkie, rinforzo nell'apertura. Ora è una sagoma in codice. | P1 | verified | Claude, 2026-12-20 |
| REQ-004 | `card.gladiator.shield-bash` | `cards/gladiator.shield-bash.png` | Carta Core del Gladiator (2 copie in ogni mazzo). | P1 | verified | Claude, 2026-12-20 |
| REQ-005 | `card.augur.janus-gate` | `cards/augur.janus-gate.png` | Program dell'Augur nel mazzo dell'apertura. | P1 | verified | Claude, 2026-12-20 |
| REQ-006 | `portrait.*` (5) | `characters/<unità>-portrait.png` | Ritratti di Augur, Gladiator, Medicus, Cutter, Enforcer (oggi ritaglio dello sprite). | P2 | delivered | Claude, 2026-12-20 |
| REQ-007 | carte senza arte (11) | `cards/<id>.png` | Terminus, Blood for the Crowd, Stim Dart, Anaesthetic, Cauterize, Static, Lethe, Libitina, Thumbs Down, Mantis Burst, Pharmakon Overdose. | P2 | delivered | Claude, 2026-12-20 |
| REQ-008 | `fx.impact`, `fx.sync`, `fx.interrupt`, `fx.flatline` | `effects/*.png` | Effetti di combattimento (oggi animazioni CSS). | P3 | open | Claude, 2026-12-20 |
| REQ-009 | `unit.drone` | `drone.idle` → `characters/drone-idle.png` | Spectacast Drone, solo nello scontro di prova `subura-crowd`. | P3 | open | Claude, 2026-12-20 |
| REQ-015 | `card.gladiator.rusted-trident`, `card.gladiator.crowd-pleaser`, `card.augur.echo-shard`, `card.augur.hush-daemon`, `card.medicus.back-alley-suture`, `card.medicus.sedative-mist` | `cards/<id>.png` | Le 6 carte Prototype (carte della run) offerte come ricompensa nel Munus Zero. | P2 | delivered | Claude, 2026-12-20 |
| REQ-016 | `bg.latibulum` | `latibulum` → `environments/latibulum.webp` | Sfondo del rifugio (nodo 3 del Munus Zero): scelta fra Rest, Calm, Extract. Ora sfondo scuro in codice. | P1 | delivered | Claude, 2026-12-20 |
| REQ-017 | `portrait.marcus-vell` | `characters/marcus-vell-portrait.png` | Ritratto del Publican sulla carta evento *The Quiet Tax* (nodo 4 del Munus Zero). Ora iniziali in codice. | P1 | delivered | Claude, 2026-12-20 |

### Dettagli

**Consegna REQ-006–007 · 2026-12-20 · branch `art/p1-reinforcements-cards` · PR #17.** Cinque ritratti PNG opachi 512×512 in `art/portraits.runtime.json` e undici carte PNG opache 768×768 in `art/cards.runtime.json`. Prompt, provenienza e controlli in `art/portraits-{production,validation}.json` e `art/remaining-cards-{production,validation}.json`; tavole `art/portraits-review.png` e `art/remaining-cards-review.png`. Stato `delivered`, verifica in gioco da assegnare.

**REQ-006 · Passaggio al codice.** `src/app/src/components/Hud.tsx`, `Timeline`, preferisce ancora `sprite.url` e il renderer del ritaglio quando esiste `sprite.pivot`. Per mostrare i nuovi ritratti occorre preferire la chiave `portrait.*` con immagine dedicata quando disponibile, mantenendo il ritaglio dello sprite come fallback. Gli asset sono consegnati e registrati; questo aggancio resta di competenza dell’agente codice.

**Consegna REQ-015 · 2026-12-20 · branch `art/p1-reinforcements-cards` · PR #17.** Sei carte Prototype esportate in PNG opaco 768×768 e registrate in `art/cards.runtime.json`. Prompt e provenienza: `art/prototype-production.json`; controlli: `art/prototype-validation.json`; tavola a colori e miniature a 120 px in colore/grigio: `art/prototype-review.png`. Stato `delivered`, verifica in gioco ancora da assegnare.

**Consegna REQ-016–017 · 2026-12-20 · branch `art/p1-reinforcements-cards` · PR #17.** Latibulum e Marcus Vell esportati e registrati in `art/munus-zero.runtime.json`. Prompt e dimensioni native/esportate: `art/munus-zero-production.json`; controlli: `art/munus-zero-validation.json`. Nuove consegne `delivered`, in attesa di verifica in gioco; REQ-001–005 restano `verified` su indicazione di Francesco.

**Consegna REQ-001–005 · 2026-12-20 · branch `art/p1-reinforcements-cards`.** Cinque PNG esportati e registrati in `art/subura.runtime.json` e `art/cards.runtime.json`. Prompt e provenienza: `art/p1-production.json`; controlli tecnici: `art/p1-validation.json`; anteprima su fondi chiaro/scuro e a 120 px in grigio: `art/p1-review.png`. Asset considerati verificati su indicazione esplicita di Francesco in questa sessione (2026-12-20).

**REQ-001 · Subura Lookout.** Apprendista Cutter adolescente, magro, cappuccio rattoppato troppo grande, dita cromate economiche, uno shiv. Rome/cyber ≈ 35/65. Deve leggersi più piccolo e giovane del Cutter, non una sua copia.

**REQ-002 · Vigiles Optio (élite).** Ufficiale dei Vigiles in lorica potenziata più pesante, elmo crestato con visiera sulfurea, lungo bastone a scarica, mantello di maglia di cavi. Rome/cyber ≈ 35/65. Deve sembrare più grosso e più importante dell'Enforcer (la UI lo mostra già più grande, con etichetta ELITE).

**REQ-003 · Garum Junkie.** Tossico della Subura, scavato, tunica fradicia e rattoppata, iniettore economico al collo con fiala ambrata, dita cromate tremanti, bottiglia rotta. Rome/cyber ≈ 40/60.

**REQ-004 · Shield Bash.** Scutum ammaccato che si schianta su un teppista della Subura, schegge di cromo. Testo carta: "Deal 4 damage. Weak for 4 ticks."

**REQ-005 · Janus Gate.** Program: una porta a due volti di Giano che si chiude davanti a un colpo. Testo carta: "Program, 12 ticks: first enemy hit on each ally deals 6 less. Strain 4."

**REQ-015 · Prototype del Munus Zero.** Carte trovate per strada, quindi più sporche e improvvisate delle Core.
- *Rusted Trident* (Gladiator): un tridente da reziario arrugginito, punte rifatte con lame di scarto. "Deal 6 damage. Delay 2."
- *Crowd Pleaser* (Gladiator): scudo alzato sotto una pioggia di monete e lattine lanciate dalla folla. "Gain 6 Block. Lose 6 Stress."
- *Echo Shard* (Augur): un frammento di specchio con innesto, che rimanda un bersaglio segnato. "Deal 2 damage. Marked 3. Draw 1. Strain 2."
- *Hush Daemon* (Augur): un piccolo numen accucciato su una spalla, dita sulle labbra. "Program, 8 ticks: allies lose 3 Stress at turn start. Strain 3."
- *Back-alley Suture* (Medicus): ago e filo da pesca su un braccio cromato, sotto una lampada sporca. "Heal 8. +4 Stress to them."
- *Sedative Mist* (Medicus): una bomboletta che rilascia nebbia sulfurea in un vicolo. "All allies lose 8 Stress. Delay 1 to all enemies."

**REQ-006 / REQ-007 / REQ-008 / REQ-009.** Soggetti e specifiche nelle rispettive voci del manifest.

**REQ-016 · Latibulum.** Cantina sotto un'insula della Subura, vuota: volte in travertino rattoppate con canaline di cavi, tre brande militari, una sola lampada sulfurea, pioggia che cade da una grata sulla strada, un rack di server spento usato come mensola. Rome/cyber ≈ 45/55. Fondale 16:9 a schermo intero: la fascia centrale ospita quattro pannelli di scelta, il 20% in basso la striscia del party, quindi tenerle quiete. Nessun personaggio, nessun testo.

**REQ-017 · Marcus Vell, Publican.** Faccendiere ben pasciuto: toga scurita dalla pioggia sopra un giubbotto balistico, anello con sigillo-dati, un occhio di cromo come una moneta, sorriso facile. Sembra un alleato. Rome/cyber ≈ 45/55. Ritratto 512×512, vista di 3/4 verso chi guarda, occhi al 40% dell'altezza, mostrato a 280 px. Nessun testo.
