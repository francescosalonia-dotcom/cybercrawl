# Piano · Build delle classi e sinergie di squadra

Stato: **costruito il 2026-12-23** (B0–B11, decisioni C91–C94). Manca il playtest di Francesco e l'arte delle 75 carte (REQ-072–078). Fonti: GDD §5, §6.2, §6.4, §8.7; codice su `main` (`4fd4323`); carte per cliente della PR 85 (C90).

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
3. **Stance.** Un effetto che costa 0 Tempo e dura tutto il combattimento, uno per cliente: una Stance nuova prende il posto della vecchia, una Flatline la spezza. È l'àncora della build. Per l'Augur l'àncora è un Program da 1 Tempo e 12 tick e usa gli slot Numen. (La prima stesura le faceva durare 8–12 tick a 1–2 Tempo: in combattimenti di 3–4 turni costavano più di quanto rendevano.)

Limiti contro le combo infinite: un effetto automatico scatta una volta per turno e non ne attiva altri; ogni carta che scala ha un massimo scritto.

**Tag nuovi:** `forge` per il Faber e `shadow` per lo Speculator, così ogni classe ha un segno riconoscibile. `blade` resta comune a più classi.

### 2.3 Come si trova una build

- **La prima offerta di ogni munus, dal Lustrum I, mostra a ogni cliente le sue tre àncore.** È il momento in cui si sceglie la direzione. Se la si salta, le àncore restano nelle offerte normali.
- Le offerte dopo restano casuali, come oggi. Con 21 carte, circa due offerte su tre contengono una carta utile alla build scelta: 5 o 6 in un munus completo.
- Senza la prima offerta garantita, solo il 64% dei clientes troverebbe la propria àncora entro fine munus, e il 28% nelle prime tre offerte (simulazione su 6.000 estrazioni).
- Le carte stabilizzate in Fabrica entrano nel kit, come oggi: la build **comincia in Domus e si completa nel munus**.

## 3. Le 18 build

**T** è il costo in Tempo. *Corsivo* = carta nuova. ⚓ = àncora. Testi e valori sono quelli **in gioco** (PROVISIONAL, C91–C94): dopo le misure diversi sono cambiati rispetto alla prima stesura.

### Gladiator · resta la prima linea

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Secutor** | Accumula Block, attira i colpi, li restituisce | Arena Roar, Iron Oath | ⚓ *Hold the Sand* 0T: Stance: keep half your Block between turns. Riposte 3. · *Scutum Slam* 2T: Deal 6 damage, plus your Block up to 12. · *Last Wall* 3T, rara: Gain 14 Block. Taunt and Riposte 4 for 6 ticks. |
| **Retiarius** | Rallenta e punisce chi è rallentato | Retiarius Net, Rusted Trident | ⚓ *Tight Mesh* 0T: Stance: your first Delay each turn also leaves Exposed for 4 ticks. · *Drag Under* 2T: Deal 10 damage. Delayed target: +6. · *Haul In* 3T, rara: Deal 15 damage. Delayed target: Interrupt, Weak for 6 ticks. |
| **Dimachaerus** | Due lame: tanti colpi, pagati in PS | Blood for the Crowd, Sand and Blood | ⚓ *Second Blade* 0T: Stance: your first Blade card each turn hits again for 4. Lose 1 HP. · *Twin Cuts* 1T: Deal 2 damage 3 times. · *Red Mist* 2T: Deal 5 damage twice. Below half HP: +3 per hit. |

Ponti: Pit Fighter (Retiarius e Dimachaerus) · *Net and Shield* 2T: Gain 7 Block. Delay 2. (Secutor e Retiarius) · *Open Guard* 1T: Lose 3 HP. Gain 7 Block. Draw 1. (Secutor e Dimachaerus).

### Augur · resta il controllo dalla rete, pagato in Stress

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Haruspex** | Accumula Corrupt e poi lo fa esplodere | Mirror Daemon | ⚓ *Black Liver* 1T: Program, 12 ticks: Corrupt stops fading; first attack each ally turn adds 1. Strain 1. · *Entrails* 1T: Corrupt 5. Already Corrupt: draw 1. · *Spread the Rot* 2T: Corrupt 4. Copy half the target's Corrupt to the others. Strain 2. · *Read the End* 2T, rara: All the Corrupt on the target deals its damage now, up to 30. Strain 4. |
| **Auspex** | Program sempre attivi, turni brevi e frequenti | Terminus, Janus Gate, Hush Daemon | ⚓ *Open Templum* 1T: Program, 12 ticks: allies who spend 3 Tempo or less gain 4 Block. Strain 1. · *Numen Choir* 2T, rara: Your Programs last 6 ticks more and act now on every ally. Strain 2. |
| **Fulgurator** | Marked, Interrupt, Accelerate: decide chi agisce | Echo Shard, Backdoor, Oracle Burn | ⚓ *Storm Reading* 1T: Program, 12 ticks: the first Delay or Interrupt each ally turn leaves Marked 2. Strain 1. · *Overvolt* 2T: Deal 9 damage. Marked target: the next ally acts 2 ticks sooner. Strain 2. |

Ponti: *Rot Ward* 1T: Program, 8 ticks: enemies that strike an ally take Corrupt 3. Strain 2. (Haruspex e Auspex) · *Relay* 1T: Accelerate 2. With a Program up: they lose 6 Stress. (Auspex e Fulgurator) · *Arc Infection* 2T: Corrupt 6. Sync Blade: Marked 2. Strain 2. (Haruspex e Fulgurator).

### Medicus · resta chi tiene in piedi la squadra

Le cure restano basse, come deciso con C70: le build nuove danno Block, tempo e veleno.

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Chirurgus** | Interviene su chi sta per cadere | Back-alley Suture, Field Graft, Lazarus Rig | ⚓ *Open Theatre* 0T: Stance: your first healing each turn also gives 4 Block. · *Clamp and Go* 1T: 6 Block to an ally. Below half HP: 5 more, Accelerate 1. |
| **Venenarius** | Bleed e Corrupt, con le lame degli altri | Bone Saw | ⚓ *Septic Edge* 0T: Stance: the first Blade card each ally turn adds Bleed 4. · *Hemlock Drip* 1T: Bleed 3. Corrupt 2. Weak for 4 ticks. · *Open Vein* 2T: Bleed 5. Then Bleed deals its damage twice now, up to 16. · *Full Dose* 2T, rara: Remove Bleed and Corrupt: 4 damage for each stack, up to 30. |
| **Aliptes** | Dosi agli alleati: più forza, più Stress | Stim Dart, Pharmakon Overdose, Adrenal Spike | ⚓ *House Blend* 0T: Stance, each turn: first dose −12 Stress, first card on an ally Accelerate 1. · *Warm-up* 1T: 4 Block to an ally. Cue: their next attack deals +8. +3 Stress. |

Ponti: *Leech Line* 2T: Deal 9 damage. Bleeding target: heal 5 to the most hurt ally. (Chirurgus e Venenarius) · *Nightshade Rush* 1T: Cue: an ally's next Blade card adds Bleed 5. +4 Stress to them. (Venenarius e Aliptes) · *Smelling Salts* 1T: Accelerate 2. Below half HP: 1 more and 5 Block. (Chirurgus e Aliptes).

### Mimus · resta la voce della folla

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Histrio** | Spende il Clamor in grandi colpi | Stage Dive, Final Bow, Bootleg Track | ⚓ *Cold Open* 0T: Stance: the first card each turn that spends Clamor gives back 2. · *Crowd Surf* 2T + 3 Clamor: Spend 3 Clamor. Deal 10 damage. Sync Blade: +6. |
| **Cantor** | Trasforma lo Stress tolto in difesa | Standing Ovation, Lullaby | ⚓ *Held Note* 0T: Stance: once a turn, Stress you relieve becomes Block, up to 6 per ally. · *Hum* 1T: An ally loses 8 Stress. Sync Net: draw 1. · *Requiem* 2T + 5 Clamor, rara: Spend 5 Clamor. All allies lose 12 Stress. Deal 4 damage plus half of it, up to 16. |
| **Agitator** | Non spende: tiene il Clamor alto per tutti | Catcall, Mic Feedback, Boo | ⚓ *Call and Response* 0T: Stance: at 10 Clamor, the first attack each ally turn deals +2 per hit. · *The Whole City* 3T, rara: Needs 12 Clamor. All enemies: Exposed and Weak for 6 ticks. |

Ponti: Riot Anthem (Histrio e Agitator) · *Power Ballad* 1T + 3 Clamor: Spend 3 Clamor. An ally loses 6 Stress. Cue: their next attack deals +6. (Histrio e Cantor) · *Protest Song* 1T: All allies lose 3 Stress. At 10 Clamor: 4 Block each. (Cantor e Agitator).

### Faber · resta chi costruisce

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Machinator** | Schiera, smonta, rischiera | Scarecrow, Spare Drone | ⚓ *Assembly Line* 0T: Stance: once a turn, losing a construct gives you 7 Block and a card. · *Strip for Parts* 0T: Scrap your weakest construct. Overclocked. Draw 1. · *Last Order* 2T, rara: Every construct acts now, then blows up: 9 damage each to all enemies. |
| **Ballistarius** | Una torretta grande e il momento giusto per sparare | Deploy Turret, Rivet Gun, Siege Rig | ⚓ *Range Table* 0T: Stance: your constructs aim at the Marked and deal +3. · *Fire Order* 1T: Your best construct acts now. |
| **Tinker** | Arma e corazza gli alleati | Overdrive, Scrap Shield, Tune-Up | ⚓ *Open Workshop* 0T: Stance: your first card on an ally each turn also gives 4 Block. · *Keen Edge* 1T: Cue: an ally's next Blade card deals +3 per hit. |

Ponti: Mender Drone (Machinator e Tinker) · *Crew the Gun* 1T: Scrap your weakest construct. The other acts twice now. (Machinator e Ballistarius) · *Shared Optics* 1T: Marked 2. Your constructs act 1 tick sooner. (Ballistarius e Tinker).

### Speculator · resta chi vede prima e colpisce di lato

| Build | Come si gioca | Carte esistenti | Carte nuove |
|---|---|---|---|
| **Nomad** | Ruba tempo ai nemici e lo dà agli alleati | Trip Wire, Vanish, Ghost Protocol | ⚓ *Long Road* 0T: Stance: your first Delay each turn brings the next ally 1 tick closer. · *From the Dark* 1T: Deal 6 damage. Delayed target: +4. |
| **Spy** | Segna il bersaglio per chi colpisce dopo | Long Lens, Snitch Wire | ⚓ *Paper Trail* 0T: Stance: the first Marked used each ally turn is not spent. · *Open File* 1T: Deal 4 damage. Marked 2. Heavy intent: draw 1. · *Name the Target* 1T, rara: Marked 3. Exposed for 6 ticks. Exhaust. |
| **Fence** | Spende in battaglia ciò che intasca | Fence the Goods, Skim, Big Score | ⚓ *Running Tab* 0T: Stance: the first time you pocket denars each turn, draw 1. · *Hired Knife* 1T: Pay 30 pocketed denars. Deal 13 damage. |

Ponti: Blackmail (Nomad e Fence) · *Cut the Lights* 2T: All enemies: Delay 1, Marked 1. Sync Net: Weak for 4 ticks. (Nomad e Spy) · *Sell the File* 1T: Pocket 20 denars. Marked target: 20 more, draw 1. (Spy e Fence).

### Foedera · carte di coppia (B10)

Una per ogni coppia di classi, tutte rare ed Exhaust. Le tiene l'uno o l'altro; si giocano solo con entrambi in piedi. *Partner* è l'altro cliente. Le offrono solo élite e pattuglie, a posto di una carta dell'ultima offerta, e non tornano in Fabrica.

| Coppia | Carta | Testo |
|---|---|---|
| Gladiator e Augur | *Blood Omen* 2T | Deal 12 damage, Corrupt 4. Partner: Accelerate 2. |
| Gladiator e Medicus | *Shield and Suture* 2T | You and your partner gain 10 Block. Partner: −6 Stress. |
| Gladiator e Mimus | *Main Event* 2T | Deal 14 damage, +3 Clamor. Partner: Cue, next attack +6. |
| Gladiator e Faber | *Forged for You* 1T | Gain 7 Block. Partner: Cue, next attack +9. |
| Gladiator e Speculator | *Net and Lens* 2T | Deal 8 damage, Delay 2, Marked 2. Partner: Accelerate 2. |
| Augur e Medicus | *Plague Rite* 2T | All enemies: Corrupt 3, Bleed 3. Partner: −6 Stress. |
| Augur e Mimus | *Dead Channel Duet* 1T | You and your partner: −8 Stress. +2 Clamor. |
| Augur e Faber | *Ghost in the Gun* 1T | A construct acts twice now. Partner: Accelerate 1. Strain 4. |
| Augur e Speculator | *Wiretap* 2T | Interrupt, Marked 2. Partner: Accelerate 2. |
| Medicus e Mimus | *Swan Song* 2T | All allies: −6 Stress, 5 Block. Partner: Accelerate 1. |
| Medicus e Faber | *Living Scaffold* 2T | All allies and constructs gain 8 Block. Partner: Accelerate 2. |
| Medicus e Speculator | *Quiet Poison* 1T | Bleed 4, Weak 6. Partner: Accelerate 1. |
| Mimus e Faber | *Stage Machinery* 2T | Deal 9 damage to all enemies, +2 Clamor. Partner: 8 Block. |
| Mimus e Speculator | *Planted Rumour* 1T | All enemies: Weak 4, Marked 1. Partner: −5 Stress. |
| Faber e Speculator | *Rigged Exit* 2T | Delay 3, Exposed 6. Partner: 8 Block. |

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

**Misure del 2026-12-23, dopo il ritocco C94** (`pnpm sim:builds`, bot esperto `combo`; Gladiator, Augur e Medicus, 10 casate per terna, nemici ×1,05 perché con quelli del gioco il bot vince quasi tutto):

| Misura | Risultato |
|---|---|
| Combo tra due clientes, a combattimento | 4,1 |
| Combo scattate | 69% |
| Munera completati, carte a caso → con build | 72,5 → 78,7% |
| Distanza massima tra le build di una classe | 9,8 punti (Medicus); 9,3 Gladiator; 6,4 Augur |

- **Obiettivi raggiunti:** combo per combattimento, combo scattate, distanza tra le build, prima casata al 51% (`sim:career`, 400 giocatori: 51 → 66 → 77%).
- **Non raggiunti:** il vantaggio delle build sul bot esperto è di 6 punti, non 10–20; con i nemici del gioco molte delle 540 terne superano il 90%.
- **Senza Augur** le combo scattate scendono al 10–30%: Execute, carta base del Gladiator, aspetta un Sync Net.
- **Lustra II e III** (`mixed`, 600 casate): il Lustrum II lo chiude il 60% di chi ci arriva, il III il 50% (prima delle build 62% e 51%).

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
