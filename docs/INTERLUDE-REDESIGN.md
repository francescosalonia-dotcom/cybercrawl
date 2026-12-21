# Interlude · riprogettazione "alla Citizen Sleeper"

Proposta di design, 2026-12-20. Stato: **approvato** (Francesco, 2026-12-20: Q1 su scheda, Q2–Q6 "Approvo tutto"). Si costruisce dopo la Tappa D, fette I1–I4.

Mockup (segnaposto, non arte): `interlude-redesign/mockup-citta.png` e `mockup-luogo-subura.png` nella cartella del progetto.

Riferimenti: GDD §8 (tesserae, luoghi, orologi), DECISIONS C55–C61 (Interlude com'è oggi), schermate attuali in `ui-review/png/10, 22–27`, immagini di Citizen Sleeper mandate da Francesco.

## 0. Che cosa cambia, in breve

| Oggi | Dopo |
| --- | --- |
| Una pagina sola con tutte le schede dei luoghi affiancate (Tablinum, Fabrica, Atrium, … in colonne) | **Vista della città**: un panorama di Roma 2111 con la Domus Vettia in primo piano e i luoghi come segnaposti cliccabili |
| Le azioni sono riquadri di testo con la tabella degli esiti | **Vista del luogo**: sfondo a tutto schermo dell'ambiente, 2–4 azioni distribuite attorno a un punto focale, collegate da linee sottili (come le schede di Citizen Sleeper) |
| Ogni azione si risolve con un dado, subito | Due tipi di azione: **a un dado** (come oggi) e **Opere**, azioni a più successi con un orologio di avanzamento, spesso con una scadenza in Interlude, che decidono un pezzo di storia |
| Gli orologi del mondo sono una lista | Gli orologi vivono nel luogo a cui appartengono (Exactores al Tablinum, Collegia Uprising nella Subura), più un nastro riassuntivo sulla città |

Le regole delle tesserae (d6 + statistica, fasce ≤3 / 4–5 / 6–8 / 9+, Fortuna, bruciare, Cracked, Unstable, Burned) restano identiche. Cambia l'interfaccia e si aggiunge un tipo di azione.

## 1. La vista della città

**Che cosa si vede.** Un'illustrazione panoramica a tutto schermo (vedi REQ-050): la Domus Vettia in sezione in primo piano a sinistra, la Subura che scende in basso, il Forum e le Thermae sullo sfondo sotto la pioggia. Su ogni luogo un **segnaposto** (anello sottile con icona, come i pin di Citizen Sleeper) e, al passaggio del mouse, nome e una riga di descrizione in alto a sinistra (*TABLINUM · Where the house keeps its debts*).

**I segnaposti dicono lo stato del luogo senza aprirlo:**

- pallino giallo zolfo = c'è un'Opera in corso lì; un arco attorno all'anello mostra quanto manca alla scadenza (come l'arco rosso del pin in Citizen Sleeper);
- punto esclamativo = una scena o una carta in attesa (udienza, Crisis);
- anello spento e lucchetto = luogo chiuso (Munus Zero, Subura in sommossa, Atrium prima del Lustrum I).

**Interfaccia fissa sopra il panorama** (sottile, ai bordi, per lasciare libero il centro):

- **in alto al centro: il vassoio delle tesserae**, i dadi con l'iniziale del cliente sotto e la qualità come bordo (incrinato, instabile, bruciato). Fortuna e Bruciare stanno ai due lati del vassoio, come Push e Glitch in Citizen Sleeper. Il vassoio è lo stesso in città e nei luoghi;
- **in alto a destra: gli indicatori** (Denars, Fides, Mens, Dignitas, Invidia, Components) in una riga compatta;
- **in basso a sinistra: il nastro degli orologi** (orologi del mondo e Opere in corso, con la scadenza);
- **in basso a destra: la Kalends** (*Interest due 600* · Pay · Miss) e il pulsante **End the Interlude**. È la porta d'uscita, come "riposare" a fine ciclo.

**Le carte della Domus** a inizio Interlude (C55) si aprono sopra la città, una alla volta, prima che il vassoio si sblocchi: la regola *The house needs an answer first* resta, ma visivamente è una carta al centro sul panorama oscurato.

## 2. La vista del luogo

**Che cosa si vede.** Lo sfondo dell'ambiente a tutto schermo (REQ-051, uno per luogo), con un punto focale nel centro (lo scrittoio del Tablinum, il banco di Gallus, il lettino del Valetudinarium). Le azioni sono **schede** posate ai lati e in basso, legate al punto focale da linee sottili con nodi circolari. Il vassoio delle tesserae resta in alto; sotto il vassoio, **Leave** per tornare alla città.

**Ogni scheda d'azione ha:**

- un'etichetta in alto: **One die** (si risolve subito), **Repeatable** (si può rifare nello stesso Interlude con un'altra tessera), **Opus** (Opera a più successi) o **Critical** (decisiva: una volta sola, chiude una strada);
- nome, statistica a destra (*VOICE*, *CRAFT*), testo di una o due frasi;
- lo **slot della tessera**. Le tesserae sono già tirate a inizio Interlude (come oggi), quindi l'esito non è un azzardo ma una scelta: appena si prende una tessera, ogni scheda del luogo mostra **che cosa farebbe quella tessera lì**, con la somma e la fascia (*IUNIA 6 + 2 = 8 · SUCCESS: −20 Stress*; per le Opere *+1 segmento*). È la versione nostra delle percentuali di Citizen Sleeper: lì il dado dà una probabilità, qui la fascia è certa e il rischio sta nel decidere dove spendere le tessere buone. La tabella ≤3/4–5/6–8/9+ che oggi riempie la scheda si legge al passaggio del mouse. Un'etichetta riassume la scheda per una tessera media: **SAFE** (una Complicazione costa poco), **RISKY**, **DANGER** (una Complicazione fa male);
- il **costo** (denars, Components) sotto lo slot, se c'è.

**Quante schede per luogo:** al massimo 4, così il luogo respira. Oggi il Valetudinarium ne ha 4 (Fit, Remove, Treat, Detox), gli altri 1–3; con le Opere si arriva a 2–4. Se in futuro un luogo ne ha di più, si dividono per personaggio (Livia / Dr. Prisca) come stanze dello stesso luogo.

**Personaggi.** Ogni luogo ha il suo personaggio della Domus (GDD §8.5): Vell al Tablinum, Gallus in Fabrica, Livia al Valetudinarium, Sextus nella Subura, Aurelia alle Thermae, Quintilla al Lararium. Nella vista del luogo il ritratto sta di lato, piccolo, e la sua battuta d'ingresso (≤ 14 parole) cambia con lo stato delle sue Opere. Ritratti segnaposto finché non arriva l'arte (REQ-052, P3).

## 3. Le Opere (azioni a più successi)

### 3.1 Regola

Un'**Opera** (*Opus* nell'interfaccia; testo di gioco in inglese, *Opus* è il solo latinismo della scheda) è un'azione con un **orologio di avanzamento** di 3–8 segmenti. Si investono tessere a più riprese; ogni tessera tira come sempre e la fascia decide quanto avanza:

| Fascia | Avanzamento | Note |
| --- | --- | --- |
| ≤3 Complicazione | 0 | più il costo dell'Opera (Stress, Invidia, denars o un orologio di minaccia) |
| 4–5 Successo con costo | +1 | più il costo |
| 6–8 Successo | +1 | |
| 9+ Eccezionale | +2 | |

- Si possono mettere **più tessere nella stessa Opera nello stesso Interlude** (salvo Opere *una tessera per Interlude*, segnate).
- Alcune Opere hanno una **scadenza**: *N successi entro M Interlude*. L'arco attorno al segnaposto e sulla scheda mostra gli Interlude rimasti. A fine Interlude, se la scadenza scade e l'orologio non è pieno, l'Opera **fallisce** e si applica il suo esito di fallimento.
- Altre Opere non hanno scadenza ma **corrono contro un orologio di minaccia** (es. la vista di Gallus che cala di un segmento a ogni Interlude): chi si riempie prima decide l'esito.
- Altre ancora sono **aperte**: nessuna fretta, si riempiono quando si vuole (Your Father's Ledger).
- **Esiti:** a orologio pieno si applica l'esito di successo; a scadenza (o minaccia piena) quello di fallimento. Gli esiti usano gli `Effect` già esistenti (indicatori, alleanze, orologi, oggetti, reclute, tratti) più **flag** in `domus.flags`, che carte della Domus, scene, contratti e Comitia sanno già leggere come condizioni. Così un'Opera **apre** sviluppi (una scena, un'altra Opera, un contratto, un'opzione ai Comitia) e ne **chiude** altri.
- **Esclusioni:** due Opere possono escludersi a vicenda; quando si investe la prima tessera in una, l'altra si chiude (la scheda lo dice prima: *Starting this closes "Aurelia's Votes"*). È il modo più leggibile per "precludere".
- **I munera possono spingere un'Opera**: un contratto firmato per un patrone o un esito del munus aggiunge +1 a un'Opera legata (es. un munus per i Collegia +1 a *Sextus's Protection*). Leggero, al massimo +1 per munus.
- **Niente azzardo nuovo:** le fasce restano deterministiche una volta tirate le tesserae, come oggi; l'incertezza sta nel tiro di inizio Interlude e in quanti Interlude restano.

### 3.2 Ritmo

Nel Lustrum I ci sono 4 Interlude (uno dopo ogni munus) e 4–6 tessere per Interlude. Con statistica 1 una tessera tirata a caso avanza un'Opera di ~0,67 segmenti in media; un'Opera da 5 segmenti in 3 Interlude chiede quindi 2–3 tessere a Interlude, cioè circa metà del vassoio. Così si può portare avanti **una o due Opere alla volta**, sacrificando qualcosa (Detox, Stabilize, la trattativa): è la tensione che Citizen Sleeper ha tra lavorare per i soldi e coltivare le storie. Valori provvisori in `rules.ts`, da tarare con `sim:campaign`.

### 3.3 Le Opere del Lustrum I (prima stesura)

Otto Opere, una o due per luogo, ricavate dagli archi dei personaggi del GDD §8.5 e dagli orologi del §8.4. Testi definitivi in inglese al momento di scriverle.

| Opera | Luogo · stat | Orologio · tempo | Successo | Fallimento | Apre / chiude |
| --- | --- | --- | --- | --- | --- |
| **Your Father's Ledger** | Tablinum · Voice/Streets | 6 · aperta | La rivelazione sull'origine del debito (già scritta in L14) e Memoria +2 | — | Sostituisce l'orologio di storia di oggi (C59). Apre *Vell's Offer* |
| **Vell's Offer** | Tablinum · Voice | 4 · entro 2 Interlude | Vell consolida la riga più cara: interesse −1% | Vell vende la nota alla Cornelia: interesse +0,5% e scena del Tribuno Rufus | Apre la scena di Rufus o quella di Vell alleato |
| **Gallus's Last Work** | Fabrica · Craft | 5 · contro *Gallus's Sight* (4, +1 a Interlude) | Prototype unico *Gallus's Edge* in collezione pulito | Gallus perde la vista: Upgrade costa +1 Component per il resto del Lustrum | Successo apre *Teach the Hands* (Lustrum II) |
| **Where the Pegs Go** | Valetudinarium · Craft | 5 · entro 3 Interlude | Livia rivela il giro del pegno: si può riscattare un impianto pegged; arriva Dr. Prisca | La Claudia se ne accorge: Invidia +6, prezzi del Valetudinarium +20% | Esclude *Prisca's Bargain* |
| **Prisca's Bargain** | Valetudinarium · Voice | 3 · Critical, entro 2 Interlude | Pignus Vitae al 50%: un cliente torna dalla Flatline una volta | Alleanza Claudia −10 | Esclude *Where the Pegs Go* |
| **Sextus's Protection** | Subura · Streets | 5 · entro 3 Interlude | Alleanza Collegia +10, *Collegia Uprising* −2 e si ferma per un Lustrum | Uprising +2 | Esclude *Aurelia's Votes*; flag per l'opzione Collegia ai Comitia |
| **Aurelia's Votes** | Thermae · Voice | 6 · entro 3 Interlude | Alleanza Curia +10, Invidia −15 una volta (immunità) | Dignitas −10, Aurelia ostile | Esclude *Sextus's Protection*; flag per l'opzione Flavia ai Comitia |
| **The Voice in the Net** | Lararium · Resolve | 4 · aperta, solo con un caduto nei Manes | Scena con il caduto (ultime parole), Memoria +3, Mens +10 | — | Apre la catena di Quintilla (Lustrum II) |

**Come sono state costruite (I3, C65):** *Gallus's Edge* è il Prototype raro della classe del cliente che chiude l'Opera, non una carta nuova; il Pignus Vitae riusa il beneficio della Devotio (prima Flatline stabilizzata gratis) una volta; *Where the Pegs Go* riscatta tutti i pegni e, se fallisce, dà Invidia +6 e Claudia −5 invece del rincaro; le flag per i Comitia diventano +10 di alleanza in più quando si sceglie Collegia o Flavia; *The Voice in the Net* si chiama *A Voice in Numinet* (nome entro 4 parole). Un contratto riuscito per i Collegia o la Flavia avanza di un segmento l'Opera di quel patrono (Q4).

**I4 (C71):** le occasioni (*Pegs*, *Prisca*, *Sextus*, *Aurelia*) se nessuno le avvia decadono senza conseguenze; le minacce (*Vell*, *Gallus*) mordono comunque. La coppia del Valetudinarium compare dal secondo munus.

Le azioni a un dado di oggi restano tutte (Negotiate, Stabilize, Upgrade, Recruit, Hold audience, Fit, Remove, Treat, Detox, Offer, Consult, Blow off steam, Sell, Browse, Forumnet, Footage, Court a Toga). *Hold audience* continua a mettere una scena sul tavolo; alcune Opere nascono proprio da quelle scene.

## 4. Gli orologi del mondo

- **Exactores Arrive** al Tablinum, **Collegia Uprising** nella Subura, **Praetorian Purge** e **Numinet Eclipse** (Lustrum II) nei loro luoghi. Restano orologi di minaccia che avanzano da soli; le Opere li frenano (*Sextus's Protection*).
- **Your Father's Ledger** smette di essere un orologio del mondo e diventa un'Opera aperta del Tablinum (stessa rivelazione, stesso numero di segmenti; il riempimento oggi automatico per ogni tessera al Tablinum o all'Atrium diventa una scelta).
- Sulla città il nastro in basso a sinistra li elenca tutti, minacce e Opere, ordinati per urgenza.

## 5. Stato, motore, interfaccia (per quando si costruisce)

- **Contenuti:** `src/content/src/data/domus/opera.json` (id, luogo, stat, segmenti, scadenza, minaccia, una-tessera-per-Interlude, condizioni per comparire, costo per fascia, esiti di successo e fallimento, esclusioni, link ai munera). `locations.json` guadagna per ogni azione il tipo (`one-die`, `repeatable`, `critical`) e per ogni luogo il fondale, il personaggio e la posizione del segnaposto sul panorama (coordinate normalizzate).
- **Motore:** `src/engine/src/opera.ts` con `investTessera`, `settleOpera` (a fine Interlude: scadenze, minacce, esiti), `operaOffers` (quali compaiono, derivate dallo stato come la bacheca). Stato in `domus.opera` (progresso, Interlude rimasti, esito), campo opzionale: il salvataggio resta v4 (C64). Il Father's Ledger tiene il suo orologio del mondo come avanzamento. Test in `tests/keywords.test.ts` e una riga in DECISIONS.
- **Anteprima della tessera:** calcolata dal motore (`tesseraPreview(game, tessera, actionId)`), non in React: valore + statistica + modificatori (Cracked, Unstable, Ataraxia) → fascia ed effetti, o segmenti per le Opere.
- **UI:** `Interlude.tsx` si divide in `CityView`, `PlaceView`, `TesseraTray`, `ActionCard`, `OpusCard`, `ClockRibbon`, `KalendsPanel`. Navigazione da tastiera conservata per `smoke:meta`: numeri per le tessere, frecce per i luoghi, Invio per assegnare, Esc per Leave.
- **Sim:** il bot greedy di `sim:campaign` sceglie un'Opera per Interlude se ha tessere libere dopo le azioni di sopravvivenza.

## 6. Arte (richieste proposte, da attivare all'approvazione)

- **REQ-050 · `bg.domus.city`** — panorama 3840×2160, opaco, senza figure né scritte: la Domus Vettia in sezione a sinistra (stanze leggibili per i segnaposti: Tablinum, Atrium, Lararium, Valetudinarium, Fabrica), la Subura sotto, Forum e Thermae in lontananza, pioggia, travertino, un accento giallo zolfo. Centro alto quieto per il vassoio. Rome/cyber ≈ 40/60. P2.
- **REQ-051 · `bg.place.<luogo>`** — otto fondali 3840×2160 (tablinum, atrium, lararium, valetudinarium, fabrica, subura, forum, thermae), un punto focale al centro, fasce laterali e basse scure e quiete per le schede. P2.
- **REQ-052 · `portrait.<personaggio>`** — ritratti a mezzo busto 768×1024 con trasparenza: Vell, Gallus, Livia, Prisca, Sextus, Aurelia, Quintilla, Rufus. P3.

Fino alla consegna: panorama segnaposto (carta scura con le sagome dei luoghi) e fondali dei luoghi in tinta unita con grana; il gioco passa all'arte da solo alla consegna, come per gli altri sfondi.

## 7. Fette proposte (dopo la Tappa D)

| Fetta | Contenuto |
| --- | --- |
| I1 | Vista della città e vista del luogo con le azioni di oggi, vassoio con le probabilità, segnaposti; nessuna regola nuova |
| I2 | Motore delle Opere, salvataggio v5, Father's Ledger migrato, 2 Opere (Ledger, Vell's Offer) |
| I3 | Le altre 6 Opere, esclusioni, link ai munera e ai Comitia, ritratti segnaposto |
| I4 | Bot e taratura con `sim:campaign`, smoke da tastiera, screenshot |

## 8. Domande (tutte decise)

| # | Domanda | Proposta |
| --- | --- | --- |
| Q1 | Il "turno di gioco" delle Opere è l'Interlude o un giorno? | **Deciso (Francesco, 2026-12-20): l'Interlude**, 4 per Lustrum, un solo tiro di tesserae ciascuno |
| Q2 | Un panorama solo (casa + città) o due livelli (prima la Domus in sezione, poi la città)? | **Approvata:** Uno solo: un'immagine, un clic in meno, la casa che "guarda" la città |
| Q3 | Una Complicazione può far **perdere** segmenti a un'Opera? | **Approvata:** No: costa qualcosa ma non toglie progresso; la punizione è la scadenza. Si può aggiungere su Opere specifiche |
| Q4 | I munera spingono le Opere (+1 al massimo per munus)? | **Approvata:** Sì, leggero |
| Q5 | Citizen Sleeper mostra probabilità perché il dado lascia un margine di caso; qui la fascia è certa appena vedi la tessera. Va bene così, o vuoi un margine di caso anche dopo la scelta? | **Approvata:** Restare deterministici: si pianifica, come in combattimento con la mano successiva visibile |
| Q6 | Le Opere del §3.3 vanno bene come prima stesura, o ci sono storie che vuoi tu al loro posto? | **Approvata:** Partire da queste otto |
