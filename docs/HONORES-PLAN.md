# Piano tecnico · Fase 4, Honores (Lustra II e III, finali, Endless)

Stato: **approvato da Francesco il 2026-12-22** con le proposte H1–H14 (§9) e il via alla Tappa F; Tappa G avviata il 2026-12-22 senza aspettare il playtest e chiusa il 2026-12-23 (M4–M8). Tappa H avviata il 2026-12-23 su richiesta di Francesco, senza aspettare il Gate 4 e chiusa lo stesso giorno (M9–M12). Tappa I avviata e chiusa il 2026-12-23 (M13–M17, C95–C99): Gate 5 = playtest di una campagna intera. Fonti: GDD §4, §8–§11, §15; `docs/CAMPAIGN-PLAN.md` (formato, sistemi su cui si costruisce); `docs/INTERLUDE-REDESIGN.md`; `docs/DECISIONS.md` fino a C75; codice su `main` dopo la PR 62; simulazioni del 2026-12-22 (§2).

Il nome viene dal *cursus honorum*: Praetor, poi Consul.

## 1. Perimetro

**Obiettivo:** una casata può andare dal Munus Zero a un finale, e poi continuare in *Ad Infinitum*. Tre gate intermedi: campagna percorribile fino in fondo (fine Tappa F), Lustrum II completo (Gate 4, fine Tappa G), cinque finali più l'Exile (Gate 5, fine Tappa I).

**Dentro:**

- Lustrum II *Law and Knives* (Campo Marzio, Colli), Prefetto Lucan, Comitia II.
- Lustrum III *Gods and Ash* (Tevere, Catacombe, Colli), Comitia III.
- Cinque finali vincenti o amari (Consul, Tabulae Novae, Imperator, Apotheosis, Exile), con epilogo per ogni cliente. La Damnatio Memoriae esiste già.
- Scelte dirimenti, alleanze che contano, rivelazioni della trama.
- Crescita dei clienti ai livelli alti (slot di loadout, capstone).
- Endless con gli Editti e Clausulae facoltative.

**Fuori, con un piano a parte:** audio, PixiJS, Electron e Steam, Net Dive come minigioco, Aedile, localizzazione, controller, eventuale scelta di genere dell'erede.

## 2. Da dove si parte

### 2.1 Cosa regge già

Mappe, contratti, bacheca, incontri, eventi, Curio, Opere e boss a fasi sono dati JSON filtrati per Lustrum: un contratto del Lustrum II è un file nuovo. Condizioni ed effetti degli eventi leggono già flag, alleanze e indicatori. Gli orologi *Praetorian Purge* e *Numinet Eclipse* sono dichiarati, ma non avanzano mai.

### 2.2 Cosa manca nei sistemi

| Punto | Oggi | Conseguenza |
|---|---|---|
| Fine del Lustrum III | Dopo il dodicesimo munus la bacheca resta vuota | La campagna finisce in un vicolo cieco |
| Alleanze | Crescono solo con pochi eventi, Opere e Comitia I. Nessun evento o Opera dà alleanza a Legio, Augurum o Culti; i contratti riusciti non ne danno | Imperator e Apotheosis non si possono raggiungere |
| Scala delle alleanze | GDD 0–10, codice da −100 a 100 | Le soglie dei finali vanno riscritte (H3) |
| Capitale del debito | Si pagano solo gli interessi | Il requisito del finale Consul (metà capitale) è impossibile |
| Comitia | Scritti solo per il primo: quattro patroni nel codice | Vanno resi dati |
| Scene | Usano il formato degli eventi: una battuta, due scelte | Non bastano per Comitia, rivelazioni ed epiloghi |
| Livelli 3, 5 e 6 | Slot di loadout e capstone del GDD §6.3 non esistono | I clienti forti smettono di crescere |
| Nemici +6% nel Lustrum II provvisorio (Cursus D13) | Non trovato nel codice | Il Lustrum II di oggi è più facile del previsto |
| Scelta del munus 2 (l'Auctorato sconfitto, Cursus D12) | Non trovata fra gli eventi | Va scritta insieme alle altre scelte dirimenti |

### 2.3 Cosa dicono le simulazioni

200 casate, bot euristico, tre Lustra di fila con i contenuti di oggi. È uno script temporaneo, non un comando del repo. Il bot non cura gli indicatori, quindi i numeri indicano la direzione, non il comportamento di un giocatore.

| Fine Lustrum (mediana) | I | II | III |
|---|---|---|---|
| Casate ancora in piedi, su 200 | 194 | 182 | 138 a tutto il III |
| Livello del cliente migliore | 1 | 4 | 5 |
| Debito | 34.500 | 39.000 | 39.000 |
| Denars | 930 | 2.820 | 5.809 |
| Fides / Mens | 10 / 30 | 0 / 15 | 0 / 14 |
| Invidia / Dignitas | 44 / 26 | 62 / 41 | 80 / 53 |
| Alleanza più alta, su 100 | 5 | 14 | 14 |

Quattro conseguenze per il piano:

1. **Il debito sale più di quanto si possa ridurre.** Metà del capitale pagato è fuori portata: per il Consul serve anche la strada dell'amnistia (H4).
2. **I requisiti dei finali sono sbilanciati.** Con questi bot Invidia ≥ 50 e Mens ≤ 40 arrivano da soli, Fides ≥ 60 quasi mai.
3. **Gli stermini azzerano la squadra.** Al Lustrum II una casata può avere clienti di livello 5 oppure uno Starter Trio di livello 1: gli stessi incontri non vanno bene per entrambi (H6).
4. **I denars si accumulano** nel Lustrum III: serve qualcosa che valga la pena comprare.

**Un errore di misura, corretto con la PR 67 (C76).** I numeri qui sopra sono precedenti a C76. `pnpm sim:campaign` segna come ferme circa un quarto delle casate dell'euristico (53 su 200). Quando un'Opera si completa durante l'Interlude, mette una carta sul tavolo; il bot non risponde e si blocca. Riguarda il bot: la schermata mostra quella carta al giocatore. Con il bot che risponde, l'euristico chiude il Lustrum I nel **97%** dei casi, non nel 70%. Anche il calo «84% → 70%» annotato in C71 contiene quindi un po' di questo errore. La difficoltà del Lustrum I è meno punitiva di quanto dicano i report: conta per la scelta sulla Damnatio dopo il playtest.

## 3. La campagna a colpo d'occhio

```
Lustrum I ─▶ Comitia I ─▶ Lustrum II ─▶ Comitia II ─▶ Lustrum III (munera 9, 10, 11) ─▶ Comitia III ─▶ munus finale ─▶ Epilogo ─▶ Ad Infinitum
Quaestor     chi compra    Praetor        come prendi    Consul                          quale strada     (il dodicesimo)
             il debito     (Lucan)        la pretura
```

**Comitia III prima dell'ultimo munus (H2).** Il GDD li mette a fine Lustrum, ma ogni finale ha un munus proprio. La scelta deve quindi arrivare dopo il munus 11.

### 3.1 Comitia II · *How do you take the Praetorship?*

| Scelta | Forza | Subito | Per il Lustrum III |
|---|---|---|---|
| **Law** | Curia | Alleanza +20, Dignitas +10, −500 denars | Apre il Consul |
| **Force** | Legio | Alleanza +20, Invidia +10 | Apre l'Imperator; Praetorian Purge più veloce |
| **Faith** | Augurum | Alleanza +20, Mens −10 | Apre l'Apotheosis; Numinet Eclipse più veloce |
| **Crowd** | Collegia | Alleanza +20, Dignitas −15 | Aiuta le Tabulae Novae |

Le quattro opzioni sono sempre disponibili. Valori provvisori.

### 3.2 I finali

Alleanze sulla scala 0–100 (GDD × 10). I requisiti sono dati in `endings.json`.

| Finale | Requisiti proposti | Munus finale | Scontro |
|---|---|---|---|
| **Consul** | Curia ≥ 60, Dignitas ≥ +50, Comitia II = Law, debito ≤ 15.000 **oppure** flag `amnesty` | *The Consul's Seat* | Il Senatore |
| **Tabulae Novae** | Collegia ≥ 60, Dignitas ≤ −50, Fides ≥ 60, `ledgers_found` | *The Burning of the Ledgers* | Il Senatore, variante: archivi in fiamme e guardie |
| **Imperator** | Legio ≥ 60, Invidia ≥ 50, Comitia II = Force | *The Purple Night* | L'Imperatore |
| **Apotheosis** | Augurum ≥ 60, `numen_pact`, `lares_truth`, Comitia II = Faith, Mens ≤ 40 | *The Dive* | Il Numen |
| **Exile** | Sempre disponibile | *The Last Gate* | Élite dei creditori, nessun boss nuovo |
| **Damnatio Memoriae** | Due Kalends saltate di fila (C76) o Vendetta | Nessuno | Esiste già |

- **Il giocatore vede la strada.** Dal Lustrum II il Tablinum mostra un pannello *Paths* con i requisiti soddisfatti e mancanti. I flag di trama non ancora scoperti compaiono come «?».
- **Niente rete di sicurezza.** Nel munus finale non c'è Extract. Se la squadra viene sterminata, la casata finisce in Exile (H5).

### 3.3 Come cresce un'alleanza

- Contratto riuscito: **+8** al patrono, **−3** al suo rivale (Curia e Collegia, Cornelia e Flavia, Claudia e Augurum). Extract: −4.
- Comitia +20, Opera della forza +10, eventi e scene da 3 a 10.
- Una delle tre offerte viene sempre dalla forza con l'alleanza più alta, se la sua porta è aperta. Senza questa regola un finale dipenderebbe dalla fortuna della bacheca.

Per arrivare a 60 bastano, per esempio, i Comitia (+20), un'Opera (+10) e quattro contratti (+32).

## 4. Contenuti

### 4.1 Quantità

| Categoria | Oggi | Nuovi Lustrum II | Nuovi Lustrum III e finali | Totale |
|---|---|---|---|---|
| Nemici normali | 12 | 8 | 8 | 28 |
| Élite | 3 | 2 | 2 | 7 |
| Boss | 1 | 1 | 3 | 5 |
| Incontri di campagna (senza boss) | 18 | 18 | 16 | 52 |
| Contratti (oltre ai boss) | 5 | 5 | 5 | 15 |
| Munera con boss o finali | 1 | 1 | 5 | 7 |
| Eventi di run | 12 | 10 | 10 | 32 |
| Carte della Domus | 30 | 12 | 12 | 54 |
| Curio | 8 | 4 | 4 | 16 |
| Opere | 8 | 5 | 5 | 18 |
| Scene lunghe | 0 | 6 | 10 + 6 epiloghi | 22 |
| Talenti capstone | 0 | 12 | — | 12 |

Il GDD chiede circa 40 nemici normali e 10 élite per la 1.0. Qui se ne propongono meno, perché ognuno richiede anche lo sprite (H7).

### 4.2 Lustrum II · Law and Knives

**Idea di gioco:** il nemico combatte in formazione e detta regole. Si vince rompendo l'ordine dei turni, più che facendo danno.

| Nemico | Forza | Cosa fa |
|---|---|---|
| Cohort Signifer | Legio | Accelera gli alleati, bersaglio prioritario |
| Ballista Crew | Legio | Un colpo heavy enorme, annunciato con molto anticipo |
| Praetorian Guard | Legio | Block alto, contrattacca chi lo colpisce |
| Cornelian Marksman | Cornelia | Segna un cliente, poi lo colpisce |
| Lictor | Curia | Delay al prossimo cliente che agisce |
| Writ Server | Curia | Le carte di un tag costano +1 Tempo per qualche tick |
| Gilded Duellist | Patres | Sfida un cliente, più forte finché è vivo il duello |
| Garden Hound | Patres | Veloce, Bleed |
| *Élite:* Cohort Tribune | Legio | Guida due soldati, li fa agire insieme |
| *Élite:* Villa Steward | Patres | Richiama guardie, cura chi gli sta vicino |

- **Prefetto Lucan.** Ogni 12 tick proclama uno *Standing Order*, visibile sulla timeline un turno di voto prima (stessa struttura del voto della folla di Brutus). Tre ordini a rotazione: *No Nets* (carte Net +1 Tempo), *Curfew* (chi spende più di 4 Tempo è Exposed), *Silence* (si pesca una carta in meno). Sotto metà PS chiama due Praetorian Guard. Interrompere il suo gesto heavy annulla l'ordine.
- **Contratti.** Raid (Legio, Cornelia) e Spectacle (Flavia) a Campo Marzio; Retrieval (Curia, Collegia), Data Run (Augurum) e Culling (Claudia) sui Colli.
- **Scelte dirimenti.** Munus 6: aprire le paratoie dell'acquedotto. Munus 8: dare a Vell la pagina del registro. Si recupera anche quella del munus 2, nel Lustrum I.
- **Rivelazione.** Il registro del nonno mostra un trasferimento clandestino agli Augur.
- **Praetorian Purge** avanza con l'alleanza Legio e con Invidia ≥ 60. Se si completa: Curia e Collegia −15 e i loro contratti spariscono per un munus.
- **Opere.** *Teach the Hands* (Gallus), *Rufus's Muster* (Legio), *The Amnesty* (Aurelia, dà `amnesty`), *Safe Houses* (Sextus), *Quintilla's Thread* (Augurum).

### 4.3 Lustrum III · Gods and Ash

**Idea di gioco:** i morti e la rete. I nemici usano le Flatline e le carte dei caduti.

| Nemico | Forza | Cosa fa |
|---|---|---|
| Janus Warden | Augurum | Alterna due facce: una riflette, una colpisce |
| Drowned Daemon | Numinet | Riempie il mazzo di Glitch |
| Tiber Ferryman | Culti | *Execute the Fallen*: anticipa il Toll di 3 tick (GDD §5.7, non ancora usato) |
| Engram Shade | Culti | Porta il nome di un tuo caduto e gioca la sua carta più usata |
| Acolyte of Dis | Culti | Si cura quando un cliente va in Flatline |
| Claudia Purifier | Claudia | Toglie Block e programmi |
| Grafted Thrall | Claudia | Diventa più forte sotto metà PS |
| Bone Broker | Culti | Ruba denars della run finché non viene ucciso |
| *Élite:* Vivisector | Claudia | Infligge una Cicatrice se vince il suo heavy |
| *Élite:* Hierophant of Dis | Culti | Rialza una volta un nemico caduto |

- **Contratti.** Data Run (Augurum) e Culling (Claudia) sul Tevere; Retrieval (Culti, Collegia) nelle Catacombe; Raid (Legio) e Spectacle (Flavia, Curia) sui Colli.
- **Catacombe**, nono luogo dell'Interlude, con Fratello Dis. *Raise the Dead* riporta un caduto a livello 1, con il suo mazzo Core, per 1.000 di debito e Mens −10: è il Pignus Vitae del GDD §6.7. È anche il posto dove spendere i denars accumulati.
- **Scelte dirimenti.** Munus 10: caricare Quintilla nel Numinet (`numen_pact`). Munus 11: dire ai clienti la verità (`lares_truth`, Fides su o giù).
- **Numinet Eclipse** avanza con le Data Run. Se si completa: ogni programma dà +2 Strain in più e i Curio digitali diventano più rischiosi.
- **Opere.** *Count the Votes* (Curia), *Name the Emperor* (Legio), *Open the Grid* (Augurum), *Torches* (Collegia), *What the Lares Knows* (Lararium).
- **Boss.** Senatore: leggi che si accumulano finché non si interrompono. Imperatore: tre guardie che lo proteggono, poi duello. Numen: la voce del nonno, *Vettius Maior*, che usa le carte dei tuoi Manes.

### 4.4 La trama da allineare

- Il GDD dice che ha firmato il **nonno** e che il contratto riguarda la **Lares**. I testi in gioco parlano del **padre**, che «ha venduto il nome della casata». Proposta: il padre ha venduto il nome per coprire ciò che il nonno aveva dato, cioè i fantasmi della famiglia. Le carte di oggi restano vere e il Lustrum II aggiunge il secondo strato (H8).
- Nella schermata dei Comitia I la Cornelia è legata alla Curia e la Claudia alla Legio. Nel GDD la Cornelia è militare e la Claudia è biotech. Si corregge in M2.

## 5. Architettura

Valgono le regole di `CLAUDE.md`. Moduli nuovi: `endings.ts` (requisiti, strade, epilogo), `alliances.ts` (guadagni e rivalità), `scenes.ts` (scene lunghe e Comitia), `endless.ts` (Annus, Editti, Clausulae).

```ts
interface SceneDef {                       // Comitia, rivelazioni, scelte dirimenti
  id: Id; speaker: Id; place?: Id;
  lines: string[];                         // ≤ 8, ≤ 14 parole
  choices: Array<{ label: string; effects: EventEffect[]; conditions?: Condition[] }>;  // 1–4
  conditions: Condition[]; at?: { lustrum: 1 | 2 | 3; munus: number };
}
interface EndingDef { id: Id; requires: Condition[]; finalMunus: Id; scene: Id; epilogue: Record<'alive' | 'scarred' | 'dead', string[]> }
interface EdictDef { id: Id; text: string; rule: EdictRule; reward: EventEffect[] }

// DomusState: + scene?: Id; + path?: Id (finale scelto); + endless?: { annus: number; edicts: Id[] }
// CursusState.comitia: { '1'?: Faction; '2'?: 'law' | 'force' | 'faith' | 'crowd'; '3'?: Id }
// Profile: + endings: Id[]; + records: { annus: number; denars: number; lost: number }
// GameAction: + chooseScene, payPrincipal, chooseEdict, continueHouse
```

- **Salvataggio v5** in M1. `domus.comitia`, un doppione vuoto di `cursus.comitia`, sparisce. Le casate già nel Lustrum II o III provvisorio restano dove sono e trovano i contratti nuovi alla prossima bacheca; una casata ferma dopo il dodicesimo munus viene portata ai Comitia III.
- **Regole imposte dal nemico** (Writ Server, Lucan, Editti): un solo meccanismo, `CombatState.rules`, letto dal calcolo dei costi, dalla pesca e dall'anteprima.
- **Endless non è un quarto Lustrum:** `lustrum` resta 3 e `domus.endless` cambia scalata e bacheca.
- **Bot.** `sim:campaign --lustra=3` gioca la campagna intera; `sim:endings` usa un bot per strada, che sceglie contratti, Opere e Comitia per quel finale. `pnpm bands --lustrum=2` misura gli incontri con squadre campione prese dalla simulazione, non con clienti di livello 1.
- **Schermate nuove:** Paths, Scene, Comitia generici, Catacombe, Epilogo, Ad Infinitum (Annus, Editti, record), Clausulae nella bacheca.

## 6. Fette

Stesse regole della Fase 3: ogni fetta chiude con test, typecheck, contenuti validati e smoke verdi, una PR unita in `main` e un'anteprima. Produzione a fine tappa, con il via di Francesco.

La colonna **G3** dice quanto la fetta dipende dal playtest del Lustrum I: **no** = si può costruire subito; **numeri** = si costruisce, ma i valori vanno ritoccati dopo; **sì** = meglio aspettare.

### Tappa F · Fondamenta: la campagna si percorre tutta

| # | Fetta | Cosa si costruisce | Accettazione | G3 |
|---|---|---|---|---|
| **M0** ✓ | Misura | `sim:campaign --lustra=3`; nemici +6% per Lustrum nei contenuti provvisori; tabelle D14 per Lustrum. La correzione del bot si fa prima, insieme alla nuova difficoltà del Lustrum I | Zero casate ferme su 500 per bot | no |
| **M1** ✓ | Alleanze, capitale, salvataggio v5 | Guadagni e rivalità, offerta garantita, *Pay down* del capitale a passi di 500, pannello Paths | Ogni forza raggiunge 60 in uno scenario di test; migrazione 4 → 5 su salvataggi di ogni Lustrum | numeri |
| **M2** ✓ | Scene, Comitia e finali come dati | `SceneDef`, Comitia I migrati, Comitia II e III, `EndingDef`, Exile giocabile con nemici di oggi, epilogo essenziale | Smoke: una casata di prova arriva da Lustrum II all'Exile. Nessun vicolo cieco | no |
| **M3** ✓ | Clienti di alto livello | Slot di loadout ai livelli 3 e 5, 12 capstone, rimpiazzi al livello del Lustrum (H6) | Un test per capstone; `sim:parties` senza squadre sopra il 95% | numeri |

**Mini-gate:** la campagna si gioca dall'inizio a un finale, anche se con nemici provvisori.

### Tappa G · Lustrum II (Gate 4)

| # | Fetta | Cosa si costruisce | Accettazione | G3 |
|---|---|---|---|---|
| **M4** ✓ | Nemici di Campo Marzio e Colli | 8 nemici, 2 élite, `CombatState.rules`, 18 incontri | Incontri nelle fasce §5.9 con le squadre campione | numeri |
| **M5** ✓ | Contratti ed eventi | 5 contratti, 10 eventi di run, 4 Curio; i contratti del Lustrum I spariscono dalla bacheca del II | Ogni forza del Lustrum ha almeno un contratto | no |
| **M6** ✓ | Domus e trama | Praetorian Purge, 5 Opere, 12 carte, scelte dei munera 2, 6 e 8, rivelazione | Test per orologio, flag ed esclusioni | no |
| **M7** ✓ | Prefetto Lucan e Comitia II | Boss, Standing Orders, munus *The Prefecture*, conseguenze dei Comitia | Scenario di regressione del boss; anteprima esatta degli ordini | numeri |
| **M8** ✓ | Bilanciamento del Lustrum II | Taratura su 500 casate, smoke del Lustrum intero | Fasce H9. **Gate 4: playtest** | **sì** |

### Tappa H · Lustrum III

| # | Fetta | Cosa si costruisce | Accettazione | G3 |
|---|---|---|---|---|
| **M9** ✓ | Nemici di Tevere e Catacombe | 8 nemici, 2 élite, *Execute the Fallen*, Engram Shade, 16 incontri | Come M4; senza Manes la Shade usa una carta di riserva | numeri |
| **M10** ✓ | Contratti ed eventi | 5 contratti, 10 eventi, 4 Curio | Come M5 | no |
| **M11** ✓ | Domus, Catacombe e verità | Eclipse, Catacombe con *Raise the Dead*, 5 Opere, 12 carte, scelte dei munera 10 e 11, rivelazione della Lares | Un caduto torna una volta sola; test sui flag | no |
| **M12** ✓ | Bilanciamento dei munera 9–11 | Taratura, `sim:endings` v0 | Fasce H9 | **sì** |

### Tappa I · I finali (Gate 5)

| # | Fetta | Cosa si costruisce | Accettazione | G3 |
|---|---|---|---|---|
| **M13** ✓ | Consul e Tabulae Novae | Il Senatore e la variante, due munera finali | Scenario di regressione per ogni variante | numeri |
| **M14** ✓ | Imperator | L'Imperatore, *The Purple Night* | Idem | numeri |
| **M15** ✓ | Apotheosis | Il Numen con le carte dei Manes, *The Dive* | Funziona con 0, 1 e 20 Manes | numeri |
| **M16** ✓ | Epiloghi | Tavola dei ritratti con il destino di ogni cliente, testi dei cinque finali, *The Last Gate* definitivo, finali nel profilo | Ogni cliente vivo, ferito o morto ha una riga | no |
| **M17** ✓ | Bilanciamento dei finali | Requisiti tarati con `sim:endings` | Fasce H9. **Gate 5: playtest di una campagna intera** | **sì** |

### Tappa J · Ad Infinitum

| # | Fetta | Cosa si costruisce | Accettazione | G3 |
|---|---|---|---|---|
| **M18** | Endless | Annus per munus, nemici +6% e interessi +0,25% per Annus, tutti i contratti, boss ogni 4 Anni, record locali | La casata mediana dura 6–12 Anni nella simulazione | numeri |
| **M19** | Editti | 12 Editti, uno su tre a ogni Annus | Un test per Editto; nessuno riduce la durata mediana oltre la metà | numeri |
| **M20** | Clausulae | 8 clausole facoltative sui contratti, dopo il primo finale | Rischio e premio misurati con `sim:campaign` | numeri |
| **M21** | Chiusura | Ribilanciamento a tre Lustra e sei classi, documenti, GDD §12 | Report completo, smoke verde | **sì** |

**Dimensione.** Sono 22 fette, come la Fase 3. **I rischi maggiori** sono M1 (forma dello stato), M4 (regole imposte dal nemico, che toccano ogni anteprima) e M15 (boss costruito sui caduti del giocatore). Se bisogna tagliare, si toglie in quest'ordine: Clausulae, variante del Senatore, quattro nemici del Lustrum III.

## 7. Cosa può cambiare con il playtest del Lustrum I

| Esito del playtest | Cosa tocca |
|---|---|
| Nuova difficoltà del Lustrum I (50% alla prima run, C76) | Fasce H9, squadre campione e quante casate arrivano al Lustrum II |
| Ripensamento sulla Damnatio dopo 2 Kalends o sugli interessi al 3% (C76) | Quante casate arrivano al Lustrum II (M8, M17) e la durata dell'Endless (M18) |
| Compensi, cure del Medicus, forza dell'Augur | Squadre campione, quindi ogni incontro di M4 e M9 |
| Munus troppo lungo o troppo corto | Forma delle mappe: M5, M10 e il numero di incontri |
| Opere troppo lente (in C71 il bot chiude lo 0% di *Sextus*, *Aurelia* e *Pegs*) | Segmenti delle Opere nuove (M6, M11). Alcune portano ai finali: è il punto più delicato |
| Trama poco presente o invadente | Numero di scene in M6 e M11 |

La Tappa F si può costruire prima del playtest. Per la Tappa G conviene avere almeno il giudizio sulla durata dei munera.

## 8. Richieste all'arte

Entrano in `art/REQUESTS.md` solo quando la fetta aggiunge la chiave al manifest. Fino alla consegna si usano sagome o sprite sostitutivi, quindi nessuna fetta aspetta l'arte. Oggi mancano ancora oltre 70 asset della Fase 3: hanno la precedenza.

| ID proposto | Soggetto | Quantità | Fetta | Priorità |
|---|---|---|---|---|
| REQ-064 (in coda) | Nemici ed élite del Lustrum II | 10 sprite | M4 | P1 |
| REQ-065 (in coda) | Fondali Campo Marzio e Colli | 2 | M4 | P1 |
| REQ-066 e REQ-067 (in coda) | Prefetto Lucan e la sua arena | 1 sprite, 1 fondale | M7 | P1 |
| REQ-065 | Scena dei Comitia | 1 fondale | M2 | P2 |
| REQ-066 | Nemici ed élite del Lustrum III | 10 sprite | M9 | P1 |
| REQ-067 | Fondali Tevere e Catacombe (combattimento) | 2 | M9 | P1 |
| REQ-068 | Luogo Catacombe e ritratto di Fratello Dis | 1 fondale, 1 ritratto | M11 | P2 |
| REQ-069 | Senatore, Imperatore, Numen e le loro arene | 3 sprite, 3 fondali | M13–M15 | P1 |
| REQ-070 | Illustrazioni degli epiloghi | 5 | M16 | P1 |
| REQ-071 | Ritratto di Decima Vettia, l'erede | 1 | M16 | P2 |
| REQ-072 | Icone di Editti e Clausulae | 20 | M19–M20 | P3 |

In totale circa 40 immagini grandi e 20 icone.

## 9. Domande aperte e proposte

| # | Domanda | Proposta |
|---|---|---|
| H1 | Dove finisce questa fase? | Finali, Endless e Clausulae dentro. Audio, Steam, effetti PixiJS e Net Dive in una Fase 5. |
| H2 | Quando si sceglie il finale? | Comitia III **dopo il munus 11**, così il dodicesimo è il munus del finale scelto. |
| H3 | Quale scala per le alleanze? | 0–100 come nel codice; le soglie del GDD si moltiplicano per 10. |
| H4 | Come si raggiunge il Consul con un debito che cresce? | Si può pagare capitale a ogni Kalends, **oppure** ottenere l'amnistia con l'Opera di Aurelia. |
| H5 | Cosa succede se si perde il munus finale? | La casata finisce in **Exile**. Niente secondo tentativo, in linea con la difficoltà punitiva. |
| H6 | A che livello arrivano i rimpiazzi dopo uno sterminio? | Livello pari al Lustrum (II: 2, III: 3), ma più cari: 2.000 e 2.500 di debito a cliente invece di 1.500. |
| H7 | Quanti nemici nuovi? | 16 normali e 4 élite, meno del GDD. Se l'arte procede bene si aggiungono dopo. |
| H8 | È confermata la svolta della trama? | Sì: la Lares è la somma dei Manes di quattro generazioni, il nonno li ha dati in pegno, il padre ha venduto il nome per coprirlo. Il Numen finale è il nonno. |
| H9 | Quali fasce di difficoltà? | Lustrum I: **circa 50% alla prima run, poi via via più facile** con il profilo (Francesco, 2026-12-22; C76). Lustra II e III seguono la stessa curva. Munera 70–80%, boss 50–60%, da rivedere con i numeri nuovi del Lustrum I. Lustrum II chiuso dal 60–70% di chi ci arriva. **(Superata dalla C100: alla prima casata quasi nessuno, poi la quota sale) Una casata su quattro o cinque arriva a un finale al primo profilo**, circa metà con un profilo maturo. Ogni finale raggiungibile da almeno il 40% dei bot che lo inseguono. Da confermare dopo il playtest. |
| H10 | Il giocatore vede i requisiti dei finali? | Sì, dal Lustrum II, con i segreti di trama nascosti da «?». |
| H11 | Chi muore può tornare? | Sì, una volta sola e nelle Catacombe: livello 1, 1.000 di debito, Mens −10. |
| H12 | Dopo un finale, quale casata va in Endless? | La stessa, con roster, collezione e debito al momento del finale, qualunque finale sia. Ad Infinitum è fuori dalla trama. |
| H13 | Quando si sblocca Endless? | Dopo il primo finale vinto, Exile compreso se si vince *The Last Gate*. La Damnatio e l'Exile per sconfitta non contano. |
| H14 | Quando si comincia? | **Subito con la Tappa F**, che serve anche a misurare meglio il Lustrum I. La Tappa G dopo il playtest. |

## 10. Cosa cambia nei documenti all'approvazione

- `docs/DECISIONS.md`: sezione *Honores* con H1–H14.
- `CLAUDE.md`: fase corrente e comandi nuovi, fetta per fetta.
- GDD §4, §10.4 e §12: Comitia III prima dell'ultimo munus, scala delle alleanze, tipi nuovi.
- `art/REQUESTS.md`: le richieste di §8, una fetta alla volta.
