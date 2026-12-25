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

Stati: `proposed` (design non ancora approvato: **non lavorarla**) → `open` → `in progress` → `delivered` → `verified`. Priorità: P1 = visibile nei combattimenti giocabili adesso · P2 = serve presto · P3 = quando c'è tempo.

## Specifiche comuni

| Tipo | Canvas | Formato | Orientamento · pivot | Note |
|---|---|---|---|---|
| Unità (sprite) | 960×1280 o simile, 3:4 | PNG-32 con alpha | nemici guardano a **sinistra**, alleati a destra · pivot ai piedi, al centro (≈ `[0.5, 0.98]`) | Stessa scala di tutte le unità (adulto ≈ 1150 px). Niente ombra a terra né testo. |
| Carta (illustrazione) | 768×768, 1:1 | PNG o WebP, opaco | soggetto al centro, dettagli nel 70% centrale | Niente testo, niente cornice. |
| Ritratto | 512×512, 1:1 | PNG opaco | 3/4, sguardo verso il lato avversario, occhi al 40% | Leggibile a 48 px. |
| Effetto | 8 fotogrammi 512×512 in riga (4096×512) | PNG-32 con alpha | centrato, colpo da sinistra a destra | Una sola tinta d'accento `#d5eb19`. |

## Coda

| ID | Chiave manifest | Chiave runtime / file | Scopo | Priorità | Stato | Richiesto da |
|---|---|---|---|---|---|---|
| REQ-001 | `unit.lookout` | `lookout.idle` → `characters/lookout-idle.png` | Subura Lookout, rinforzo nell'apertura. Ora usa lo sprite del Cutter. | P1 | verified | Claude, 2026-12-20 |
| REQ-002 | `unit.optio` | `optio.idle` → `characters/optio-idle.png` | Vigiles Optio, élite dello scontro `vigiles-optio`. Ora usa lo sprite dell'Enforcer. | P1 | verified | Claude, 2026-12-20 |
| REQ-003 | `unit.junkie` | `junkie.idle` → `characters/junkie-idle.png` | Garum Junkie, rinforzo nell'apertura. Ora è una sagoma in codice. | P1 | verified | Claude, 2026-12-20 |
| REQ-004 | `card.gladiator.shield-bash` | `cards/gladiator.shield-bash.png` | Carta Core del Gladiator (2 copie in ogni mazzo). | P1 | verified | Claude, 2026-12-20 |
| REQ-005 | `card.augur.janus-gate` | `cards/augur.janus-gate.png` | Program dell'Augur nel mazzo dell'apertura. | P1 | verified | Claude, 2026-12-20 |
| REQ-006 | `portrait.*` (5) | `characters/<unità>-portrait.png` | Ritratti di Augur, Gladiator, Medicus, Cutter, Enforcer (oggi ritaglio dello sprite). | P2 | verified | Claude, 2026-12-20 |
| REQ-007 | carte senza arte (11) | `cards/<id>.png` | Terminus, Blood for the Crowd, Stim Dart, Anaesthetic, Cauterize, Static, Lethe, Libitina, Thumbs Down, Mantis Burst, Pharmakon Overdose. | P2 | verified | Claude, 2026-12-20 |
| REQ-008 | `fx.impact`, `fx.sync`, `fx.interrupt`, `fx.flatline` | `effects/*.png` | Effetti di combattimento (oggi animazioni CSS). | P3 | verified | Claude, 2026-12-20 |
| REQ-009 | `unit.drone` | `drone.idle` → `characters/drone-idle.png` | Spectacast Drone, solo nello scontro di prova `subura-crowd`. | P3 | verified | Claude, 2026-12-20 |
| REQ-015 | `card.gladiator.rusted-trident`, `card.gladiator.crowd-pleaser`, `card.augur.echo-shard`, `card.augur.hush-daemon`, `card.medicus.back-alley-suture`, `card.medicus.sedative-mist` | `cards/<id>.png` | Le 6 carte Prototype (carte della run) offerte come ricompensa nel Munus Zero. | P2 | verified | Claude, 2026-12-20 |
| REQ-016 | `bg.latibulum` | `latibulum` → `environments/latibulum.webp` | Sfondo del rifugio (nodo 3 del Munus Zero): scelta fra Rest, Calm, Extract. Ora sfondo scuro in codice. | P1 | verified | Claude, 2026-12-20 |
| REQ-017 | `portrait.marcus-vell` | `characters/marcus-vell-portrait.png` | Ritratto del Publican sulla carta evento *The Quiet Tax* (nodo 4 del Munus Zero). Ora iniziali in codice. | P1 | verified | Claude, 2026-12-20 |
| REQ-018 | `icon.patron.cornelia`, `icon.patron.claudia`, `icon.patron.flavia`, `icon.patron.collegia`, `icon.patron.augurum` | `icons/patron-<id>.png` | Sigilli dei patroni sulla bacheca dei contratti del Tablinum (Lustrum I). Ora iniziali in un cerchio tratteggiato. | P2 | verified | Claude, 2026-12-20 |
| REQ-022 | `bg.damnatio` | `environments/damnatio.webp` | Schermata di Damnatio Memoriae, fine della casata (campagna L3). Ora carta scura senza immagine. | P2 | verified | Claude, 2026-12-20 |
| REQ-023 | `icon.alert.30`, `icon.alert.60`, `icon.alert.90`, `icon.alert.lockdown` | `icons/alert-<id>.png` | Badge delle soglie del Vigiles Alert accanto al misuratore (mappa e rifugio, campagna L4). Ora tacche sul misuratore. | P3 | verified | Claude, 2026-12-20 |
| REQ-024 | `card.<id>` dei 12 Prototype nuovi (vedi dettagli) | `cards/<id>.png` | Illustrazioni delle carte dei pool di ricompensa per rarità (campagna L5). Ora riquadro segnaposto. | P2 | verified | Claude, 2026-12-20 |
| REQ-025 | `item.<id>` (4 consumabili, 8 Votive, 2 shard) e `item.components` | `items/<id>.png` | Icone dello zaino (campagna L6). Ora iniziali in un riquadro tratteggiato. | P2 | verified | Claude, 2026-12-20 |
| REQ-026 | `bg.curio.terminal`, `bg.curio.crate`, `bg.curio.room` | `environments/curio-<id>.webp` | Fondali dei Curio (campagna L7), condivisi da più Curio. Ora carta scura col nome. | P3 | verified | Claude, 2026-12-20 |
| REQ-027 | `bg.node.market`, `bg.node.ferrer` | `environments/node-<id>.webp` | Fondali del Black Market e del Ferrer (campagna L8). Ora carta scura. I ritratti di ricettatore e ferrer restano in attesa finché il gioco non li mostra. | P2 | verified | Claude, 2026-12-20 |
| REQ-028 | `unit.legionary`, `unit.janus`, `unit.dockhand`, `unit.bestiarius`, `unit.smuggler`, `unit.leech`, `unit.barker`, `unit.foreman`, `unit.lanista` | `characters/<id>-idle.png` | Nemici ed élite del Lustrum I (campagna L9). Ora usano lo sprite del Cutter o dell'Enforcer (`standIn`). | P1 | verified | Claude, 2026-12-20 |
| REQ-029 | `bg.ostia-docks`, `bg.subura-market` | `environments/<id>.webp` | Fondali di combattimento per Ostia e il mercato della Subura (campagna L9). Ora carta scura. | P1 | verified | Claude, 2026-12-20 |
| REQ-030 | `card.implant.mantis-burst`, `card.implant.cut-down` | `cards/<id>.png` | Carte Implant delle Mantis Blades (campagna L12). Ora riquadro segnaposto. | P2 | verified | Claude, 2026-12-20 |
| REQ-041 | `unit.brutus`, `bg.ludus-arena` | `characters/brutus-idle.png`, `environments/ludus-arena.webp` | Brutus Kael, boss del Lustrum I, e l'arena del Ludus (campagna L16). Ora usa lo sprite dell'Enforcer (`standIn`) e carta scura. | P1 | verified | Claude, 2026-12-20 |
| REQ-050 | `bg.domus.city` | `environments/domus-city.webp` | Panorama dell'Interlude: Domus Vettia in sezione + città, con i luoghi come segnaposti (docs/INTERLUDE-REDESIGN.md §6). | P2 | verified | Claude, 2026-12-20 |
| REQ-051 | `bg.place.<luogo>` ×8 | `environments/place-<luogo>.webp` | Fondali dei luoghi della Domus e della città per la vista del luogo (docs/INTERLUDE-REDESIGN.md §6). | P2 | verified | Claude, 2026-12-20 |
| REQ-052 | `portrait.<personaggio>` ×8 | `characters/portrait-<nome>.png` (Vell: `characters/marcus-vell-portrait.png`) | Ritratti dei personaggi della Domus nella vista del luogo (docs/INTERLUDE-REDESIGN.md §6). | P3 | verified | Claude, 2026-12-20 |
| REQ-053 | `bg.title` | `bg.title` → `environments/title-key-art.webp` | **Key art di copertina** sulla schermata del titolo, la prima che vede chi apre il gioco; anche copertina per pagina dello store e social. Ora fondale della Subura scurito (`standIn`). | P1 | verified | Francesco, 2026-12-20 |
| REQ-054 | `unit.mimus` | `characters/mimus-idle.png` | Il Mimus, sesta classe della campagna (L18): artista di strada dello Spectacast, cappotto-toga rattoppato, impianto alla gola con griglia vocale gialla, lira-megafono a tracolla, mezza maschera dipinta sulla fronte. Stesse regole degli altri sprite (3:4, guarda a destra, piedi sul bordo). Ora usa lo sprite dell'Augur (`standIn`). | P1 | verified | Claude, 2026-12-21 |
| REQ-055 | `card.mimus.*` ×16 | `cards/mimus.<carta>.png` | Le 16 carte del Mimus (4 Core, 6 Loadout, 6 Prototype): Heckle, Crowd Work, Soothing Verse, Drown Out, Encore, Spotlight, Catcall, Stage Dive, Standing Ovation, Final Bow, Bootleg Track, Lullaby, Mic Feedback, Riot Anthem, Boo, Showstopper. 768×768, nessun testo; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-21 |
| REQ-056 | `unit.faber` | `characters/faber-idle.png` | Il Faber, quinta classe della campagna (L19): ingegnere di rottami delle officine della Subura, grembiule di cuoio su imbracatura rivettata, avambraccio sostituito da un braccio-attrezzo cromato, occhialoni da saldatore con una lente gialla, borsa di pezzi di drone e chiave inglese alla cintura. Stesse regole degli altri sprite (3:4, guarda a destra, piedi sul bordo). Ora usa lo sprite del Medicus (`standIn`). | P1 | verified | Claude, 2026-12-21 |
| REQ-057 | `card.faber.*` ×16 | `cards/faber.<carta>.png` | Le 16 carte del Faber (4 Core, 6 Loadout, 6 Prototype): Deploy Drone, Spanner, Overclock, Patch Plate, Deploy Turret, Scarecrow, Mender Drone, Jury Rig, Arc Welder, Overdrive, Rivet Gun, Scrap Shield, Tune-Up, Shock Coil, Spare Drone, Siege Rig. 768×768, nessun testo; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-21 |
| REQ-058 | `unit.construct.*` ×4 | `characters/construct-<nome>.png` | I quattro costrutti del Faber che entrano in campo davanti alla squadra: Scrap Drone, Ballista Turret, Mender Drone, Scarecrow. Figure trasparenti 1:1, alte circa metà di un umano alla stessa scala, guardano a destra, base sul bordo inferiore. Ora il gioco disegna una sagoma. | P2 | verified | Claude, 2026-12-21 |
| REQ-059 | `unit.speculator` | `characters/speculator-idle.png` | Lo Speculator, terza classe nuova della campagna (L20): contrabbandiere e mediatore di informazioni di Ostia, mantello da viaggio col cappuccio su un gilet corazzato sottile, un occhio sostituito da una lente telescopica gialla, coltello nello stivale, tavoletta-registro e borsa di monete alla cintura. Stesse regole degli altri sprite (3:4, guarda a destra, piedi sul bordo). Ora usa lo sprite del Gladiator (`standIn`). | P1 | verified | Claude, 2026-12-21 |
| REQ-060 | `card.speculator.*` ×16 | `cards/speculator.<carta>.png` | Le 16 carte dello Speculator (4 Core, 6 Loadout, 6 Prototype): Tag Target, Smoke Step, Pocket the Take, Dead Drop, Trip Wire, Fence the Goods, Long Lens, Knife in the Crowd, Vanish, Ghost Protocol, Lowball, Shadow, Skim, Snitch Wire, Blackmail, Big Score. 768×768, nessun testo; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-21 |
| REQ-061 | `portrait.lares` | `characters/portrait-lares.png` | **Il volto della Lares**, la voce della casa e guida del tutorial: compare di fianco a ogni suo messaggio per tutta la prima run, poi nel Lararium e nelle carte evento in cui parla lei. | P1 | verified | Francesco, 2026-12-22 |
| REQ-062 | `icon.patron.curia`, `icon.patron.legio` | `icons/patron-<id>.png` | Sigilli della Curia e della Legio sulla bacheca dei contratti (dal Lustrum II, Honores M1). Stesse specifiche di REQ-018; soggetti nel campo `subject` del manifest. Ora iniziali in un cerchio tratteggiato. | P2 | verified | Claude, 2026-12-22 |
| REQ-063 | `bg.comitia` | `environments/comitia.webp` | Fondale dei Comitia e delle scene lunghe (Honores M2): i recinti di voto di Campo Marzio di notte, sotto la pioggia, senza persone né scritte. Stesse specifiche di `bg.damnatio`; metà bassa e centro scuri, perché sopra ci vanno testo e carte. Ora fondo scuro senza immagine. | P2 | verified | Claude, 2026-12-22 |
| REQ-064 | `unit.signifer`, `unit.ballista`, `unit.praetorian`, `unit.marksman`, `unit.lictor`, `unit.writ-server`, `unit.duellist`, `unit.hound`, `unit.tribune`, `unit.steward` | `characters/<nome>-idle.png` | I dieci nemici del Lustrum II (Honores M4): otto normali e due élite (`tribune`, `steward`, più grandi delle scorte). Stesse specifiche di REQ-028: PNG RGBA 960×1280, rivolti a sinistra, pivot ai piedi; soggetti nel campo `subject` del manifest. `hound` è un animale a quattro zampe, molto più basso delle persone. Registra ogni sprite come `<nome>.idle`. Ora il gioco usa sprite presi in prestito. | P1 | verified | Claude, 2026-12-23 |
| REQ-065 | `bg.campo-marzio`, `bg.colli` | `environments/<nome>.webp` | I due fondali di combattimento del Lustrum II (Honores M4): Campo Marzio e i Colli. Stesse specifiche di `bg.ostia-docks` (REQ-029), vuoti, senza scritte. Ora carta scura. | P1 | verified | Claude, 2026-12-23 |
| REQ-066 | `unit.lucan` | `characters/lucan-idle.png` | Prefetto Lucan, boss del Lustrum II (Honores M7). Stesse specifiche di REQ-028; più alto di ogni élite. Soggetto nel manifest. Registra lo sprite come `lucan.idle`. Ora usa lo sprite dell'Optio. | P1 | verified | Claude, 2026-12-23 |
| REQ-067 | `bg.prefecture` | `environments/prefecture.webp` | Fondale del combattimento con Lucan: l'aula della Prefettura (Honores M7). Stesse specifiche di `bg.ostia-docks` (REQ-029), vuoto, senza scritte. Ora carta scura. | P1 | verified | Claude, 2026-12-23 |
| REQ-068 | `unit.warden`, `unit.daemon`, `unit.ferryman`, `unit.shade`, `unit.acolyte`, `unit.purifier`, `unit.thrall`, `unit.broker`, `unit.vivisector`, `unit.hierophant` | `characters/<nome>-idle.png` | I dieci nemici del Lustrum III (Honores M9): otto normali e due élite (`vivisector`, `hierophant`, più grandi delle scorte). Stesse specifiche di REQ-064: PNG RGBA 960×1280, rivolti a sinistra, pivot ai piedi; soggetti nel campo `subject` del manifest. `shade` porta il nome di un caduto del giocatore: volto e classe non devono riconoscersi. Registra ogni sprite come `<nome>.idle`. Ora il gioco usa sprite presi in prestito. | P1 | verified | Claude, 2026-12-23 |
| REQ-069 | `bg.tevere`, `bg.catacombe` | `environments/<nome>.webp` | I due fondali di combattimento del Lustrum III (Honores M9): argine del Tevere e Catacombe. Stesse specifiche di `bg.ostia-docks` (REQ-029), vuoti, senza scritte. Ora carta scura. | P1 | verified | Claude, 2026-12-23 |
| REQ-070 | `icon.patron.cults` | `icons/patron-cults.png` | Sigillo dei Culti sulla bacheca dei contratti del Lustrum III (Honores M10). Stesse specifiche di REQ-018 e REQ-062; soggetto nel campo `subject` del manifest. Ora iniziali in un cerchio tratteggiato. | P2 | verified | Claude, 2026-12-23 |
| REQ-071 | `bg.place.catacombe`, `portrait.brother-dis` | `environments/place-catacombe.webp`, `characters/portrait-brother-dis.png` | Le Catacombe, nono luogo dell'Interlude dal Lustrum III, e il loro ospite, Fratello Dis (Honores M11). Il fondale segue le specifiche di REQ-051 (3840×2160, opaco, centro libero, lati e basso più scuri per le carte); il ritratto quelle di REQ-052 (768×1024, trasparente, rivolto a destra). Soggetti nel campo `subject` del manifest. Ora carta scura e cornice vuota con il nome. | P2 | verified | Claude, 2026-12-23 |
| REQ-072 | `card.gladiator.*` ×11 | `cards/gladiator.<carta>.png` | Le 11 carte nuove delle build del Gladiator (C91): Hold the Sand, Scutum Slam, Last Wall, Tight Mesh, Drag Under, Haul In, Second Blade, Twin Cuts, Red Mist, Net and Shield, Open Guard. 768×768, nessun testo, stesso stile delle carte già consegnate della classe; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-23 |
| REQ-073 | `card.augur.*` ×11 | `cards/augur.<carta>.png` | Le 11 carte nuove delle build dell’Augur (C91): Black Liver, Entrails, Spread the Rot, Read the End, Open Templum, Numen Choir, Storm Reading, Overvolt, Rot Ward, Relay, Arc Infection. 768×768, nessun testo, stesso stile delle carte già consegnate della classe; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-23 |
| REQ-074 | `card.medicus.*` ×11 | `cards/medicus.<carta>.png` | Le 11 carte nuove delle build del Medicus (C91): Open Theatre, Clamp and Go, Septic Edge, Hemlock Drip, Open Vein, Full Dose, House Blend, Warm-up, Leech Line, Nightshade Rush, Smelling Salts. 768×768, nessun testo, stesso stile delle carte già consegnate della classe; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-23 |
| REQ-075 | `card.mimus.*` ×9 | `cards/mimus.<carta>.png` | Le 9 carte nuove delle build del Mimus (C91): Cold Open, Crowd Surf, Held Note, Hum, Requiem, Call and Response, The Whole City, Power Ballad, Protest Song. 768×768, nessun testo, stesso stile delle carte già consegnate della classe; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-23 |
| REQ-076 | `card.faber.*` ×9 | `cards/faber.<carta>.png` | Le 9 carte nuove delle build del Faber (C91): Assembly Line, Strip for Parts, Last Order, Range Table, Fire Order, Open Workshop, Keen Edge, Crew the Gun, Shared Optics. 768×768, nessun testo, stesso stile delle carte già consegnate della classe; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-23 |
| REQ-077 | `card.speculator.*` ×9 | `cards/speculator.<carta>.png` | Le 9 carte nuove delle build del Speculator (C91): Long Road, From the Dark, Paper Trail, Open File, Name the Target, Running Tab, Hired Knife, Cut the Lights, Sell the File. 768×768, nessun testo, stesso stile delle carte già consegnate della classe; soggetto nel campo `subject` del manifest. | P2 | verified | Claude, 2026-12-23 |
| REQ-078 | `card.foedus.*` ×15 | `cards/foedus.<carta>.png` | Le 15 Foedera, carte di coppia (C91): Blood Omen, Shield and Suture, Main Event, Forged for You, Net and Lens, Plague Rite, Dead Channel Duet, Ghost in the Gun, Wiretap, Swan Song, Living Scaffold, Quiet Poison, Stage Machinery, Planted Rumour, Rigged Exit. Ogni immagine mostra **due** mestieri che lavorano insieme (la coppia è nel campo `notes` del manifest). 768×768, nessun testo; soggetto nel campo `subject`. | P2 | verified | Claude, 2026-12-23 |
| REQ-079 | `unit.senator`, `bg.senate`, `bg.archive` | `characters/senator-idle.png`, `environments/senate.webp`, `environments/archive.webp` | Il Senatore Ahala, boss dei finali Consul e Tabulae Novae, e le sue due arene: l'aula della Curia e l'archivio dei debiti in fiamme (Honores M13). Sprite con le specifiche di REQ-066, più alto di ogni élite, registrato come `senator.idle`; fondali con quelle di `bg.ostia-docks` (REQ-029), vuoti, senza scritte. Soggetti nel campo `subject` del manifest. Ora il gioco usa lo sprite del Villa Steward e carta scura. | P1 | verified | Claude, 2026-12-23 |
| REQ-080 | `unit.emperor`, `bg.palatine` | `characters/emperor-idle.png`, `environments/palatine.webp` | L'Imperatore Galerian, boss del finale Imperator, e la sala del trono sul Palatino (Honores M14). Sprite con le specifiche di REQ-066, il più grande tra gli umani, registrato come `emperor.idle`; fondale con quelle di `bg.ostia-docks` (REQ-029), vuoto, senza scritte. Il porpora è inchiostro scuro, mai viola. Soggetti nel campo `subject` del manifest. Ora il gioco usa lo sprite di Lucan e carta scura. | P1 | verified | Claude, 2026-12-23 |
| REQ-081 | `unit.numen`, `bg.deep-net` | `characters/numen-idle.png`, `environments/deep-net.webp` | Vettius Maior, il nonno diventato Numen, boss del finale Apotheosis, e il fondo della rete dove aspetta (Honores M15). Sprite con le specifiche di REQ-066, la figura più grande del gioco, registrato come `numen.idle`; parla con le voci dei caduti del giocatore, quindi nessun volto dietro deve ricordare una classe. Fondale con le specifiche di `bg.ostia-docks` (REQ-029), vuoto, senza scritte. Soggetti nel campo `subject` del manifest. Ora il gioco usa lo sprite dello Hierophant e carta scura. | P1 | verified | Claude, 2026-12-23 |
| REQ-082 | `epilogue.consul`, `epilogue.tabulae-novae`, `epilogue.imperator`, `epilogue.apotheosis`, `epilogue.exile`, `portrait.decima` | `environments/epilogue-*.webp`, `characters/portrait-decima.png` | Le cinque illustrazioni degli epiloghi e il ritratto di Decima Vettia, l'erede (Honores M16). Illustrazioni con le specifiche di `bg.comitia`, a tutto schermo dietro il testo: la parte sinistra e centrale resta calma, perché sopra ci vanno le righe finali e la tavola dei clienti. Ritratto con le specifiche di `portrait.brother-dis`, a figura mezza, volto riconoscibile: è la voce del giocatore. Soggetti nel campo `subject` del manifest. Ora il gioco usa un fondo scuro e le iniziali. | P1 | verified | Claude, 2026-12-23 |
| REQ-083 | `fx.hit.blade`, `fx.hit.net`, `fx.hit.med`, `fx.hit.crowd`, `fx.hit.forge`, `fx.hit.shadow`, `fx.hit.blunt`, `fx.hit.shot` | `effects/hit-<famiglia>.png` | Gli otto colpi, uno per famiglia di carte e di nemici, in stile cibernetico. Ora li disegna il codice come segnaposto. | P1 | verified | Claude, 2026-12-24 |
| REQ-084 | `fx.block-hit`, `fx.block-gain`, `fx.heal`, `fx.kill`, `fx.destroy` | `effects/<nome>.png` | Colpo parato, Block guadagnato, cura, nemico abbattuto, costrutto distrutto. Ora li disegna il codice come segnaposto. | P1 (`block-hit`), P2 | verified | Claude, 2026-12-24 |
| REQ-085 | `fx.impact`, `fx.sync`, `fx.interrupt`, `fx.flatline` | `effects/*.png` (stessi file di REQ-008) | Rifacimento dei quattro effetti di REQ-008 nello stesso stile di REQ-083. | P2 | verified | Claude, 2026-12-24 |
| REQ-086 | `fx.stabilize`, `fx.furor`, `fx.death` | `effects/<nome>.png` | I tre momenti più gravi di un cliente: rianimazione, cyberpsicosi, morte definitiva. Ora li disegna il codice con forme semplici. | P1 | open | Claude, 2026-12-24 |
| REQ-087 | `gladiator`, `augur`, `medicus`: `.attack`, `.hit`, `.down` | `characters/<classe>-<posa>.png` | Nove pose della squadra iniziale. Ora i clienti usano solo l'idle, e chi è a terra è la figura in piedi inclinata. | P1 (`down` per prime) | open | Claude, 2026-12-24 |
| REQ-088 | `mimus`, `faber`, `speculator`: `.attack`, `.hit`, `.down` | `characters/<classe>-<posa>.png` | Le stesse tre pose per le classi che si sbloccano. | P2 | open | Claude, 2026-12-24 |
| REQ-089 | `brutus`, `lucan`, `senator`, `emperor`, `numen`: `.attack`, `.hit`, `.down` | `characters/<boss>-<posa>.png` | Quindici pose dei cinque boss. Ora i boss usano solo l'idle, anche quando entrano, colpiscono e cadono. | P1 (`attack` per prime) | delivered | Claude, 2026-12-25 |
| REQ-090 | `fx.boss.brutus`, `fx.boss.lucan`, `fx.boss.ahala`, `fx.boss.galerian`, `fx.boss.vettius` | `effects/boss-<nome>.png` | La firma di ogni boss: si vede quando entra, quando cambia fase e sulle mosse che sono solo sue. Ora la disegna il codice con forme semplici. | P2 | delivered | Claude, 2026-12-25 |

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

**REQ-018 · Sigilli dei patroni.** Cinque sigilli di ceralacca visti di fronte, 256×256 con trasparenza, mostrati in un cerchio da 96 px sulla carta del contratto. Nessuna lettera né scritta. Rome/cyber ≈ 40/60.
- *Cornelia* (creditore militare): aquila legionaria che stringe un atto arrotolato, bordo a circuito.
- *Claudia* (creditore biotech): serpente attorno a un impianto chirurgico, bordo a codice a barre.
- *Flavia* (spettacoli): maschera d'arena sopra una lente da ripresa.
- *Collegia* (corporazioni di strada): martello e gancio da carico incrociati su una grata di tombino, ceralacca rossa scadente.
- *Augurum* (sacerdoti della rete): teschio d'uccello con un connettore nell'orbita.

**REQ-022 · Damnatio Memoriae.** Architrave di travertino sotto la pioggia con il nome della casata scalpellato via: solo segni freschi di scalpello, nessuna lettera leggibile. Un cavo dati tagliato pende dove brillava il sigillo della casata; una striscia di sigillo dei Vigiles attraversa una porta serrata. Nessuna figura. 3840×1600, metà sinistra quieta per il testo. Rome/cyber ≈ 40/60.

**REQ-023 · Soglie del Vigiles Alert.** Quattro badge 128×128 con trasparenza, leggibili a 28 px, nessun numero né scritta. Rome/cyber ≈ 35/65. *30* un elmo dei Vigiles in più che esce dalla pioggia (rinforzi); *60* due manganelli a scarica incrociati sotto il faro di un drone (pattuglie); *90* un vexillum fatto di scudi antisommossa e cavi (le coorti); *lockdown* una porta di travertino chiusa con una sbarra-sigillo giallo zolfo.

**REQ-024 · Prototype della campagna.** 768×768, opache, nessuna scritta né cornice, Rome/cyber ≈ 35/65 (Augur 25/75).
- `card.gladiator.chain-sweep`: una catena da retiarius che spazza tre teppisti in un arco di scintille.
- `card.gladiator.pit-fighter`: un pugno corazzato che apre la guardia di un avversario nella sabbia bagnata.
- `card.gladiator.iron-oath`: scutum piantato a terra, il gladiatore che urla una sfida, fiaccole al neon giallo.
- `card.gladiator.sand-and-blood`: due fendenti incrociati di gladius in una nube di sabbia e scintille, folla sfocata (rara).
- `card.augur.packet-storm`: una tempesta di frammenti di dati come grandine sulla strada, nemici marcati in giallo.
- `card.augur.backdoor`: una porta di servizio che si apre in un muro di travertino pieno di cavi.
- `card.augur.mirror-daemon`: un demone di specchi rotti che riflette un nemico deformato.
- `card.augur.oracle-burn`: gli occhi dell'Augur che bruciano di luce sulfurea, un nemico bloccato a metà gesto (rara).
- `card.medicus.field-graft`: un innesto di pelle sintetica cucito di fretta su un braccio, sotto la pioggia.
- `card.medicus.bone-saw`: una sega chirurgica a batteria, schizzi scuri, luce fredda.
- `card.medicus.adrenal-spike`: un autoiniettore piantato nel collo, vene che si illuminano di giallo acido.
- `card.medicus.lazarus-rig`: un telaio medico portatile con tre cavi che corrono verso tre clienti feriti (rara).

**REQ-025 · Oggetti dello zaino.** Icone 256×256 con trasparenza, leggibili a 28 px, oggetto singolo di tre quarti, nessuna scritta. Rome/cyber ≈ 40/60.
- `item.stim-injector`: autoiniettore economico con fiala ambrata.
- `item.crash-kit`: kit di rianimazione in una scatola di latta ammaccata, piastre e cavi.
- `item.mulse-tab`: pastiglia color miele in un blister strappato.
- `item.cooling-gel`: tubetto di gel refrigerante che fuma freddo.
- `item.tiber-water-vial`: fiala di vetro con acqua torbida del Tevere e un tappo di cera.
- `item.pretz-badge`: distintivo dei Pretoriani ammaccato con un chip.
- `item.cracked-gladius`: gladio spezzato con la lama incrinata, avvolto in nastro.
- `item.mars-ex-voto`: ex-voto di bronzo a forma di elmo di Marte con un circuito.
- `item.gilded-fibula-pin`: fibula dorata con un piccolo connettore.
- `item.saints-knucklebone`: astragalo d'osso legato con filo di rame.
- `item.bronze-lar`: statuetta di Lar in bronzo con occhi a LED spenti.
- `item.ostia-shell`: conchiglia di Ostia forata con un cavo come cordino.
- `item.data-shard`: scheggia di dati in vetro opaco.
- `item.dataurum-shard`: scheggia di dati dorata, rara.
- `item.components`: manciata di componenti di recupero (viti, chip incrinato, bobina di rame).

**REQ-026 · Fondali dei Curio.** 1920×1080, opachi, nessuna figura né scritta, terzo destro quieto per il testo.
- `bg.curio.terminal`: terminale sigillato dell'acquedotto, ceralacca su una serratura giano, tubi che gocciolano, schermo spento. Rome/cyber ≈ 35/65.
- `bg.curio.crate`: cassa da carico incatenata su una banchina bagnata, bio-serratura economica che lampeggia, nastro dei Vigiles. Rome/cyber ≈ 40/60.
- `bg.curio.room`: angolo della Subura con un lararium all'incrocio, lampada accesa, macerie di un'insula e un arco murato. Rome/cyber ≈ 45/55.

**REQ-027 · Black Market e Ferrer.** 1920×1080, opachi, nessuna figura né scritta, fascia alta quieta per il titolo (la merce si posa sulla metà bassa).
- `bg.node.market`: banco di un ricettatore sotto un arco della Subura: telone, lampada appesa, casse di stimolanti e chip di recupero, un lettore di carte economico. Rome/cyber ≈ 40/60.
- `bg.node.ferrer`: retrobottega chirurgico dietro una macelleria: poltrona da dentista con cavi, vassoio di attrezzi arrugginiti e impianti nuovi, lampadina nuda, scolo nel pavimento. Rome/cyber ≈ 35/65.

**Consegna P2 · 2026-12-22 · branch `art/p2-classi-pose`.** REQ-055, 057 e 060 comprendono 16 carte ciascuna. REQ-058 comprende i quattro costrutti in posa base. REQ-028 comprende ora anche 27 pose dei nove nemici (`attack`, `hit`, `down`), consegnate per la verifica in combattimento. Registrazione in `art/p2-classi-pose.runtime.json`. Le tavole `art/p2-*-review.jpg` mostrano i tre mazzi, i costrutti e il confronto con gli idle.

**REQ-028 · Nemici del Lustrum I.** Come REQ-001: tela 960×1280 3:4, PNG-32 con trasparenza, rivolti a sinistra, piedi sul bordo basso, stessa scala (adulto ≈ 1150 px). Prima l'idle (P1), poi attacco, colpito, a terra (P2). Le due élite devono leggersi più grandi delle loro scorte.
- `unit.legionary`: Vigiles line trooper in segmented powered lorica, tall cable-ribbed scutum, short pilum with a shock tip, sulfur visor slit. Rome/cyber ≈ 35/65.
- `unit.janus`: a feral net daemon riding a stripped courier's body, two faces of cracked mirror-glass on one head, cables trailing from the spine. Rome/cyber ≈ 25/75.
- `unit.dockhand`: broad Ostia stevedore in an oilskin apron, hydraulic forearm brace, cargo hook on a chain, guild tattoo on the neck. Rome/cyber ≈ 40/60.
- `unit.bestiarius`: arena beast-hunter in studded leather and a camera-lens helmet, weighted net, venator spear with a sulfur-lit tip. Rome/cyber ≈ 40/60.
- `unit.smuggler`: lean dock runner in a salt-stained hooded cloak, smoke grenades on a bandolier, curved dock knife, cheap optic over one eye. Rome/cyber ≈ 40/60.
- `unit.leech`: hunched data-junkie wired into a backpack server, IV lines full of glowing fluid, fingers fused to a cracked slate. Rome/cyber ≈ 25/75.
- `unit.barker`: loud Flavia crowd-warmer in a gaudy patched toga, throat amplifier implant, megaphone horn of brass and cable, a bottle in the other hand. Rome/cyber ≈ 45/55.
- `unit.foreman`: huge Ostia dock boss in a loader exo-frame, crane hook for a right arm, guild chain of office, whistle on a cable. Must read bigger than the Dockhand. Rome/cyber ≈ 35/65.
- `unit.lanista`: gladiator-school master in a long scarlet coat over chrome ribs, electrified whip, broadcast drones circling, a showman's grin. Rome/cyber ≈ 40/60.

**REQ-029 · Fondali di distretto.** 3840×1600, opachi, nessuna figura né scritta, stesso orizzonte e linea del pavimento di `bg.subura-causeway`.
- `bg.ostia-docks`: banchine di container a Ostia di notte sotto la pioggia, container arrugginiti con i marchi dei Collegia, una gru a portale, banchina di travertino, riflessi bagnati, una luce da lavoro giallo zolfo. Rome/cyber ≈ 35/65.
- `bg.subura-market`: strada del mercato notturno della Subura, tende rattoppate, banchi di chip e cibo di strada, un arco rotto con schermi spectacast spenti, pozzanghere. Rome/cyber ≈ 40/60.

**REQ-056 / REQ-059 / REQ-030 · consegna 2026-12-21, branch `art/faber-speculator-implant`.** Faber e Speculator in posa idle (PNG RGBA 960×1280), Mantis Burst e Cut Down per le Mantis Blades (PNG opachi 768×768). Registrati in `art/faber-speculator-implant.runtime.json`. Controllo a 120 px a colori e in scala di grigi completato. Verifica in gioco al codice.

**REQ-030 · Carte Implant.** 768×768, opache, nessuna scritta né cornice, Rome/cyber ≈ 25/75 (cromo in primo piano).
- `card.implant.mantis-burst`: due lame da avambraccio che scattano fuori da una guaina cromata, la pioggia schizza dai fili.
- `card.implant.cut-down`: un unico fendente verso il basso di una lama mantide, scintilla giallo zolfo sul filo.

**REQ-050 / REQ-051 · consegna 2026-12-22, branch `art/interlude-domus-luoghi`.** Panorama della Domus e otto fondali dei luoghi esportati in WebP opaco 3840×2160 da sorgenti 1672×941, registrati in `art/interlude.runtime.json`. Tavola d’insieme in `art/interlude-review.jpg`. Controllo statico in 16:9 con le otto coordinate `view.pin` di `locations.json` completato. Verifica in gioco al codice.

**REQ-050 · Panorama dell'Interlude.** `bg.domus.city`, 3840×2160, opaco, nessuna figura né scritta. Rome/cyber ≈ 40/60, notte, pioggia, un solo accento giallo zolfo.
- Sinistra (≈ 0–35% della larghezza): la Domus Vettia in **sezione**, come una casa di bambole: cinque stanze leggibili, ognuna con un elemento riconoscibile e un punto di luce per il segnaposto. In alto a sinistra **Tablinum** (scrittoio, registri, terminale), in alto a destra **Atrium** (impluvium, maschere di cera alle pareti), in mezzo a sinistra **Lararium** (edicola con lumini e cavi), in mezzo a destra **Valetudinarium** (lettino, lampada chirurgica), in basso **Fabrica** (banco da lavoro, scintille).
- Centro-basso: la **Subura** che scende, insulae rattoppate, tende, insegne spente.
- Destra in lontananza: il **Forum** (colonnato e schermi spectacast spenti) e le **Thermae** (cupola), sulla linea dell'orizzonte.
- Fascia alta centrale (≈ 0–12% dell'altezza) quieta per il vassoio delle tesserae; angoli in basso scuri per la Kalends e il nastro degli orologi.
- Le coordinate dei segnaposti si tarano nel codice dopo la consegna (`locations.json`, campo `pin`).

**REQ-051 · Fondali dei luoghi.** `bg.place.<luogo>` per tablinum, atrium, lararium, valetudinarium, fabrica, subura, forum, thermae. 3840×2160, opachi, nessuna figura né scritta. Un **punto focale al centro** (≈ 50%, 35%) da cui partono le linee verso le schede; fasce laterali e bassa più scure e quiete. Stessa luce e stessa grana del panorama.
- tablinum: scrittoio di travertino coperto di registri e un terminale a fosfori gialli, scaffali di rotoli e dischi. 45/55.
- atrium: impluvium con l'acqua piovana, maschere di cera (Imagines) in nicchie con cavi, panche per i visitatori. 50/50.
- lararium: edicola dei Lari con statuette, lumini, offerte, un vecchio server che ronza dietro. 40/60.
- valetudinarium: lettino chirurgico, lampada a bracci, cassetti di impianti, tende di plastica. 30/70.
- fabrica: banco di Gallus con morsa, saldatore, carte-programma aperte, lente d'ingrandimento. 35/65.
- subura: taberna sotto un arco, banco bagnato, anfore e lattine, insegna rotta. 40/60. (Fino alla consegna si usa `bg.subura-causeway`.)
- forum: colonnato con bancarelle e uno schermo spectacast enorme spento. 40/60.
- thermae: vasca termale con vapore, mosaici, luci soffuse, divani dei Patres. 55/45.

**REQ-052 · Ritratti dei personaggi della Domus.** `portrait.<nome>` per marcus-vell (chiave già in manifest), gallus, livia, prisca, sextus, aurelia, quintilla, rufus. 768×1024, PNG-32 con trasparenza, mezzo busto, sguardo verso il centro dello schermo (i ritratti stanno a sinistra), nessuna scritta. Descrizioni in GDD §8.5.

**REQ-061 · consegna 2026-12-22, branch `art/lares-tre-volti`, PR #68.** Francesco ha scelto «Le Maschere», il Palinsesto a quattro volti. Il PNG approvato è esportato in `public/assets/characters/portrait-lares.png` (RGBA 768×1024) e registrato come `portrait.lares` in `art/portraits.runtime.json`. Verificata in gioco il 2026-12-22, nel pannello del tutorial e nelle battute brevi.

**REQ-061 · Il volto della Lares.** Richiesta di Francesco: dare una faccia alla voce della casa. È il ritratto più visto della prima ora di gioco, perché sta accanto a ogni messaggio del tutorial.
- **Chi è:** l'IA domestica dei Vettii, che ha servito quattro generazioni. Dispettosa, leale, ironia secca, affetto nascosto male. Deve sembrare qualcuno che ti giudica e ti copre le spalle nella stessa frase.
- **Soggetto:** piccolo dio domestico di bronzo (statuetta da larario) a mezzo busto: testa patinata, corona di alloro fatta di cavi e rametti ossidati, tunica fusa nel bronzo. Al posto del volto un vetro al fosforo incrinato, su cui è inciso a inchiostro **un viso umano anziano, leggibile ed espressivo**: un sopracciglio alzato, mezzo sorriso. Una sola fonte gialla `#d5eb19`: le linee del viso. Cera di candela colata e fuliggine sulle spalle. Rome/cyber circa 45/55.
- **Da evitare:** ologrammi, viola e ciano, robot generico, teschio, emoji o smiley, scritte.
- **Formato:** `public/assets/characters/portrait-lares.png`, 768×1024 (3:4), PNG-32 con alpha, rivolta a **destra** (verso il testo).
- **Inquadratura:** nel tutorial il riquadro è 168×224 px con ritaglio `cover` ancorato in alto; nelle battute brevi è 78×88 px. Il viso deve occupare il 45–55% dell'altezza, con gli occhi a circa il 35% dall'alto e la testa intera nel quadro. Controlla che l'espressione si legga ridotta a 78 px, su fondo scuro `#141e2b`.
- **Consegna:** voce `"portrait.lares"` in un `art/*.runtime.json` (con `src`, `width`, `height`): il gioco sostituisce da solo il busto in codice, nel tutorial, nel Lararium e negli eventi. Facoltativo, solo se viene facile: due varianti d'espressione (severa, commossa) come `portrait.lares.stern` e `portrait.lares.warm`; oggi il gioco non le usa.

**REQ-053 · Key art di copertina (schermata del titolo).** Richiesta di Francesco: deve essere l'immagine più forte del gioco, quella che lo vende in un colpo d'occhio. È anche la base per copertina dello store, social e trailer.
- **Formato:** `public/assets/environments/title-key-art.webp`, 3840×2160 (16:9), opaco, WebP qualità ≥ 90. Tieni in `art/` anche il master 7680×4320 PNG e una versione verticale 2160×3840 ricomposta (stesso soggetto) per locandina e store: non serve al gioco, la vuole Francesco per la promozione.
- **Nessuna scritta:** niente titolo, logo, lettere o numeri nell'immagine. Il nome AES ALIENUM, il sottotitolo e il menu li disegna il codice.
- **Composizione:** il codice mette titolo (≈ 170 px a 1080p) e pulsanti nella **fascia sinistra, 0–40% della larghezza, centrati in verticale**. Quella fascia deve restare scura e quieta: pioggia, foschia, ombra profonda, nessun dettaglio forte e nessuna luce. Figure e punto focale nella **destra, 45–95%**. Tutti i dettagli importanti dentro l'area sicura centrale 16:10 (si ritaglia su schermi 16:10 e 21:9). Linee di forza che portano l'occhio da destra verso il titolo a sinistra.
- **Soggetto:** notte, pioggia battente, Roma 2111 vista dal pendio dell'Esquilino (GDD §3, Domus Vettia). Su una terrazza di travertino bagnata, vista leggermente dal basso, la casata al completo:
  - in fondo e al centro del gruppo **Decima Vettia**, l'erede: giovane donna, stola scura fradicia sopra un cappotto corazzato a collo alto, l'anello-sigillo della casata sulla mano alzata, metà del viso illuminata dal giallo zolfo. Non combatte: comanda.
  - davanti a lei i **tre clienti**, fedeli ai loro sprite e ritratti attuali: il **Gladiator** (braccio cromato, scutum, gladio basso), l'**Augur** (veste intrecciata di cavi, impianto oculare acceso), il **Medicus** (rig di iniettori sulla schiena, grembiule macchiato). Pose pronte allo scontro, non in posa da foto.
  - dietro, la città: il **Colosseo trasformato in data-center** con lame di server negli archi, un **acquedotto** che porta fibra e una maglev, insulae rattoppate con tende, schermi spectacast spenti, un'aquila legionaria di bronzo su una torre avvolta nei cavi. Molta profondità atmosferica.
- **Luce e palette (ART.md v0.2):** blu-grigio di pioggia, travertino, ferro, carne. Un solo accento **giallo acido `#d5eb19`**: la luce che taglia il viso di Decima e un filo sul sigillo, e al massimo un riflesso nelle pozzanghere. Niente viola, niente ciano, niente ologrammi. Inchiostro fine e grana di carta come il resto dell'arte. Rome/cyber ≈ 40/60.
- **Tono:** epico ma sporco. Crudo sì, esplicito no: niente sangue a fiotti.
- **Leggibilità:** controlla l'immagine ridotta a 480×270: si devono riconoscere le quattro figure, il Colosseo e il giallo. Con il titolo sovrapposto a sinistra, il bianco del testo deve restare leggibile senza sfumature aggiuntive.
- **Consegna:** voce `"bg.title"` in un `art/*.runtime.json` (con `src`, `width`, `height`); il titolo la usa da solo al posto del fondale della Subura.

**REQ-083 / 084 / 085 · effetti di combattimento in stile cibernetico.** Direzione chiesta il 2026-12-24: effetti più cibernetici e cyberpunk. Sostituiscono i segni disegnati dal codice, che restano solo finché mancano i file.

- **Formato:** striscia orizzontale di 8 fotogrammi 512×512 (4096×512), PNG-32 con alpha, senza spazio fra i fotogrammi. Durano 0,48 s in tutto: il **fotogramma 1 è già l'impatto**, il 2–3 il massimo, dal 5 in poi si spegne, l'8 è quasi vuoto. Niente dissolvenze lente.
- **Verso:** il colpo va da **sinistra a destra**; il gioco lo specchia. Centro del fotogramma = petto del bersaglio. Tieni 24 px liberi sui bordi.
- **Linguaggio:** segnale che si rompe, corrente, lamiera, interfacce militari. Forme nette e squadrate: righe d'immagine che scivolano, blocchi di pixel, tracce ad angolo retto, celle esagonali di corazza, cavi che scintillano, mirini. Niente stelle da fumetto, niente macchie tonde, niente pennellate.
- **Resa:** disegno rifinito, con materia (metallo graffiato, plasma, vetro rotto, scintille), non sagome piatte. È la ragione della richiesta.
- **Palette (ART.md):** nero inchiostro `#0b1018`, acciaio, bianco carta e un solo accento giallo acido `#d5eb19`. Niente viola, ciano, magenta, ologrammi o aloni sfumati. Niente sangue rosso.
- **Leggibilità:** devono staccare sia sul fondale chiaro della Subura sia su quello scuro del Ludus: bordo scuro sulle parti chiare. In gioco si vedono fra 300 e 540 px.
- **Soggetti:** nel manifest, campo `subject` di ogni chiave. Riferimento per composizione e tempi: `docs/reference/fx-segnaposto-codice.jpg` (i segnaposto attuali, tre istanti per effetto). È un riferimento di ritmo, non di qualità.
- **REQ-085:** `fx.sync` mostra due impianti che si agganciano, `fx.interrupt` un segnale tagliato di netto, `fx.flatline` il monitor che si ferma, `fx.impact` un colpo generico. Stessi percorsi di prima.
- **Consegna:** voci in `art/fx-cyber.runtime.json` con chiave uguale a quella del manifest (`"fx.hit.blade"`), `src`, `width`, `height`. Il gioco sostituisce da solo ogni segnaposto appena trova il file: si può consegnare anche un effetto alla volta. Comincia da `fx.hit.blade`, `fx.hit.net`, `fx.hit.blunt` e `fx.block-hit`, che si vedono in ogni scontro.

**REQ-086 · Stabilize, Furor e morte.** Stesso formato, linguaggio, resa e palette di REQ-083 (strisce 4096×512, 8 fotogrammi, PNG-32 con alpha), con queste differenze:

- **Durano di più**, e il campo intorno si scurisce mentre passano: devono staccare su un fondo scuro, quindi bordi chiari o gialli dove serve. Il corpo del cliente resta visibile sotto: lascia aperto il centro, non coprirlo per più di due fotogrammi.
- **Non si specchiano:** composizione centrata, senza un verso.
- **`fx.stabilize` (1,15 s, circa 480 px in gioco):** 1–2 due piastre di contatto si chiudono sul petto e si caricano; **3 la scarica**, il fotogramma più forte (cade a 0,34 s insieme al suono); 4–6 il battito riparte e corre verso i lati; 7–8 si spegne.
- **`fx.furor` (1 s, circa 540 px):** gli impianti prendono il comando. Cavi che frustano fuori dal corpo, piastre che si aprono, righe d'immagine strappate più larghe della figura. Massimo al fotogramma 2, poi a scatti, senza dissolvenza lenta.
- **`fx.death` (1,5 s, circa 560 px, centrato a metà figura):** gli impianti si spengono dai piedi verso l'alto. Frammenti e segnale salgono e si spengono uno a uno; ai fotogrammi 6–7 resta una sola linea orizzontale che si chiude, l'8 è vuoto. Solenne, non esplosivo: `fx.kill` è già quello violento.
- **Niente sangue rosso, niente teschi, angeli o anime.**
- **Consegna:** voci `"fx.stabilize"`, `"fx.furor"`, `"fx.death"` in un `art/*.runtime.json` con `src`, `width`, `height`. Il gioco le usa appena arrivano, anche una alla volta.

**REQ-087 / 088 · pose dei clienti.** Stesse regole delle pose dei nemici di REQ-028 (`art/p2-classi-pose.runtime.json`):

- **Formato:** PNG-32 con alpha, **stessa tela dell'idle della classe** (960×1280), stessa scala, volto, mano dominante, vestiti e impianti. Rivolti a **destra**. Niente ombra a terra, niente effetti, scintille o scie: li aggiunge il gioco.
- **`attack`** (resta 0,7 s mentre la figura scatta in avanti): il gesto al suo culmine, leggibile in silhouette. Gladiator: affondo con il braccio idraulico teso. Augur: mano aperta verso il nemico, cavi della stola tesi, occhi ancora chiusi. Medicus: braccio robotico dell'esoscheletro che scatta con l'iniettore. Mimus: grida nel megafono-lira, busto in avanti. Faber: attrezzo pesante che cala. Speculator: lama corta dal basso, mantello che si apre. Per i dettagli di ogni classe fa fede il suo idle.
- **`hit`** (0,7 s): colpito da destra, busto piegato all'indietro verso sinistra, peso su una gamba, l'arma resta in mano.
- **`down`** (resta finché il cliente è in Flatline, e dopo la morte): a terra, crollato su un fianco, impianti spenti, nessun giallo acceso. **Non è un cadavere:** un alleato può ancora rialzarlo. Corpo nella parte bassa della tela, largo al massimo 900 px, perché accanto ci sono gli altri due.
- **Pivot:** punto d'appoggio dei piedi nell'idle; per `down` il centro del corpo, sulla linea di terra.
- **Consegna:** voci `"<classe>.attack"`, `"<classe>.hit"`, `"<classe>.down"` in un `art/*.runtime.json` con `src`, `width`, `height`, `pivot`, `facing: "right"`. Il gioco le usa appena arrivano, una alla volta. Ordine: `gladiator.down`, `augur.down`, `medicus.down`, poi `attack` e `hit` degli stessi tre, poi REQ-088.

**REQ-089 · pose dei boss.** Stesse regole delle pose dei nemici di REQ-028 e di REQ-087, con queste differenze:

- **Formato:** PNG-32 con alpha, **stessa tela e stessa scala dell'idle del boss**, stesso volto, stesse vesti. Rivolti a **sinistra**. Niente ombra a terra, niente effetti: li aggiunge il gioco.
- **`attack`** resta 0,7 s sulle sue mosse e anche sul **cambio di fase**, a metà dei PS, mentre la figura avanza e il campo si scurisce: deve reggere da sola, in silhouette. Brutus: tridente alzato, rete che si apre dalla spalla. Lucan: verga di ferro calata a terra, registro chiuso nell'altra mano. Ahala: due dita alzate, manica che si apre sui sigilli. Galerian: la vecchia spada finalmente in alto, mantello indietro. Vettius: il volto davanti smette di sorridere, le maschere dietro si voltano tutte, i cavi si alzano dal pavimento.
- **`hit`** (0,7 s): colpito da sinistra, busto indietro verso destra. Sono boss: accusano, non barcollano.
- **`down`** (fino a fine scontro): Brutus in ginocchio sul tridente spezzato; Lucan a terra con il registro aperto; Ahala seduto, piccolo, la toga più grande di lui; Galerian appoggiato alla spada, testa bassa; Vettius un mucchio di toghe, maschere vuote e cavi spenti. Nessun giallo acceso, niente sangue rosso.
- **Consegna:** voci `"brutus.attack"`, `"brutus.hit"`, `"brutus.down"` (poi `lucan`, `senator`, `emperor`, `numen`) in un `art/*.runtime.json` con `src`, `width`, `height`, `pivot`, `facing: "left"`. Il gioco le usa appena arrivano, una alla volta.

**REQ-090 · firme dei boss.** Stesso formato, linguaggio, resa e palette di REQ-083 (strisce 4096×512, 8 fotogrammi, PNG-32 con alpha), con queste differenze:

- **Centrate sul petto del boss e più grandi di lui:** circa 700 px per 1,5 s quando entra o cambia fase, su campo scurito; circa 460 px per 0,7 s sulle sue mosse, a campo chiaro. Lascia aperto il centro: il boss deve restare visibile. Non si specchiano; il gruppo del giocatore sta a **sinistra**.
- **Ritmo:** 1–2 nasce da lui, 3–5 piena apertura, 6–7 si consuma, 8 vuoto.
- **Soggetti:** nel campo `subject` del manifest. Brutus la rete piombata, Lucan la verga e le righe del registro, Ahala i fogli con il sigillo, Galerian i pila piantati in fila, Vettius i cavi della memoria e le maschere di cera. Riferimento di ritmo, non di qualità: `docs/reference/fx-boss-segnaposto.jpg`.
- **Nessun testo leggibile**, niente ologrammi, niente teschi.
- **Consegna:** voci con chiave uguale a quella del manifest (`"fx.boss.brutus"`) in un `art/*.runtime.json`, anche una alla volta.

**Allineamento consegne precedenti · 2026-12-20.** Gli stati di REQ-001–007 e REQ-015–017 riflettono le consegne della [PR #17](https://github.com/francescosalonia-dotcom/cybercrawl/pull/17), ancora separata da questo branch di campagna. REQ-001–005 sono `verified` su indicazione di Francesco; le altre consegne sono `delivered`. I relativi file e le note di integrazione sono nel branch `art/p1-reinforcements-cards`.
**Consegna REQ-018 e REQ-022 · 2026-12-20 · branch `art/campaign-seals-damnatio`.** Cinque sigilli patroni PNG RGBA 256×256 e fondale Damnatio Memoriae WebP 3840×1600 esportati e registrati in `art/campaign-seals.runtime.json`. Prompt e provenienza: `art/campaign-seals-production.json`; controlli: `art/campaign-seals-validation.json`; anteprima su fondi chiaro/scuro e a 96 px: `art/campaign-seals-review.png`. Fondale ricampionato dalla generazione nativa 1942×809. Stato `delivered`, verifica in gioco ancora da assegnare. REQ-024 e REQ-025 restano le prossime P2 aperte.
**Allineamento consegne precedenti · 2026-12-20.** Gli stati di REQ-001–007 e REQ-015–018/022 riflettono le consegne nelle [PR #17](https://github.com/francescosalonia-dotcom/cybercrawl/pull/17) e [PR #29](https://github.com/francescosalonia-dotcom/cybercrawl/pull/29), ancora separate da questo branch. Le note di integrazione dei ritratti restano nella PR #17. REQ-001–005 sono `verified` su indicazione di Francesco; gli altri asset consegnati sono `delivered`.
**REQ-028 / REQ-029 · consegna 2026-12-20, branch `art/lustrum-one-combat`.** Esportati e registrati in `art/lustrum-one.runtime.json` i nove sprite **idle P1** e i due fondali di combattimento. Sprite PNG RGBA 960×1280, rivolti a sinistra, pivot ai piedi; Foreman e Lanista più grandi delle scorte. Fondali WebP 3840×1600 da sorgenti generate 1944×809, ricampionati (non generazione 4K nativa). Prompt completi, iterazioni e trasformazioni in `art/lustrum-one-production.json`; controlli tecnici in `art/lustrum-one-validation.json`; tavole di revisione `art/lustrum-one-{units,backgrounds}-review.jpg`. Verifica in gioco al codice. Questa consegna riguardava gli idle P1. Per le pose successive si veda la consegna P2.
**Allineamento consegne precedenti · 2026-12-20.** Gli stati di REQ-001–007 e REQ-015–018/022/028/029 riflettono le consegne nelle [PR #17](https://github.com/francescosalonia-dotcom/cybercrawl/pull/17), [PR #29](https://github.com/francescosalonia-dotcom/cybercrawl/pull/29) e [PR #32](https://github.com/francescosalonia-dotcom/cybercrawl/pull/32), ancora separate da questo branch. REQ-001–005 sono `verified` su indicazione di Francesco; gli altri asset consegnati sono `delivered`. All’epoca REQ-028 copriva solo gli idle P1. Le note di integrazione dei ritratti sono nella PR #17.
**REQ-024 / REQ-025 / REQ-027 · consegna 2026-12-20, branch `art/campaign-rewards-inventory-nodes`.** Esportate e registrate in `art/campaign-rewards.runtime.json` le 12 carte Prototype (PNG opachi 768×768), le 15 icone dello zaino inclusi i componenti (PNG RGBA 256×256) e i 2 fondali Black Market / Ferrer (WebP opachi 1920×1080). Fondali ricampionati da sorgenti generate 1672×941. Prompt esatti, riferimenti, correzioni e trasformazioni in `art/campaign-rewards-production.json`; controlli tecnici 29/29 in `art/campaign-rewards-validation.json`; tavole `art/campaign-rewards-{cards,items,backgrounds}-review.jpg`. Revisione carte a 120 px/in grigio e icone a 28 px su fondo chiaro/scuro completata; verifica in gioco al codice. REQ-030, aggiunta durante la produzione, resta aperta P2.

**Verifica in gioco · 2026-12-20 · Claude.** REQ-006, 007, 015–018, 022, 024, 025, 027–029 uniti in main dalle PR #17, #29, #32, #35 e verificati in gioco (combattimenti del Lustrum I, mercato, Ferrer, rifugio, evento, bacheca, zaino, Damnatio): nessun file mancante, `pnpm assets` a 94 disponibili. Il gioco ora preferisce i ritratti consegnati nei chip della timeline e inquadra la testa degli sprite senza ritratto; la Damnatio ha una sfumatura scura a sinistra per leggere il testo sul fondale chiaro.

**REQ-053 · consegna 2026-12-20, branch `art/title-concepts-053`, PR #46.** Francesco ha scelto la seconda proposta, Il Sigillo. Copertina WebP 3840×2160 registrata come `bg.title` in `art/title.runtime.json`; master PNG 7680×4320 e versione verticale ricomposta PNG 2160×3840 in `art/title-concepts/`. Dimensioni ricampionate da sorgenti native 1672×941 e 941×1672. Provenienza e prompt in `art/title-production.json` e `art/title-concepts/production.json`. Verifica in gioco al codice.

**REQ-053 · verifica in gioco 2026-12-21 · Claude.** Il Sigillo è sulla schermata del titolo con un velo leggero; nome, sottotitolo e menu stanno nella colonna scura a sinistra (il viso parte dal 38% della larghezza), controllato a 1366×768, 1600×900, 1920×1080 e 1920×1200.

**REQ-041 / REQ-054 · consegna 2026-12-21, branch `art/ludus-mimus-priorita`.** Brutus Kael e Mimus (variante scelta «Il Contestatore») in posa idle, PNG RGBA 960×1280; arena del Ludus, WebP opaco 3840×1600. Registrati in `art/ludus-mimus.runtime.json`. Verifica in gioco al codice.

**Verifica in gioco · 2026-12-22 · Claude.** REQ-030, 041, 050, 051, 054, 056, 059 uniti in main dalle PR #50, #55, #57 (più lo studio del Mimus) e verificati in gioco: Brutus Kael nell'arena del Ludus, Mimus, Faber e Speculator in squadra, carte Mantis Blades, panorama della Domus e fondali dei luoghi. Nessuno stand-in rimasto; `pnpm smoke:meta` verde.

**Verifica in gioco · 2026-12-22 · Claude.** REQ-055, 057, 058, 060 dalla PR #65 uniti in main e verificati: 48 carte di Mimus, Faber e Speculator, quattro costrutti del Faber (statura e testa in `src/app/src/game/stature.ts`), 27 pose dei nemici del Lustrum I. Il gioco ora usa le pose: `attack` per 0,7 s quando il nemico risolve la sua mossa, `hit` quando perde PS, `down` quando cade. Le pose condividono la tela dell'idle, quindi scala e appoggio restano quelli dell'idle.

**REQ-008 / 009 / 023 / 026 / 052 / 062 / 063 · consegna 2026-12-23, branch `art/honores-e-coda-p3`.** Esportati i 23 asset: sigilli Curia e Legio, Comitia, quattro effetti (strisce RGBA da otto frame, quarto frame per movimento ridotto), Spectacast Drone, quattro badge Vigiles, tre Curio e otto mezzi busti della Domus. Registrati in `art/honores-e-coda.runtime.json`, salvo Marcus Vell che conserva la chiave e il percorso di `art/munus-zero.runtime.json` con il nuovo formato 768×1024. Tavola `art/honores-e-coda-review.jpg`. Verifica in gioco al codice.
**REQ-064–067 · consegna 2026-12-23, branch `art/lustrum-ii-lucan`.** Undici sprite idle e tre fondali registrati in `art/lustrum-ii.runtime.json`. Tavola `art/lustrum-ii-review.jpg`. Verifica in gioco al codice.

**REQ-068–071 · consegna 2026-12-23, branch `art/lustrum-ii-lucan`.** Dieci sprite idle, due arene, il sigillo dei Culti, un fondale per l’Interlude e il ritratto di Fratello Dis. Chiavi in `art/lustrum-iii.runtime.json`, tavola in `art/lustrum-iii-review.jpg`. Verifica in gioco al codice.

**Verifica in gioco · 2026-12-23 · Claude.** REQ-008, 009, 023, 026, 052 e 062–071 dalle PR #78 e #84 uniti in main e verificati: nemici e fondali dei Lustra II e III, Lucan, sigilli Honores e dei Culti, Comitia, Curio, icone dell'Alert, ritratti della Domus e di Brother Dis, drone Spectacast. Altezza della testa dei nuovi sprite in `stature.ts`. Gli effetti (REQ-008) ora si vedono: i fogli da 8 fotogrammi partono su colpo, Sync, Interrupt e Flatline (spenti con il movimento ridotto).

**REQ-072–078 · consegna 2026-12-23, branch `art/c91-carte-e-foedera`.** 60 carte di classe e 15 Foedera. PNG RGB 768×768, registrati in `art/c91.runtime.json`. Tavola di revisione in `art/c91-review.jpg`. Verifica in gioco al codice.

**Verifica in gioco · 2026-12-23 · Claude.** REQ-072–078 dalla PR #94 uniti in main e verificati: le 75 chiavi di `art/c91.runtime.json` risolvono tutte a un'immagine (stato `runtime`) e le carte delle build si vedono nella mano al banco di prova (`?builds=`).

**REQ-079–082 · consegna 2026-12-23, branch `art/finali-roma-2111`.** Tre boss, quattro arene, cinque epiloghi e il ritratto di Decima Vettia. Registro `art/finali.runtime.json` e tavola `art/finali-review.jpg`. Verifica in gioco al codice.

**Verifica in gioco · 2026-12-24 · Claude.** REQ-079–082 dalla PR #99 verificati: Ahala, Galerian e Vettius Maior nelle loro arene (Curia, archivio, Palatino, Deep Net), i cinque epiloghi e il ritratto di Decima nella schermata dell'epilogo. Altezza della testa dei tre boss in `stature.ts`.

**REQ-083–085 · consegna 2026-12-24, branch `art/fx-cyber`.** 17 strisce animate, otto fotogrammi RGBA da 512×512 ciascuna. Registro `art/fx-cyber.runtime.json`, anteprima su Subura e Ludus in `art/fx-cyber-review.webp`. Verifica in gioco al codice.

**Verifica in gioco · 2026-12-24 · Claude.** REQ-083–085 dalla PR #102 verificati: le 17 strisce si caricano senza errori al banco di prova e il colpo di lama compare sul Gladiator al primo Slash del Cutter. In produzione per ora vanno solo i quattro rifacimenti di REQ-085 (impatto, Sync, Interrupt, Flatline), che usano il codice già online; i 13 di REQ-083 e 084 richiedono il codice audio ed effetti delle PR #98 e #101.

**REQ-089–090 · consegna 2026-12-25, branch `art/pose-e-firme-boss`.** Cinque boss con posa di attacco, reazione al colpo e caduta. Ogni boss ha una firma animata di otto fotogrammi. Le 20 chiavi sono in `art/boss-pose-firme.runtime.json`. La tavola `art/boss-pose-firme-review.jpg` affianca ogni posa al suo idle. Verifica in gioco al codice.
