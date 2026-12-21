# Piano tecnico · Fase 3, Cursus (la campagna vera)

Stato: **domande D1–D16 decise da Francesco il 2026-12-20** (§8). **Fatto:** L0 (C45: il passo del ciclo si ricava dallo stato e la Kalends resta in coda all'Interlude), L1 (C46: i template di munus sono `MunusDef` con `generate`, non un tipo a parte; 4 colonne per atto = 3 di scelta + Latibulum), L2 (C47: anche la bacheca si ricava dallo stato invece di `cursus.offers`), L3 (C48: Target del Lustrum come `kind: 'boss'`, Damnatio controllata a ogni Kalends da Lustrum I, `cursus.ended` facoltativo senza migrazione, Starter Trio, `pnpm sim:campaign` v0). **Tappa A chiusa.** L4 (C49: Vigiles Alert con soglie, pattuglie, rinforzi, Lockdown, bottino e Alert di partenza; Munus Zero escluso), L5 (C50: offerte dai pool per rarità sulle classi vive, élite con due offerte, Rare garantita al Target del Lustrum, 12 Prototype nuovi), L6 (C51: zaino a 12 slot, `useItem` in combattimento, 8 Votive con trigger, shard venduti a casa), L7 (C52: Curio con una tessera per cliente per atto, d6 + statistica con le fasce della Domus, complicazione +10 Alert), L8 (C53: carte `+` ricavate dal campo `upgrade`, Refine come scelta della notte, Fabrica Upgrade, Black Market e Ferrer; impianti del Ferrer rimandati a L12), L9 (C54: 9 nemici, 18 incontri tutti nelle fasce §5.9 con PS tarati per incontro, cinque template). **Tappa B chiusa.** L10 (C55: carte della Domus a inizio Interlude che bloccano la casa finché non hanno risposta, Fortuna e bruciare, deposito per gli oggetti vinti a casa), L11 (C56: Atrium con Recruit e Hold audience, roster a 5, tratti §6.9, salari degli Auctorati; scene nel formato delle carte evento), L12 (C57: sei impianti con campi letti dal motore, Valetudinarium, pegno Claudia ripreso alla Kalends saltata, Blind Eye sull'intento più lontano, quarta Cicatrice), L13 (C58: Manes, lutto, Memoria per esito e livelli dei caduti, Engram = carta più giocata in versione + con Echo, 8 Imagines nel profilo, Lararium, talenti ai livelli 2 e 4), L14 (C59: soglie §9.1 all'inizio dell'Interlude, carte Crisis sempre per prime, Uprising e Father's Ledger, Subura, Forum e Thermae, tratto Hooked). **Tappa C chiusa.** L15 (C60: Clamor nel combattimento con anteprima esatta, compenso Spectacle a successo pieno, footage venduto al Forum). L16 (C61: Brutus Kael a due fasi con Call Gladiators e voto della folla sulla timeline che spende il Clamor, template The Ludus, Comitia I con debito a un solo patrono all'1,5%), L17 (C62: tabella D14 in `sim:campaign`, Extract dei bot, Rest 40% sui contratti, compensi −25%, Brutus 300 PS e tridente 30; Lustrum chiuso 88% fuori fascia per la regola delle tre Kalends di fila, da decidere al Gate 3). **Tappa D chiusa, Gate 3 aperto: playtest di Francesco su un Lustrum intero.** Tappa E avviata il 2026-12-21: L18 (C66: Mimus con Clamor come costo, passiva Stage Presence, 16 carte, sblocco al primo Spectacle vinto, squadra con il Mimus a 1 punto dalla base), L19 (C67: costrutti con `op: 'construct'`, al massimo 2, distrutti senza Flatline; Faber con passiva Field Rig e 16 carte, sblocco con la carta della Domus di Gallus; squadra con il Faber a +3 punti dalla base), L20 (C68: Speculator con Long Eye, Light Fingers ed estrazione di emergenza anche in Lockdown, `op: 'loot'`, sblocco al primo contratto vinto a Ostia; squadra con lo Speculator a −3 punti dalla base), L21 (C69: `pnpm sim:parties` sulle 20 squadre, cure del Mimus, dello Speculator e del Mender Drone ritoccate, bot che usa lo zaino; 16 squadre nel minimo, fuori le quattro con l'Augur e senza Medicus, scelta rimandata a Francesco). **Tappa E chiusa.** Fonti: GDD §4, §6–§10, §11, §12.4–12.7, §13.6; `docs/MUNUS-ZERO-PLAN.md` (formato e architettura su cui si costruisce); `docs/DECISIONS.md` fino a C44; codice su `main` dopo la PR 16.

Il Gate 2 è chiuso (playtest del Munus Zero riuscito, 2026-12-20). Questa fase porta il gioco da una run guidata a **una campagna**: munera generati su mappe a nodi con bivi, la Domus con tutti i luoghi, carte evento e orologi del mondo, il ciclo del Lustrum con Kalends, boss e Comitia, e le tre classi mancanti.

**Decisioni già prese da Francesco (2026-12-20), valide per tutta la fase:**

- **Difficoltà punitiva.** Gli stermini al Target restano; nessun ammorbidimento. Le fasce di bilanciamento di §6 sono scritte per un gioco duro.
- **Arte in parallelo.** Ogni asset nuovo entra nel manifest con un **ingombro segnaposto** (blocco con sagoma, colore e chiave leggibili in modalità sviluppo) e una richiesta in `art/REQUESTS.md`. Nessuna fetta aspetta l'arte.
- **Flusso delle PR.** Una PR per fetta; Claude la unisce in `main` quando test, typecheck e smoke sono verdi, poi manda il link di anteprima.

## 1. Perimetro

**Obiettivo della fase (Gate 3, GDD §13.6):** dal Munus Zero si arriva alla fine del **Lustrum I** senza ricaricare la pagina: quattro munera scelti dal Tablinum su mappe generate, Interlude completi fra l'uno e l'altro, quattro Kalends, il boss **Brutus Kael** e i **Comitia I** che scelgono chi compra il debito. Il gioco è mostrabile a persone esterne. Le tre classi nuove arrivano subito dopo, nella stessa fase (Tappa E), sopra un Lustrum già bilanciato.

**Dentro:** generatore di mappe (3 atti, bivi, Latibulum a fine atto); munera dal Tablinum con tipi, patroni e contratti; preparazione (squadra di tre da un roster di cinque, kit, zaino); tutti i tipi di nodo (Elite, Curio, Black Market, Ferrer, Latibulum casuale); Vigiles Alert con soglie; Prototype per rarità, Votive, consumabili; Refine; la Domus con gli otto luoghi del GDD §8.3, tesserae complete (Fortuna, bruciare), orologi del mondo, carte evento della Domus, personaggi con archi brevi; reclutamento e panchina; cromo e impianti; morte e lascito (Manes, Engram, Memoria, lutto); Imagines; soglie degli indicatori; Clamor e munera Spectacle; boss del Lustrum I; Comitia I; Damnatio Memoriae; Faber, Mimus e Speculator; bot che giocano un Lustrum intero.

**Fuori (Fase 4 o dopo, con un piano a parte):** contenuti dei Lustra II e III (distretti, fazioni, boss Prefetto Lucan e finale, Comitia II e III), i finali tranne Damnatio Memoriae, Endless, Clausulae, Pignus Vitae, Net Dive, PixiJS, audio, Electron e Steam. I tipi lasciano spazio a tutto questo: un Lustrum II deve essere solo contenuto JSON (domanda D1).

## 2. La campagna a colpo d'occhio

### 2.1 Il ciclo

```
Munus Zero (fatto) ─▶ Lustrum I ─────────────────────────────────────────────────────────────▶ Comitia I ─▶ Lustrum II (Fase 4)
                       │
                       └─ ×4 ─ Interlude ─▶ Tablinum: 3 contratti ─▶ Preparazione ─▶ Munus (3 atti) ─▶ Debrief ─▶ Kalends
                                                                                         ▲ munus 4 = Target boss (Brutus Kael)
```

| Passo | Dove | Cosa succede | Nuovo in questa fase |
|---|---|---|---|
| Interlude | Domus | Tesserae sui luoghi, 1–2 carte evento, orologi che avanzano, dialoghi | Otto luoghi, Fortuna, bruciare, eventi, orologi |
| Contratto | Tablinum | Il Publican offre tre munera (tipo, patrono, distretto, compenso, clausola) | Tutto |
| Preparazione | Domus | Tre clienti dal roster, kit di ciascuno, impianti, zaino | Scelta della squadra, zaino |
| Munus | Mappa | Approach, Infiltration, Extraction; Latibulum a fine atto; Target | Mappa generata, tutti i nodi, Alert pieno |
| Debrief | Domus | XP e livelli, Cicatrici e morti, bottino, Prototype in attesa, Memoria | Engram, Manes, lutto, alleanze |
| Kalends | Tablinum | Interessi, mantenimenti (Aurum, Auctorati), salto con Exactores | Mantenimenti, orologio Exactores, Damnatio |
| Comitia I | Atrium | Scena irreversibile: chi compra il debito | Tutto |

### 2.2 Cosa significa "punitivo" in numeri

- **Party sterminato** (§6.8): bottino perso, Denars −15%, Fides −20, Mens −15, Invidia +10, i tre clienti morti per sempre. Il munus conta come uno dei quattro del Lustrum: **non si rigioca**. Subentra la panchina; se il roster è vuoto il Publican manda lo **Starter Trio** a credito (+1.500 di debito per cliente, come C43).
- **Kalends saltata:** interessi sul capitale, `missed` +1 e un segmento di *Exactores Arrive*. **Tre Kalends saltate di fila = Damnatio Memoriae**: fine della casata (domanda D2 su cosa resta).
- **Abbandono** solo ai Latibula: compenso al 40%, Dignitas −6, Invidia del patrono +4 (§7.9). Il munus conta.
- **Nessuna rete di sicurezza nascosta:** niente sconti dopo una serie di sconfitte. La curva di difficoltà si abbassa solo con ciò che il giocatore costruisce (collezione, Imagines, livelli, impianti).

## 3. Architettura

Valgono tutte le regole di `CLAUDE.md`: stato JSON puro, casualità solo da `rng` nello stato, contenuti solo JSON, una regola nuova = funzione nel motore + test + riga in `DECISIONS.md`.

### 3.1 Lo stato cresce, non cambia forma

`GameState` resta a tre livelli (`profile`, `domus`, `run?`, C21). Si aggiungono campi, non livelli:

```
GameState
├─ profile        + classi sbloccate, Imagines, Engram, statistiche per Damnatio e record
├─ domus          + cursus (Lustrum, munus, passo del ciclo, contratti offerti), orologi, alleanze, Comitia, Manes
│                 + roster fino a 5 con impianti, talenti, panchina
└─ run?           + mappa generata (salvata nello stato), atto, tessere di run, zaino, Votive, contratto
   └─ combat?     CombatState, con tre aggiunte: oggetti, Clamor, costrutti (Faber)
```

Moduli nuovi nel motore, accanto a quelli del Munus Zero:

| Modulo | Contenuto |
|---|---|
| `engine/cursus.ts` | Macchina del ciclo del Lustrum (`domus.cursus.step`), offerte del Tablinum, preparazione, fine Lustrum, Comitia, Damnatio |
| `engine/mapgen.ts` | Generatore di mappe puro: `(template, lustrum, seed) → MapDef` |
| `engine/nodes.ts` | Curio, Black Market, Ferrer, Refine (oggi Latibulum ed eventi stanno in `run.ts`, che si alleggerisce) |
| `engine/items.ts` | Zaino a slot, consumabili, Votive |
| `engine/chrome.ts` | Impianti: slot, Load, soglia di Resolve, pegno, effetti che entrano nell'incontro |
| `engine/legacy.ts` | Morte e lascito: Manes, Engram, Memoria, lutto |
| `engine/clocks.ts` | Orologi del mondo e loro conseguenze |

`reduceGame` resta l'unico ingresso: smista a `cursus`, `domus`, `run` o `combat` secondo lo stato.

### 3.2 La macchina del ciclo (`domus.cursus`)

Come per la run (C22), il flusso è una regola di gioco nel motore, pilotabile da bot e test. Niente XState.

```
interlude ──endInterlude──▶ contract ──signContract──▶ prepare ──setOut──▶ (run.phase …) ──closeRun──▶ debrief
    ▲                                                                                                     │
    └──────────────────── kalends ◀── (dopo ogni munus) ◀────────────────────────────────────────────────┘
                              └─ dopo il munus 4 del Lustrum ──▶ comitia ──▶ interlude del Lustrum successivo
                              └─ terza Kalends saltata di fila ──▶ damnatio (fine casata)
```

| Passo | Azioni valide | Note |
|---|---|---|
| `interlude` | `assignTessera`, `useFortuna`, `burnTessera`, `chooseEvent`, `endInterlude` | Gli eventi della Domus vanno risolti prima di `endInterlude` |
| `contract` | `signContract(offerIndex)` | Tre offerte tirate a inizio passo con `domus.rng`; al munus 4 l'unica offerta è il boss |
| `prepare` | `pickParty`, `configureDeck`, `packItem`, `setOut` | Esattamente tre clienti attivi; il kit come in S2 |
| `debrief` | `closeRun` | Esiste già; si aggiungono Engram, Manes, alleanze |
| `kalends` | `payKalends`, `skipKalends` | Esiste già come parte dell'Interlude: si separa in un passo proprio, alla fine del ciclo come nel GDD §4 |
| `comitia` | `chooseComitia(option)` | Scena irreversibile, poi Lustrum +1 |
| `damnatio` | `newHouse` | Schermata di fine; cosa resta nel profilo: D2 |

Il Munus Zero diventa il caso particolare `lustrum: 0`: un solo contratto possibile, mappa scritta a mano, nessun passo `contract`. Non si riscrive.

### 3.3 Generatore di mappe

- **Forma** (GDD §7.1, domanda D3): tre atti; in ogni atto alcune colonne di nodi con 2–3 corsie; l'ultima colonna di ogni atto è un **Latibulum** obbligatorio a nodo singolo (tutte le strade convergono); dopo il terzo atto il **Target**.
- **Algoritmo:** corsie con archi solo verso la colonna successiva, al più verso le corsie adiacenti, senza incroci (come le mappe a corsie dei deckbuilder a nodi). Ogni nodo è raggiungibile dal primo e porta al Latibulum.
- **Tipi di nodo** pesati come §7.2 (Combat 45, Elite 10, Event 15, Curio 10, Market 8, Ferrer 7, Latibulum 5) e modificati dal tipo di munus (§7.8: Raid più combattimenti, Data Run più Curio). **Vincoli:** prima colonna di ogni atto sempre Combat; nessuna Elite nell'atto 1; mai due Elite di fila sullo stesso percorso; al massimo un Market per atto; almeno un Event per atto; ogni percorso ha almeno due combattimenti per atto.
- **Contenuto dei nodi:** l'incontro si sceglie da **pool** del template (distretto, fazione, fascia di atto) con `run.rng`; l'evento dal mazzo di eventi di run filtrato dalle condizioni; il bottino scala con atto e Alert.
- **La mappa si salva nello stato** (`run.map`), non si rigenera: così un salvataggio resta valido anche se cambiano pool o pesi.
- **Visibilità** (D5): l'atto corrente mostra i tipi dei nodi; gli atti successivi solo la forma. L'Imago *Spy* rivela un nodo per atto.
- **Test di proprietà** su 10.000 semi: raggiungibilità, vincoli, frequenze entro ±3 punti dai pesi, determinismo (stesso seme = stessa mappa).

### 3.4 Contratti e tipi di munus

Un **`MunusTemplateDef`** (JSON) descrive un tipo di contratto: tipo (§7.8), patroni possibili, distretti, pool di incontri per atto, pool di eventi, Target, compenso (forbice), XP, modificatori dei pesi della mappa, clausola facoltativa. Il Tablinum tira tre offerte diverse fra i template consentiti dalle condizioni (Dignitas, alleanze, flag, Lustrum). L'offerta mostra: tipo, patrono, distretto, compenso, rischio (stelle calcolate dai pool), una riga di testo del Publican (≤ 14 parole).

Per il Lustrum I bastano **cinque template**, uno per tipo, nei distretti Subura e Ostia (GDD §4): *Raid* (Cornelia), *Retrieval* (Collegia), *Data Run* (Augurum), *Spectacle* (Flavia), *Culling* (Claudia). Il munus 4 è sempre il template boss *The Ludus* (Brutus Kael).

### 3.5 Il munus completo

- **Alert pieno** (§7.4): +3 a combattimento, +5 rumoroso (Furor, fuga, esplosivi), +10 Curio fallito, −20 Calm. Soglie: 30 rinforzo nei combattimenti normali (un nemico in più dal pool dell'incontro), 60 élite più frequenti e ricompense +20%, 90 Prototype di rarità più alta, 100 **Lockdown** (si va al Target, niente estrazione). Bottino +10% ogni 20 punti. Alert di partenza da Invidia (§9.4).
- **Ricompense per rarità** (§7.6): un Prototype su tre, distribuiti sulle classi del party, Common 60 / Uncommon 32 / Rare 8 spostati dall'Alert; Elite due scelte e un Votive; boss un Rare garantito, un Votive e Memoria.
- **Zaino** (§7.5): 12 slot condivisi, Components a 10 per slot, consumabili a 3 per slot. Zaino pieno = scelta di cosa lasciare.
- **Consumabili in combattimento:** nuova `CombatAction` `useItem(itemId, targetId)`, a costo 1 Tempo nel turno di un alleato (proposta, PROVISIONAL). Stim Injector, Crash Kit, Mulse Tab, Cooling Gel (§11.5).
- **Votive:** passive per tutto il munus, espresse con gli `Effect` esistenti più un trigger (`combatStart`, `munusStart`, `firstAttack`).
- **Curio** (§7.7): una tessera per cliente per atto, ricaricata al Latibulum; d6 + statistica con le soglie della Domus. Esiti come `EventEffect`.
- **Black Market:** compra Prototype (per rarità), consumabili, Components e impianti con i Denars raccolti nella run; prezzi +10% con Invidia ≥ 40.
- **Ferrer:** monta o rimuove impianti trovati, cura PS o Stress a pagamento; tiro Craft, il fallimento dà una Cicatrice (§6.5).
- **Refine** al Latibulum: potenzia una carta del mazzo della run. Ogni carta ha una versione `+` nel JSON (`upgrade: { … }` con gli stessi `Effect`). Le Core potenziate in run tornano normali a fine run; un Prototype potenziato resta potenziato se stabilizzato.

### 3.6 La Domus completa

| Luogo | Azioni (stat) | Fetta |
|---|---|---|
| **Tablinum** | Read the Ledger; Negotiate (Voice); **Choose a contract** (passo `contract`) | L2, già in parte |
| **Atrium** | **Hold audience** (scene dei personaggi, Voice); **Recruit** (Voice); **Imagines** (spesa di Memoria, nessuna tessera) | L11, L13 |
| **Lararium** | **Offer to the Manes** (+Mens, +Fides, Resolve); **Consult an Engram** (lore, Craft) | L13 |
| **Valetudinarium** | **Treat a Scar** (600 denars, Craft); **Detox** (−30 Stress, Resolve); **Install/Remove implant** (Craft) | L12 |
| **Fabrica** | Stabilize (Craft, già fatto); **Upgrade a card** (Craft, sblocca il `+` in collezione) | L8 |
| **Subura** | **Blow off steam** (−20 Stress, 30% dipendenza); **Sell for information** (Streets) | L14 |
| **Forum** | **Browse** (mercato della Domus); **Read the Forumnet** (suggerimenti sui contratti); **Sell footage** (Spectacle) | L14 |
| **Thermae** | **Court a Toga** (Dignitas verso Patres, favori della Curia, Voice) | L14 |

- **Tesserae complete** (§8.1): fino a 8, qualità *burned* dopo un Furor, **Fortuna** (un gettone a Interlude: rilancio o ±1), **bruciare** (50 denars o 5 Mens per ±1).
- **Carte evento della Domus** (§9.3): 1–2 a Interlude (+1 se Mens < 40), mazzo pesato filtrato dalle condizioni, `once` o ripetibili, sei categorie. Le **Crisis** scattano agli estremi degli indicatori. Effetti mancanti oggi da aggiungere a `EventEffect`: `alliance`, `recruit`, `clock`, `item`, `trait`, `scar`.
- **Orologi del mondo** (§8.4): nel Lustrum I servono *Exactores Arrive* (Kalends saltate), *Collegia Uprising* (Dignitas verso Plebs) e *Your Father's Ledger* (tesserae al Tablinum e all'Atrium, porta la rivelazione del Lustrum I). Gli altri due si dichiarano nei dati ma avanzano dal Lustrum II.
- **Soglie degli indicatori** (§9.1, §9.4): Devotio, Unrest, Breakdown, Ataraxia, Invidia 40/70/100, Dignitas ±60, Denars > 5.000. Ognuna è una regola con il suo test.
- **Personaggi:** nel Lustrum I servono i quattro con ★ (Lares, Marcus Vell, Livia Torquata, Gallus) più Sextus (Collegia) e Brutus Kael. Scene di massimo 8 righe, 2–3 risposte (§10.6), in `content/data/scenes/*.json` con lo stesso formato di condizioni ed effetti.

### 3.7 Roster, reclutamento, cromo, lascito

- **Roster** fino a 5, squadra di 3, il resto in panchina (`bench`); la panchina sopravvive allo sterminio (GDD domanda 2, proposta accettata implicitamente da §6.8). Una tessera per cliente in roster.
- **Reclutamento** (§6.9): Nexi, Auctorati, Vets; 1–2 tratti, una riga di storia, livello iniziale. I tratti della tabella §6.9 sono regole con test.
- **Talenti** (§6.3) ai livelli 2 e 4: scelta fra due per classe (domanda D9). Quinto e sesto slot di loadout ai livelli 3 e 5 (il kit cresce di una carta).
- **Cromo** (§6.5): sei slot corporei, Load, la soglia di Resolve scende di 3 per Load (regola già nel motore, `resolvePerLoad`), Ferro *pegged* a Claudia, Aurum con mantenimento di 40 a Kalends. Gli impianti aggiungono carte Implant all'inizio di ogni combattimento senza contare nel limite del mazzo (piano MZ §4.4). Sei impianti del GDD.
- **Cicatrici rimandate** in S6 (C38): Blind Eye (un intento in meno nel forecast), Crushed Arm (−1 Brawn, Load Arms +1), Hollow Look (−1 Voice). Quarta Cicatrice = il cliente si spezza e se ne va.
- **Morte e lascito** (§6.7): Manes nel Lararium con ultime parole; **Engram** = carta unica generata (classe + carta più giocata + un tratto) con difetto *Echo*; Memoria extra in proporzione al livello; lutto Fides −8.
- **Imagines** (§8.6): le otto del GDD, comprate con Memoria nell'Atrium, permanenti nel profilo.

### 3.8 Clamor, Spectacle e Brutus Kael

Il **Clamor** è un contatore del combattimento (0–20) che sale con il gioco spettacolare: proposta Sync +2, Interrupt +2, Delay applicato +1, nemico ucciso +1, Furor −3 (domanda D7). Serve a tre cose: compenso extra nei munera *Spectacle*, il voto della folla di Brutus Kael (ogni 12 tick: Clamor ≥ 10 = *Thumbs Down*, Brutus Delay 5; sotto = *Thumbs Up*, Brutus cura 20 e Overclocked) e, più avanti, la risorsa del Mimus. Entra nel `CombatState` come campo numerico, previsto dall'anteprima come tutto il resto.

### 3.9 Le tre classi nuove

| Classe | Novità di motore | Core proposte (da tarare) |
|---|---|---|
| **Faber** | **Costrutti:** unità alleate senza mazzo sulla timeline (drone, torretta) con un pattern come i nemici, PS propri, bersagliabili. Nuovo `op: 'summon'`. | Deploy Drone, Overclock Ally, Weld Plate, Recall |
| **Mimus** | **Clamor come risorsa:** carte che lo spendono (`cost.clamor`); Stress del party come bersaglio principale; Taunt. | Crowd Work, Encore, Heckle, Soothing Verse |
| **Speculator** | **Informazione:** vedere intenti extra, Delay e Marked a basso costo, bonus di bottino, estrazione di emergenza da un nodo qualsiasi (una volta a munus). | Tag Target, Smoke Step, Pocket the Take, Dead Drop |

Ogni classe: 4 Core, circa 8 carte avanzate da sbloccare, 4 Prototype, passiva, due specializzazioni nominate (talenti), statistiche, sprite, ritratto e 16 illustrazioni. Lo sblocco: domanda D6.

### 3.10 Salvataggio

- Versione 4 del `SaveFile`, migrazione 3 → 4 con test: le casate esistenti dopo il Munus Zero partono dall'Interlude del Lustrum I; quelle a metà Munus Zero continuano come prima.
- Ogni fetta che cambia la forma dello stato aggiunge una versione e una migrazione (regola già seguita in S3 e S7).
- Si salva anche a ogni passo del ciclo (`cursus.step`), oltre che a ogni nodo.

### 3.11 App

- **Schermate nuove**, ognuna con il suo adattatore `present-*.ts`: Contract Board, Preparation (roster, squadra, kit, impianti, zaino), Map a tre atti con bivi e scorrimento, Curio, Black Market, Ferrer, Backpack, Domus hub con gli otto luoghi, Clocks, Atrium (scene, Recruit, Imagines), Lararium (Manes), Valetudinarium, Comitia, Damnatio, fine Lustrum.
- **Ingombri segnaposto:** un componente unico `Placeholder` usato da `artUrl` quando la chiave non ha file: blocco con la proporzione giusta, tinta della categoria (fondale, unità, ritratto, carta, icona), sagoma generica e la chiave scritta piccola solo in sviluppo. Così ogni schermata ha già la sua impaginazione finale.
- URL di sviluppo nuovi: `?map=<template>&seed=N` (mappa generata da sola), `?lustrum=1&munus=3` (casata di prova a un punto del ciclo), `?domus=full` (tutti i luoghi aperti).

### 3.12 Bot e simulazione della campagna

`pnpm sim:campaign --houses=500 [--bot=greedy|heuristic]` gioca casate intere dal Lustrum I al Comitia I. Politiche semplici e dichiarate: contratto col miglior rapporto compenso/rischio; percorso sulla mappa che preferisce Latibulum e Event con Stress alto, Elite con party sano; Interlude con priorità fissa (Kalends coperta, poi Stress, Cicatrici, Stabilize, reclutamento se il roster ha meno di 4); Kalends pagata se possibile. Report: Lustrum completati, Damnatio e in quale munus, morti per munus, Kalends saltate, Denars dopo ogni Kalends, durata del munus in nodi e combattimenti, uso dei luoghi.

## 4. Nuovi tipi

Bozza; i nomi definitivi si fissano nella fetta che li introduce e finiscono nel GDD §12.

```ts
interface CursusState {
  lustrum: 0 | 1 | 2 | 3;
  munus: 0 | 1 | 2 | 3 | 4;                       // munus corrente nel Lustrum
  step: 'interlude' | 'contract' | 'prepare' | 'run' | 'debrief' | 'kalends' | 'comitia' | 'damnatio';
  offers: ContractOffer[];                        // tre al passo contract
  signed?: ContractOffer;
  missedInARow: number;                           // Damnatio a 3
}

interface ContractOffer {
  templateId: Id; patron: Faction; district: Id;
  denars: number; xp: number; risk: 1 | 2 | 3;
  clause?: Id; seed: number;
}

interface MunusTemplateDef {
  id: Id; name: string;
  kind: 'raid' | 'retrieval' | 'dataRun' | 'spectacle' | 'culling' | 'boss';
  patrons: Faction[]; districts: Id[];
  lustra: Array<1 | 2 | 3>; conditions?: Condition[];
  shape: { acts: 3; cols: number; lanes: [min: number, max: number] };
  weights?: Partial<Record<NodeType, number>>;    // sovrascrive §7.2
  pools: { act: 1 | 2 | 3; encounters: Id[]; elites: Id[] }[];
  events: Id[]; curios: Id[]; target: Id;
  contract: { denars: [number, number]; xp: number };
  pitch: string;                                  // ≤ 14 parole, voce del Publican
}

interface MapDef { nodes: NodeDef[]; start: Id; acts: Array<{ act: 1 | 2 | 3; latibulum: Id }> }

interface RunState {                              // campi nuovi rispetto a oggi
  map: MapDef;                                    // generata e salvata
  act: 1 | 2 | 3;
  contract?: ContractOffer;
  tesserae: Record<Id, boolean>;                  // una per cliente per atto (Curio)
  backpack: Array<{ itemId: Id; qty: number }>;   // 12 slot
  votives: Id[];
  revealed: Id[];                                 // nodi rivelati (Spy)
}

interface Clock { id: Id; segments: number; filled: number; kind: 'story' | 'threat' }

interface DomusState {                            // campi nuovi
  cursus: CursusState;
  clocks: Clock[];
  alliances: Partial<Record<Faction, number>>;    // 0–10
  comitia: { i?: Faction; ii?: 'law' | 'force' | 'faith' | 'crowd' };
  manes: Array<{ characterId: Id; name: string; classId: ClassId; lastWords: string; lustrum: number }>;
  market?: { stock: Array<{ itemId: Id; price: number }> };
}

interface Profile {                               // campi nuovi
  classes: ClassId[];                             // sbloccate
  imagines: Id[];
  engrams: EngramDef[];                           // carte uniche generate
  houses: { started: number; damnatio: number; bestLustrum: number };
}

interface Character {                             // campi nuovi
  implants: Partial<Record<BodySlot, { implantId: Id; pegged?: Faction }>>;
  talents: Id[];
  stats: Stats;                                   // già presente: ora usate anche da Cicatrici e tratti
  playCounts: Record<Id, number>;                 // per l'Engram
}

interface ItemDef {
  id: Id; name: string; kind: 'consumable' | 'votive' | 'implant' | 'shard' | 'components';
  slots: number; stack: number; price?: number;
  use?: { target: CardTarget; tempo: number; effects: Effect[] };  // consumabili
  passive?: { trigger: 'munusStart' | 'combatStart' | 'firstAttack' | 'kalends'; effects: Effect[] };
}

interface ImplantDef { id: Id; slot: BodySlot; kind: 'ferro' | 'aurum'; load: number; cards?: Id[]; effects: Effect[]; upkeep?: number }

interface CurioDef { id: Id; name: string; text: string; stat: keyof Stats; outcomes: Record<TesseraBand, EventEffect[]> }

interface SceneDef {                              // Atrium, Comitia, morti, rivelazioni
  id: Id; speaker: Id; location: Id; lines: string[];   // ≤ 8 righe
  choices: Array<{ label: string; effects: EventEffect[]; irreversible?: boolean }>;
  conditions: Condition[]; once?: boolean;
}

type CombatAction = /* oggi */ | { type: 'useItem'; unitId: Id; itemId: Id; targetId?: Id };
// CombatState: + clamor: number; Unit: + construct?: { ownerId: Id; pattern: Id[] }
// Effect: + { op: 'summon'; constructId } | { op: 'clamor'; delta } | cost.clamor sulle carte
```

## 5. Contenuti (solo JSON) per il Lustrum I

Quantità minime per Gate 3, vicine alla vertical slice del GDD §1 (con la Domus completa chiesta da Francesco). Oggi: 3 classi da 10–11 carte, 6 nemici, 1 evento, 2 luoghi.

| Categoria | Oggi | Gate 3 (Tappe A–D) | Dopo Tappa E |
|---|---|---|---|
| Classi | 3 | 3 | 6 |
| Carte per classe (Core + avanzate + Prototype) | ~10 | ~24 | ~24 per le nuove |
| Nemici normali | 5 | 12 (Subura, Ostia: Collegia, Flavia, Vigiles, Strada, Numinet) | — |
| Élite | 1 | 3 | — |
| Boss | 0 | 1 (Brutus Kael) | — |
| Incontri | 6 | ~24, in pool per atto e distretto | — |
| Template di munus | 1 (Munus Zero) | 5 + boss | — |
| Carte evento (run + Domus) | 1 | ~30 (12 run, 18 Domus, di cui 4 Crisis) | +6 personali per le classi nuove |
| Curio | 0 | 8 | — |
| Luoghi | 2 | 8 | — |
| Personaggi con scene | Lares, Vell | + Livia, Gallus, Sextus, Brutus | — |
| Oggetti | 0 usabili | 4 consumabili, 8 Votive, 6 impianti, 2 data shard | — |
| Tratti, talenti, Imagines | 0 | 8 tratti, 4 talenti per classe, 8 Imagines | +4 talenti per classe nuova |

**Testi:** tutti in inglese, scritti da Claude secondo le regole di voce di `CLAUDE.md` (≤ 25 parole per evento, scelte ≤ 4 parole, dialoghi ≤ 14 parole). Ogni PR di contenuto elenca i testi nuovi in una tabella per la revisione di Francesco (D15).

## 6. Ordine di costruzione: fette verticali

Ogni fetta finisce con `pnpm test`, `pnpm typecheck`, `pnpm validate:content`, smoke Playwright verde, una PR unita in `main` e un'anteprima giocabile. Non si apre la fetta successiva con test rossi. Le fette si chiamano **L0–L21** per non confondersi con le S del Munus Zero.

### Tappa A · Il ciclo del Lustrum (sistemi, contenuti di oggi)

Alla fine della Tappa A si giocano quattro munera di fila con Kalends e Damnatio, usando gli incontri esistenti. È un mini-gate: il ciclo deve reggere prima di riempirlo.

| # | Fetta | Cosa si costruisce | Verifica di accettazione |
|---|---|---|---|
| **L0** | Cursus e salvataggio v4 | `CursusState`, `domus.cursus`, `clocks`, `alliances`, `comitia`; passo `kalends` separato dall'Interlude; migrazione 3 → 4; dopo il Munus Zero si entra nell'Interlude del Lustrum I; schermata di stato del Lustrum (munus 1/4, Kalends). | Round-trip di salvataggio per ogni versione. Una casata salvata a fine Munus Zero su `main` di oggi si apre nel Lustrum I. Azioni fuori passo → `ActionRejected`. |
| **L1** | Generatore di mappe e mappa a bivi | `mapgen.ts`, `MapDef` nello stato, Latibulum a fine atto, schermata Map a tre atti con scorrimento e visibilità D5; Extract solo ai Latibula. | Test di proprietà su 10.000 semi (§3.3). Replay di una run generata: stesso seme e stesse scelte = stesso stato. Smoke: attraversare un atto scegliendo un bivio da tastiera. |
| **L2** | Contratti e preparazione | `MunusTemplateDef` + Zod, `signContract`, tre offerte nel Tablinum, Contract Board; Preparation: tre clienti dal roster, kit; compenso del contratto, Extract al 40% con Dignitas −6 e Invidia +4. Due template provvisori con gli incontri di oggi. | Test: tre offerte diverse e deterministiche; template con condizione non soddisfatta mai offerto; payout di successo, Extract e sterminio come §7.9 e §6.8. |
| **L3** | Quattro munera, Kalends, Damnatio | Ciclo completo ×4, fine Lustrum provvisoria (élite al posto del boss), orologio *Exactores Arrive*, `missedInARow`, Damnatio Memoriae con schermata e `newHouse` (D2); Starter Trio a credito a roster vuoto; `pnpm sim:campaign` v0. | Test: tre Kalends saltate di fila = Damnatio, due saltate e una pagata no. Test: roster vuoto → Starter Trio, debito +4.500. `sim:campaign` arriva alla fine del Lustrum senza errori su 500 casate. |

### Tappa B · Il munus completo

| # | Fetta | Cosa si costruisce | Verifica di accettazione |
|---|---|---|---|
| **L4** | Vigiles Alert pieno | Soglie 30/60/90/100, rinforzo, élite più frequenti, Lockdown, bottino +10% ogni 20, Alert di partenza da Invidia; Alert visibile sulla mappa con le soglie. | Un test per soglia. Lockdown: `enterNode` porta solo al Target, Extract rifiutato con motivo. |
| **L5** | Prototype per rarità ed Elite | Pool per classe e rarità, rarità spostata dall'Alert, Elite con due scelte; +4 Prototype per classe (12 nuovi). | Su 10.000 offerte le rarità stanno entro ±2 punti da 60/32/8 ad Alert 0. Le offerte coprono solo le classi del party. |
| **L6** | Zaino, consumabili, Votive | `items.ts`, `ItemDef`, zaino a 12 slot, `useItem` in combattimento con anteprima, Votive con trigger; Backpack nella Preparation e nella run. | Test: slot e pile (Components 10, consumabili 3); zaino pieno obbliga a lasciare. Crash Kit stabilizza come §11.5. L'anteprima di `useItem` non muta lo stato. |
| **L7** | Curio | `CurioDef`, tessera per cliente per atto, ricarica al Latibulum, schermata Curio; 8 Curio. | Test sulle soglie con ogni statistica; Curio fallito = Alert +10. Una tessera usata non si riusa nello stesso atto. |
| **L8** | Black Market, Ferrer, Refine, Upgrade | Nodi Market e Ferrer, Refine al Latibulum, versioni `+` di tutte le carte, Fabrica *Upgrade a card*. | Test: prezzi con Invidia ≥ 40; Refine su Core torna normale a fine run; Prototype potenziato e stabilizzato resta potenziato. |
| **L9** | Nemici e incontri del Lustrum I | 7 nemici normali e 2 élite nuovi, ~18 incontri in pool per atto e distretto; i cinque template definitivi. Richieste d'arte per ogni nemico. | `pnpm sim` per ogni incontro nelle fasce §5.9 (media greedy + euristico). Ogni pool ha almeno 3 incontri. |

### Tappa C · La Domus completa

| # | Fetta | Cosa si costruisce | Verifica di accettazione |
|---|---|---|---|
| **L10** | Interlude completo ed eventi della Domus | Fortuna, bruciare, qualità *burned*, 1–2 eventi a Interlude (+1 con Mens < 40), mazzo pesato e `once`, effetti `alliance`, `recruit`, `clock`, `item`, `trait`, `scar`; orologi visibili nel Domus hub; 18 eventi della Domus e 12 di run. | Test per ogni effetto nuovo. Frequenza degli eventi su 1.000 Interlude. Un evento `once` non torna. |
| **L11** | Atrium, reclutamento, roster | Roster a 5, panchina, `pickParty`; Recruit con Nexi, Auctorati, Vets e tratti; *Hold audience* con `SceneDef`; scene di Vell, Livia, Gallus, Sextus. | Test per ogni tratto §6.9. La panchina sopravvive allo sterminio. Auctorati con Fides < 30 se ne vanno. |
| **L12** | Valetudinarium e cromo | `chrome.ts`, sei impianti, Load e soglia di Resolve, carte Implant nel combattimento, pegno Claudia, mantenimento Aurum; Treat a Scar, Detox; Cicatrici rimandate (Blind Eye, Crushed Arm, Hollow Look), quarta Cicatrice. | Test: soglia di Resolve con Load; carte Implant fuori dal limite di 20; Kalends con mantenimento; quarta Cicatrice = cliente `gone`. |
| **L13** | Lararium, lascito, Imagines, talenti | `legacy.ts`: Manes, Engram, Memoria, lutto; Offer to the Manes, Consult an Engram; otto Imagines nell'Atrium; talenti ai livelli 2 e 4. | Test: l'Engram prende la carta più giocata del caduto ed è deterministico; ogni Imago ha il suo test; lutto Fides −8. |
| **L14** | Subura, Forum, Thermae e soglie | I tre luoghi minori; soglie degli indicatori (§9.1) con eventi Crisis; *Collegia Uprising* e *Your Father's Ledger*. | Un test per soglia (Devotio, Unrest, Breakdown, Ataraxia, Invidia 40/70/100, Dignitas ±60, Denars > 5.000). |

### Tappa D · Fine del Lustrum I (Gate 3)

| # | Fetta | Cosa si costruisce | Verifica di accettazione |
|---|---|---|---|
| **L15** | Clamor e munera Spectacle | `clamor` nel `CombatState`, regole D7, indicatore nella UI di combattimento, compenso Spectacle, *Sell footage* al Forum. | Test per ogni fonte di Clamor; anteprima del Clamor esatta. Il template Spectacle paga di più con Clamor alto (sim). |
| **L16** | Brutus Kael e Comitia I | Boss a fasi con voto della folla ogni 12 tick e *Call Gladiators*; template *The Ludus* al munus 4; scena dei Comitia I con quattro patroni (Flavia, Cornelia, Claudia, Collegia): il patrono compra il debito, interessi all'1,5%, alleanza e flag; schermata "Lustrum II" provvisoria (D13). | Scenario di regressione `tests/scenarios/brutus.json` (voto della folla al tick previsto). Boss nella fascia D14 partendo dallo stato medio del party al munus 4. Test: dopo i Comitia il debito è di un solo creditore all'1,5%. |
| **L17** | Bilanciamento del Lustrum e smoke | `sim:campaign` completo su 500 casate per bot, taratura di compensi, interessi, prezzi e incontri fino alle fasce D14; smoke Playwright da nuova casata a Comitia I con una casata di prova accelerata; rifinitura testi; aggiornamento di `CLAUDE.md`, `DECISIONS.md`, GDD §12. | Report nelle fasce D14. Smoke verde. **Gate 3:** playtest di Francesco su un Lustrum intero. |

### Tappa E · Tre classi nuove

Ogni classe è una fetta con motore, contenuti, UI e bilanciamento; l'ordine segue la dipendenza dal motore (il Mimus usa il Clamor della L15, il Faber richiede i costrutti).

| # | Fetta | Cosa si costruisce | Verifica di accettazione |
|---|---|---|---|
| **L18** | Mimus | Carte con `cost.clamor`, passiva, 4 Core + 8 avanzate + 4 Prototype, specializzazioni, sblocco D6. | Test per ogni carta con effetto nuovo. Una squadra con il Mimus sta nelle fasce di `sim:campaign` (±5 punti dalla squadra base). |
| **L19** | Faber e costrutti | Unità alleate senza mazzo sulla timeline, `op: 'summon'`, forecast e anteprima dei costrutti, bersagliabili dai nemici; Faber completo. | Test: un costrutto agisce al suo tick, muore a 0 PS senza Flatline, non dà Stress da Flatline agli alleati. Fasce come L18. |
| **L20** | Speculator | Intenti extra visibili, estrazione di emergenza, bonus di bottino; Speculator completo. | Test: l'estrazione di emergenza è una sola a munus e paga come Extract. Fasce come L18. |
| **L21** | Ribilanciamento a sei classi | `sim:campaign` con squadre miste (tutte le 20 combinazioni di tre classi), offerte di Prototype distribuite sulle classi del party; aggiornamento documenti. | Nessuna combinazione sotto la fascia di completamento del Lustrum di più di 10 punti. |

**Stima del rischio:** L0–L3 cambiano la forma dello stato e sono la parte più delicata; L4–L9 sono soprattutto regole piccole e contenuti; L10–L14 sono larghe ma ripetitive (un luogo = dati + azioni); L16 e L19 hanno la meccanica più nuova (boss a voto, costrutti). Ogni fetta è giocabile online appena unita.

## 7. Richieste all'arte

Da aggiungere in `art/REQUESTS.md` quando la fetta mette la chiave nel manifest, mai prima (le chiavi possono cambiare). Nel frattempo la UI mostra l'ingombro segnaposto (§3.11). Tutto senza testo, palette ART.md v0.2. Le richieste aperte oggi (REQ-001–017) restano valide e hanno la precedenza.

| ID proposto | Chiave manifest | Scopo | Fetta | Priorità |
|---|---|---|---|---|
| REQ-018 | `bg.map.subura`, `bg.map.ostia` | Fondali della mappa per distretto, vista dall'alto, spazio vuoto per tre atti | L1 | P1 |
| REQ-019 | `icon.node.{combat,elite,event,curio,market,ferrer,latibulum,target,unknown}` | Icone di nodo leggibili a 48 px | L1 | P1 |
| REQ-020 | `bg.domus.tablinum-board`, `icon.patron.{cornelia,claudia,flavia,collegia,augurum}` | Bacheca dei contratti e sigilli dei patroni | L2 | P1 |
| REQ-021 | `bg.domus.atrium` | Atrium con le imagines di cera | L2 (Preparation), L11 | P1 |
| REQ-022 | `icon.clock.{exactores,uprising,ledger}`, `bg.damnatio` | Orologi e schermata di fine casata | L3 | P2 |
| REQ-023 | `icon.alert.{30,60,90,lockdown}` | Soglie dell'Alert | L4 | P2 |
| REQ-024 | `card.<classe>.<prototype>` (12) | Illustrazioni dei Prototype nuovi | L5 | P2 |
| REQ-025 | `item.<id>` (4 consumabili, 8 Votive, 2 shard) | Icone degli oggetti, 256×256 | L6 | P2 |
| REQ-026 | `bg.curio.<id>` (8) o `bg.curio.{terminal,crate,room}` (3) | Fondali dei Curio | L7 | P2 |
| REQ-027 | `bg.node.market`, `bg.node.ferrer`, `portrait.fence`, `portrait.ferrer` | Black Market e Ferrer | L8 | P2 |
| REQ-028 | `unit.<nemico>` (9), `portrait.<nemico>` | Nemici ed élite del Lustrum I | L9 | P1 |
| REQ-029 | `bg.ostia-docks`, `bg.subura-market` | Fondali di combattimento nuovi per distretto | L9 | P1 |
| REQ-030 | `portrait.{livia,gallus,sextus,lares}` | Personaggi della Domus (Gallus e la Lares erano già nel piano del Munus Zero) | L10–L11 | P1 |
| REQ-031 | `bg.domus.{lararium,valetudinarium,subura,forum,thermae}` | I cinque luoghi mancanti | L11–L14 | P1 |
| REQ-032 | `tessera.{healthy,cracked,unstable,burned}`, `icon.fortuna` | Tesserae e Fortuna | L10 | P2 |
| REQ-033 | `portrait.recruit.<classe>.{a,b,c}` | Volti delle reclute generate (tre per classe) | L11 | P2 |
| REQ-034 | `implant.<id>` (6), `icon.slot.{eyes,arms,nerves,skin,legs,organs}` | Impianti e slot corporei | L12 | P2 |
| REQ-035 | `icon.imago.<id>` (8), `card.engram.frame` | Imagines e cornice degli Engram | L13 | P2 |
| REQ-036 | `icon.clamor`, `fx.thumbs-up`, `fx.thumbs-down` | Clamor e voto della folla | L15 | P2 |
| REQ-037 | `unit.brutus-kael`, `portrait.brutus-kael`, `bg.ludus-arena` | Boss del Lustrum I e la sua arena | L16 | P1 |
| REQ-038 | `bg.comitia`, `portrait.patron.{flavia,cornelia,claudia,collegia}` | Scena dei Comitia I | L16 | P1 |
| REQ-039 | `unit.{mimus,faber,speculator}`, `portrait.*`, `unit.construct.{drone,turret}` | Le tre classi nuove e i costrutti | L18–L20 | P1 |
| REQ-040 | `card.{mimus,faber,speculator}.*` (16 per classe) | Carte delle classi nuove | L18–L20 | P2 |

## 8. Domande aperte e proposte

| # | Domanda | Proposta | Decisione (2026-12-20) |
|---|---|---|---|
| D1 | Fin dove arriva questa fase? | **Gate 3 = Lustrum I completo** (quattro munera, boss, Comitia I) con le tre classi di oggi; subito dopo le tre classi nuove. I Lustra II e III, i finali ed Endless vanno in una Fase 4 con un piano proprio, perché sono quasi solo contenuti sopra questi sistemi. | Accettata. |
| D2 | Dopo una Damnatio Memoriae cosa resta? | Resta il **profilo**: collezione, Imagines, Memoria, classi sbloccate, Engram. Ripartono casata, roster, debito e indicatori, dal Lustrum I. Il Munus Zero si può saltare dopo la prima volta. Come un roguelite: si perde la campagna, non la progressione. | Accettata dopo il chiarimento (resta il profilo: carte, classi sbloccate, Memoria, Imagines ed Engram; casata, clienti e debito ripartono). |
| D3 | Quanto è lungo un munus? | Il GDD chiede 3 atti da 5 nodi più il Target (circa 16 nodi). Con combattimenti da 4–6 minuti sarebbe oltre un'ora. Proposta: **3 atti da 4 colonne più il Target** (circa 10 nodi su un percorso, 6–7 combattimenti, 35–45 minuti), da confermare col playtest. | Accettata. |
| D4 | Si può abbandonare solo ai Latibula? | Sì, come nel GDD e come nel Munus Zero; con il Lockdown nemmeno lì. L'estrazione di emergenza è un'abilità dello Speculator. | Accettata. |
| D5 | Quanto si vede della mappa? | L'atto corrente mostra i tipi dei nodi, gli atti successivi solo la forma; l'Imago *Spy* rivela un nodo per atto. Così la scelta del percorso conta e l'Imago ha senso. | Accettata. |
| D6 | Come si sbloccano Faber, Mimus e Speculator? | Uno alla volta con una scena: il **Mimus** dopo il primo munus Spectacle, il **Faber** con un evento di Gallus in Fabrica, lo **Speculator** con un contratto a Ostia. Dopo lo sblocco compaiono fra le reclute. Prima della Tappa E le scene esistono ma rimandano a "later". | Accettata. |
| D7 | Regole del Clamor | Contatore 0–20 per combattimento: Sync +2, Interrupt +2, Delay applicato +1, nemico ucciso +1, Furor −3. Brutus vota ogni 12 tick con soglia 10. Spectacle: +5% di compenso per punto di Clamor medio sopra 8. Tutto PROVISIONAL, da tarare in L15–L16. | Accettata. |
| D8 | Cromo e impianti entrano in questa fase? | Sì (L12): servono al Ferrer, al Valetudinarium, al pegno di Claudia e alla soglia di Resolve, e il Comitia I con Claudia ne dipende. Sei impianti del GDD, nessuna protesi per le Cicatrici per ora. | Accettata. |
| D9 | Talenti ai livelli 2, 4 e 6 | In L13 una scelta fra due talenti ai livelli 2 e 4, nominati sulle specializzazioni (Secutor/Retiarius ecc.). Il capstone del livello 6 dopo, perché nel Lustrum I nessuno ci arriva (~120 XP a munus). | Accettata. |
| D10 | Il Tablinum offre sempre tre contratti? | Sì, tre per munus, tranne il munus 4 (solo il boss). Con Invidia ≥ 70 un'offerta è trappolata (sabotaggio §9.1) e il giocatore non lo sa. | Accettata. |
| D11 | Cosa succede alle casate già salvate? | Migrazione automatica: chi ha finito il Munus Zero entra nell'Interlude del Lustrum I, chi è a metà lo finisce. Nessun salvataggio si perde. | Accettata. |
| D12 | Come entra la trama del Lustrum I? | Con poche scene, non con un sistema narrativo: incontro con Vell e Brutus, la rivelazione della *Numen Clause* quando *Your Father's Ledger* si completa, i Comitia I. Nel Lustrum I c'è una sola scelta dirimente del GDD §10.3 (munus 2: risparmiare o vendere l'Auctorato sconfitto). | **Sì per ora**, ma l'architettura deve lasciare spazio a un sistema narrativo più ricco: scene, flag di trama e condizioni restano dati generici (`SceneDef`, `Condition`), così archi, scelte dirimenti e reattività del GDD §10 si possono aggiungere senza rifare lo stato. |
| D13 | Dopo i Comitia I cosa vede il giocatore? | Una schermata "Lustrum II begins" con il patrono scelto e il debito nuovo, poi un Lustrum II **provvisorio** che riusa i contenuti del Lustrum I con nemici +6% (la scalata di Endless) finché la Fase 4 non porta i contenuti veri. Così il ciclo resta giocabile senza fine. | Accettata. |
| D14 | Fasce di bilanciamento della campagna (punitiva) | Media greedy + euristico: **munus normale completato 70–80%**, boss del Lustrum 50–60% partendo dallo stato medio del party; **Lustrum I completato senza Damnatio nel 55–65% delle casate**; almeno una Kalends saltata nel 30–40%; circa un morto ogni due munera; uno sterminio ogni 6–8 munera. Denars dopo la Kalends mediani fra 200 e 1.200. | Accettata. |
| D15 | Chi scrive i testi di gioco? | Claude, con le regole di voce di `CLAUDE.md`. Ogni PR con testi nuovi li elenca in una tabella; Francesco li corregge quando vuole, anche dopo l'unione. | Accettata. |
| D16 | Quando si va in produzione su aes-alienum.vercel.app? | A fine di ogni tappa (A, B, C, D, E), con il link di anteprima per ogni fetta in mezzo. Il deploy di produzione richiede il via di Francesco (le regole della sessione lo bloccano), quindi a fine tappa lo si chiede con una scheda. | Accettata. |

## 9. Cosa cambia nei documenti

- `CLAUDE.md`: la fase corrente diventa "Fase 3, Cursus"; nuovi comandi (`pnpm sim:campaign`, URL `?map=`, `?lustrum=`); stato aggiornato a fine di ogni fetta.
- `docs/DECISIONS.md`: una voce per ogni domanda D1–D16 quando Francesco decide (prefisso "Cursus D#" per non confondersi con le D del Munus Zero), più le scelte architetturali dalla C45 in poi (cursus nel motore, mappa salvata nello stato, costrutti).
- GDD §12: tipi aggiornati a fine Tappa D e a fine Tappa E.
- `art/REQUESTS.md`: le richieste di §7, una alla volta, con la fetta che le introduce.
- `docs/MUNUS-ZERO-PLAN.md`: resta come registro della Fase 2.
