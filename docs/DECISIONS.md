# Registro delle decisioni tecniche e delle incongruenze

Ogni regola che il GDD v0.1 non fissa, o fissa in modo contraddittorio, è decisa qui una volta sola. I valori numerici provvisori stanno in `src/engine/src/rules.ts` (marcati `PROVISIONAL`), mai sparsi nel codice. Le voci "Da confermare" aspettano il design.

## A. Incongruenze trovate nel pacchetto

| # | Dove | Problema | Scelta nel prototipo | Stato |
|---|---|---|---|---|
| A1 | §6.4 vs §11.1 | Il Core dovrebbe avere 4 carte per classe; il Gladiator ne ha 3 (Gladius Thrust, Scutum Up, Execute). | Mazzo iniziale definito per intero nei dati di classe, senza dedurre il Core. | Da confermare: manca una quarta carta Core del Gladiator? |
| A2 | §6.4 | Il mazzo parte da 10–14 carte, ma 4 Core + 4 Loadout fanno 8. | Mazzi iniziali di 10 carte con copie (vedi `classes.json`). Rare escluse. | Da confermare |
| A3 | §5.5 vs §5.8 | Il `delay` di un intento è il tempo *dopo* la sua esecuzione (Cutter: Slash al 2 → 5). Dopo un Interrupt, invece, §5.8 usa il delay del *nuovo* intento (Shock Net 4) contato da ora. | Esecuzione normale: `nextAt = tick + delay(intento eseguito)`. Interrupt: `nextAt = tick + delay(nuovo intento)`. Usare il delay dell'intento annullato (5) darebbe 8 e romperebbe il test. | Da confermare |
| A4 | §5.7 vs §6.2 | "+2 tick al Toll se un Medicus è vivo" e la passiva Triage Eye "+2 tick al Toll" descrivono lo stesso bonus? | Un solo +2, valido se un Medicus è in piedi (non in Flatline) quando l'alleato cade. Il dato è `tollBonus` sulla classe. | Da confermare |
| A5 | §5.2 vs §5.3 | La mano non usata si scarta a fine turno, ma una Reaction si gioca fuori turno. | Le Reaction restano in mano a fine turno (Retain implicito). | Decisione |
| A6 | §5.8 riga finale vs `tests/opening.json` | La riga finale omette E1 al 5. | Segue il test: E1 torna al 5 (delay 3). | Allineato al test |
| A7 | §11.4 | Gli intenti non dicono chi colpiscono. | Bersaglio scelto quando l'intento viene annunciato (RNG del combattimento), mostrato sul badge; Taunt lo sostituisce alla risoluzione. Regole per intento in `intents.json`. | Decisione |
| A8 | §5.6 | "Colpi critici subiti (+8 Stress)" ma non esiste un sistema di critici. | Non implementato. | Da progettare |
| A9 | §12.2 `Faction` | I Vigiles non hanno una fazione nell'enum. | `street` provvisorio per il Vigiles Enforcer. | Da confermare |
| A10 | §12.3 `CombatAction.resolveCheck` | Il Resolve Check è un'azione del giocatore? | Risolto subito dal motore con l'RNG del combattimento; l'evento `ResolveCheck` permette alla UI di mostrarlo. | Decisione |
| A11 | §6.2 Augur | "Ogni installazione dà Strain" più lo Strain stampato sulla carta. | Si conta solo lo Strain della carta. | Da confermare |
| A12 | ASSET-PLAN.csv | Le icone P1 non coprono Corrupt, Overclocked, Taunt, Weak, Exposed, Accelerate, Sync, Numen. | Aggiunte come P2 nel manifest, con segnaposto in codice. | Decisione |
| A13 | §5.9 | Con i bot l'incontro di apertura è più facile del target "normale" (vedi sezione D). | Lasciato com'è: è il secondo combattimento guidato del Munus Zero (§15.2). | Da valutare |

## B. Interpretazioni di regole

| # | Regola | Interpretazione |
|---|---|---|
| B1 | Ordine a parità di tick (§5.1) | Alleati per slot, poi nemici per slot, poi Toll. Un Medicus al tick del Toll agisce prima del Toll. |
| B2 | Interrupt + Delay (Somnus) | Gli effetti si applicano in ordine: prima Interrupt (0 + 4 = 4), poi Delay 3 = 7. Interrupt su un intento non heavy non fa nulla (l'anteprima lo dice). |
| B3 | Delay decrescente (§5.3) | Se il bersaglio ha subito un Delay negli ultimi 8 tick (estremi inclusi), vale `floor(N/2)`. Vale anche per i Delay nemici sugli alleati (Shock Net). |
| B4 | Accelerate (§5.3) | `nextAt = max(tick + 1, nextAt − N)`. Sull'unità che sta agendo (Mercurius su sé) riduce il suo ritorno a fine turno, sempre con minimo tick + 1. |
| B5 | Sync (§5.3) | Serve una carta con il tag giocata da un *altro* alleato con `tick − tickGiocata ≤ 6`. I bonus di danno si sommano al danno base (Execute 9 + 4 = 13, poi Marked +4 = 17, come §5.8). |
| B6 | Pipeline del danno | base (+ Focused) + Marked → × Weak, Empowered, Furor, Exposed → arrotondamento per difetto → Janus Gate → Block → PS. Marked consuma uno stack per colpo. |
| B7 | Bleed e Corrupt (§5.4) | A inizio turno del possessore: prima Bleed (assorbito dal Block), poi Corrupt (ignora il Block), poi il Block scade. |
| B8 | Stati a durata | Weak, Exposed, Taunt ed Empowered scadono a `tick + N`; Marked conta i colpi; Bleed e Corrupt contano gli stack. |
| B9 | Esecuzione (Thumbs Down, Libitina) | La soglia di PS si controlla dopo il danno. |
| B10 | Draw (Mercurius, Blood for the Crowd) | Pesca sempre chi gioca la carta, subito, anche se poi passa. |
| B11 | Reaction (§5.3) | Fuori turno costa Tempo del turno successivo: `budget = max(2, 6 − costi reaction)`. Nel proprio turno si paga col Tempo normale. |
| B12 | Stabilize (§5.7) | Ritorno con `floor(20% PS max)` (minimo 1), +15 Stress, una Cicatrice casuale, e rientro in timeline a tick + 3 (PROVISIONAL, il GDD non lo dice). |
| B13 | Flatline | Esce dalla timeline, perde stati e Block, scarta la mano; gli altri alleati in piedi +20 Stress. Se cade l'unità attiva il suo turno finisce. |
| B14 | Resolve (§5.6) | Soglia `max(20, 60 − 3·Load + 2·Livello)` = 62 al livello 1. Un check alla soglia e ogni +20. A 100 Stress parte il Furor (3 turni automatici, carta più costosa, +50% danni, 20% di colpire un alleato), poi Stress 60 e Cicatrice. |
| B15 | Programs | Slot Numen per proprietario (Augur 2). Terminus si applica dopo la scadenza del Block, quindi resta utile. Janus Gate protegge una volta per alleato finché resta installato. |
| B16 | Alert Call | L'Alert è una meccanica del munus (§7.4): in combattimento incrementa solo `state.alert`. |
| B17 | Previsione della timeline | 10 voci. `now` = chi agisce; `scheduled` = nextAt già fissato; `projected` = segue da regole note (pattern nemico, tuo ritorno se passi ora); `estimate` = turni futuri degli alleati, stimati con 3 Tempo spesi (PROVISIONAL), mostrati con "~" e bordo tratteggiato. Un Toll in sospeso è sempre visibile anche oltre la decima voce. |

## C. Decisioni architetturali

| # | Decisione | Motivo |
|---|---|---|
| C1 | Il motore espone `reduce(state, action) → { state, events }` puro; lo stato in ingresso non viene mai toccato (lavoro su `structuredClone`). | §12.1, anteprime sicure, replay. |
| C2 | RNG a contatore (`seed`, `cursor`) nello stato. | Serializzabile; l'anteprima su una copia non può consumare casualità reale. |
| C3 | Azione aggiuntiva `advance`: risolve una sola voce non giocabile (intento nemico o Toll). I turni alleati partono da soli. | La UI può mostrare ogni azione nemica e aprire una finestra di Reaction; il test può verificare lo stato "prima del nemico". |
| C4 | Azioni non valide restituiscono lo stesso oggetto stato e un evento `ActionRejected` con il motivo in inglese. | La UI mostra il motivo senza try/catch. |
| C5 | ID di istanza delle carte separati dall'ID di catalogo (`augur.c3` → `augur.ping`). | Le copie nel mazzo coesistono (INTERFACE.md). |
| C6 | Contenuti in JSON validati con Zod e controllati in modo incrociato (`buildCatalog`). Gli effetti sono un piccolo linguaggio di operazioni (`op`) con selettore `to` opzionale. | Nuove carte, nemici e incontri senza toccare il motore. |
| C7 | Gli ID di Afflizioni e Virtù sono costanti del motore; nomi e testi stanno nei contenuti. | Sono regole, non contenuto. |
| C8 | Slot logici nel motore, posizione a schermo nella UI (`Battlefield.tsx`: Medicus, Augur, Gladiator da sinistra). | Richiesto da START-HERE. |
| C9 | Asset risolti per chiave tramite `assets/manifest.json`; la cartella `assets/` è la `publicDir` di Vite. File mancante → fallback disegnato in codice. | Sostituire l'arte non tocca né motore né componenti. |
| C10 | Stage fisso 1920 × 1080 scalato con `transform`. | Layout identico a 1080p e 4K; testo vettoriale nitido. |
| C11 | PixiJS, XState, Dexie, Howler ed Electron (§13.1) rimandati. Effetti in CSS (shake, glitch tipografico, numeri), disattivati con *reduced motion*. | Servono dopo il Gate 1, non per un singolo combattimento. |
| C12 | Font Barlow Condensed, DM Mono e Inter inclusi localmente con `@fontsource` (OFL). | `tokens.css` chiede nessun download a runtime. |
| C13 | (v0.2, richiesta Francesco 2026-12-20) Glossario delle parole chiave in `content/src/data/glossary.json` (27 voci, testo inglese ≤160 caratteri, validato con Zod). Le parole chiave di una carta si ricavano dagli effetti (`app/src/game/keywords.ts`), non da un elenco scritto a mano. | Un solo posto da aggiornare quando cambia una regola; le carte nuove ricevono i tooltip senza lavoro extra. |
| C14 | Tooltip: pannello parole chiave sopra la carta al passaggio del mouse e sulla carta selezionata (nascosto mentre il puntatore è su un bersaglio, per non coprire l'anteprima). Tooltip su chip di stato, Block, Stress, Affliction/Virtue, HEAVY, Flatline/Toll, Tempo e Return. Le bolle sono portate nello stage (portal) perché targhette e carte usano `clip-path`. | Spiegare senza coprire la previsione, che è l'informazione più importante. |
| C15 | Mano con più di 4 carte: ventaglio sovrapposto calcolato (`app/src/game/layout.ts`), sempre dentro la colonna centrale (1000 px); la carta sotto il puntatore o selezionata sale in primo piano. La colonna centrale è `minmax(0, 1fr)` così il pannello di conferma non esce mai dallo schermo. | Risolve lo sbordamento segnalato; con 4 carte la disposizione resta quella approvata. |
| C16 | Vista pianificazione: clic su un alleato non di turno (o sulle schede SQUAD sopra il dock, o tasto `I`) mostra in sola lettura la sua mano, il mazzo di pesca (composizione ordinata per nome: l'ordine di pesca resta nascosto), gli scarti, il Tempo del prossimo turno e quando agisce. `Esc` torna all'unità di turno; il cambio di turno chiude la vista. Da C18 la mano successiva è già pescata, quindi la vista mostra le carte che l'alleato giocherà; il mazzo resta visibile per composizione. | Permette di pianificare senza rivelare informazioni nascoste. |
| C17 | Repository `cybercrawl`: i pacchetti stanno in `src/{engine,content,sim,app}` (workspace pnpm), l'arte runtime in `public/assets/` con le cartelle del contratto (`environments`, `characters`, `cards`, `icons`, `effects`), i segnaposto in `public/assets/placeholders/`. Il gioco legge da solo `art/*.runtime.json` (pivot normalizzato e `facing`) tramite la chiave `runtime` del manifest. Verificato con gli sprite del branch `art/subura-idle` e le carte di `art/opening-cards` (in `art/cards.runtime.json` la chiave coincide con quella del manifest): entrano senza modifiche al codice. | Rispetta la struttura decisa per il repo e rende l'arte di GPT plug-and-play. |
| C18 | (richiesta Francesco 2026-12-20) A fine turno la mano non trattenuta si scarta e si **ripesca subito** (4 carte, ±1 con Rattled/Lucid valutati in quel momento). All'inizio del turno non si pesca, salvo mano vuota (es. ritorno dalla Flatline). Senza mano di apertura scriptata, ogni alleato pesca la prima mano all'inizio del combattimento. La mano successiva è quindi informazione pubblica e si vede nella vista pianificazione; l'ordine del mazzo di pesca resta nascosto. Simulazioni invariate (apertura heuristic 100%, 10,9 tick, 2% PS; folla 100%, 19,9 tick, 21% PS). | Pianificare con le carte che il personaggio avrà davvero quando agirà. |

## D. Simulazioni (1.000 combattimenti per bot, `pnpm sim`)

| Incontro | Bot | Vittorie | Tick medi | PS persi | Flatline |
|---|---|---|---|---|---|
| Apertura (Cutter + Enforcer) | random | 100% | 18,9 | 12,2% | 0,2% |
| | greedy | 100% | 9,9 | 11,5% | 0% |
| | heuristic | 100% | 10,9 | 2,1% | 0% |
| Folla (4 nemici, 500 run) | random | 99% | 35,4 | 35,6% | 27,6% |
| | greedy | 100% | 18,5 | 37,9% | 5,8% |
| | heuristic | 100% | 19,9 | 21,7% | 0,4% |

Target §5.9 per un combattimento normale: 14–20 tick, 25–35% di PS persi. L'apertura è sotto target (accettabile per un incontro guidato); la folla da 4 è vicina al target.
