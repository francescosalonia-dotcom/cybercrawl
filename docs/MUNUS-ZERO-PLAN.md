# Piano tecnico · Fase 2, Munus Zero

Stato: **domande D1–D15 decise da Francesco** (2026-12-20, vedi §7), **S0–S9 fatte** (C21–C44). Munus Zero completo; il deploy di produzione resta da fare (bloccato dalle regole di sicurezza della sessione, serve il via di Francesco). Nessun codice ancora. Fonti: GDD §4, §6.4, §6.6, §7, §8, §9, §12.4–12.7, §15.2; `docs/DECISIONS.md` (in particolare la sezione E sul mazzo); codice su `main` dopo le PR 4 e 5.

Il Gate 1 (un combattimento) è chiuso. Questa fase porta il gioco dal singolo combattimento alla **prima run guidata completa**: sette nodi, un Interlude nella Domus e la prima Kalends. Alla fine si deve poter giocare dall'inizio della run fino al pagamento degli interessi senza ricaricare la pagina, con salvataggio a ogni nodo.

## 1. Perimetro

**Dentro:** stato di gioco che contiene combattimento, run e Domus; mappa a nodi scritta a mano; HP, Stress, Afflizioni, Cicatrici e mazzi che passano da un nodo all'altro; Latibulum (Rest, Calm); una carta evento; ricompense e scelta delle carte con aggiunta o sostituzione; debrief; Interlude con tesserae, Tablinum e Fabrica; Kalends; salvataggio locale; bot che giocano l'intera run.

**Fuori (fasi successive):** generatore procedurale di mappe, Curio, Black Market, Ferrer, Votive, impianti montabili, reclutamento, orologi del mondo, Imagines, altri luoghi della Domus, Lustrum I, Electron, PixiJS. I tipi però lasciano spazio a questi sistemi, così non serve rifare lo stato.

## 2. Il Munus Zero nodo per nodo

Ogni nodo introduce **una** idea (GDD §15.2). La Lares commenta con frasi di massimo 14 parole e le mani dei primi nodi sono pilotate. Non ci sono finestre di tutorial e non ci sono azioni bloccate: la guida usa evidenziazioni e battute, mai pulsanti disattivati.

| # | Nodo | Idea nuova | Contenuto | Pilotaggio |
|---|---|---|---|---|
| 0 | Partenza | Il party e il mazzo | Augur, Gladiator e Medicus di livello 1, mazzo base di 8 carte. La Lares ha già scambiato due Core (Augur: un Ping → Janus Gate; Gladiator: uno Shield Bash → Arena Roar). | Configurazione preimpostata e mostrata, non modificabile in questa run. |
| 1 | Combat · `mz-cutter` | Il Tempo e il ritorno sulla timeline | 1 Subura Cutter (30 PS). | Ordine di pesca fisso per tutti e tre i mazzi. La Lares segnala quando spendere meno Tempo fa tornare prima. |
| 2 | Combat · `subura-opening` | Delay e Interrupt | Lo scontro di apertura del Gate 1 (§5.8 più i due rinforzi C19). | Mani d'apertura di `opening.json`; il Baton è telegrafato e Somnus è in mano. Il test `opening.json` deve passare anche quando lo scontro parte dalla run. |
| — | Ricompensa | Carte della run: aggiungi o sostituisci | Prima scelta di carta dopo il nodo 2 (vedi §4.3). | Offerta scritta a mano: tre carte, una per classe. |
| 3 | Latibulum | Lo Stress | Scelta fra **Rest** (+40% PS) e **Calm** (−25 Stress, Alert −20). **Extract** è aperto (si abbandona la run tenendo il bottino, §2.1); Refine è visibile ma chiuso con una riga della Lares. | Nessuno: è la prima scelta vera. |
| 4 | Event · *The Quiet Tax* | Indicatori e scelta binaria | Marcus Vell, il Publican (GDD §9.3). *Refuse* o *Sign*. | Effetti mostrati come frecce, non numeri. |
| 5 | Combat · `mz-flatline` | Flatline, Toll, Stabilize, Cicatrice | Garum Junkie + Subura Cutter. Il Gladiator parte basso di PS e il primo intento del Junkie è un colpo pesante scritto su di lui. | Il Medicus ha Stabilize nella mano d'apertura. La Cicatrice è fissa (`cold-lungs`, −6 PS massimi) invece che casuale. |
| 6 | Target · `mz-target` | Élite e debrief | Vigiles Optio indebolito + Subura Lookout (da tarare con i bot, §6 S7). | Debrief: XP, denars, Components, scelta di un Prototype tra tre. |
| 7 | Interlude | Tesserae, stabilizzare, Kalends | Domus con due luoghi aperti: **Tablinum** e **Fabrica**. 4 tesserae (3 clienti + Lares). | Il Tablinum mostra il registro del debito; la Fabrica propone di stabilizzare una carta della run; la Kalends chiude la fase. |

Dopo la Kalends si vede una schermata di chiusura ("Lustrum I begins") e il gioco torna al menu. Il Lustrum I è fuori perimetro.

### 2.1 Un Munus Zero che si perde (decisione D13)

Il Munus Zero è un roguelite vero: **si completa nel 65–70% dei primi tentativi** e diventa più facile tentativo dopo tentativo, man mano che si accumulano carte, sblocchi e potenziamenti. Perdere o abbandonare a metà è normale, come in Darkest Dungeon. Conseguenze sul piano:

- **Il Munus Zero si ripete finché non si completa.** Ogni tentativo fallito o abbandonato passa comunque da un Interlude breve (debrief, Fabrica, Kalends), così ciò che si è guadagnato resta e si paga il prezzo del fallimento (§6.8: Fides, Mens, Denars; la Kalends resta dovuta).
- **Cosa resta fra un tentativo e l'altro** (nel `profile` e nella `domus`): carte stabilizzate nella collezione, Memoria, Components non spesi, Cicatrici e livello dei sopravvissuti. I morti sono morti; il roster si riempie con il sostituto a credito del Publican (D4), che aggiunge debito.
- **Curva di difficoltà:** al primo tentativo il party ha solo la dotazione base, quindi il nodo 5 e il Target sono duri davvero. Dal secondo tentativo il giocatore configura i mazzi a inizio run con ciò che ha stabilizzato (D2) e, se le si anticipa, sceglie le prime Imagines con la Memoria. Il bilanciamento si misura con i bot per numero di tentativo (D13).
- **Pilotaggio solo la prima volta:** mani fisse dei nodi 1–2 e battute didattiche della Lares valgono al primo tentativo (`profile.flags.munusZeroAttempts = 0`). Dai successivi i mazzi si mescolano e la Lares commenta solo gli eventi nuovi. La Flatline del nodo 5 resta un intento scritto, perché è il punto in cui si impara Stabilize.
- **Abbandono:** Extract è aperto al Latibulum. Si esce con il bottino raccolto, senza contratto, e si passa all'Interlude.
- **Fuori perimetro ma da prevedere nei tipi:** Imagines (§8.6) e talenti. Se il bilanciamento non arriva alla curva voluta con sole carte e Memoria, la prima Imago (per esempio *Physician*: un Stabilize a munus costa 0) entra in questa fase.

## 3. Architettura

### 3.1 Tre livelli di stato, un solo `GameState`

Lo stato resta JSON puro (regola 1 di `CLAUDE.md`). Il combattimento esistente non cambia forma: viene incluso nella run.

```
GameState
├─ version, savedAt
├─ profile        permanente fra le run: collezione di carte sbloccate, Memoria, statistiche lifetime
├─ domus          casata: indicatori, debito, roster (Character[]), Interlude in corso, flag
└─ run?           munus in corso: mappa, posizione, fase, Alert, party, mazzi della run, zaino
   └─ combat?     CombatState di oggi, invariato
```

- Il motore resta in `src/engine`. Si aggiungono tre moduli accanto a `combat.ts`: `run.ts` (macchina della run, nodi, ricompense, mazzi della run), `events.ts` (condizioni ed effetti delle carte evento), `domus.ts` (Interlude, tesserae, luoghi, Kalends). Un `game.ts` espone `reduceGame(cat, state, action)`, che smista l'azione al modulo giusto e, se c'è un combattimento in corso, inoltra le `CombatAction` al `reduce` di oggi.
- Il catalogo (`Catalog`) si estende con `munera`, `events`, `rewards`, `locations`, `lares` e `items`. Tutto resta JSON validato con Zod in `src/content`.
- Ogni livello ha il suo RNG (`profile` nessuno, `domus.rng`, `run.rng`). Il seme di ogni combattimento si ricava dal `seed` del nodo e dal cursore della run, così due run con lo stesso seme e le stesse scelte producono lo stesso esito (test di replay su tutta la run).

### 3.2 La macchina della run

La run è una macchina a stati scritta nel motore come unione discriminata su `run.phase`. **Propongo di non usare XState** (GDD §13.1): il flusso è una regola di gioco, e tenerlo nel motore permette a test, bot e replay di pilotarlo senza browser. La UI sceglie la schermata leggendo `phase`.

```
setup ──startRun──▶ map ──enterNode──▶ combat ──(vittoria)──▶ reward ──▶ map
                     │                   └─(sconfitta totale)──▶ failed ──▶ debrief
                     ├──enterNode──▶ event ──choose──▶ map
                     ├──enterNode──▶ latibulum ──rest|calm──▶ map
                     └──(nodo target vinto)──▶ reward ──▶ debrief ──closeRun──▶ (domus.interlude)
```

| Fase | Azioni valide | Note |
|---|---|---|
| `setup` | `configureDeck`, `startRun` | Nel Munus Zero è preimpostata e si passa con un solo `startRun`. |
| `map` | `enterNode(nodeId)` | Solo i nodi in `next` della posizione. |
| `combat` | tutte le `CombatAction` di oggi | Alla fine il motore esegue `harvestCombat`: PS, Stress, Afflizioni, Cicatrici e morti tornano nella run; le Glitch spariscono; l'Alert del combattimento si somma a quello della run. |
| `reward` | `takeCard`, `skipCard`, `takeLoot` | Una o più offerte in coda (`pendingRewards`). |
| `event` | `chooseEvent('left' \| 'right')` | Applica gli effetti e registra l'evento in `domus.seenEvents`. |
| `latibulum` | `latibulumAction('rest' \| 'calm' \| 'refine' \| 'extract')` | Refine rifiutato nel Munus Zero con `ActionRejected` e motivo; Extract porta al debrief con esito `extracted`. |
| `debrief` | `closeRun` | XP, carte della run che diventano Prototype da stabilizzare (§4.4), bottino nella Domus. |
| `failed` | `closeRun` | Party sterminato (§6.8). |

Le azioni non valide seguono la regola C4: stesso stato, evento `ActionRejected` con motivo in inglese.

### 3.3 Mappa

Un `MunusDef` descrive la mappa come grafo di `NodeDef` (`id`, `act`, `col`, `type`, `next`, `seed`, più il contenuto del nodo: `encounter`, `event`, `reward`). Il Munus Zero è **scritto a mano** in `content/data/munera/munus-zero.json`: sette nodi in fila. Per insegnare la forma della mappa propongo di disegnare accanto due o tre rami "sigillati" (nodi grigi non raggiungibili), da confermare (domanda D6). Il generatore procedurale (§7.1: tre atti da cinque nodi) arriva in una fase successiva e produrrà lo stesso `MunusDef`.

### 3.4 Dal combattimento alla run e ritorno

- `encounterFromRun(run, encounterDef)` costruisce l'`EncounterDef` di oggi riempiendo `allies` dal party della run: PS, Stress, livello, Cicatrici, Afflizioni e **il mazzo della run** del personaggio. Il campo `deck` dell'incontro serve già a questo.
- L'`EncounterDef` guadagna alcuni campi facoltativi per il pilotaggio, tutti dati:
  - `drawOrder: 'fixed'` sull'alleato: il mazzo non si mescola e si pesca nell'ordine scritto (nodo 1);
  - `scriptedScar: Id` sull'incontro: la prima Cicatrice dello scontro è questa invece di un tiro (nodo 5);
  - `hpPct` sull'alleato, per partire feriti in modo relativo ai PS della run (nodo 5).
- **Le Cicatrici oggi sono solo ID** (`rollScar` le registra, nessun effetto). Il nodo 5 richiede almeno l'effetto della Cicatrice scelta. Propongo di implementare in questa fase quelle che toccano il combattimento: Cold Lungs (−6 PS massimi), Tremor, Night Terrors, Shattered Knee, Burned Fibula, Blind Eye. Le altre (statistiche e Load) servono solo alla Domus e agli impianti.

### 3.5 Guida della Lares

Le battute stanno in `content/data/munera/lares.json` con un **trigger** descrittivo: nodo, evento di dominio (`CardPlayed`, `UnitFlatlined`, `TollPlaced`, `PhaseEntered`…), condizione facoltativa sullo stato e `once`. Una funzione pura in `src/app/src/game/guide.ts` confronta gli eventi emessi dal motore con i trigger e restituisce la battuta da mostrare. È presentazione, non regola: il motore non sa nulla della Lares. Le evidenziazioni (una carta, un nemico, un pulsante) usano lo stesso meccanismo con un campo `highlight`.

### 3.6 Domus (fetta del primo Interlude)

- `domus.interlude` contiene tesserae (§8.1), luoghi aperti e azioni già fatte. `startInterlude` tira le tesserae con `domus.rng`: una per cliente vivo, una della Lares; qualità `cracked` per chi ha una Cicatrice recente, `unstable` per chi è sopra la soglia di Resolve, `burned` dopo un Furor.
- `assignTessera(tesseraId, locationActionId, characterId)` risolve `d6 + stat + modificatori` con la tabella §8.2. I luoghi e le azioni sono dati (`locations.json`) con esiti per fascia (≤3, 4–5, 6–8, 9+) espressi con gli stessi `EventEffect` delle carte evento.
- Azioni aperte nel Munus Zero: **Tablinum · Read the ledger** (gratis, nessuna tessera, mostra il debito), **Tablinum · Negotiate terms** (Voice), **Fabrica · Stabilize a Prototype** (Craft + Components), **Fabrica · Upgrade a card** (visibile, chiusa).
- `payKalends(amount)` paga almeno gli interessi (240 + 200 + 160 = 600). Se i denars non bastano: interessi sommati al capitale e `missed + 1` (l'orologio Exactores arriva in una fase successiva; per ora solo il contatore).
- `endInterlude` chiude il ciclo. Nel Munus Zero porta alla schermata finale.

### 3.7 Salvataggio

- Formato `SaveFile` del GDD §12.7, con `version` e una catena di migrazioni (`src/engine/src/save.ts`: `migrate(raw) → GameState`, test per ogni passo).
- **Database nel browser: IndexedDB tramite Dexie** (GDD §13.1, decisione D10). Il salvataggio è automatico e trasparente: nessuna esportazione o importazione necessaria. Tre backup a rotazione (GDD §13.7). Un pulsante di esportazione JSON resta solo come copia di sicurezza facoltativa e per i bug report.
- Niente database ospitato (per esempio Supabase) in questa fase: richiederebbe account, rete e sincronizzazione, e su Steam il salvataggio in cloud passa già da Steam Cloud (§13.5). Si può aggiungere più avanti come sincronizzazione facoltativa, senza cambiare il formato.
- Salvataggio automatico a ogni ingresso in `map`, a fine Interlude e dopo la Kalends. **Mai dentro un combattimento:** si salva lo stato della run all'ingresso del nodo, e una chiusura a metà scontro riparte dall'inizio dello scontro (GDD §12.7).
- Il motore non conosce lo storage: `serialize`/`deserialize` sono puri, la scrittura la fa lo store dell'app.

### 3.8 App

- Lo store Zustand tiene un `GameState` invece di un `CombatState`. Un componente `Screen` sceglie la schermata da `run.phase` o dallo stato della Domus. La schermata di combattimento di oggi resta com'è e riceve `game.run.combat`.
- Schermate nuove, ognuna con il suo adattatore in `present.ts`: **Map**, **Reward** (carta con aggiungi/sostituisci, bottino), **Latibulum**, **EventCard**, **Debrief**, **Domus** (tesserae e luoghi), **Kalends**, **Title/Menu** (nuova run, continua, importa).
- Gli URL di oggi restano per il lavoro sul combattimento (`?encounter=…&seed=…`). Si aggiungono `?run=munus-zero` (nuova run), `?node=<id>` (salta a un nodo con un party di test) e `?save=clear`.

### 3.9 Bot e simulazione della run

`src/sim` guadagna un `runBot` che gioca la run intera: per i combattimenti usa i bot di oggi, per le altre fasi una politica semplice (Latibulum: Calm se lo Stress medio supera 40, altrimenti Rest; evento: scelta casuale o fissa; carte: prende la più rara e sostituisce la carta Core più debole). `pnpm sim:run --runs=1000` produce un report: run completate, Flatline e morti per nodo, PS e Stress all'ingresso del Target, denars alla Kalends.

## 4. Nuovi tipi

Bozza; i nomi definitivi si fissano nella fetta S0 e finiscono nel GDD §12.

### 4.1 Gioco, profilo, Domus

```ts
interface GameState {
  version: 2;
  profile: Profile;
  domus: DomusState;
  run?: RunState;
}

interface Profile {
  /** Carte avanzate sbloccate in modo permanente, con numero di copie possedute. */
  collection: Record<Id, number>;
  memoria: number;
  flags: Record<string, boolean | number>;      // es. munusZeroDone
  lifetime: { munera: number; deaths: number };
}

interface Character {                            // GDD §12.4, ridotto
  id: Id; name: string; classId: ClassId; level: number; xp: number;
  stats: Stats; traits: Id[]; scars: Id[];
  /** Dotazione base: 8 carte, 2 copie di ogni Core, con le sostituzioni scelte (DECISIONS E). */
  baseDeck: Id[];
  status: 'active' | 'bench' | 'convalescent' | 'dead' | 'gone';
  origin: 'nexus' | 'auctoratus' | 'vet' | 'starter';
  stressCarry: number;
  afflictions: Id[];
  flags: { recentScar?: boolean; furorThisMunus?: boolean };
}

interface DomusState {
  lustrum: 0 | 1 | 2 | 3;                        // 0 = Munus Zero
  gauges: Gauges;                                // §9.1, valori iniziali 800/50/60/+20/20
  debt: DebtLine[];                              // §9.2
  roster: Character[];
  components: number;
  /** Carte della run in attesa di stabilizzazione (§4.4). */
  prototypes: Array<{ cardId: Id; ownerId: Id; expires: 'endOfInterlude' }>;
  flags: Record<string, boolean | number>;
  seenEvents: Id[];
  interlude?: InterludeState;
  rng: RngState;
}

interface InterludeState {
  tesserae: Tessera[];                           // §12.4
  fortuna: number;
  openLocations: Id[];
  done: Id[];                                    // azioni di luogo già eseguite
  kalendsPaid: boolean;
}
```

### 4.2 Run e mappa

```ts
type NodeType = 'combat' | 'elite' | 'event' | 'curio' | 'market' | 'ferrer' | 'latibulum' | 'target';

interface NodeDef {
  id: Id; act: 1 | 2 | 3; col: number; type: NodeType; next: Id[]; seed: number;
  encounter?: Id; event?: Id; reward?: Id;
  sealed?: boolean;                              // decorativo nel Munus Zero
  latibulum?: { allowed: Array<'rest' | 'calm' | 'refine' | 'extract'> };
}

interface MunusDef {
  id: Id; name: string; kind: 'raid' | 'retrieval' | 'dataRun' | 'spectacle' | 'culling' | 'tutorial';
  nodes: NodeDef[]; start: Id;
  party: Id[];                                   // personaggi richiesti (Munus Zero) o vuoto = scelta
  deckPreset?: Record<Id, Id[]>;                 // configurazione imposta (Munus Zero)
  contract: { denars: number; xp: number };
}

type RunPhase =
  | { kind: 'setup' }
  | { kind: 'map' }
  | { kind: 'combat'; nodeId: Id }
  | { kind: 'reward'; nodeId: Id }
  | { kind: 'event'; nodeId: Id; eventId: Id }
  | { kind: 'latibulum'; nodeId: Id }
  | { kind: 'debrief'; outcome: 'success' | 'extracted' | 'failed' };

interface RunMember {
  characterId: Id; hp: number; maxHp: number; stress: number;
  scars: Id[]; afflictions: Id[]; dead?: boolean;
  /** Mazzo della run: copia della dotazione base più le carte guadagnate. */
  deck: RunCard[];
  xpEarned: number;
}

interface RunCard { defId: Id; origin: 'base' | 'run'; gainedAt?: Id /* nodeId */ }

interface RunState {
  munusId: Id; phase: RunPhase; position: Id; visited: Id[];
  alert: number;
  party: RunMember[];
  pendingRewards: RewardOffer[];
  backpack: Array<{ itemId: Id; qty: number }>;  // 12 slot, §7.5
  denars: number;                                // guadagnati nella run, versati al debrief
  combat?: CombatState;
  rng: RngState;
}

type RewardOffer =
  | { kind: 'card'; options: Id[]; for?: Id /* characterId, se fisso */ }
  | { kind: 'loot'; items: Array<{ itemId: Id; qty: number }>; denars: number; components: number };

type RunAction =
  | { type: 'startRun'; munusId: Id; seed: number }
  | { type: 'configureDeck'; characterId: Id; slot: number; cardId: Id }
  | { type: 'enterNode'; nodeId: Id }
  | { type: 'combat'; action: CombatAction }
  | { type: 'takeCard'; cardId: Id; characterId: Id; mode: 'add' | 'replace'; replaceIndex?: number }
  | { type: 'skipCard' }
  | { type: 'takeLoot' }
  | { type: 'chooseEvent'; side: 'left' | 'right' }
  | { type: 'latibulumAction'; choice: 'rest' | 'calm' | 'refine' | 'extract' }
  | { type: 'closeRun' };
```

### 4.3 Eventi, effetti, luoghi

`Condition`, `EventEffect`, `EventChoice` ed `EventCardDef` come nel GDD §12.6, con tre effetti in più che servono alla run: `{ op: 'hp'; target: 'party' | 'random'; amount }`, `{ op: 'denars'; amount }` (abbreviazione di `gauge`) e `{ op: 'item'; itemId; qty }`. Le condizioni leggono un percorso nello stato (`domus.gauges.fides`, `run.alert`), valutato da una funzione pura.

```ts
interface LocationDef { id: Id; name: string; actions: LocationActionDef[] }
interface LocationActionDef {
  id: Id; name: string;                          // ≤ 4 parole
  stat?: keyof Stats;                            // assente = nessuna tessera
  cost?: { components?: number; denars?: number };
  target?: 'prototype' | 'card' | 'none';
  outcomes: { complication: EventEffect[]; costly: EventEffect[]; success: EventEffect[]; exceptional: EventEffect[] };
}
```

Effetti nuovi per la Fabrica: `{ op: 'stabilize'; flaw?: 'strain+1' }` e `{ op: 'loseComponents'; amount }`.

### 4.4 Il mazzo secondo la decisione di Francesco (DECISIONS E)

- **Dotazione base:** `Character.baseDeck`, 8 carte, 2 copie di ogni Core. Nel profilo nuovo è creata da `classes.json` (`starterDeck`, già così).
- **Configurazione a inizio run:** in `setup`, `configureDeck` mette una carta della `profile.collection` al posto di una carta della dotazione. La configurazione resta sul personaggio per le run successive.
- **Carte della run:** ogni offerta di carta (ricompense, eventi, futuri Black Market) apre la scelta **aggiungi** (il mazzo cresce), **sostituisci** (una carta scelta esce dal mazzo della run, non dalla dotazione) o **lascia** (domanda D3). Le carte prese hanno `origin: 'run'`.
- **Fine run:** il mazzo della run si scarta. Le carte `origin: 'run'` sopravvissute diventano **Prototype in attesa** nella Domus fino alla fine dell'Interlude successivo; in Fabrica si possono stabilizzare (tiro Craft + Components, §8.3) ed entrano nella `profile.collection`. Quelle non stabilizzate spariscono. Così la regola "spariscono a fine run" resta vera per il mazzo, e il nodo 7 del Munus Zero ha qualcosa da stabilizzare (domanda D1).
- **Limiti (D2):** fino a 4 sostituzioni a inizio run, e **a inizio run resta almeno una copia di ogni Core**. Durante la run invece le Core si possono togliere tutte. Mazzo della run tra 8 e 20 carte (GDD §6.4); al massimo 2 copie della stessa carta.
- Il rapporto con Loadout, Implant e Prototype di §6.4 si semplifica così: **Core** e **avanzate** (oggi `source: 'loadout'`) formano la dotazione; **Prototype** sono le carte della run; **Implant** arriveranno con il cromo e si aggiungono al mazzo della run all'inizio di ogni combattimento senza contare nel limite.

### 4.5 Contenuti nuovi (solo JSON)

| File | Contenuto |
|---|---|
| `munera/munus-zero.json` | Mappa a 7 nodi, preset dei mazzi, contratto |
| `encounters/mz-cutter.json`, `mz-flatline.json`, `mz-target.json` | Tre scontri nuovi; `subura-opening` riusato |
| `intents.json` | `junkie.garum-frenzy` (colpo pesante del nodo 5) |
| `cards/*.json` | **6 Prototype** (2 per classe, `source: 'prototype'`), proposta sotto |
| `events/run.json` | *The Quiet Tax* |
| `rewards.json` | Offerte scritte a mano del Munus Zero |
| `locations.json` | Tablinum e Fabrica con le azioni |
| `items.json` | Components, Crash Kit, Stim Injector (solo come bottino, uso in combattimento in una fase successiva) |
| `munera/lares.json` | Battute della Lares (≤ 14 parole, una per idea) |
| `characters/starting-roster.json` | I tre clienti del Munus Zero (Varro Nine, Iunia Vex, Aemilia Thread, nomi provvisori) con statistiche e tratti |

Proposta di Prototype (testo e numeri provvisori, da rivedere con i bot). **In S2 sono state fatte con effetti già esistenti, vedi DECISIONS C29:** Rusted Trident "Deal 6 damage. Delay 2.", Crowd Pleaser "Gain 6 Block. Lose 6 Stress.", Echo Shard "Deal 2 damage. Marked 3. Draw 1. Strain 2.", Hush Daemon "Program, 8 ticks: allies lose 3 Stress at turn start. Strain 3.", Back-alley Suture "Heal 8. +4 Stress to them.", Sedative Mist "All allies lose 8 Stress. Delay 1 to all enemies." La tabella sotto è la proposta originale.

| Carta | Classe | Costo | Testo |
|---|---|---|---|
| Rusted Trident | Gladiator | 2 | Deal 6 damage. If the target is Delayed, deal 6 more. |
| Crowd Pleaser | Gladiator | 1 | Gain 6 Block. Lose 8 Stress if you took damage this turn. |
| Echo Shard | Augur | 1 | Copy the last Net card you played. Strain 5. |
| Hush Daemon | Augur | 2 | Program, 8 ticks: enemy Delays on allies are halved. Strain 3. |
| Back-alley Suture | Medicus | 1 | Heal 8. Bleed 2 to self. |
| Sedative Mist | Medicus | 2 | All allies lose 8 Stress. Delay 1 to all enemies. |

## 5. Ordine di costruzione: fette verticali

Ogni fetta finisce con `pnpm test`, `pnpm typecheck`, una PR e un deploy di anteprima. Non si apre la fetta successiva con test rossi.

| # | Fetta | Cosa si costruisce | Verifica di accettazione |
|---|---|---|---|
| **S0** | Stato di gioco e salvataggio | `GameState`, `Profile`, `DomusState`, `Character`; `newGame()` con roster iniziale e indicatori §9.1; `serialize`/`migrate`; store dell'app che tiene `GameState`; salvataggio in IndexedDB (Dexie) con 3 backup a rotazione; menu con Nuova partita / Continua. | Round-trip `JSON.stringify` → `migrate` identico. Ricarica della pagina o chiusura del browser: si ritorna alla stessa schermata senza fare nulla. Il combattimento singolo via `?encounter=` funziona come oggi. |
| **S1** | Scheletro della run | `MunusDef` e `NodeDef` + Zod; `startRun`, `enterNode`, `encounterFromRun`, `harvestCombat`; schermata Map; due nodi combat di prova. | Test: PS, Stress e Cicatrici dopo il nodo 1 sono quelli d'ingresso del nodo 2. Test: azione su nodo non raggiungibile → `ActionRejected`. Replay della run con stesso seme e stesse azioni → stato identico. |
| **S2** | Mazzi della run (DECISIONS E) | `baseDeck`, `configureDeck`, `RunCard`, `takeCard` add/replace/skip, limiti; schermata Reward con anteprima del mazzo e scelta della carta da sostituire. | Test per ogni regola di §4.4 (8–20 carte, 2 copie, una copia di ogni Core a inizio run ma nessun vincolo durante la run, la dotazione non cambia durante la run). Smoke: prendere una carta in sostituzione e trovarla nella mano del combattimento successivo. |
| **S3** | Nodi 1–2 pilotati e Lares | `drawOrder: 'fixed'`, `mz-cutter`, nodo 2 da `subura-opening`, preset dei mazzi; `guide.ts` + `lares.json`; evidenziazioni. | `opening.json` passa con lo scontro lanciato dalla run. Test: con `drawOrder: 'fixed'` le mani del nodo 1 sono quelle scritte. Le battute non cambiano lo stato (test sulla funzione pura). |
| **S4** | Latibulum e Stress fra i nodi | `latibulumAction`, Alert della run (+3 a combattimento, Calm −20), Stress visibile sulla mappa, Afflizioni che durano fino a fine munus. | Test: Rest = +40% PS massimi arrotondato per difetto, senza superare il massimo; Calm = −25 Stress e Alert −20 (minimo 0). Refine rifiutato con motivo; Extract chiude la run con il bottino. |
| **S5** | Carte evento | `Condition`, `EventEffect`, `chooseEvent`; *The Quiet Tax*; schermata EventCard con frecce e indicatori della casata in alto. | Test per ogni `op` di `EventEffect` e per ogni operatore di `Condition`. Le frecce corrispondono al segno e all'ordine di grandezza (1–3 punte per <5, <10, ≥10). |
| **S6** | Flatline pilotata e Cicatrici | `mz-flatline`, intento `junkie.garum-frenzy`, `scriptedScar`, `hpPct`; effetti delle Cicatrici di combattimento; nuovo scenario `tests/scenarios/flatline.json` (era il passo 3 di `PLAN.md`). | Lo scenario arriva a Flatline del Gladiator al tick previsto, Stabilize lo riporta al 20% con `cold-lungs`, PS massimi −6 nei combattimenti successivi. Test per ogni Cicatrice implementata. |
| **S7** | Target e debrief | `mz-target`; ricompense élite; XP; `closeRun` → carte della run diventano Prototype in attesa, denars e Components nella Domus; party sterminato §6.8 (solo le parti che toccano lo stato già esistente). | Bot di run: il Target sta nella fascia élite §5.9 **partendo dallo stato medio del party al nodo 6**. Test: dopo `closeRun` nessun mazzo della run sopravvive e `domus.prototypes` contiene le carte `origin: 'run'`. |
| **S8** | Primo Interlude e Kalends | `startInterlude`, tesserae con qualità, `assignTessera`, `locations.json` (Tablinum, Fabrica), stabilizzazione, `payKalends`, schermata finale. | Test: tabella §8.2 su tutti i totali; Stabilize con 6+ porta la carta in `profile.collection`, 4–5 con Difetto, ≤3 perde i Components; Kalends paga 600 o accumula interessi e `missed`. Salvataggio a fine Interlude. |
| **S9** | Run completa, bilanciamento, smoke | `runBot`, `pnpm sim:run`; Playwright: nuova partita → Kalends con click reali; rifinitura testi (regole di voce); deploy di produzione. | Report di 1.000 run per tentativo (1°, 2°, 3°…) nelle fasce di D13. Test: un tentativo fallito lascia nel profilo carte stabilizzate e Memoria, e il secondo tentativo parte con la configurazione scelta. Smoke verde. `CLAUDE.md` e `DECISIONS.md` aggiornati. |

Stima: S0–S2 sono la parte più rischiosa (forma dello stato); S3–S6 sono quasi solo contenuti e schermate; S7–S8 portano la Domus. Ogni fetta è giocabile online appena chiusa.

## 6. Richieste all'arte

Da aggiungere in `art/REQUESTS.md` quando la fetta corrispondente entra nel manifest (non prima, per non far lavorare l'arte su chiavi che cambiano). Tutto senza testo, palette ART.md v0.2.

| ID proposto | Chiave manifest | Scopo | Fetta | Priorità |
|---|---|---|---|---|
| REQ-010 | `bg.map.subura` | Fondale della mappa del munus: pianta della Subura vista dall'alto, inchiostro su carta bagnata, spazio vuoto per i nodi | S1 | P1 |
| REQ-011 | `icon.node.{combat,elite,event,latibulum,target}` | Cinque icone di nodo, leggibili a 48 px, giallo acido solo sul nodo attivo | S1 | P1 |
| REQ-012 | `bg.latibulum` | Rifugio: cantina sotto un'insula, brande, una lampada, pioggia dalla grata | S4 | P1 |
| REQ-013 | `portrait.marcus-vell` | Il Publican, ritratto 512×512 per la carta evento | S5 | P1 |
| REQ-014 | `portrait.lares` | La Lares: presenza di casa, non un ologramma; proposta: busto votivo con innesti e una sola luce sulfurea | S3 | P1 |
| REQ-015 | `card.prototype.*` (6) | Illustrazioni delle 6 Prototype | S2 | P2 |
| REQ-016 | `icon.gauge.{denars,fides,mens,dignitas,invidia}`, `icon.alert`, `icon.components` | Indicatori della casata e della run | S5 | P1 |
| REQ-017 | `bg.domus.tablinum`, `bg.domus.fabrica` | Due luoghi della Domus | S8 | P1 |
| REQ-018 | `portrait.gallus` | Il Faber della Fabrica | S8 | P2 |
| REQ-019 | `tessera.{healthy,cracked,unstable,burned}` | Tesserae (facce 1–6 disegnate in codice sopra la tessera vuota) | S8 | P1 |
| REQ-020 | `icon.scar.*` (8) | Icone delle Cicatrici | S6 | P2 |
| REQ-021 | `bg.subura-alley` | Secondo fondale di combattimento per i nodi 1 e 5, così la run non è sempre lo stesso sfondo | S3 | P2 |

Le unità dei nodi 5 e 6 (Junkie, Lookout, Optio) sono già in coda (REQ-001–003) e diventano più urgenti.

## 7. Domande aperte e proposte

| # | Domanda | Decisione (2026-12-20) |
|---|---|---|
| D1 | Le carte della run "spariscono a fine run" (E3), ma il nodo 7 insegna a stabilizzarne una (§8.3). Come convivono? | A fine run le carte della run diventano **Prototype in attesa** fino alla fine dell'Interlude successivo; si stabilizzano in Fabrica, altrimenti spariscono. |
| D2 | Quante sostituzioni a inizio run, quale tetto, le Core si possono togliere? | **Deciso:** fino a 4 sostituzioni; a inizio run almeno una copia di ogni Core; durante la run si possono togliere tutte. Mazzo 8–20, max 2 copie per carta. |
| D3 | Ogni carta ottenuta si deve prendere? | No: terza opzione **Leave it**. Evita mazzi gonfiati per forza. |
| D4 | Se nel Munus Zero il Toll scade, il cliente muore davvero? | Sì, la morte è vera (pilastro della punizione dura); il Toll del nodo 5 è lungo (Medicus in piedi) e Stabilize è in mano. Se succede, alla Kalends il Publican offre un Nexus a credito (§6.8). |
| D5 | La guida della Lares può bloccare azioni? | No. Solo battute ed evidenziazioni; il pilotaggio sta nei dati (mani e intenti scritti). |
| D6 | Mappa del Munus Zero lineare o con bivi? | Lineare, ma disegnata con due o tre rami sigillati per mostrare come sarà una mappa vera. |
| D7 | XP e livelli nel Munus Zero? | Si assegnano XP (circa 60 a testa) e si mostrano; nessun passaggio di livello (serve 100). |
| D8 | Economia della prima Kalends | Denars iniziali 800, contratto Munus Zero 400 più circa 150 di bottino; Kalends 600. Senza firmare *The Quiet Tax* restano ~750; firmando, ~1.650 ma Fides −10 e flag `vell_leverage`. Da confermare con la simulazione di campagna (GDD D4). |
| D9 | Quante tesserae e azioni nel primo Interlude? | 4 tesserae (3 clienti + Lares), 3 azioni utili (Negotiate, Stabilize, una seconda Stabilize se ci sono due Prototype). Leggere il registro e pagare la Kalends non costano tesserae. |
| D10 | Dove si salva? | **Deciso:** database IndexedDB nel browser (Dexie), automatico, senza esportare e reimportare. Nessun DB ospitato per ora. |
| D11 | XState per il flusso Domus → munus → debrief (§13.1)? | No: la macchina sta nel motore come `phase`, testabile e pilotabile dai bot. Si rivaluta solo se la UI ne avrà bisogno per le transizioni. |
| D12 | Il Target del Munus Zero è l'Optio dello scontro élite? | Sì, con PS ridotti (circa 120) e il Lookout al posto dell'Enforcer, tarato sulla fascia élite partendo dal party ferito del nodo 6. |
| D13 | Fasce di bilanciamento della run | **Deciso:** al primo tentativo un giocatore medio (media greedy + euristico) completa il Munus Zero nel **65–70%** delle run; la percentuale sale a ogni tentativo grazie a ciò che resta nel profilo (§2.1). Flatline nel nodo 5 sempre. |
| D14 | Una carta evento nel primo Interlude? | No: il primo Interlude ha già tre idee (tesserae, stabilizzare, Kalends). Le carte evento della Domus partono dal secondo. |
| D15 | Nomi dei tre clienti iniziali | **Provvisori** (scelti il 2026-12-20 su delega di Francesco): **Varro Nine** (Gladiator), **Iunia Vex** (Augur), **Aemilia Thread** (Medicus). |

## 8. Cosa cambia nei documenti

- `CLAUDE.md`: la fase corrente diventa "Fase 2, Munus Zero"; nuovi comandi (`pnpm sim:run`, parametri URL della run).
- `docs/DECISIONS.md`: una voce per ogni domanda D1–D15 (decise il 2026-12-20; D2, D10, D13 modificate da Francesco), più le scelte architetturali (C21 `GameState` a tre livelli, C22 macchina della run nel motore, C23 salvataggio).
- GDD §12: tipi aggiornati a fine fase.
- `docs/PLAN.md`: sostituito da questo piano quando la fase parte.
