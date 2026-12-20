# Piano di implementazione · primo combattimento

## Obiettivo e criterio di uscita (START-HERE.md)

Chi gioca vede chi agisce, cosa farà l'avversario e come cambia il prossimo turno prima di confermare. Si può scegliere un bersaglio, annullare, giocare una carta, passare e concludere il combattimento. Il test di apertura passa senza browser. Le immagini si sostituiscono senza toccare il motore.

## Struttura del repository (GDD §13.2, adattata)

```
aes-alienum/
├─ CLAUDE.md                    memoria permanente per Claude Code
├─ docs/                        GDD, ART, INTERFACE, DECISIONS, PLAN, ASSET-INVENTORY, reference/
├─ packages/
│  ├─ engine/  src/types.ts     tipi §12 estesi
│  │           src/rules.ts     costanti, valori provvisori isolati
│  │           src/rng.ts       RNG deterministico a contatore
│  │           src/combat.ts    setup, reduce, timeline, effetti, Stress/Furor, fine combattimento
│  │           src/forecast.ts  previsione della timeline e anteprime su copia
│  ├─ content/ src/data/*.json  carte, intenti, nemici, classi, programmi, condizioni, incontri
│  │           src/schema.ts    Zod
│  ├─ sim/     src/bots.ts      random, greedy, heuristic + runner e CLI
│  └─ app/     src/game/        engine binding, store Zustand, adattatore present.ts, asset resolver
│              src/components/  Timeline, Battlefield (Unit, Intent), Hand/Card, ActivePanel, ConfirmPanel, ReactionBar
├─ assets/     manifest.json + placeholders/ (cartelle finali: backgrounds, units, portraits, cards, icons, fx, ui, fonts)
├─ tests/      opening.test.ts (scenario), keywords.test.ts, scenarios/opening.json
└─ tools/      screenshots.ts (Playwright smoke), asset-inventory.ts
```

`desktop/` (Electron) arriverà dopo il Gate 1.

## Passaggi (tutti completati in questa iterazione)

| # | Incremento | Verifica |
|---|---|---|
| 1 | Tipi, RNG, regole e catalogo minimo in JSON + Zod | `pnpm validate:content` |
| 2 | Timeline, Tempo, ritorno `tick + 3 + speso`, parità per slot | test Tempo/timeline |
| 3 | Mazzi per personaggio, mano iniziale fissa, pesca, scarto, rimescolo, Retain/Reaction | test mano |
| 4 | Intenti nemici a pattern, bersaglio annunciato, `advance` | test scenario |
| 5 | Danno, Block, cure, stati (Marked, Bleed, Corrupt, Weak, Exposed, Taunt, Overclocked) | test stati |
| 6 | Delay (decrescente), Interrupt, Accelerate, Sync | test parole chiave + `opening.json` |
| 7 | Stress, Resolve Check, Afflizioni/Virtù, Furor, Flatline, Toll, Stabilize, Cicatrici | test Flatline/Toll |
| 8 | Vittoria, sconfitta, riavvio deterministico | test + smoke |
| 9 | Previsione timeline (10 voci, certezza) e anteprima immutabile | test INTERFACE |
| 10 | Scena React a componenti, adattatore, segnaposto | screenshot 1080p/4K |
| 11 | Input mouse e tastiera, finestra di Reaction, reduced motion, log | smoke Playwright |
| 12 | Bot e report di bilanciamento | `pnpm sim` |

## Prossimi passi proposti (Gate 1)

1. Partita di prova del design sull'incontro di apertura; decidere le voci "Da confermare" di `DECISIONS.md` (A1–A4, A9, A11, A13).
2. Produzione asset P1 (inventario): fondale Subura, 5 unità in posa base, 5 ritratti, 12 illustrazioni delle carte in mano, 10 icone. Approvare prima una posa per classe e una carta completa (ART.md).
3. Secondo scenario di regressione con Flatline pilotata (Munus Zero nodo 5).
4. Solo dopo: Munus Zero (§15.2), mappa, Domus, debito.
