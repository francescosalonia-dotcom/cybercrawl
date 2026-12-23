# Piano · Build delle classi e sinergie di squadra

Stato: **approvato il 2026-12-23**, con le proposte P1, P2 e P5 (§10). Le sei classi si costruiscono di seguito: il playtest arriva alla fine, non dopo B5. Fonti: GDD §5, §6.2, §6.4, §8.7; codice su `main` (`4fd4323`); carte per cliente della PR 85 (C90).

**In breve**

- Ogni classe ha **3 build**, 18 in tutto. Ogni build ha una carta àncora che cambia il modo di giocare la classe.
- Servono **60 carte nuove** e il recupero di 30 carte già scritte che oggi non si trovano mai.
- Le combo tra clientes poggiano su tre regole: **Combo** (bonus se è vera una condizione), **Cue** (un cliente prepara la prossima carta di un altro), **Stance** (l'àncora).
- Le sei classi si costruiscono di seguito, a partire da Gladiator, Augur e Medicus. Il playtest arriva alla fine.

## 1. Cosa manca oggi

| Fatto | Conseguenza |
|---|---|
| Le carte di ricompensa sono 6 per classe. Con C90 ogni cliente vede fino a 9 offerte da 3 in un munus | A fine munus le ha viste tutte. Non si sceglie una direzione |
| 30 carte `loadout` (Thumbs Down, Riot Anthem, Deploy Turret…) non compaiono in nessuna offerta. Solo Arena Roar e Janus Gate si vedono, nel kit preparato dalla Lares | Un terzo delle carte scritte non arriva al giocatore |
| **Una sola carta su 91 ha un Sync:** Execute | È l'unica combo tra classi scritta su una carta |
| Con Gladiator, Augur e Medicus il Sync scatta in 88 Execute su 100 | Succede da solo: non è una decisione |
| Quasi nessuna carta del Faber e dello Speculator ha un tag | Nessun Sync può riconoscerle. Con Mimus, Faber e Speculator scatta 0,02 volte a combattimento |

Misure: bot euristico, 60 casate per quattro squadre, primi munera del Lustrum I, regole precedenti a C90 (script temporaneo). Le offerte sono in media 9 per munus completato.

**Il vincolo più importante: i combattimenti sono corti.** Un cliente fa 3–4 turni e gioca circa 2,5 carte a turno, quindi 8–9 carte in tutto. Una build deve accendersi entro il secondo turno. Niente accumuli lenti.

## 2. Le regole delle build

### 2.1 Com'è fatta una classe

| Gruppo | Carte | Note |
|---|---|---|
| Core | 4 | Invariate |
| Tre build | 5 ciascuna | 2 comuni, 2 non comuni (una è l'**àncora**), 1 rara, salvo aggiustamenti per le carte esistenti |
| Ponti | 3 | Uno per ogni coppia di build della classe: rendono validi gli incroci |
| Neutre | 3 | Utili a chiunque |

Totale: 21 carte avanzate per classe, 126 in tutto. Ne esistono 66, ne servono 60. Ogni carta nuova ha anche la versione +.

### 2.2 Tre regole nuove

1. **Combo.** Il Sync diventa un caso di una regola più larga: «se la condizione è vera, bonus». Condizioni: un alleato ha giocato un certo tag; il bersaglio è Marked, Bleed, Corrupt, Exposed o Weak; il bersaglio ha subito un Delay da poco; hai Block; un alleato è sotto metà PS; il Clamor è alto; c'è un costrutto; l'intento è heavy.
2. **Cue.** Un cliente prepara un altro: «la prossima carta Blade di quell'alleato fa +3 a colpo». Un solo Cue per cliente. È la regola che obbliga a ragionare sull'ordine dei turni.
3. **Stance.** Un effetto che dura 8–12 tick, uno per cliente. È l'àncora della build. Per l'Augur l'àncora è un Program e usa gli slot Numen.

Limiti contro le combo infinite: un effetto automatico scatta una volta per turno e non ne attiva altri; ogni carta che scala ha un massimo scritto.

**Tag nuovi:** `forge` per il Faber e `shadow` per lo Speculator, così ogni classe ha un segno riconoscibile. `blade` resta comune a più classi.

### 2.3 Come si trova una build

- **La prima offerta di ogni munus, dal Lustrum I, mostra a ogni cliente le sue tre àncore.** È il momento in cui si sceglie la direzione. Se la si salta, le àncore restano nelle offerte normali.
- Le offerte dopo restano casuali, come oggi. Con 21 carte, circa due offerte su tre contengono una carta utile alla build scelta: 5 o 6 in un munus completo.
- Senza la prima offerta garantita, solo il 64% dei clientes troverebbe la propria àncora entro fine munus, e il 28% nelle prime tre offerte (simulazione su 6.000 estrazioni).
- Le carte stabilizzate in Fabrica entrano nel kit, come oggi: la build **comincia in Domus e si completa nel munus**.

## 3. Le 18 build

**T** è il costo in Tempo. *Corsivo* = carta nuova. ⚓ = àncora. Valori PROVISIONAL, calcolati su 1 Tempo ≈ 5 punti.

### Gladiator · resta la prima linea

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Secutor** | Accumula Block, attira i colpi, li restituisce | Arena Roar, Iron Oath | ⚓ *Hold the Sand* 2T: Stance, 12 tick, tieni metà del Block e Riposte 3 · *Scutum Slam* 2T: danno pari al tuo Block, max 14 · *Last Wall* 3T, rara: 12 Block; per 6 tick i colpi agli alleati vanno a te |
| **Retiarius** | Rallenta e punisce chi è rallentato | Retiarius Net, Rusted Trident | ⚓ *Tight Mesh* 1T: Stance, 12 tick, il primo Delay del turno dà Exposed 4 · *Drag Under* 2T: 8 danni, +6 se Delayed · *Haul In* 3T, rara: 10 danni; se Delayed, Interrupt e Weak 6 |
| **Dimachaerus** | Due lame: tanti colpi, pagati in PS | Blood for the Crowd, Sand and Blood | ⚓ *Second Blade* 1T: Stance, 10 tick, la prima Blade del turno colpisce ancora per 3; perdi 2 PS · *Twin Cuts* 1T: 2 danni tre volte · *Red Mist* 2T: 4 danni due volte, tre se sei sotto metà PS |

Ponti: *Net and Shield* 2T: 7 Block, Delay 2 (Secutor e Retiarius) · Pit Fighter (Retiarius e Dimachaerus) · *Open Guard* 1T: perdi 3 PS, 6 Block, pesca 1 (Secutor e Dimachaerus). Neutre: Chain Sweep, Crowd Pleaser, Thumbs Down.

### Augur · resta il controllo dalla rete, pagato in Stress

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Haruspex** | Accumula Corrupt e poi lo fa esplodere | Mirror Daemon | ⚓ *Black Liver* 2T: Program, 8 tick, il Corrupt non cala · *Entrails* 1T: Corrupt 3; se era già Corrupt, pesca 1 · *Spread the Rot* 2T: copia metà del Corrupt sugli altri nemici · *Read the End* 3T, rara: tutto il danno del Corrupt adesso, max 30. Strain 6 |
| **Auspex** | Program sempre attivi, turni brevi e frequenti | Terminus, Janus Gate, Hush Daemon | ⚓ *Open Templum* 1T: Program, 12 tick, chi spende 3 Tempo o meno guadagna 4 Block · *Numen Choir* 2T, rara: i Program durano 6 tick in più e agiscono subito |
| **Fulgurator** | Marked, Interrupt, Accelerate: decide chi agisce | Echo Shard, Backdoor, Oracle Burn | ⚓ *Storm Reading* 2T: Program, 10 tick, il primo Delay o Interrupt di ogni turno alleato dà Marked 1 · *Overvolt* 2T: 6 danni; se Marked, Accelerate 2 al prossimo alleato |

Ponti: *Rot Ward* 2T: Program, 8 tick, chi colpisce un alleato prende Corrupt 2 (Haruspex e Auspex) · *Relay* 1T: Accelerate 2; con un Program attivo, −5 Stress (Auspex e Fulgurator) · *Arc Infection* 2T: Corrupt 4; Sync Blade, Marked 2 (Haruspex e Fulgurator). Neutre: Packet Storm, Lethe, Libitina.

### Medicus · resta chi tiene in piedi la squadra

Le cure restano basse, come deciso con C70: le build nuove danno Block, tempo e veleno.

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Chirurgus** | Interviene su chi sta per cadere | Field Graft, Back-alley Suture, Lazarus Rig | ⚓ *Open Theatre* 1T: Stance, 12 tick, la prima cura del turno dà anche 5 Block · *Clamp and Go* 1T: 5 Block; sotto metà PS, 10 e Accelerate 1 |
| **Venenarius** | Bleed e Corrupt, con le lame degli altri | Bone Saw | ⚓ *Septic Edge* 2T: Stance, 10 tick, la prima Blade di ogni turno alleato aggiunge Bleed 2 · *Hemlock Drip* 1T: Bleed 2, Corrupt 2 · *Open Vein* 2T: il Bleed fa danno adesso, due volte, max 16 · *Full Dose* 3T, rara: togli Bleed e Corrupt, 3 danni per punto, max 27 |
| **Aliptes** | Dosi agli alleati: più forza, più Stress | Stim Dart, Adrenal Spike, Pharmakon Overdose | ⚓ *House Blend* 1T: Stance, 10 tick, la prima dose del turno non dà Stress · *Warm-up* 1T: Cue, prossimo attacco +6; +3 Stress |

Ponti: *Leech Line* 2T: 5 danni; se Bleed, cura 4 al più ferito (Chirurgus e Venenarius) · *Nightshade Rush* 1T: Cue Blade, Bleed 4; +4 Stress (Venenarius e Aliptes) · *Smelling Salts* 1T: a un alleato sotto metà PS, Accelerate 3 e 4 Block (Chirurgus e Aliptes). Neutre: Anaesthetic, Cauterize, Sedative Mist.

### Mimus · resta la voce della folla

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Histrio** | Spende il Clamor in grandi colpi | Stage Dive, Bootleg Track, Final Bow | ⚓ *Cold Open* 1T: Stance, 10 tick, la prima spesa di Clamor del turno ne restituisce 2 · *Crowd Surf* 2T e 3 Clamor: 8 danni; Sync Blade, +6 |
| **Cantor** | Trasforma lo Stress tolto in difesa | Lullaby, Standing Ovation | ⚓ *Held Note* 1T: Stance, 10 tick, lo Stress che togli diventa Block, max 5 a carta · *Hum* 1T: −4 Stress; Sync Net, pesca 1 · *Requiem* 2T e 5 Clamor, rara: tutti −12 Stress; 4 danni ogni 10 tolti, max 16 |
| **Agitator** | Non spende: tiene il Clamor alto per tutti | Catcall, Mic Feedback, Boo | ⚓ *Call and Response* 2T: Stance, 10 tick, con 10 Clamor il primo attacco di ogni turno alleato fa +3 · *The Whole City* 3T, rara: con 12 Clamor, tutti i nemici Exposed e Weak 6 |

Ponti: Riot Anthem (Histrio e Agitator) · *Power Ballad* 1T e 3 Clamor: −6 Stress e Cue, prossimo attacco +5 (Histrio e Cantor) · *Protest Song* 1T: tutti −3 Stress; con 10 Clamor, 4 Block (Cantor e Agitator). Neutre: Spotlight, Encore, Showstopper.

### Faber · resta chi costruisce

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Machinator** | Schiera, smonta, rischiera | Spare Drone, Scarecrow | ⚓ *Assembly Line* 1T: Stance, 12 tick, quando perdi un costrutto 5 Block e pesca 1 · *Strip for Parts* 0T: smonta un costrutto; Overclocked, pesca 1 · *Last Order* 2T, rara: i costrutti agiscono, poi esplodono: 8 danni a tutti ciascuno |
| **Ballistarius** | Una torretta grande e il momento giusto per sparare | Deploy Turret, Rivet Gun, Siege Rig | ⚓ *Range Table* 1T: Stance, 12 tick, i costrutti colpiscono chi è Marked e fanno +3 · *Fire Order* 1T: un costrutto agisce adesso |
| **Tinker** | Arma e corazza gli alleati | Scrap Shield, Tune-Up, Overdrive | ⚓ *Open Workshop* 1T: Stance, 12 tick, la prima carta su un alleato dà anche 4 Block · *Keen Edge* 1T: Cue Blade, +3 a colpo |

Ponti: *Crew the Gun* 1T: smonta un costrutto, l'altro agisce due volte (Machinator e Ballistarius) · Mender Drone (Machinator e Tinker) · *Shared Optics* 1T: Marked 2; i costrutti agiscono 1 tick prima (Ballistarius e Tinker). Neutre: Jury Rig, Arc Welder, Shock Coil.

### Speculator · resta chi vede prima e colpisce di lato

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Nomad** | Ruba tempo ai nemici e lo dà agli alleati | Trip Wire, Vanish, Ghost Protocol | ⚓ *Long Road* 1T: Stance, 12 tick, il primo Delay del turno dà Accelerate 1 al prossimo alleato · *From the Dark* 1T: 5 danni, +4 se Delayed |
| **Spy** | Segna il bersaglio per chi colpisce dopo | Long Lens, Snitch Wire | ⚓ *Paper Trail* 1T: Stance, 10 tick, il primo Marked usato in ogni turno alleato non si consuma · *Open File* 1T: Marked 2; con intento heavy, pesca 1 · *Name the Target* 2T, rara: Marked 3, Exposed 6. Exhaust |
| **Fence** | Spende in battaglia ciò che intasca | Skim, Fence the Goods, Big Score | ⚓ *Running Tab* 1T: Stance, 12 tick, la prima volta che intaschi nel turno pesca 1 · *Hired Knife* 1T: paga 30 denari intascati, 12 danni |

Ponti: *Cut the Lights* 2T: a tutti Delay 1 e Marked 1; Sync Net, Weak 4 (Nomad e Spy) · *Sell the File* 1T: se Marked, intasca 40 e pesca 1 (Spy e Fence) · Blackmail (Nomad e Fence). Neutre: Knife in the Crowd, Shadow, Lowball.

## 4. Come le build si incastrano tra clientes

Ogni build **offre** qualcosa e **cerca** qualcosa. La regola di progetto: ciò che una build cerca lo offrono build di almeno due altre classi, così nessuna dipende da un compagno preciso.

| Build | Offre | Cerca | Compagni naturali |
|---|---|---|---|
| Secutor | Protezione, Riposte | Block dagli altri | Tinker, Auspex, Chirurgus |
| Retiarius | Delay, Exposed | Altri Delay | Nomad, Fulgurator |
| Dimachaerus | Molti colpi Blade | Marked, Cue, qualcuno che lo salvi | Spy, Tinker, Aliptes, Chirurgus |
| Haruspex | Corrupt | Altri veleni, protezione mentre agiscono | Venenarius, Secutor |
| Auspex | Block e calma a ogni turno | Alleati che agiscono spesso | Aliptes, Nomad |
| Fulgurator | Marked, Interrupt, Accelerate | Chi colpisce forte, chi toglie Stress | Dimachaerus, Ballistarius, Cantor |
| Chirurgus | Block e tempo ai feriti | Alleati che rischiano | Dimachaerus, Machinator |
| Venenarius | Bleed, Corrupt | Alleati con Blade | Dimachaerus, Haruspex, Tinker |
| Aliptes | Forza, Accelerate | Chi colpisce forte, chi toglie Stress | Dimachaerus, Cantor, Hush Daemon |
| Histrio | Danno esplosivo | Clamor da Sync, Interrupt e Delay | Fulgurator, Nomad, Retiarius |
| Cantor | Calma, Block | Alleati che si caricano di Stress | Fulgurator, Aliptes |
| Agitator | Danno per tutti, Weak, Exposed | Clamor, molti attacchi | Dimachaerus, Ballistarius, Fulgurator |
| Machinator | Corpi che assorbono colpi | Block e cure sui costrutti (regola da aggiungere in B7), una prima linea | Chirurgus, Secutor |
| Ballistarius | Colpi grandi | Marked, una prima linea | Spy, Fulgurator, Secutor |
| Tinker | Block, Cue | Alleati con Blade | Dimachaerus, Venenarius, Secutor |
| Nomad | Delay, Accelerate | Chi sfrutta il ritardo | Retiarius, Histrio, Auspex |
| Spy | Marked | Molti colpi | Dimachaerus, Ballistarius |
| Fence | Pesca, denari, Weak | Tempo per intascare | Secutor, Auspex |

### Un turno d'esempio: Spy, Tinker, Dimachaerus

| Tick | Cliente | Carte | Effetto |
|---|---|---|---|
| 0 | Speculator | Tag Target (1T), Long Lens (0T) | 6 danni, Marked 4 |
| 1 | Faber | *Keen Edge* (1T) sul Gladiator | Prossima Blade: +3 a colpo |
| 2 | Gladiator | Sand and Blood (3T) | (8 + 4 + 3) × 2 = **30 danni** |

In tutto 36 danni con 5 Tempo. Se il Gladiator agisce per primo, le stesse carte ne fanno 22: **conta l'ordine**.

### Tensioni volute

- **Il Delay rallenta i veleni.** Bleed e Corrupt fanno danno quando il nemico agisce. Nomad e Venenarius quindi si ostacolano, a meno di usare *Open Vein* o *Read the End*.
- **Histrio svuota il Clamor, Agitator lo vuole pieno.** Il ponte Riot Anthem costringe a scegliere il momento.
- **Aliptes e Augur caricano la squadra di Stress.** Insieme servono Cantor o Hush Daemon.
- **Turni leggeri o pesanti.** Auspex premia chi spende poco, Dimachaerus e Ballistarius chi spende molto.

## 5. Cosa vede il giocatore

Una combo che non si vede non esiste. Tutto passa da `engine.preview`, solo con informazioni pubbliche.

- **Sulle carte:** il segno della build e la condizione della combo, accesa quando è vera adesso.
- **Nella mano degli alleati,** che è già visibile: scegliendo una carta si illuminano quelle che attiverebbe o da cui sarebbe attivata.
- **Sulla timeline:** la finestra dei 6 tick di un Sync e chi ha un Cue pronto.
- **Nella ricompensa:** per ogni carta, le combo possibili con il mazzo attuale dei compagni («Works with Iunia: Marked»).
- **Nel kit:** tre archetipi già pronti per classe (GDD §8.7), usabili con le carte possedute.
- **Lares:** una lezione breve sulla prima offerta delle àncore e una sul primo Cue. Il Munus Zero non cambia.

## 6. Lavoro sul motore

| Pezzo | Dove |
|---|---|
| `combo` al posto di `sync` (il Sync esistente si converte), importi che scalano con un massimo | `types.ts`, schema Zod, `playCardInternal` |
| Effetti nuovi: Cue, Stance, danno immediato dei veleni, copia del Corrupt, costrutto che agisce o si smonta, costo in denari intascati | `applyEffectTo` |
| Riposte valida anche per un cliente colpito da un intento; oggi risponde solo alle carte | `combat.ts` |
| Campo `builds` sulle carte (una build, due per i ponti, vuoto per le neutre) | contenuti, solo dati |
| Offerte da tutte le carte avanzate, prima offerta con le àncore | `rewards.ts` |
| Bot che cerca le combo, `pnpm sim:builds` | `src/sim` |

**Il bot è una condizione, non un extra.** Quelli di oggi scelgono una carta alla volta e non aspettano un compagno: misurerebbero le build come peggiori di quanto sono. Ne serve uno che valuti con l'anteprima le sequenze di due o tre carte.

## 7. Fette

Ogni fetta chiude con test, typecheck, contenuti validati, smoke verdi e una PR. Ogni PR elenca in una tabella i testi e i valori delle carte.

| # | Fetta | Cosa si costruisce | Accettazione |
|---|---|---|---|
| **B0** | Carte disponibili e misura | Le 30 carte `loadout` nelle offerte, tag su Faber e Speculator, bot delle combo, `sim:builds` | Ogni carta avanzata compare nelle offerte. Tabella di partenza salvata in DECISIONS |
| **B1** | Regole | Combo, Cue, Stance, importi che scalano, Riposte per i clientes | Un test per condizione ed effetto; `opening.json` invariato; anteprima uguale al risultato |
| **B2** | Leggibilità | Segni delle build, combo accese, mano degli alleati, timeline, glossario | Smoke: una combo tra due clientes riconoscibile prima di giocarla |
| **B3** | Gladiator | 11 carte, 3 build, prima offerta con le àncore | Ogni build nelle fasce del §8 |
| **B4** | Augur | 11 carte, 3 build | Come B3 |
| **B5** | Medicus | 11 carte, 3 build | Come B3, cure entro C70 |
| | *(playtest intermedio saltato)* | Si prosegue con le altre classi; il playtest chiude la fase, dopo B11 | |
| **B6** | Mimus | 9 carte | Come B3 |
| **B7** | Faber | 9 carte; Block e cure degli alleati valgono anche sui costrutti | Come B3 |
| **B8** | Speculator | 9 carte | Come B3 |
| **B9** | Talenti e archetipi | Un terzo talento ai livelli 2, 4 e 6 per la build che oggi non ne ha (18), kit pronti, lezioni della Lares | Ogni build ha un talento a ogni livello |
| **B10** | Foedera | 15 carte di coppia, una per ogni coppia di classi, offerte dagli élite solo con entrambe in squadra | Ognuna richiede due clientes per funzionare |
| **B11** | Bilanciamento | 540 squadre di build, tre Lustra, documenti | Fasce del §8 |

**Se bisogna tagliare:** prima B10, poi i 18 talenti di B9. B0–B2 servono in ogni caso.

**Dopo, se piace:** una quarta build per le classi del trio. Idee: *Rudiarius* (Gladiator e Clamor), *Sibyl* (Augur più forte ad alto Stress), *Libitinarius* (Medicus che lavora sul Toll).

## 8. Come si capisce se funziona

| Misura | Obiettivo |
|---|---|
| Combo tra due clientes diversi, a combattimento | 3–5 |
| Combo scattate rispetto alle carte con combo giocate | 50–70%. Sopra è automatica, sotto non riesce |
| Vantaggio di una squadra con build compatibili su una con carte a caso | +10–20% di munera completati |
| Distanza tra la build migliore e la peggiore di una classe, a parità di compagni | Entro 10 punti |
| Squadre di build oltre il 90% o sotto il 40% di munera | Nessuna |
| Difficoltà del Lustrum I (`sim:career`, bot `mixed`) | Resta circa 50% alla prima casata (C76) |

Le build rendono la squadra più forte. Se il Lustrum I diventa troppo facile si alzano i nemici, non si indeboliscono le combo.

## 9. Rischi

| Rischio | Risposta |
|---|---|
| Troppo testo e troppe condizioni da leggere | Una sola condizione per carta, testo in due frasi, B2 prima delle carte |
| L'àncora arriva tardi in un combattimento corto | La versione + parte in mano. Se non basta, vale per tutte |
| Una build domina | Massimi scritti, tabella di `sim:builds` in ogni PR |
| I numeri di C76, C85 e C89 si spostano | Si ritarano una volta sola in B11 |
| L'arte non segue: 60 carte, 15 Foedera, 18 segni | Segnaposto e richieste in `art/REQUESTS.md`. Nessuna fetta aspetta l'arte |

**Ordine con la Fase 4.** Le build vengono prima dei boss finali (Tappa I): quei boss vanno tarati su squadre che hanno già le build.

## 10. Scelte

| # | Domanda | Proposta |
|---|---|---|
| P1 | Tre o quattro build per classe? | Tre per tutte. La quarta dopo il playtest |
| P2 | La prima offerta di ogni munus mostra le tre àncore? | Sì, dal Lustrum I |
| P3 | Prima il trio iniziale o tutte e sei le classi? | **Tutte e sei di seguito** (scelta del 2026-12-23) |
| P4 | Prima le build o i finali (Tappa I)? | Prima le build, tutte |
| P5 | Foedera, le carte di coppia? | Sì, ma per ultime |
