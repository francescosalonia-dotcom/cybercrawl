# Registro delle decisioni tecniche e delle incongruenze

Ogni regola che il GDD v0.1 non fissa, o fissa in modo contraddittorio, è decisa qui una volta sola. I valori numerici provvisori stanno in `src/engine/src/rules.ts` (marcati `PROVISIONAL`), mai sparsi nel codice. Le voci "Da confermare" aspettano il design.

## A. Incongruenze trovate nel pacchetto

| # | Dove | Problema | Scelta nel prototipo | Stato |
|---|---|---|---|---|
| A1 | §6.4 vs §11.1 | Il Core dovrebbe avere 4 carte per classe; il Gladiator ne ha 3 (Gladius Thrust, Scutum Up, Execute). | Quarta carta Core del Gladiator: **Shield Bash** (1 Tempo, Attack: 4 danni, Weak). La proposta diceva "Weak 1 tick", ma con la timeline a tick un Weak di 1 tick scade prima che il nemico agisca: messo **Weak 4 tick** (come lo Shock Net), valore PROVISIONAL. | **Deciso** (Francesco, 2026-12-20) |
| A2 | §6.4 | Il mazzo parte da 10–14 carte, ma 4 Core + 4 Loadout fanno 8. | Mazzo base di **8 carte: 2 copie di ogni Core**. Sistema completo della run in sezione E. Nell'apertura §5.8 Gladiator e Augur mostrano già una configurazione di inizio run (Arena Roar al posto di uno Shield Bash, Janus Gate al posto di un Ping). | **Deciso** (Francesco, 2026-12-20) |
| A3 | §5.5 vs §5.8 | Il `delay` di un intento è il tempo *dopo* la sua esecuzione (Cutter: Slash al 2 → 5). Dopo un Interrupt, invece, §5.8 usa il delay del *nuovo* intento (Shock Net 4) contato da ora. | Dopo un Interrupt: `nextAt = tick + delay(nuovo intento)`. Già così nel motore e nel test di apertura. | **Deciso** (Francesco, 2026-12-20) |
| A4 | §5.7 vs §6.2 | "+2 tick al Toll se un Medicus è vivo" e la passiva Triage Eye "+2 tick al Toll" descrivono lo stesso bonus? | Un solo +2 al Toll, valido solo se il Medicus è in piedi quando l'alleato cade (`tollBonus` sulla classe). Già così nel motore. | **Deciso** (Francesco, 2026-12-20) |
| A5 | §5.2 vs §5.3 | La mano non usata si scarta a fine turno, ma una Reaction si gioca fuori turno. | Le Reaction restano in mano a fine turno (Retain implicito). | Decisione |
| A6 | §5.8 riga finale vs `tests/opening.json` | La riga finale omette E1 al 5. | Segue il test: E1 torna al 5 (delay 3). | Allineato al test |
| A7 | §11.4 | Gli intenti non dicono chi colpiscono. | Bersaglio scelto quando l'intento viene annunciato (RNG del combattimento), mostrato sul badge; Taunt lo sostituisce alla risoluzione. Regole per intento in `intents.json`. | Decisione |
| A8 | §5.6 | "Colpi critici subiti (+8 Stress)" ma non esiste un sistema di critici. | Non implementato. | Da progettare |
| A9 | §12.2 `Faction` | I Vigiles non hanno una fazione nell'enum. | Aggiunta la fazione **`vigiles`** (enum `Faction` e schema Zod); il Vigiles Enforcer le appartiene. Servirà per munera e reputazione. | **Deciso** (Francesco, 2026-12-20) |
| A10 | §12.3 `CombatAction.resolveCheck` | Il Resolve Check è un'azione del giocatore? | Risolto subito dal motore con l'RNG del combattimento; l'evento `ResolveCheck` permette alla UI di mostrarlo. | Decisione |
| A11 | §6.2 Augur | "Ogni installazione dà Strain" più lo Strain stampato sulla carta. | Anche l'installazione dà Strain: ogni Program installato costa **+2 Stress** (`RULES.programInstallStrain`, PROVISIONAL) oltre allo Strain stampato. Janus Gate: 4 + 2 = 6. | **Deciso** (Francesco, 2026-12-20) |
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
| C19 | (Gate 1, bilanciamento 2026-12-20) **Apertura:** al Cutter e all'Enforcer dello scenario §5.8 si aggiungono due rinforzi che entrano dopo l'apertura scriptata: Garum Junkie (18 PS, tick 6) e Subura Lookout (nuovo nemico, 14 PS, tick 7). I primi 5 tick e `tests/scenarios/opening.json` restano identici. **Élite:** nuovo incontro `vigiles-optio` con il Vigiles Optio (élite, 170 PS: Shock Lash 14 + Exposed sul più ferito, Cleave 12 a tutti HEAVY, Brace 14 Block) più un Enforcer. Il target §5.9 si misura sulla media dei bot greedy ed euristico, perché il bot random sbaglia troppo e l'euristico gioca quasi perfetto: apertura 20,0 tick e 28% PS persi; élite 26,1 tick e 50% PS persi (Flatline frequente col greedy, rara con l'euristico). Un test in `src/sim/test` verifica che i valori restino nelle fasce. Lookout e Optio usano per ora gli sprite di Cutter ed Enforcer (manifest `runtime`); l'élite si riconosce da taglia maggiore e targhetta ELITE. | Il GDD chiede 14–20 tick e 25–35% per uno scontro normale, 24–30 tick e 45–60% per un'élite; prima l'apertura durava 12 tick con il 2–12% di PS persi. |
| C20 | (Processo, 2026-12-20) Le richieste di asset all'arte passano da una coda unica, `art/REQUESTS.md`, letta dall'agente arte a ogni sessione (regola in `AGENTS.md`) e aggiornata dall'agente codice a ogni asset nuovo (regola in `CLAUDE.md`). Nuovo campo `standIn` del manifest: un'unità senza arte mostra lo sprite di un'altra finché la sua chiave `runtime` non viene consegnata, poi passa all'arte nuova senza modifiche al codice. | Francesco vuole un file concordato che l'arte controlla a ogni sessione, invece di richieste sparse. |
| C21 | (Munus Zero S0, 2026-12-20) **Stato di gioco a livelli:** `GameState` = `profile` (permanente fra le run) + `domus` (casata: indicatori, debito, roster) + `run` (da S1), con il `CombatState` invariato dentro la run. Tipi in `engine/src/meta.ts`, partita nuova in `engine/src/game.ts` (`newGame`), valori iniziali in `content/data/domus/new-game.json` (GDD §9.1–9.2) e roster in `content/data/characters/starting-roster.json`. | Piano Munus Zero §3.1. |
| C22 | (S0) **Salvataggio:** formato `SaveFile { version, savedAt, game }` con catena di migrazioni (`engine/src/save.ts`, `fromSave` rifiuta salvataggi futuri o danneggiati). Archivio in IndexedDB tramite Dexie (`app/src/game/storage.ts`): uno slot vivo e 3 backup a rotazione; se lo slot vivo è illeggibile si carica il backup più recente. Salvataggio automatico a ogni modifica dello stato di gioco, mai a metà combattimento. Nessun DB ospitato. | Decisione D10 di Francesco. |
| C23 | (S0) **Schermate:** `/` apre il gioco (titolo o Domus, decisi dallo stato salvato); `?encounter=…` apre il banco di prova del combattimento del Gate 1 come prima (test, screenshot, bilanciamento). | Il combattimento singolo resta il banco di lavoro. |
| C24 | (Munus Zero, decisioni D1–D15 del 2026-12-20) Le decisioni di design della Fase 2 stanno nel piano, `docs/MUNUS-ZERO-PLAN.md` §7. In sintesi: carte della run in attesa fino al successivo Interlude (D1); a inizio run almeno una copia di ogni Core, durante la run nessun vincolo (D2); Munus Zero ripetibile, 65–70% di completamento al primo tentativo (D13); nomi provvisori Varro Nine, Iunia Vex, Aemilia Thread (D15). | Registro unico. |
| C25 | (Munus Zero S1, 2026-12-20) **Flatline a fine combattimento:** se lo scontro si vince mentre un alleato è ancora in Flatline (Toll non arrivato), l'alleato è rimesso in piedi dopo lo scontro come con Stabilize: 20% dei PS, +15 Stress, una Cicatrice casuale (RNG della run). Con la sconfitta tutto il party muore (§6.8). | Il GDD non dice cosa succede al Toll quando la timeline si ferma. |
| C26 | (S1) **Run e combattimento:** `reduceGame` (`engine/src/run.ts`) è la macchina della run (`map` → `combat` → `collect` → `map` … → `debrief` → `closeRun`). Gli scontri dei nodi sono normali `EncounterDef`: gli alleati scritti vengono sostituiti dai membri del party della stessa classe, con id = id del personaggio (`varro`, `iunia`, `aemilia`), nome breve, PS, Stress, Cicatrici e mazzo della run; i `firstTarget` dei nemici vengono rimappati. Seme dello scontro = hash(seme della run, seme del nodo). Alert della run +3 a combattimento più l'Alert del combattimento (§7.4). I nodi non ancora costruiti (Latibulum, evento) sono tappe vuote (`stub`). | Piano §3.2–3.4. |
| C27 | (S1) **Salvataggio e combattimento:** si salva all'ingresso del nodo (con lo scontro appena creato) e a ogni azione della run, mai durante lo scontro. Ricaricando a metà scontro si riparte dall'inizio dello stesso scontro. La schermata di combattimento usa lo stesso `reduce` del motore e consegna lo stato finale alla run con `collect`. | GDD §12.7. |
| C28 | (Munus Zero S2, 2026-12-20) **Mazzi della run** (`engine/src/deck.ts`). Fase `setup` all'inizio della run: `configureDeck` mette nella dotazione base una carta della collezione (copie possedute, classe giusta, al massimo 4 carte avanzate, al massimo 2 copie, almeno una copia di ogni Core) e la scelta resta sul personaggio. Al primo tentativo del Munus Zero il kit lo prepara la Lares (`deckPreset`: Arena Roar al posto di uno Shield Bash per Varro, Janus Gate al posto di un Ping per Iunia) solo nel mazzo della run, e non si configura. Dopo uno scontro con `reward` si apre la fase `reward`: ogni carta va al membro vivo della sua classe; **aggiungi** (mazzo ≤ 20, ≤ 2 copie), **sostituisci** qualsiasi carta, Core comprese anche l'ultima copia (D2), oppure **lascia** (D3). Le carte prese hanno `origin: 'run'`. | Decisioni E, D2, D3. |
| C29 | (S2) **Prototype del Munus Zero:** sei carte `source: 'prototype'` fatte solo con effetti già esistenti (il piano ne proponeva alcune con regole nuove, rimandate): Rusted Trident, Crowd Pleaser, Echo Shard, Hush Daemon (Program: −3 Stress a inizio turno), Back-alley Suture, Sedative Mist. Offerte fisse dopo i nodi 2 e 5 (`rewards.json`). Arte richiesta in REQ-015. | Contenuti come dati. |
| C30 | (Munus Zero S3, 2026-12-20) **Pilotaggio:** campo `drawOrder` sugli alleati di un incontro (carte messe in cima al mazzo di pesca, nell'ordine, il resto mescolato) accanto a `openingHand`. Le mani scritte valgono solo al primo tentativo guidato (`run.presetKit`); dai tentativi successivi `encounterFromRun` le toglie e il mazzo si mescola (§2.1 del piano). Il nodo 1 (`mz-cutter`) ha mani d'apertura scritte; il nodo 2 riusa quelle di §5.8. | Piano §3.4, D13. |
| C31 | (S3) **Lares:** battute in `content/data/munera/lares.json` (≤ 14 parole, controllato da Zod), con trigger su evento di dominio, nodo e campi del payload (`match`, `lte`, `gte`). `app/game/guide.ts` le confronta con gli eventi del motore e della schermata di combattimento; ogni battuta una volta, solo nel tentativo guidato. Nessun blocco di azioni (D5). Nuovo evento `CardOffered`. | Piano §3.5. |
| C32 | (S3) **Salvataggio v2:** `SAVE_VERSION = 2`, migrazione 1 → 2 che aggiunge `offers` alle run salvate prima di S2. | GDD §12.1.5. |

## D. Simulazioni (1.000 combattimenti per bot, `pnpm sim`)

| Incontro | Bot | Vittorie | Tick medi | PS persi | Flatline |
|---|---|---|---|---|---|
| Apertura (Cutter + Enforcer + 2 rinforzi) | random | 99,5% | 29,4 | 19,1% | 14,9% |
| | greedy | 100% | 19,0 | 37,2% | 2,8% |
| | heuristic | 100% | 20,9 | 18,9% | 0% |
| Élite Vigiles Optio + Enforcer | random | 94,2% | 42,3 | 35,9% | 59,7% |
| | greedy | 100% | 24,9 | 67,8% | 99,2% |
| | heuristic | 100% | 27,2 | 33,1% | 12% |
| Folla (4 nemici, 500 run) | random | 98,8% | 30,7 | 21,6% | 14,2% |
| | greedy | 100% | 18,0 | 41,3% | 7,8% |
| | heuristic | 100% | 18,8 | 20,6% | 0% |

_Aggiornate il 2026-12-20 dopo C18, A1, A2, A11 e il bilanciamento C19. Fascia §5.9 valutata sulla media greedy + euristico._

Target §5.9: normale 14–20 tick e 25–35% PS; élite 24–30 tick e 45–60%. Media greedy + euristico: apertura 20,0 tick / 28%; élite 26,1 tick / 50%. Entrambe nelle fasce.

## E. Sistema del mazzo nella run (deciso da Francesco il 2026-12-20, da implementare dopo il Gate 1)

1. **Dotazione base:** ogni personaggio parte con 8 carte, 2 copie di ciascuna delle 4 Core di classe.
2. **Configurazione a inizio run:** prima di partire, il giocatore può sostituire alcune Core con carte avanzate sbloccate in modo permanente nel corso del gioco (collezione).
3. **Carte della run:** durante il munus si guadagnano carte temporanee che spariscono a fine run.
4. **Scelta a ogni carta ottenuta:** ogni volta che si ottiene una carta (temporanea o permanente) il giocatore decide se aggiungerla al mazzo o usarla al posto di un'altra carta.
5. **Collezione permanente:** le carte avanzate ottenute stabilmente possono entrare nella dotazione base di un personaggio per le run successive.

Nel prototipo di combattimento esiste solo il punto 1 (`classes.json`) e un esempio del punto 2 nell'incontro di apertura (campo `deck` dell'alleato). Da chiarire più avanti: quante sostituzioni sono permesse a inizio run, tetto del mazzo (il GDD dice 20) e rapporto con Loadout, Implant e Prototype di §6.4.
