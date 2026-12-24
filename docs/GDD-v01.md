# AES ALIENUM — Game Design Document v0.1

18 dic 2026 · @Francesco

## 1. Vision, pilastri e perimetro

AES ALIENUM è un deckbuilding roguelite tattico ambientato in una Roma cyberpunk del 2111, in cui l’erede di una casata in rovina comanda tre edgerunner per ripagare un debito che non ha contratto. Il nome significa “il bronzo degli altri”: in latino è il debito.

Il giocatore è il capofamiglia, non un combattente. Alterna tre modi di giocare: **combattimenti a timeline** con mini-mazzi per personaggio, **contratti (munera)** su mappa a nodi con morte permanente, e una **base (Domus)** dove si usano dadi, dialoghi e carte evento per tenere in piedi la casata.

### I sei pilastri

1. **Il debito è l’orologio.** Tutto ha un costo e nulla è gratis. Gli interessi scadono a ogni Kalendae e spingono a rischiare.
2. **Il cromo è potere e condanna.** Più impianti significano più forza e meno umanità. Il prezzo si paga in Furor, in Mens e nella Dignitas.
3. **Il Tempo è l’unica risorsa di combattimento.** Ogni carta costa Tempo, e il Tempo decide anche quando agirai di nuovo.
4. **La morte è una moneta.** È permanente e spietata, ma lascia sempre qualcosa: un Engramma, un ricordo nel Lararium, un debito in più.
5. **Roma non è mai finita.** La struttura romana (cursus honorum, clientela, giochi, dèi-software) regge le meccaniche e non è solo una patina estetica.
6. **Poche parole, taglienti.** Testi brevi, slang coniato, tono crudo e decadente.

### Pubblico e piattaforma

| Voce | Scelta |
| --- | --- |
| Piattaforma | Web app giocabile da PC (mouse e tastiera); rilascio su Steam via wrapper desktop |
| Lingua | Inglese (il documento è in italiano, i testi di gioco no) |
| Sessione | Un munus dura 30–40 minuti; la campagna 8–10 ore |
| Riferimenti | Slay the Spire, Darkest Dungeon, Reigns, Hades, Citizen Sleeper, Star Renegades, Balatro |
| Tono | Cupo, decadente, crudo; riferimenti: Cyberpunk 2077, Neuromancer, Blade Runner, Snow Crash, Shadowrun |
| Salvataggi | Solo locali (IndexedDB) |
| Sviluppo | Una persona sola, con Claude Code; arte interamente generata da IA con linee guida di coerenza |

### Perimetro della versione 1.0

| Elemento | Vertical slice | Versione 1.0 |
| --- | --- | --- |
| Classi | 3 (Gladiator, Augur, Medicus) | 6 (+ Faber, Mimus, Speculator) |
| Carte per classe | \~24 | \~36 |
| Nemici | 10 normali, 2 élite | \~40 normali, \~10 élite |
| Boss | 1 | 3 di Lustrum più varianti |
| Struttura | 1 Lustrum parziale | 3 Lustra × 4 munera + Endless |
| Hub | 5 luoghi, 3 NPC | 9 luoghi, \~10 NPC |
| Eventi (carte Reigns) | \~20 | \~120 |
| Finali | 0 | 5 + Endless |

### Cosa non è

- Non è un gioco di gestione profonda: la base è uno strato leggero a dadi e indicatori.
- Non è multigiocatore né online: nessun server.
- Non è esplicito sessualmente: prostituzione, droghe e schiavitù per debito si mostrano senza pornografia.

## 2. Il mondo: Roma 2111

Nel 2111 Roma è un impero di casate-corporazioni: il Senato esiste ancora, ma funziona come un consiglio di amministrazione e le cariche si comprano, si ereditano o si prendono con le armi.

### Come si è arrivati qui

- **2040–2060, il Grande Default.** Lo Stato italiano fallisce, il mare sommerge Ostia e il porto, le banche comprano i servizi pubblici.
- **2071, la Restitutio.** Le casate creditrici “restaurano” le istituzioni romane: Senato, consoli, legioni, giochi. Ogni carica è un appalto, ogni legione una società di sicurezza.
- **2111, oggi.** L’Impero è una facciata solenne su una città che marcisce: acquedotti che portano acqua e dati, fori coperti da insegne olografiche, plebe indebitata fino alla servitù.

### Le caste

| Casta | Chi sono | Condizione |
| --- | --- | --- |
| **Patres** | Tecno-patrizi delle gentes | Titoli, ferro dorato (Aurum), cariche; molti sono più indebitati di quanto sembri |
| **Equites** | Publicani, professionisti, ufficiali | Fanno funzionare tutto, vendono ai Patres e comprano dalla plebe |
| **Plebs** | Gente di strada della Subura e dei porti | Cromo economico (Ferrum), lavori a chiamata, spettacolo |
| **Nexi** | Persone vincolate per debito | Vendute e rivendute come garanzia; la base del reclutamento |

### Le grandi forze

Sono otto. Tre casate tengono il debito del giocatore; le altre cinque determinano alleanze, contratti e finali.

| Forza | Radice romana | Ruolo nel 2111 | Cosa offre al giocatore | Aggancio meccanico |
| --- | --- | --- | --- | --- |
| **Gens Cornelia** | Scipioni, legioni | Complesso militare-industriale | Contratti di guerra, armi, veterani | Creditrice; equipaggiamento Ferrum |
| **Gens Claudia** | Claudii avvelenatori | Biotech, cromo, droghe | Impianti, cure, sostanze | Creditrice; impianti a pegno |
| **Gens Flavia** | Anfiteatro Flavio | Media, giochi, scommesse | Ingaggi in arena, fama, denaro facile | Creditrice; Spectacast e Clamor |
| **Curia** | Senato | Burocrazia e legge | Magistrature, immunità, amnistie | Arbitro; asse Patres della Dignitas |
| **Legio e Praetoria** | Legioni, pretoriani | Esercito e sicurezza | Protezione, ricatti | Fonte di Invidia; fa e disfa gli imperatori |
| **Collegia** | Associazioni plebee | Bande della Subura | Rifugi, lavoro sporco, informazioni | Asse Plebs della Dignitas |
| **Collegium Augurum** | Collegi sacerdotali | Sacerdoti della Rete | Programmi, accesso al Numinet | Base degli Augur; finale Apotheosis |
| **Culti misterici** | Baccanali, Dis Pater | Droghe, carne, necromanzia di engrammi | Potere proibito, rinascite | Elemento “weird”; Manes e Engrammi |

### I distretti

| Distretto | Carattere | Forza dominante | Lustrum |
| --- | --- | --- | --- |
| **Subura** | Bassifondi verticali, mercati neri, bande | Collegia | I |
| **Ostia** | Porto semi-sommerso, contrabbando | Flavia, Collegia | I |
| **Campo Marzio** | Caserme, arsenali, arene | Cornelia, Legio | II |
| **Colli** | Ville dei patrizi, giardini sigillati | Curia, Patres | II e III |
| **Tevere** | Il fiume-dati, nodi del Numinet | Augurum, Claudia | III |
| **Catacombe** | Cliniche clandestine, culti, archivi di engrammi | Culti misterici | III |

La **Domus Vettia** (nome provvisorio) sta sul pendio dell’Esquilino, al confine tra i Colli e la Subura: abbastanza in alto per il titolo, abbastanza in basso da sentire l’odore della strada.

### Il Numinet

Il Numinet è la rete: un cyberspazio quasi mistico, alla Neuromancer, in cui i programmi sono **numina**, divinità minori o personaggi della mitologia romana che gli Augur “invocano”. Il giocatore non lo vede mai come mondo intero, ma attraverso i suoi effetti nei combattimenti e nelle carte.

- Gli ICE sono **janus**: guardiani a due facce che mentono sul loro stato.
- Il Numinet ha un lato ufficiale (il Forum) e una fogna clandestina, la **Cloaca**, dove girano contratti illegali e engrammi dei morti.
- Gli Augur non si collegano: *ascoltano*. Per questo il Numinet costa Strain, e a lungo andare anche umanità.
- Il Net Dive come mini-gioco a parte è fuori dal perimetro della v0.1 (vedi sezione 15).

## 3. Glossario e voce

Tutto il testo di gioco è in inglese e usa un registro unico: latino come condimento, slang cyberpunk classico, e parole nuove coniate fondendo i due. Questa sezione è il riferimento ufficiale per ogni testo, nome di carta e riga di dialogo.

### Regole di voce

1. **Un latinismo per frase.** Nei dialoghi, mai più di un termine latino per riga; il resto è inglese di strada.
2. **Plurali inglesi.** Si usano plurali latini solo per *i termini nati al plurale: gentes, munera, numina, manes, imagines, tesserae, nexi, auctorati*. Tutto il resto prende la -s (clients, togas, janus).
3. **Le parole nuove sono crasi.** Si fonde una radice latina con un termine cyberpunk (Numinet, Spectacast, Limesrunner, Dataurum). Sono brevi, pronunciabili e usabili come verbo.
4. **Niente spiegazioni nei dialoghi.** Il giocatore capisce dal contesto; la prima volta che un termine appare si sblocca una voce nel Codex.
5. **Frasi brevi e asciutte.** Testo evento ≤ 25 parole, scelta ≤ 4 parole, riga di dialogo ≤ 14 parole.
6. **Crudo sì, esplicito no.** Il linguaggio può essere volgare; il sesso si allude e non si descrive.

### Termini di sistema

| Termine | Significato in gioco | Nota |
| --- | --- | --- |
| **Munus** (pl. *munera*) | Contratto = una run | Il dovere, e lo spettacolo gladiatorio |
| **Lustrum** | Ciclo di 4 munera | Il periodo quinquennale del censimento |
| **Cursus** | La campagna intera | Dal *cursus honorum*, la scala delle cariche |
| **Domus** | La base | Atrio, Tablinum, Lararium |
| **Kalends** | Giorno di scadenza del debito | Da *Kalendae*, da cui “calendario” |
| **Aes** | Il debito | “Owe the aes” |
| **Denars** (*dens*) | Moneta corrente | Una somma grossa è un **aureus** = 1.000 denars |
| **Tesserae** | I dadi dell’Interlude | Tessere da gioco romane |
| **Imagines** | Maschere degli antenati, albero di meta-progressione | Si sbloccano con Memoria |
| **Lares** | La voce di casa, IA domestica | Dispettosa, leale |
| **Manes** | I clienti morti, onorati nel Lararium | Gli spiriti dei defunti |
| **Engram** | Frammento di memoria lasciato da un morto | Si trasforma in carta |
| **Toll** | Timer di morte dopo la Flatline | Il pedaggio di Caronte |
| **Furor** | Cyberpsicosi | Il furore in battaglia |
| **Strain** | Costo immediato in stress di una carta |  |
| **Prototype** | Carta presa in run, temporanea | Va stabilizzata in Fabrica per tenerla |
| Latibulum | Rifugio a fine atto di un munus | Dal latino per nascondiglio; qui si riposa o si estrae |
| Votive | Reliquia di run con effetto passivo | L’offerta votiva agli dèi |
| Components | Materiali per stabilizzare e potenziare carte | Si raccolgono nei munera |
| Memoria | Valuta permanente della meta-progressione | La memoria della casata; compra le Imagines |
| Comitia | Scelta irreversibile a fine Lustrum | Le assemblee del popolo romano |

### Società e strada

| Termine | Significato | Nota |
| --- | --- | --- |
| **Gens** | Casata-corporazione (pl. *gentes*; in parlato “two gens”) | “The Gens owns your lungs” |
| **Gensie** | Dipendente di una gens | Spregiativo |
| **Toga** | Patrizio, politico, “completo” | Slang: “togas in the room” |
| **Pleb** / **Sub** | Persona di strada / abitante della Subura |  |
| **Publican** | Fixer: intermediario di contratti | Dai publicani che appaltavano per lo Stato |
| **Client** | Membro della crew | Dal rapporto patrono-cliente |
| **Nexi** | Persone vincolate per debito | Reclutamento a basso costo |
| **Auctorati** | Professionisti liberi a pagamento | Possono andarsene |
| **Vet** | Disertore della legione | Esperto e ricercato |
| **Limesrunner** (*limes*) | Edgerunner | *Limes* = il confine dell’Impero; “going limes” |
| **Vigs** | I Vigiles, la polizia |  |
| **Pretz** | I pretoriani |  |
| **Spectacast** | Diretta degli scontri in arena | Spectaculum + broadcast |
| **Clamor** | Attenzione e favore del pubblico | Moneta sociale di Flavia |
| **Cloaca** | La rete clandestina | Dalla Cloaca Maxima |
| **Forum** | La rete pubblica e il mercato |  |

### Tecnologia e corpo

| Termine | Significato | Nota |
| --- | --- | --- |
| **Ferro** | Cromo economico, militare | Più potenza, più Furor |
| **Aurum** | Cromo dorato di status | Costa mantenimento, dà Dignitas |
| **Pegged** | Impianto a pegno del creditore | Da *pignus*; si può riprendere |
| **Ferrer** | Installatore clandestino di impianti | La versione sporca del Medicus |
| **Ironsick** | Dipendenza o astinenza da cromo |  |
| **Fibula** | Porta neurale sulla nuca | Dalla spilla romana |
| **Numinet** | La rete mistica | Numen + net |
| **Numen** (pl. *numina*) | Programma, una divinità minore invocata | Janus, Mercurius, Somnus... |
| **Janus** | ICE, difesa a due facce | “Run into a janus” |
| **Augur** | Netrunner | Ascolta, non “si collega” |
| **Dataurum** | Dati di grande valore | Data + aurum |
| **Vigilnet** | Rete di sorveglianza della città | Vigiles + net |

### Sostanze di strada

| Nome | Effetto | Note |
| --- | --- | --- |
| **Mulse** | Oppioide, calma | Vino al miele, versione chimica |
| **Bacch** | Stimolante da festa | Dai Baccanali |
| **Garum** | Stimolante economico | Puzza di pesce; chi lo usa si riconosce |
| **Silphium** | Nootropico di lusso | Pianta leggendaria, ora è un brevetto |

### Imprecazioni

“Dis take it”, “By the Lares”, “Janus’ teeth”, “Gods of the wire”.

### Esempi di voce

- **Lares:** “Your grandfather lost the villa. Your father lost the name. Try losing less.”
- **Publican:** “Your seal opens doors, Domina. Mine opens wallets. Let’s trade.”
- **Gladiator:** “Ferro’s cheap. Sleep is cheaper. I took the ferro.”
- **Augur:** “Somnus doesn’t kill. He just makes them late.”

## 4. Struttura: Cursus, Lustrum, Munus

La campagna è una scalata di tre Lustra da quattro munera ciascuno, con una pausa nella Domus tra un munus e il successivo; dura circa 8–10 ore e si prolunga all’infinito in modalità Endless.

### Il ciclo base

1. **Interlude (Domus).** Si tirano le tesserae, si assegnano ai luoghi, si pescano 1–2 carte evento e si avanzano gli orologi del mondo.
2. **Tablinum.** Il Publican offre tre munera; se ne sceglie uno, con ricompense e clausole diverse.
3. **Preparazione.** Si scelgono i tre clienti, il loadout di ciascuno, gli impianti e lo zaino.
4. **Munus.** Tre atti su mappa a nodi: Approach, Infiltration, Extraction (sezione 7).
5. **Debrief.** Si assegnano XP, si registrano Cicatrici e morti, si raccolgono Engrammi e bottino.
6. **Kalends.** Si pagano gli interessi ai creditori; chi salta una scadenza subisce conseguenze.
7. Si torna all’Interlude.

Prima del Lustrum I c’è il **Munus Zero**, un contratto breve e guidato dalla Lares che insegna il gioco senza finestre di tutorial (sezione 15).

### I tre Lustra

| Lustrum | Carica | Titolo | Distretti | Forze in primo piano | Boss finale |
| --- | --- | --- | --- | --- | --- |
| I | **Quaestor** | Counting the Bones | Subura, Ostia | Flavia, Collegia | **Brutus Kael**, padrone del Ludus |
| II | **Praetor** | Law and Knives | Campo Marzio, Colli | Cornelia, Legio, Curia | **Prefetto Lucan**, comandante della Coorte Urbana |
| III | **Consul** | Gods and Ash | Tevere, Catacombe, Colli | Claudia, Augurum, Culti | Dipende dal percorso: Senatore, Imperatore o Numen |

La carica di Aedile è riservata a un’espansione.

### I Comitia: le scelte dirimenti

Alla fine di ogni Lustrum c’è una scena a scelta irreversibile, i **Comitia**, che fissa alleanze e chiude strade (dettagli nella sezione 10).

- **Comitia I:** *Who buys your debt?* Si sceglie un patrono tra Flavia, Cornelia, Claudia o i Collegia.
- **Comitia II:** *How do you take the Praetorship?* Con la Legge (Curia), con la Forza (Legio), con la Fede (Augurum) o con la Folla (Collegia).
- **Comitia III:** la scelta finale che determina il finale.

### Endless: Ad Infinitum

Si sblocca dopo il primo finale. Ogni munus vale un **Annus**, e il punteggio è il numero di anni in cui la casata sopravvive.

| Regola | Effetto |
| --- | --- |
| Scalata | Nemici +6% PS e danni per Annus; interessi +0,25% per Annus |
| Editti | Ogni Annus si sceglie un Editto di sfida tra tre (stile Balatro): ricompensa alta, vincolo duro |
| Persistenza | Roster, collezione, Imagines e Domus della campagna restano |
| Fine | Si perde per Damnatio Memoriae: mancato pagamento due volte di fila (C76) o Invidia a 100 senza protezione |
| Record | Anni sopravvissuti, Denars massimi, clienti persi; classifica locale |

### Difficoltà

Un solo livello di base, volutamente spietato. Dopo il primo finale si sbloccano le **Clausulae**, condizioni facoltative di contratto che aumentano rischio e premio.

## 5. Regole di combattimento

Il combattimento è a timeline: tre clienti con mini-mazzi propri affrontano da uno a quattro nemici, e l’unica risorsa è il **Tempo**, che compra le carte e decide anche quando si agisce di nuovo. Le cifre qui sotto sono valori di partenza, da tarare con le simulazioni (sezione 13).

### 5.1 Timeline e turni

- Il tempo è una scala di **tick** interi. Ogni unità ha un valore `nextAt` e agisce quando è il più basso.
- A parità di tick agiscono prima gli alleati (per slot), poi i nemici.
- La barra in alto mostra le prossime 10 azioni di alleati, nemici e Toll in un’unica linea.
- I nemici mostrano l’**intento** già scelto, con il tick in cui verrà eseguito.

### 5.2 Il Tempo

| Regola | Valore |
| --- | --- |
| Budget per turno | 6 Tempo (modificabile da classe, impianti e tratti) |
| Mano | Si pescano 4 carte all’inizio del turno dal proprio mazzo; la mano non usata si scarta |
| Costo delle carte | Da 0 a 4 Tempo |
| **Prossimo turno** | `nextAt = tick attuale + 3 + Tempo speso` |
| Tempo non speso | Si perde, ma riporta prima in gioco |

Chi spende poco torna presto, chi spende molto aspetta. L’efficienza cresce con il Tempo speso ma con rendimenti decrescenti: 1 Tempo rende 0,25 Tempo per tick, 3 rende 0,50 e 6 rende 0,67. Giocare leggero costa efficienza e compra reattività.

### 5.3 Le carte

| Tipo | Funzione |
| --- | --- |
| **Attack** | Danno ai nemici |
| **Skill** | Difesa, cura, controllo, pesca |
| **Program** | Numen installato per N tick; occupa uno slot Numen (l’Augur ne ha 2) |
| **Implant** | Carte generate da un impianto montato; scompaiono se si smonta |
| **Reaction** | Si gioca fuori turno al verificarsi di un trigger; il costo riduce il budget del turno successivo (minimo 2) |
| **Glitch** | Carta spazzatura inserita da Overheat e Furor; si elimina a fine combattimento |

Valore di riferimento: **1 Tempo ≈ 5 danni, 5 Block o 4 PS curati**. Le carte forti sfruttano combinazioni, non cifre più alte.

#### Parole chiave

| Parola chiave | Effetto |
| --- | --- |
| **Delay N** | Il bersaglio nemico agisce N tick più tardi. Rendimento decrescente: entro 8 tick dal precedente Delay vale la metà (arrotondata per difetto) |
| **Accelerate N** | L’alleato bersaglio agisce N tick prima, ma non prima del tick successivo |
| **Interrupt** | Annulla l’intento *heavy* del bersaglio; il nemico sceglie il successivo e lo esegue dopo il suo ritardo normale |
| **Sync (tag)** | Bonus se un alleato ha giocato una carta con quel tag nei 6 tick precedenti |
| **Strain N** | Il giocatore guadagna N Stress al momento di giocare la carta |
| **Overheat** | Dopo l’uso, una Glitch finisce nella pila degli scarti |
| **Retain** | Resta in mano a fine turno |
| **Exhaust** | Esce dal mazzo fino a fine combattimento |
| **Duration N** | Un Program resta attivo per N tick |
| **AoE** | Colpisce tutti i nemici |

### 5.4 Stati

| Stato | Effetto |
| --- | --- |
| **Block** | Assorbe danno; svanisce all’inizio del prossimo turno dell’unità |
| **Marked N** | Il bersaglio subisce +4 danni dai prossimi N colpi |
| **Bleed N** | All’inizio del turno del possessore perde N PS, poi N diminuisce di 1 |
| **Corrupt N** | Come Bleed ma ignora il Block |
| **Overclocked** | La prossima carta costa 1 Tempo in meno (minimo 0) |
| **Taunt** | I nemici devono bersagliare questa unità finché dura |
| **Weak N** | Infligge il 25% di danni in meno per N tick |
| **Exposed N** | Subisce il 25% di danni in più per N tick |

### 5.5 Nemici e intenti

- Ogni nemico ha un **pattern**: una sequenza o una tabella condizionale di intenti.
- Un intento ha tipo (attacco, difesa, debuff, evocazione, speciale), valore, colpi, **delay** (tick prima del successivo) e un flag `heavy`.
- Nessun intento è nascosto, ma alcuni sono *condizionali* e il giocatore ne vede la condizione.
- Il giocatore può rispondere con Delay, Interrupt, Block, Taunt o uccidendo prima.

### 5.6 Stress, Resolve e Furor

Ogni unità ha **Stress** da 0 a 100, che resta tra un combattimento e l’altro dello stesso munus.

- **Fonti:** colpi critici subiti (+8), un alleato in Flatline (+20), azioni *terror* dei nemici, Strain delle carte.
- **Soglia di Resolve** = `60 − 3 × CaricoCromo + 2 × Livello` (minimo 20). Superata la soglia, e a ogni +20 oltre, scatta un **Resolve Check**.
- **Resolve Check:** tira d6 + stat Resolve. ≤3 → **Affliction**; 4–5 → Steady (−10 Stress); 6+ → **Virtue**.
- **Furor** a 100 Stress: per 3 turni l’unità è controllata dall’IA (gioca la carta più forte, +50% danni, 20% di colpire un alleato). Poi lo Stress scende a 60 e si tira una Cicatrice.

| Affliction (fino a fine munus o cura) | Effetto |
| --- | --- |
| **Paranoid** | Un terzo delle carte che bersagliano alleati falliscono |
| **Reckless** | Le carte costano 1 Tempo in meno, ma ogni attacco danneggia l’unità di 2 |
| **Fatalist** | Non può giocare carte che danno Block |
| **Rattled** | Pesca 3 carte invece di 4 |
| **Bloodthirsty** | Deve bersagliare il nemico con meno PS |
| **Abusive** | Quando gioca una carta, un alleato casuale guadagna 5 Stress |

| Virtue (fino a fine combattimento) | Effetto |
| --- | --- |
| **Surge** | La prossima carta costa 0 |
| **Focused** | +2 danni a ogni colpo |
| **Stoic** | Immune allo Stress |
| **Inspiring** | Gli alleati perdono 10 Stress |
| **Lucid** | Pesca 1 carta in più per turno |
| **Iron** | Guadagna 8 Block a inizio turno |

### 5.7 Flatline e Toll

1. A 0 PS l’unità va in **Flatline**: esce dalla timeline, non è bersagliabile e lascia un segnalino **Toll** a `tick attuale + 8` (+2 se un Medicus è vivo).
2. Se un alleato gioca **Stabilize** o un iniettore prima che il Toll arrivi in testa, l’unità torna con il 20% dei PS, +15 Stress e un tiro sulla tabella delle Cicatrici.
3. Se il Toll arriva in testa, l’unità **muore per sempre** e diventa un Manes.
4. Alcune azioni nemiche (*Execute the Fallen*) anticipano il Toll di 3 tick.
5. Se tutte e tre le unità sono in Flatline, il munus fallisce subito (sezione 6).

### 5.8 Esempio di apertura

Party: Augur (A, slot 1), Gladiator (G, slot 2), Medicus (M, slot 3). Nemici: Cutter (E1, 30 PS, *Slash 6* al tick 2) ed Enforcer (E2, 44 PS, *Riot Baton 12*, heavy, al tick 5). Timeline: A0, G1, E1 al 2, M3, E2 al 5.

| Tick | Unità | Azione | Risultato |
| --- | --- | --- | --- |
| 0 | A | *Ping* su E2 (1), *Somnus* su E2 (2), *Mercurius* su M (1) | E2: 3 danni e Marked 2; il Baton viene annullato e il suo nuovo intento *Shock Net* (delay 4) slitta a 7. M passa dal 3 al 1. A spende 4 e torna al tick 7 |
| 1 | G | *Execute* su E2 (2), *Gladius Thrust* (1) | Execute: 9 + 4 (Marked) + 4 (Sync Net) = 17; Thrust: 5 + 4 = 9. E2 scende da 41 a 15. G spende 3 e torna al 7 |
| 1 | M | *Scalpel* su E1 (1) | 4 danni e Bleed 3. M spende 1 e torna al 5 |
| 2 | E1 | *Slash 6* su G | G scende da 48 a 42 PS |

La linea ora è: M5, A7, G7, E2 al 7, con gli alleati che agiscono prima di E2.

### 5.9 Obiettivi di bilanciamento

| Combattimento | Durata | Perdita di PS del party |
| --- | --- | --- |
| Normale | 14–20 tick, 3–6 minuti | 25–35% |
| Élite | 24–30 tick | 45–60% |
| Boss | 50–70 tick | 70% e almeno una Flatline probabile |

Il rapporto di riferimento è 1 Tempo ≈ 5 punti di effetto. L’efficacia deve venire da sinergie tra classi (Marked + Sync + Delay), non dal danno base.

### 5.10 Feedback

I colpi hanno effetti visivi forti, screen shake proporzionale al danno e **glitch tipografico** sulle cifre e sui nomi quando si subisce Stress, si entra in Furor o si perde un cliente. Il resto dell’interfaccia resta pulito e leggibile (sezione 14).

## 6. Party, classi, cromo, ferite e morte

Il party in campo è di tre clienti, scelti tra un roster di massimo cinque; ogni cliente ha classe, livello (1–6), cinque statistiche, tratti, mini-mazzo, impianti e Cicatrici, e può morire per sempre.

### 6.1 Statistiche

| Stat | Uso |
| --- | --- |
| **Brawn** | Prove di forza nell’Interlude e nei Curio |
| **Craft** | Tecnica e hacking: installazioni, Fabrica, Curio digitali |
| **Voice** | Persuasione, reclutamento, trattative |
| **Streets** | Contatti, furtività, mercato nero |
| **Resolve** | Resolve Check in combattimento |

Valori da 0 a 5. In combattimento le statistiche **non** modificano le carte, che restano numeri fissi: contano solo nei dadi e nei Resolve Check. In combattimento pesano PS, mazzo, impianti e tratti.

### 6.2 Classi

| Classe | Ruolo | PS base | Brawn / Craft / Voice / Streets / Resolve | Passiva | Specializzazioni |
| --- | --- | --- | --- | --- | --- |
| **Gladiator** (Solo) | Prima linea, danno e difesa | 48 | 3 / 0 / 1 / 1 / 1 | **Iron Discipline:** gli impianti Ferro pesano 1 Load in meno | **Secutor** (Block, Taunt) · **Retiarius** (reti, Delay, mobilità) |
| **Augur** (Netrunner) | Controllo, Programs | 34 | 0 / 3 / 1 / 1 / 0 | **Numen Slots:** 2 slot Program; ogni installazione dà Strain | **Haruspex** (Corrupt, lettura nemici) · **Pontifex** (protezioni, supporto) |
| **Medicus** (Medtech) | Cura, controllo dello stress | 38 | 1 / 2 / 1 / 0 / 2 | **Triage Eye:** il Toll di tutto il party dura 2 tick in più | **Chirurgus** (cure esplosive, Bleed) · **Venenarius** (tossine, potenziamenti) |

Le altre tre classi arrivano dopo lo slice, ciascuna con propria identità sulla timeline:

| Classe | Ruolo | Idea di gioco |
| --- | --- | --- |
| **Faber** (Tech) | Utility | Droni e torrette come unità sulla timeline, Overclock e Accelerate agli alleati |
| **Mimus** (Rockerboy) | Folla e morale | Genera Clamor, ripulisce lo Stress del party, attira l’attenzione con Taunt |
| **Speculator** (Nomad/spia) | Esplorazione | Delay e Marked a basso costo, bonus di bottino, estrazioni di emergenza |

### 6.3 Livelli

| Livello | XP cumulativi | Ricompensa |
| --- | --- | --- |
| 1 | 0 | Base |
| 2 | 100 | +6 PS, primo talento |
| 3 | 260 | +6 PS, quinto slot di loadout |
| 4 | 480 | Secondo talento |
| 5 | 760 | +6 PS, sesto slot di loadout |
| 6 | 1.100 | Talento capstone di specializzazione |

Si guadagnano circa 100–140 XP a munus. Solo il party in campo guadagna XP.

### 6.4 Composizione del mazzo

| Parte | Carte | Origine |
| --- | --- | --- |
| **Core** | 4 | Fisse per classe; si potenziano ma non si cambiano |
| **Loadout** | 4 al livello 1, fino a 6 | Scelte in Domus dalla collezione sbloccata (max 2 copie) |
| **Implant** | 0–4 | Generate dagli impianti montati |
| **Prototype** | 0–6 | Prese durante il munus; temporanee finché non si stabilizzano |

Il mazzo parte a 10–14 carte e ha un tetto di 20. Aggiungere carte dilata il ciclo di pesca, quindi **assottigliare** è una strategia valida.

> **Nota di design (Francesco, 2026-12-20), sostituisce la riga sopra per la dotazione iniziale:** ogni personaggio parte con **8 carte, 2 copie di ogni Core**. A inizio run alcune Core si possono sostituire con carte avanzate sbloccate stabilmente; durante la run si ottengono carte temporanee che spariscono a fine run; a ogni carta ottenuta si sceglie se aggiungerla o metterla al posto di un'altra. Dettagli in `docs/DECISIONS.md` sezione E. Quarta Core del Gladiator: **Shield Bash** (1 Tempo, 4 danni, Weak). Ogni Program installato dà Strain oltre a quello stampato. Fazione **Vigiles** aggiunta.

### 6.5 Cromo

Ogni cliente ha sei slot corporei: **Eyes, Arms, Nerves (Fibula), Skin, Legs, Organs**. Un impianto occupa uno slot e ha un **Load** da 1 a 5. Il Carico Cromo è la somma dei Load e abbassa la soglia di Resolve (5.6).

| Tipo | Caratteristiche |
| --- | --- |
| **Ferro** | Potente ed economico; spesso **pegged** (a pegno del creditore, che può riprenderlo); Load alto |
| **Aurum** | Dorato e vistoso; dà Dignitas ma costa 40 denars di mantenimento a Kalends; Load medio |

| Impianto | Slot | Tipo | Load | Effetto |
| --- | --- | --- | --- | --- |
| **Mantis Blades** | Arms | Ferro | 3 | +2 carte Implant (*Mantis Burst*, *Cut Down*); le carte Blade fanno +1 danno |
| **Argus Optics** | Eyes | Aurum | 2 | Si vedono 2 intenti in più per ogni nemico; +3 Dignitas |
| **Pythia Fibula Mk IV** | Nerves | Ferro | 3 | +1 slot Program (solo Augur) e Strain dei Program ×1,5 |
| **Subdermal Lorica** | Skin | Ferro | 2 | +10 PS massimi; inizia ogni combattimento con 4 Block |
| **Mercurial Calves** | Legs | Aurum | 2 | Accelerate 1 su sé a inizio combattimento; +2 Dignitas |
| **Garum Filter** | Organs | Ferro | 1 | Lo Stress da consumabili e droghe è dimezzato |

L’installazione richiede un **Ferrer** (clandestino, economico, rischioso) o un **Medicus** (autorizzato, costoso): tiro Craft; il fallimento dà una Cicatrice. La rimozione costa e richiede lo stesso tiro.

### 6.6 Cicatrici

Una Cicatrice è una menomazione **permanente**. Si ottiene sopravvivendo a una Flatline, dopo un episodio di Furor, da certi attacchi di nemici e per installazioni fallite.

| Cicatrice | Effetto |
| --- | --- |
| **Crushed Arm** | −1 Brawn; gli impianti Arms pesano +1 Load |
| **Burned Fibula** | −1 Craft; le carte Net danno +1 Strain |
| **Shattered Knee** | Le carte Accelerate valgono 1 in meno |
| **Blind Eye** | Si vede un intento in meno |
| **Tremor** | Una volta per combattimento si pesca 3 carte invece di 4 |
| **Night Terrors** | Si inizia ogni munus con +10 Stress |
| **Cold Lungs** | −6 PS massimi |
| **Hollow Look** | −1 Voice |

- **Cura:** il Valetudinarium rimuove una Cicatrice per 600 denars e una tessera Craft.
- **Protesi:** si può *sostituire* una Cicatrice con un impianto che ne annulla l’effetto, aggiungendo Load e quindi psicosi.
- **Limite:** alla quarta Cicatrice il cliente si **spezza** e lascia la crew (diventa un volto nella Subura, con scena dedicata).

### 6.7 Morte e lascito

La morte è permanente e dev’essere sempre pagata con qualcosa che resta.

- **Manes:** il cliente entra nel Lararium, con ritratto, ultime parole e un dialogo della Lares.
- **Engram:** una carta unica (classe + la sua carta più giocata + un tratto) entra nella collezione. È più forte del normale ma ha un difetto (*Echo*: può comparire una Glitch).
- **Memoria:** il munus rende Memoria extra in proporzione al livello del caduto.
- **Lutto:** Fides −8 per tutti i clienti presenti.
- **Opzione, versione 1.0:** il **Pignus Vitae**, una polizza venduta dalla Gens Claudia, riporta il cliente come clone di livello 1 con il Core intatto, ma aumenta il debito di 1.000 denars.

### 6.8 Party sterminato

Se tutte e tre le unità sono in Flatline o morte, il munus fallisce all’istante.

| Conseguenza | Effetto |
| --- | --- |
| Bottino e zaino | Persi |
| Denars | −15% |
| Fides | −20 |
| Mens | −15 |
| Invidia | +10 |
| Kalends | Resta dovuta, nessuno sconto |
| Cadaveri | I clienti di quel party sono morti definitivamente |
| **Si conserva** | Collezione, Imagines, Memoria, upgrade della Domus, relazioni e flag di trama |

Se nel roster restano clienti in panchina (massimo due) subentrano loro. Se il roster è vuoto, il Publican offre uno **Starter Trio**: tre Nexi di livello 1 con classi sbloccate, **a credito**, che aggiunge 1.500 denars al debito di un creditore. Così si riparte sempre, ma la caduta ha un prezzo.

### 6.9 Reclutamento

| Tipo | Costo | Fides base | Caratteristiche |
| --- | --- | --- | --- |
| **Nexi** | 300–600 denars | 40 | Pool di tratti sbilanciato verso i negativi; eventi di risentimento |
| **Auctorati** | 900–1.500 denars + 60 a Kalends | 60 | Se la Fides scende sotto 30 se ne vanno |
| **Vets** | 700 denars + favore di Cornelia | 55 | Livello 2–3, un impianto Ferro pegged; Invidia +4 |

Ogni recluta ha classe, 1–2 tratti (uno positivo, uno negativo), una riga di storia e un livello iniziale.

| Tratto | Effetto |
| --- | --- |
| **Gambler** | +1 Streets; a ogni Kalends perde 50 denars |
| **Devout** | −10 Stress al Lararium; rifiuta contratti dei Culti |
| **Ironsick** | +1 slot impianto virtuale; il rischio di Furor cresce con il Carico |
| **Ostia Veteran** | +1 Resolve |
| **Debtor** | Il suo debito ricade su di voi (+20 denars di interessi); Fides +10 |
| **Cold** | Subisce il 10% di Stress in meno; −1 Voice |
| **Showman** | Genera più Clamor nei Spectacast |
| **Snitch** | 10% a munus di far trapelare informazioni: Invidia +3 |

## 7. Il Munus: mappa, nodi, bottino, allerta

Un munus è una mappa a nodi in tre atti da cinque nodi ciascuno, più un Target finale; dura 30–40 minuti e si può abbandonare solo ai rifugi tra un atto e l’altro.

### 7.1 Struttura della mappa

| Atto | Nome | Nodi | Tono |
| --- | --- | --- | --- |
| 1 | **Approach** | 5 | Ingresso nel distretto, resistenza leggera |
| 2 | **Infiltration** | 5 | Cuore dell’area, élite e Curio più frequenti |
| 3 | **Extraction** | 5 + Target | Il bersaglio del contratto e la fuga |

Ogni colonna offre 2–3 percorsi. La fine di ogni atto è un **Latibulum** (rifugio) obbligatorio. Il **Target** è un combattimento élite nei munera 1–3 del Lustrum e il boss nel munus 4.

### 7.2 Tipi di nodo

| Nodo | Frequenza | Funzione |
| --- | --- | --- |
| **Combat** | 45% | 1–4 nemici; ricompensa: un Prototype su tre, XP, bottino |
| **Elite** | 10% | Nemico forte; 2 Prototype, 1 Votive (reliquia di run) |
| **Event** | 15% | Carta Reigns: scelta sì/no con effetti su indicatori e party |
| **Curio** | 10% | Terminale, cassa o stanza con rischio e premio, risolto con una tessera |
| **Black Market** | 8% | Acquisto di Prototype, consumabili, impianti, Componenti |
| **Ferrer/Medicus** | 7% | Montare o rimuovere impianti, curare Stress e PS |
| **Latibulum** | Fisso a fine atto + 5% casuale | Riposo, potenziamento, estrazione |

### 7.3 Latibulum

In ogni rifugio si sceglie **una** azione:

- **Rest:** recupero del 40% dei PS di tutti.
- **Calm:** −25 Stress per ogni cliente e Alert −20.
- **Refine:** si potenzia una carta del party (Prototype o Core).
- **Extract:** si esce dal munus con tutto il bottino.

### 7.4 Vigiles Alert

L’allerta va da 0 a 100 e rappresenta la risposta della città.

| Evento | Variazione |
| --- | --- |
| Ogni combattimento | +3 |
| Combattimento rumoroso (esplosivi, Furor, fuga) | +5 |
| Fallimento di un Curio | +10 |
| Latibulum: Calm | −20 |

| Soglia | Effetto |
| --- | --- |
| 30 | Compare un nemico di rinforzo nei combattimenti normali |
| 60 | I Vigs pattugliano: élite più frequenti, ricompensa +20% |
| 90 | Le coorti scendono in forze; Prototype di rarità maggiore |
| 100 | **Lockdown:** si va dritti al Target e l’estrazione è bloccata |

Ogni 20 punti di allerta il bottino aumenta del 10%: il rischio paga.

### 7.5 Bottino e zaino

Lo zaino è condiviso e ha **12 slot**.

| Oggetto | Slot | Uso |
| --- | --- | --- |
| **Denars** | 0 | Pagare debiti e acquisti |
| **Components** | 1 ogni 10 | Stabilizzare Prototype in Fabrica |
| **Data shards** | 1 ciascuno | Si vendono o sbloccano trama; il Dataurum vale molto |
| **Impianti** | 1 | Cromo da montare in Domus |
| **Consumabili** | 1 ogni 3 | Stim, iniettori, kit; usabili in combattimento |
| **Votive** | 0 | Reliquie di run: passive finché dura il munus |

Lo zaino pieno obbliga a scegliere cosa lasciare.

### 7.6 Ricompense di combattimento

| Fonte | Ricompensa |
| --- | --- |
| Normale | Per ogni cliente vivo, 1 Prototype tra 3 della sua classe (C90), XP, bottino |
| Élite | 2 scelte di Prototype per cliente, 1 Votive, XP maggiori |
| Boss | 1 Prototype raro garantito nell'offerta di ogni cliente, 1 Votive, Memoria extra |

Rarità dei Prototype: Common 60%, Uncommon 32%, Rare 8%, spostata verso l’alto dall’allerta.

### 7.7 Curio con le tesserae

Ogni cliente ha **una tessera** per atto, ricaricata ai Latibula. Per un Curio si sceglie chi lo affronta e si tira d6 + stat. L’esito segue le stesse soglie della Domus: ≤3 complicazione, 4–5 successo con costo, 6+ successo pieno.

Esempio, **Sealed Aqueduct Terminal** (prova di Craft):

- **6+:** si scaricano un data shard e 120 denars senza costi.
- **4–5:** si prende lo shard ma suona un allarme (Alert +10).
- **≤3:** un janus morde, Corrupt 6 e +12 Stress al cliente.

### 7.8 Tipi di munus

| Tipo | Patrono tipico | Cosa cambia |
| --- | --- | --- |
| **Raid** | Cornelia | Più combattimenti, bottino fisico, armi |
| **Retrieval** | Curia, Collegia | Un oggetto da recuperare e riportare, con inseguimento finale |
| **Data Run** | Augurum | Nodi Curio digitali, programmi come ricompensa |
| **Spectacle** | Flavia | I combattimenti sono *match* con Clamor: giocare in modo spettacolare dopo il Delay e lo Sync paga denars |
| **Culling** | Claudia | Bersagli viventi da eliminare; ricompensa in impianti |

### 7.9 Estrazione e fallimento

- **Estrazione ai Latibula:** si tiene tutto, ma il Target non è completato. Ricompensa del contratto al 40%, Dignitas −6 e Invidia del patrono +4. Il munus conta comunque come uno dei quattro del Lustrum.
- **Party sterminato:** vedi sezione 6.8.

### 7.10 Eventi in run

I nodi Event usano lo stesso formato delle carte della Domus (sezione 9), ma i loro effetti toccano PS, Stress, Alert e zaino insieme agli indicatori di casata.

## 8. La Domus: tesserae, luoghi, Imagines

Fra un munus e l’altro la Domus offre un **Interlude**: si tirano le tesserae, si assegnano ai luoghi, si risolvono le prove, si ascoltano i dialoghi e si avanzano gli orologi del mondo. È la parte Citizen Sleeper e Hades del gioco.

### 8.1 Le tesserae

| Voce | Regola |
| --- | --- |
| Quante | 1 per cliente in roster (max 5) + 1 tessera Domus (Lares) + bonus di upgrade (max +2); massimo 8 |
| **Healthy** | d6 normale |
| **Cracked** | Cliente con Cicatrice recente o convalescente: il valore massimo è 4 |
| **Unstable** | Cliente oltre la soglia di Resolve a fine munus: −1 al risultato |
| **Burned** | Cliente uscito da un Furor: tessera inutilizzabile in questo Interlude |
| **Fortuna** | 1 gettone per Interlude: rilancia una tessera o dà ±1; altri si ottengono con offerte al Lararium |
| **Bruciare** | Si spendono 50 denars o 5 Mens per ±1 |

### 8.2 Risoluzione

Si assegna una tessera a un’azione e si calcola **d6 + stat del cliente + modificatori**.

| Totale | Esito | Effetto |
| --- | --- | --- |
| ≤3 | **Complicazione** | L’azione fallisce e ha un costo: Stress, Invidia, denars o un orologio che avanza |
| 4–5 | **Successo con costo** | Ottieni il risultato, ma paghi qualcosa |
| 6–8 | **Successo** | Risultato pieno |
| 9+ | **Eccezionale** | Risultato pieno più un bonus |

Un cliente con stat 0 ottiene un successo pieno solo con un 6; con stat 2, una volta su due. La specializzazione conta.

### 8.3 I luoghi

Nella vertical slice bastano cinque luoghi (segnati con ★).

| Luogo | Azioni principali | Stat |
| --- | --- | --- |
| **Tablinum** ★ | Leggere il registro dei debiti; **Negotiate terms**; scegliere un munus tra tre | Voice, Streets |
| **Atrium** ★ | **Hold audience** (dialoghi e scene personali); **Recruit** | Voice |
| **Lararium** ★ | **Offer to the Manes** (+Mens, +Fides); **Consult an Engram** (lore e carte) | Resolve, Craft |
| **Valetudinarium** ★ | **Treat a Scar** (600 denars); **Detox/Calm** (−30 Stress); **Install/Remove implant** | Craft, Resolve |
| **Fabrica** ★ | **Stabilize a Prototype**; **Upgrade a card** | Craft |
| **Subura** (taberna e lupanar) | **Blow off steam** (−20 Stress con 30% di dipendenza); **Sell for information** | Streets |
| **Forum** | **Browse** (mercato); **Read the Forumnet** (notizie e suggerimenti); **Sell Spectacast footage** | Streets, Voice |
| **Thermae** | **Court a Toga**: guadagna Dignitas dal lato dei Patres; sblocca favori della Curia | Voice |

Esiti tipici per tre azioni chiave:

| Azione | ≤3 | 4–5 | 6+ |
| --- | --- | --- | --- |
| **Negotiate terms** (Voice) | Il creditore si irrita: Invidia +4 | Una scadenza rinviata, ma interessi +1,5% | Interessi −0,5% per un Lustrum |
| **Stabilize a Prototype** (Craft) | Componenti persi, il Prototype resta per un altro tentativo | La carta si stabilizza con un Difetto (+1 Strain) | La carta entra in collezione pulita |
| **Recruit** (Voice) | La recluta ha un tratto negativo nascosto | Costo +30% | Prezzo base |

### 8.4 Orologi del mondo

Gli orologi sono barre a segmenti (4, 6 o 8). Ogni Interlude ne avanzano 1–2 da soli; le tesserae possono **riempire** quelli narrativi e **frenare** quelli minacciosi.

| Orologio | Segmenti | Avanza quando… | Se si completa |
| --- | --- | --- | --- |
| **Exactores Arrive** | 6 | Si salta una Kalends | Gli esattori sequestrano denars, impianti o un cliente |
| **Praetorian Purge** | 8 | Alleanza con la Legio o Invidia alta | Epurazione: la Curia e i Collegia perdono peso |
| **Collegia Uprising** | 6 | Dignitas sul lato Plebs | Sommossa nella Subura; il distretto si chiude |
| **Numinet Eclipse** | 8 | Si completano Data Run | Gli Augur perdono accesso; nuove regole di Net |
| **Your Father’s Ledger** | 6 | Tesserae al Tablinum e Atrium | Si svela l’origine del debito |

### 8.5 Personaggi della Domus

Nomi provvisori. Ognuno ha un arco di dialogo che avanza a ogni Interlude e commenta morti e scelte.

| Personaggio | Ruolo | Luogo | Arco |
| --- | --- | --- | --- |
| **Lares** ★ | Voce di casa | Ovunque | Ha vissuto quattro generazioni: sa che cosa ha firmato il nonno |
| **Marcus Vell** ★ | Publican | Tablinum | Sembra un alleato; il suo interesse cambia con le scelte |
| **Livia Torquata** ★ | Medicus | Valetudinarium | Ex-Claudia; sa dove finiscono gli impianti pegged |
| **Gallus** ★ | Faber anziano | Fabrica | Un veterano che sta perdendo la vista e la memoria |
| **Sextus** | Inviato dei Collegia | Subura | Ti offre la protezione che un giorno ti chiederà indietro |
| **Aurelia Nerva** | Toga della Curia | Thermae | Ambiziosa, offre l’immunità in cambio di voti |
| **Quintilla** | Augur anziana | Lararium | Dice di sentire i Manes nel Numinet |
| **Tribuno Rufus** | Emissario Cornelia | Atrium | Rappresenta il creditore militare |
| **Dr. Prisca** | Agente Claudia | Valetudinarium | Rappresenta il creditore biotech e vende il Pignus Vitae |
| **Fratello Dis** | Sacerdote dei culti | Catacombe (tardi) | Offre ciò che nessun altro può: i morti |

### 8.6 Imagines: la meta-progressione

Le **Imagines** sono le maschere di cera degli antenati nell’Atrium. Si sbloccano con **Memoria**, valuta permanente guadagnata da munera, scene di trama e Engrammi, e danno bonus che durano per tutte le run.

| Imago | Ramo | Costo | Effetto |
| --- | --- | --- | --- |
| **Gambler** | Gens | 3 | Il primo rilancio di ogni Interlude è gratis |
| **Quaestor** | Gens | 4 | Interessi −0,25% |
| **Spy** | Gens | 5 | In ogni atto si rivela il tipo di un nodo |
| **Legate** | Arma | 4 | Nel primo combattimento di ogni munus il budget di Tempo è +1 |
| **Gladiator** | Arma | 5 | La prima Flatline di ogni munus ha Toll +3 |
| **Physician** | Arma | 5 | Un *Stabilize* a munus costa 0 |
| **Vestal** | Mens | 3 | I clienti iniziano i munera con −10 Stress |
| **Poet** | Mens | 5 | Le offerte al Lararium rendono il 50% in più |

**Le maschere delle casate passate (C100).** Queste si aprono solo quando altre casate sono venute prima, qualunque sia stata la loro fine. *Build completa* = l'àncora ◆ più almeno 3 carte della stessa build nel mazzo.

| Imago | Ramo | Costo | Casate passate | Effetto |
| --- | --- | --- | --- | --- |
| **Aedile** | Gens | 5 | 1 | I contratti pagano il 10% in più |
| **Choragus** | Mens | 6 | 1 | Build completa: +5 danni agli attacchi su Combo, Sync o Cue |
| **Centurion** | Arma | 6 | 1 | I clienti partono con +6 PS massimi |
| **Tribune** | Arma | 8 | 2 | 5 Block all'inizio di ogni combattimento |
| **Primipilus** | Arma | 8 | 2 | Build completa: +3 danni a ogni colpo delle carte |
| **Matron** | Mens | 8 | 3 | Dopo ogni combattimento i clienti recuperano l'8% dei PS |
| **Censor** | Gens | 7 | 3 | +25% XP |
| **Pontifex** | Mens | 10 | 4 | Build completa: Combo, Sync o Cue danno anche 5 Block |

### 8.7 Loadout e archetipi

Ogni classe ha archetipi predefiniti che fanno da punto di partenza (come le armi di Hades); si possono modificare liberamente. Due esempi per Gladiator:

| Archetipo | Idea | Carte caratteristiche |
| --- | --- | --- |
| **Secutor Line** | Block, Taunt, risposta | *Scutum Up*, *Arena Roar*, *Execute* |
| **Retiarius Line** | Reti, Delay, mobilità | *Retiarius Net*, *T*humbs Down, Blood for the Crow*d* |

Gli archetipi si sbloccano con Memoria e con le scene di trama dei personaggi.

## 9. Gestione: indicatori, debito, carte evento

Cinque indicatori e un registro del debito tengono la casata in equilibrio; come in Reigns, anche l’eccesso è pericoloso, e le carte evento a scelta binaria spostano tutto di pochi punti alla volta.

### 9.1 Gli indicatori

| Indicatore | Scala | Parte bassa | Parte alta |
| --- | --- | --- | --- |
| **Denars** | Contatore | A 0 non si pagano le Kalends: spirale del debito | Oltre 5.000 la ricchezza attira Invidia: +2 a ogni Kalends |
| **Fides** (lealtà dei clienti) | 0–100 | Sotto 20 un cliente può vendere informazioni o andarsene | Sopra 85 **Devotio**: la prima Flatline di ogni munus si stabilizza gratis, ma i Pretz osservano (Invidia +3 per Interlude) |
| **Mens** (psiche della casa) | 0–100 | Sotto 20 **Unrest**: più episodi di Furor, una tessera casuale diventa Unstable; a 0, **Breakdown** | Sopra 85 **Ataraxia**: la casa è anestetizzata, −1 a tutte le prove di Voice |
| **Dignitas** | −100 (Plebs) … +100 (Patres) | Sotto −60 **Tribune of the People**: favori dei Collegia, la Curia ti ostacola | Sopra +60 **Patrician Standing**: favori della Curia, i Collegia ti chiudono le porte |
| **Invidia** | 0–100 | n/a | 40: i Publican avversari alzano i prezzi del 10%; 70: sabotaggi (un Curio trappolato, un impianto richiamato); 100: **Vendetta**, attentato all’erede |

**Valori iniziali:** Denars 800, Fides 50, Mens 60, Dignitas +20, Invidia 20. L’erede ha il titolo ma non il denaro.

Agli estremi della Dignitas si chiudono contratti del lato opposto e si aprono strade ai finali (sezione 10).

### 9.2 Il registro del debito

Il debito iniziale è di **30.000 denars**, diviso in tre parti.

| Creditore | Capitale | Interessi a Kalends | Garanzia |
| --- | --- | --- | --- |
| **Gens Flavia** | 12.000 | 3% (360) | Il tuo volto: i diritti d’immagine nei Spectacast |
| **Gens Claudia** | 10.000 | 3% (300) | Tutti gli impianti Ferro (*pegged*) |
| **Gens Cornelia** | 8.000 | 3% (240) | Il titolo di proprietà della Domus |

Regole di pagamento:

- **Minimo:** il pagamento minimo copre gli interessi della Kalends; di più riduce il capitale.
- **Salto:** gli interessi non pagati si sommano al capitale e fanno avanzare di un segmento *Exactores Arrive*.
- **Due scadenze mancate di fila (C76):** sequestro della Domus e finale **Damnatio Memoriae**.
- **Entrate:** un munus rende circa 1.000–1.800 denars di contratto più il bottino, mentre gli interessi totali sono 900 a Kalends (C76). Il debito si porta e non si estingue: vedere i finali.
- **Comitia I:** il patrono che compra il tuo debito riduce gli interessi all’1,5% ma ti lega a lui politicamente.

### 9.3 Carte evento

Le carte evento sono scelte binarie in stile Reigns, usate nella Domus e nei nodi Event dei munera.

| Campo | Regola |
| --- | --- |
| Parlante | Un personaggio con ritratto |
| Testo | ≤ 25 parole |
| Scelte | Due, ≤ 4 parole ciascuna |
| Effetti | Mostrati come frecce con punti (direzione e ordine di grandezza), non in numeri |
| Condizioni | Indicatori, flag di trama, Lustrum, alleanze, tratti dei clienti |
| Mazzo | Pesato, filtrato dalle condizioni; ogni evento può essere unico o ripetibile |
| Frequenza | 1–2 carte per Interlude (+1 se Mens < 40) |

Categorie: **Domestic**, **Political**, **Street**, **Numinet**, **Personal** (archi dei clienti) e **Crisis** (scattano agli estremi degli indicatori).

#### Tre esempi

**The Quiet Tax** — *Marcus Vell, Publican*

> “Your seal still opens doors. Mine opens wallets. Let’s trade.”

| Scelta | Effetti |
| --- | --- |
| **Refuse.** | Dignitas +6, Invidia +4 |
| **Sign.** | Denars +900, Fides −10, flag `vell_leverage` |

**Nexi on the Block** — *Auctioneer*

> “A Retiarius. Collateral on a dead man’s debt. The lungs are Gens-owned.”

| Scelta | Effetti |
| --- | --- |
| **Walk away.** | Mens −3 |
| **Buy him.** | Denars −450; nuovo cliente Nexus (Gladiator livello 2, tratto Debtor) |

**The Smell of Garum** — *Lares*

> “Someone’s been in the kitchen again. Two of them.”

| Scelta | Effetti |
| --- | --- |
| **Look away.** | Fides +6, Mens −5, due clienti ottengono un tratto di dipendenza |
| **Search them.** | Fides −8, Mens +4 |

### 9.4 Come gli indicatori toccano il resto

| Indicatore | Combattimento | Munus | Domus |
| --- | --- | --- | --- |
| Denars | Nessuno | Acquisti | Kalends, reclutamento, cure |
| Fides | Devotio (stabilizzazioni gratis) | Ammutinamenti, defezioni | Fedeltà della panchina |
| Mens | Frequenza dei Furor | Resolve Check | Tessere Unstable, eventi Crisis |
| Dignitas | — | Tipi di munus offerti | Alleanze, finali |
| Invidia | — | Allerta di partenza, sabotaggi | Prezzi, attentati |

## 10. Narrativa, scelte dirimenti e finali

La trama è l’ascesa di un’erede lungo il cursus honorum: le scelte ai Comitia e le alleanze costruite munus dopo munus determinano uno dei cinque finali, più uno di ripiego. Tutta la trama qui sotto è un’ipotesi di lavoro da validare.

### 10.1 Premessa

- **L’erede:** **Decima Vettia** (nome provvisorio, con variante maschile *Decimus*). “Decima” perché è l’ultima di dieci fratelli. Non combatte mai: appare nella Domus e nelle carte evento come ritratto e parla attraverso le scelte.
- **La casata:** la **Domus Vettia** gestiva la concessione dell’Acquedotto (acqua e dati). Il nonno, *Vettius Maior*, firmò l’Aes Alienum con tre gentes in cambio di qualcosa che nessuno ricorda.
- **La voce:** la **Lares** commenta tutto con affetto e ironia secca, e fa da guida nel Munus Zero.
- **Il mistero (“Your Father’s Ledger”):** che cosa ha comprato il nonno con quel debito?

**Ipotesi di svolta:** la Lares non è un’IA. È la somma dei Manes digitali di quattro generazioni dei Vettii, e i creditori non vogliono solo il denaro: vogliono una quota di quei fantasmi. Questo lega Aes Alienum, Engrammi, Culti e il finale Apotheosis.

### 10.2 Struttura per Lustrum

| Lustrum | Trama | Rivelazione | Comitia |
| --- | --- | --- | --- |
| I, Quaestor | L’erede apre i libri, scopre l’entità del debito, incontra Vell e l’arena; il boss è Brutus Kael | Il contratto contiene una *Numen Clause* che riguarda la Lares | **Who buys your debt?** |
| II, Praetor | Politica, voci di colpo di Stato della Legio, archi dei clienti; il giocatore è attirato nel gioco dei Colli | Il registro del nonno mostra un trasferimento clandestino agli Augur | **How do you take the Praetorship?** |
| III, Consul | Crisi del Numinet (*Eclipse*), la Lares e i Manes; scontro finale sul percorso scelto | La natura della Lares | **Final choice** |

### 10.3 Come si accumulano le scelte

| Meccanismo | Funzione |
| --- | --- |
| **Comitia** (3) | Scelte irreversibili a fine Lustrum che fissano patroni e metodi |
| **Scelte dirimenti** (\~10) | Scene o eventi con flag di trama che aprono o chiudono finali |
| **Alleanze** | Standing 0–10 con ciascuna forza, che cresce con i tipi di munus scelti e con gli eventi |
| **Stato della casata** | Indicatori e debito al momento dei Comitia III |

Cinque esempi di scelte dirimenti:

- **Munus 2:** risparmiare o vendere un Auctorato sconfitto (cambia Fides e un’alleanza con Flavia).
- **Munus 6:** aprire le paratoie dell’acquedotto e inondare la Subura, vittoria facile ma morti plebei (Dignitas → Patres), oppure evacuare con un costo.
- **Munus 8:** consegnare a Vell la pagina del registro (flag `ledgers_found` o `vell_leverage`).
- **Munus 10:** caricare nel Numinet l’engramma di Quintilla (flag `numen_pact`).
- **Munus 11:** rivelare ai clienti la verità sul nonno (cambia Fides e `lares_truth`).

### 10.4 I finali

| Finale | Fantasia | Requisiti | Munus finale |
| --- | --- | --- | --- |
| **Consul** | L’erede diventa il sistema: casata restaurata, ora creditrice | Alleanza Curia ≥ 6; Dignitas ≥ +50; Comitia II = Law; almeno metà del capitale pagato o un’amnistia | *The Consul’s Seat* |
| **Tabulae Novae** | I registri bruciano e tutti i debiti sono cancellati, ma al prezzo di una città in fiamme | Alleanza Collegia ≥ 6; Dignitas ≤ −30 (C99); Fides ≥ 60; flag `ledgers_found` | *The Burning of the Ledgers* |
| **Imperator** | Colpo di Stato con le legioni: l’erede diventa tiranno | Alleanza Legio ≥ 6; Invidia ≥ 50; Comitia II = Force | *The Purple Night* |
| **Apotheosis** | L’erede si carica nel Numinet e diventa un dio, e con lei i Manes | Alleanza Augurum ≥ 6; `numen_pact` e `lares_truth`; Comitia II = Faith; Mens ≤ 40 | *The Dive* |
| **Damnatio Memoriae** | Il nome della casata viene cancellato dai registri | Due Kalends saltate di fila (C76), oppure Vendetta (Invidia 100) con Fides < 40 | Nessuno (finale di sconfitta) |
| **Exile** (ripiego) | L’erede sopravvive, con il debito intatto, e lascia Roma | Nessun’altra condizione soddisfatta | *The Last Gate* |

Ogni finale mostra un epilogo con il destino di ogni cliente, vivo o Manes, in forma di tavola di ritratti.

### 10.5 Reattività

- Ogni morte attiva una breve scena della Lares nel Lararium.
- I dialoghi cambiano con i clienti morti, vivi, Cicatrizzati o in Furor.
- Le fazioni commentano i munera scelti: preferire contratti di un solo tipo ne chiude altri.

### 10.6 Consegna del testo

- Scene di massimo 8 righe, con ritratto e sfondo; nessuna recitazione vocale.
- Dialoghi secchi, con scelta di risposta tra 2 e 3 opzioni brevi.
- Il tono segue le regole di voce della sezione 3.

## 11. Catalogo dei contenuti v0.1

Questo catalogo fissa 24 carte (8 per classe), 8 nemici e alcuni oggetti con cifre coerenti con la sezione 5; sono i dati di partenza per il primo prototipo e per le simulazioni di bilanciamento.

### 11.1 Gladiator

| Carta | Costo | Tipo | Tag | Effetto | Origine |
| --- | --- | --- | --- | --- | --- |
| **Gladius Thrust** | 1 | Attack | Blade | 5 danni | Core |
| **Scutum Up** | 1 | Skill | — | 5 Block | Core |
| **Execute** | 2 | Attack | Blade | 9 danni. **Sync (Net):** +4 | Core |
| **Shield Bash** | 1 | Attack | — | 4 danni; Weak 4 tick | Core (aggiunta 2026-12-20) |
| **Arena Roar** | 1 | Skill | Crowd | 4 Block; Taunt 6 tick; −5 Stress su sé | Loadout |
| **Retiarius Net** | 2 | Attack | — | 4 danni; Delay 3 | Loadout |
| **Thumbs Down** | 3 | Attack | Blade | 16 danni; se il bersaglio ha meno del 30% PS, muore. Strain 4 | Loadout, rara |
| **Blood for the Crowd** | 1 | Skill | Crowd | Perdi 4 PS; pesca 2. Strain 4 | Loadout |
| **Mantis Burst** | 3 | Attack | Blade | 3 colpi da 4 danni. **Overheat** | Implant (Mantis Blades) |

### 11.2 Augur

| Carta | Costo | Tipo | Tag | Effetto | Origine |
| --- | --- | --- | --- | --- | --- |
| **Ping** | 1 | Attack | Net | 3 danni; Marked 2 | Core |
| **Somnus** | 2 | Skill | Net | **Interrupt.** Delay 3. Strain 3 | Core |
| **Mercurius** | 1 | Skill | Net | Accelerate 2 su un alleato; pesca 1 | Core |
| **Vulcanus** | 2 | Attack | Net | Corrupt 6. Strain 3 | Core |
| **Terminus** | 1 | Program | Net | Duration 10: gli alleati guadagnano 3 Block a inizio turno. Strain 2 | Loadout |
| **Janus Gate** | 2 | Program | Net | Duration 12: il primo attacco nemico contro ogni alleato fa 6 danni in meno. Strain 4 | Loadout |
| **Lethe** | 3 | Skill | Net | Rimuove tutti gli stati dal bersaglio nemico; Delay 2. Strain 8 | Loadout |
| **Libitina** | 4 | Attack | Net | 20 danni; se il bersaglio ha meno del 25% PS, muore. **Exhaust.** Strain 15 | Loadout, rara |

### 11.3 Medicus

| Carta | Costo | Tipo | Tag | Effetto | Origine |
| --- | --- | --- | --- | --- | --- |
| **Patch** | 1 | Skill | Med | Cura 6 PS | Core |
| **Stabilize** | 1 | Reaction | Med | Riporta un alleato in Flatline al 20% PS e annulla il Toll; +15 Stress al bersaglio | Core |
| **Scalpel** | 1 | Attack | Blade | 4 danni; Bleed 3 | Core |
| **Triage** | 2 | Skill | Med | Cura 12 all’alleato con meno PS e 3 agli altri | Core |
| **Stim Dart** | 1 | Skill | Med | Accelerate 2 e Overclocked a un alleato; +6 Stress al bersaglio | Loadout |
| **Anaesthetic** | 1 | Skill | Med | −12 Stress a un alleato | Loadout |
| **Cauterize** | 2 | Skill | Med | Rimuove Bleed e Corrupt da un alleato; cura 4; 5 Block | Loadout |
| **Pharmakon Overdose** | 3 | Skill | Med | Un alleato infligge +50% danni per 8 tick; +20 Stress | Loadout, rara |

Carte di riferimento per gli archetipi: i testi della sezione 8.7 usano questi nomi.

### 11.4 Nemici

Notazione: *Nome valore (delay)*; *H* = intento *heavy*, interrompibile.

| Nemico | Forza | PS | Pattern | Note |
| --- | --- | --- | --- | --- |
| **Subura Cutter** | Collegia | 30 | Slash 6 (3) → Slash 6 (3) → Shiv 4 + Bleed 2 (3) | Veloce, tende a ripetersi |
| **Garum Junkie** | Strada | 26 | Frenzy 3×3 (4) → Wail +6 Stress a un bersaglio (4) | 25% di colpire un bersaglio casuale |
| **Vigiles Enforcer** | Vigs | 44 | Riot Baton 12 (5, H) → Shock Net: Delay 2 a un alleato (4) → Riot Baton 12 (5, H) → Alert Call: Alert +10 (5) | Interrompere il Baton è il tema |
| **Cohort Legionary** | Legio | 40 (+8 Block) | Pilum 10 (4) → Testudo: 12 Block a sé e a un vicino (4) | Resistente, punisce l’attacco isolato |
| **Spectacast Drone** | Flavia | 18 | Flash: Exposed 4 tick a un alleato (3) → Broadcast: cura 4 a tutti i nemici (4) | Bersaglio prioritario |
| **Rogue Janus** | Numinet | 36 | Mirror: il prossimo attacco ricevuto è riflesso al 50% (4) → Bite: Corrupt 4 + 8 Stress (4) → Doublespeak: nasconde il prossimo intento (3) | Premia Marked e Lethe |
| **Optio** (élite) | Legio | 78 | Orders: Accelerate 2 agli alleati (4) → Pilum Volley 8 a ogni alleato (6, H) → Shield Wall: 15 Block (4) | Combatte con due Cohort Legionary |
| **Brutus Kael** (boss, Lustrum I) | Flavia | 240 | Net and Trident 14 (4) → Roar: Weak 6 al party (4) → Call Gladiators: due Cutter (6, a metà PS) | Vedi sotto |

**Il voto della folla (Brutus Kael):** ogni 12 tick il pubblico vota in base al Clamor generato dal party (combo di Sync e Delay). Clamor alto → *Thumbs Down*: Brutus subisce Delay 5; Clamor basso → *Thumbs Up*: Brutus si cura di 20 e ottiene Overclocked.

### 11.5 Oggetti

| Oggetto | Tipo | Effetto |
| --- | --- | --- |
| **Tiber-water Vial** | Votive | A inizio munus, −10 Stress a tutti |
| **Gilded Fibula Pin** | Votive | Le carte Net costano 1 Strain in meno |
| **Cracked Gladius** | Votive | Il primo attacco di ogni combattimento fa +4 |
| **Pretz Badge** | Votive | Alert −15 all’inizio; Invidia +2 a ogni Kalends |
| **Stim Injector** | Consumabile | Accelerate 3 a un alleato; +10 Stress |
| **Crash Kit** | Consumabile | Stabilizza un alleato in Flatline (+25% PS); utilizzabile da chiunque |
| **Mulse Tab** | Consumabile | −30 Stress; 20% di dipendenza |
| **Cooling Gel** | Consumabile | Rimuove tutte le Glitch dal mazzo per il combattimento |

## 12. Strutture dati

Tutto lo stato di gioco è un oggetto semplice e serializzabile, i contenuti sono dati e non codice, e il motore è una funzione pura che riceve uno stato e un’azione e restituisce il nuovo stato con un elenco di eventi. I tipi qui sotto sono lo schema di partenza.

### 12.1 Principi

1. **Stato serializzabile:** niente classi, funzioni o riferimenti circolari nello stato; si salva con `JSON.stringify`.
2. **Determinismo:** lo stato di ogni run contiene lo stato del generatore casuale (seed + cursore); stessa sequenza di azioni, stesso risultato.
3. **Contenuti come dati:** carte, nemici, eventi, impianti e finali stanno in file JSON o TS validati con Zod; il codice interpreta gli effetti.
4. **Eventi di dominio:** il motore emette eventi (`CardPlayed`, `UnitFlatlined`, `StressThresholdCrossed`) che la UI e gli effetti visivi ascoltano; non toccano lo stato.
5. **Salvataggi versionati:** ogni file ha `version` e una catena di migrazioni.

### 12.2 Tipi base e contenuti

```ts
type Id = string;
type Tick = number;
type ClassId = 'gladiator' | 'augur' | 'medicus' | 'faber' | 'mimus' | 'speculator';
type Tag = 'blade' | 'net' | 'med' | 'crowd';
type Rarity = 'common' | 'uncommon' | 'rare' | 'engram';
type StatusId = 'marked' | 'bleed' | 'corrupt' | 'overclocked' | 'taunt' | 'weak' | 'exposed';
type Faction = 'cornelia' | 'claudia' | 'flavia' | 'curia' | 'legio' | 'collegia' | 'augurum' | 'cults' | 'vigiles';
type BodySlot = 'eyes' | 'arms' | 'nerves' | 'skin' | 'legs' | 'organs';

interface RngState { seed: number; cursor: number }

type Target = 'self' | 'ally' | 'allyFlatlined' | 'enemy' | 'allEnemies' | 'allAllies';

type Effect =
  | { op: 'damage'; amount: number; hits?: number; killBelowPct?: number }
  | { op: 'block'; amount: number }
  | { op: 'heal'; amount: number }
  | { op: 'delay'; ticks: number }
  | { op: 'accelerate'; ticks: number }
  | { op: 'interrupt' }
  | { op: 'status'; status: StatusId; stacks: number; duration?: Tick }
  | { op: 'draw'; count: number }
  | { op: 'stress'; amount: number }          // negativo = sollievo
  | { op: 'loseHp'; amount: number }
  | { op: 'revive'; hpPct: number }
  | { op: 'install'; program: Id; duration: Tick }
  | { op: 'addGlitch'; glitch: Id; count: number }
  | { op: 'clearStatuses' };

interface SyncClause { tag: Tag; withinTicks: Tick; bonus: Effect[] }

interface CardDef {
  id: Id; name: string;
  classId: ClassId | 'neutral';
  type: 'attack' | 'skill' | 'program' | 'implant' | 'reaction' | 'glitch';
  cost: number;                       // Tempo
  target: Target;
  tags: Tag[];
  rarity: Rarity;
  effects: Effect[];
  sync?: SyncClause;
  strain?: number;
  keywords: Array<'retain' | 'exhaust' | 'overheat' | 'aoe'>;
  duration?: Tick;                    // solo Program
  source: 'core' | 'loadout' | 'implant' | 'prototype' | 'engram';
  implantId?: Id;
  upgrade?: Partial<CardDef>;
}

interface IntentDef {
  id: Id;
  kind: 'attack' | 'defend' | 'debuff' | 'summon' | 'special';
  target: 'randomAlly' | 'lowestHpAlly' | 'highestStressAlly' | 'allAllies' | 'self' | 'allEnemies';
  effects: Effect[];
  delay: Tick;                        // tick fino al prossimo intento
  heavy?: boolean;                    // interrompibile
}

interface EnemyDef {
  id: Id; name: string; faction: Faction | 'street' | 'numinet';
  hp: number; startBlock?: number;
  pattern: Id[];                      // sequenza ciclica di IntentDef
  xp: number; lootTable: Id;
}
```

Esempio di carta come dato:

```json
{
  "id": "gladiator.execute", "name": "Execute", "classId": "gladiator",
  "type": "attack", "cost": 2, "target": "enemy", "tags": ["blade"],
  "rarity": "common", "source": "core", "keywords": [],
  "effects": [{ "op": "damage", "amount": 9 }],
  "sync": { "tag": "net", "withinTicks": 6, "bonus": [{ "op": "damage", "amount": 4 }] }
}
```

### 12.3 Stato di combattimento

```ts
interface Status { id: StatusId; stacks: number; expiresAt?: Tick }

interface DeckState {
  draw: Id[]; hand: Id[]; discard: Id[]; exhausted: Id[];
  installed: Array<{ program: Id; expiresAt: Tick }>;
}

interface Unit {
  id: Id; side: 'ally' | 'enemy'; defId: Id; slot: number;
  hp: number; maxHp: number; block: number; stress: number;
  statuses: Status[];
  nextAt: Tick;
  flatline?: { tollAt: Tick };
  furor?: { turnsLeft: number };
  deck?: DeckState;                   // solo alleati
  intent?: { intentId: Id; resolveAt: Tick };   // solo nemici
  lastDelayedAt?: Tick;               // per il rendimento decrescente
}

interface PlayRecord { unitId: Id; cardId: Id; tick: Tick; tags: Tag[] }

interface CombatState {
  tick: Tick;
  units: Record<Id, Unit>;
  active?: { unitId: Id; tempoLeft: number; tempoSpent: number };
  recentPlays: PlayRecord[];          // per la logica Sync
  rng: RngState;
  result?: 'victory' | 'defeat';
}

type CombatAction =
  | { type: 'playCard'; cardId: Id; targetId?: Id }
  | { type: 'playReaction'; unitId: Id; cardId: Id; targetId?: Id }
  | { type: 'useConsumable'; itemId: Id; targetId?: Id }
  | { type: 'endTurn' }
  | { type: 'resolveCheck'; unitId: Id };
```

### 12.4 Meta: cliente, impianti, Domus

```ts
interface Stats { brawn: number; craft: number; voice: number; streets: number; resolve: number }

interface Character {
  id: Id; name: string; classId: ClassId; level: number; xp: number;
  stats: Stats; traits: Id[]; scars: Id[];
  implants: Partial<Record<BodySlot, { implantId: Id; pegged?: Faction }>>;
  loadout: Id[];                      // carte scelte dalla collezione
  status: 'active' | 'bench' | 'convalescent' | 'dead' | 'gone';
  origin: 'nexus' | 'auctoratus' | 'vet' | 'starter';
  stressCarry: number;                // Stress a fine ultimo munus
  afflictions: Id[];
}

interface Gauges { denars: number; fides: number; mens: number; dignitas: number; invidia: number }

interface DebtLine { creditor: Faction; principal: number; rate: number; missed: number }

interface Clock { id: Id; segments: number; filled: number; kind: 'story' | 'threat' }

interface DomusState {
  lustrum: 1 | 2 | 3; munus: 1 | 2 | 3 | 4;
  gauges: Gauges; debt: DebtLine[];
  roster: Character[];
  collection: Record<ClassId, Id[]>;      // carte stabilizzate
  imagines: Id[]; memoria: number;
  clocks: Clock[];
  alliances: Record<Faction, number>;     // 0-10
  flags: Record<string, boolean | number>;
  seenEvents: Id[];
  comitia: { i?: Faction; ii?: 'law' | 'force' | 'faith' | 'crowd' };
  interlude?: InterludeState;
  rng: RngState;
}

interface Tessera { id: Id; ownerId: Id | 'domus'; value: number; quality: 'healthy' | 'cracked' | 'unstable' | 'burned'; used: boolean }

interface InterludeState { tesserae: Tessera[]; fortuna: number; eventsLeft: Id[] }
```

### 12.5 Munus

```ts
type NodeType = 'combat' | 'elite' | 'event' | 'curio' | 'market' | 'ferrer' | 'latibulum' | 'target';

interface MapNode { id: Id; act: 1 | 2 | 3; col: number; type: NodeType; next: Id[]; seed: number }

interface RunState {
  munusId: Id; kind: 'raid' | 'retrieval' | 'dataRun' | 'spectacle' | 'culling';
  map: MapNode[]; position: Id; act: 1 | 2 | 3;
  alert: number;
  party: Id[];
  prototypes: Record<Id, Id[]>;           // per cliente
  stress: Record<Id, number>;
  backpack: Array<{ itemId: Id; qty: number }>;
  votives: Id[];
  tesserae: Record<Id, boolean>;          // tessera per atto, per cliente
  combat?: CombatState;
  rng: RngState;
}
```

### 12.6 Eventi e finali

```ts
type Condition =
  | { op: 'gte' | 'lte' | 'eq'; path: string; value: number | boolean }
  | { op: 'flag'; key: string; value?: boolean | number }
  | { op: 'all' | 'any'; conds: Condition[] };

type EventEffect =
  | { op: 'gauge'; gauge: keyof Gauges; delta: number }
  | { op: 'alliance'; faction: Faction; delta: number }
  | { op: 'flag'; key: string; value: boolean | number }
  | { op: 'recruit'; classId: ClassId; level: number; trait?: Id }
  | { op: 'stress'; target: 'party' | 'random'; amount: number }
  | { op: 'alert'; delta: number }
  | { op: 'clock'; clockId: Id; delta: number }
  | { op: 'debt'; creditor: Faction; delta: number };

interface EventChoice { label: string; effects: EventEffect[] }

interface EventCardDef {
  id: Id; category: 'domestic' | 'political' | 'street' | 'numinet' | 'personal' | 'crisis';
  speaker: Id; text: string;
  left: EventChoice; right: EventChoice;
  conditions: Condition[]; weight: number; once?: boolean;
}

interface EndingDef { id: Id; priority: number; requires: Condition[]; finalMunus?: Id }
```

### 12.7 Salvataggio e API del motore

```ts
interface SaveFile {
  version: number; savedAt: string;
  domus: DomusState; run?: RunState;
  lifetime: { munera: number; deaths: number; bestAnnus: number };
  settings: { musicVol: number; sfxVol: number; reduceMotion: boolean };
}

interface GameEvent { type: string; payload: unknown }

interface Engine<S, A> {
  reduce(state: S, action: A): { state: S; events: GameEvent[] };
}
```

Il salvataggio si fa a **ogni nodo** della mappa e a ogni fine Interlude, mai durante un combattimento a metà turno; in caso di chiusura improvvisa si riparte dall’inizio del combattimento.

## 13. Architettura tecnica e roadmap

Il progetto è una web app TypeScript con un motore di regole puro, testabile da terminale, avvolta in Electron per Steam; si costruisce a strati, e ogni strato deve passare un gate prima del successivo.

### 13.1 Stack

| Strato | Tecnologia | Motivo |
| --- | --- | --- |
| Linguaggio | TypeScript in modalità `strict` | Tipi condivisi tra motore, contenuti e UI |
| Build | Vite | Avvio e ricarica rapidi |
| Interfaccia | React + Zustand | Molta UI, poche animazioni pesanti; ottimo supporto di Claude Code |
| Effetti | PixiJS (WebGL) | Shake, glitch tipografico, scanline, particelle sopra e sotto la UI |
| Regole | Motore puro in `engine/` + XState per il flusso Domus → munus → debrief | Determinismo e test |
| Dati | JSON/TS validati con Zod | Aggiungere contenuti senza toccare il codice |
| Test | Vitest, Playwright (smoke) | Unit, simulazioni, avvio dell’app |
| Salvataggi | Dexie su IndexedDB + export/import JSON | Solo locale |
| Audio | Howler.js | Semplice e affidabile |
| Desktop | Electron + steamworks.js | Percorso collaudato per Steam |

*Diagram: Un motore puro al centro: UI, effetti, bot e salvataggi parlano con lui (architettura · 7 componenti attorno al motore)*

Il motore non conosce la UI: riceve azioni, restituisce stato ed eventi, e tutto il resto (interfaccia, effetti, salvataggi, bot) lo ascolta o lo pilota.

### 13.2 Struttura del repository

```text
aes-alienum/
├─ CLAUDE.md            # pilastri, glossario, regole di voce, comandi
├─ docs/                # GDD, style guide, decision log
├─ packages/
│  ├─ engine/           # regole pure, nessuna dipendenza dalla UI
│  ├─ content/          # carte, nemici, eventi (JSON + schemi Zod)
│  ├─ sim/              # bot e script di bilanciamento
│  └─ app/              # Vite + React + PixiJS
├─ desktop/             # wrapper Electron + steamworks.js
└─ assets/              # arte, audio, font, con manifest
```

### 13.3 Test e bilanciamento

- **Unit test** per ogni effetto di carta e per ogni parola chiave (Delay, Interrupt, Sync, Toll…).
- **Bot di simulazione:** casuale, avido (massimizza danno per Tempo) ed euristico (usa Delay e Sync). Ognuno gioca 1.000 combattimenti per incontro e produce un rapporto con durata in tick, PS persi e tasso di Flatline, da confrontare con la tabella 5.9.
- **Replay:** seed più sequenza di azioni deve dare sempre lo stesso stato finale.
- **Smoke test** con Playwright: avvio, nuova partita, un combattimento, salvataggio e ricarica.

### 13.4 Lavorare da soli con Claude Code

- **`CLAUDE.md`** contiene pilastri, glossario, regole di voce, comandi (`pnpm test`, `pnpm sim`) e convenzioni di codice, ed è la memoria stabile del progetto.
- Si sviluppa per **verticali piccole**: una regola, il suo test, la sua UI minima.
- I contenuti si generano in lotti con schema validato e si rivedono a mano; nessun testo di gioco entra senza passare dalle regole di voce.
- Ogni modifica ai tipi aggiorna la sezione 12 di questo documento; ogni decisione entra nel decision log (sezione 15).

### 13.5 Steam

- **Funzioni:** achievement, rich presence e Steam Cloud tramite steamworks.js.
- **Cloud:** IndexedDB non è un file, quindi a ogni salvataggio si scrive anche un `save.json` nella cartella utente, che Steam Cloud sincronizza; all’avvio si sceglie il più recente.
- **Input:** solo mouse e tastiera nella 1.0; l’interfaccia in unità relative scala da 1080p a 4K e prepara una verifica Steam Deck.
- **Policy sull’IA:** il questionario di pubblicazione richiede di dichiarare i contenuti generati da IA; la policy va riletta prima della release perché cambia.

### 13.6 Roadmap

*Diagram: Cinque fasi, quattro gate: si avanza solo a gate superato (roadmap · 5 fasi e 4 gate)*

Il gate più importante è il primo: se il combattimento non diverte con una UI grezza, né l’arte né i contenuti lo salveranno. Il Gate 3 (evidenziato) è il punto in cui il gioco diventa mostrabile a persone esterne.

### 13.7 Rischi tecnici

| Rischio | Mitigazione |
| --- | --- |
| **Scope** (cinque sistemi, un solo sviluppatore) | Strati con gate; si taglia prima il contenuto, poi i sistemi |
| **Bilanciamento** | Parametri in dati, bot di simulazione, report a ogni modifica |
| **UI densa** (timeline, tre mani, indicatori) | Design system e componenti riusabili prima delle schermate |
| **Coerenza dell’arte IA** | Style bible, reference sheet, pipeline di asset (sezione 14) |
| **Prestazioni WebGL su macchine deboli** | Effetti a livelli e opzione *reduce motion* |
| **Salvataggi corrotti** | Versioni, migrazioni e 3 backup a rotazione |

## 14. Direzione visiva e pipeline dell’arte IA (bozza)

Questa sezione fissa solo i vincoli già decisi e l’inventario degli asset; moodboard, palette, tipografia e componenti dell’interfaccia si sviluppano insieme nel capitolo dedicato all’identità visiva.

### 14.1 Decisioni già prese

- **Stile:** 2D illustrato, fortemente cyberpunk ma con una firma riconoscibile, che si distingua dal solco abituale neon viola e ciano.
- **Interfaccia:** un layer pulito sopra l’illustrazione, non diegetico.
- **Tipografia:** un font custom come firma, per esempio un monospazio mutilato.
- **Feedback:** colpi con effetti, screen shake proporzionale e glitch tipografico (sezione 5.10).
- **Produzione:** arte interamente generata da IA, con linee guida che garantiscano coerenza funzionale e artistica.
- **Formato:** web app a 1080p, scalabile a 4K.

### 14.2 Da decidere nel capitolo dedicato

| Asse | Domande |
| --- | --- |
| **Materia** | Marmo, bronzo, travertino o cemento? Quanto è visibile Roma antica sotto il cyberpunk |
| **Luce** | Luce al sodio e fango, neon sporco, LED freddi? |
| **Colore** | Una palette limitata con un solo accento forte? Quale? |
| **Tecnica** | Pittorica, grafica da stampa povera (risograph), fotocomposizione? |
| **Segno romano** | Lettere epigrafiche incise e corrotte dal glitch, mosaici, iscrizioni? Ipotesi: unire capitali romane e monospazio mutilato |
| **Ritratto** | Quanto stilizzati sono i volti (maschere, imagines) e quanta resa realistica? |

### 14.3 Inventario degli asset

Stime di lavoro; i numeri finali dipendono dalle scelte sopra.

| Asset | Vertical slice | Versione 1.0 |
| --- | --- | --- |
| Ritratti di cliente (varianti per classe) | \~12 | \~36 |
| Ritratti di personaggi della Domus | 4 | \~12 |
| Illustrazioni di carta (alcune condivise per tag) | \~40 | \~120 |
| Nemici (immagine più 2 pose) | 10 | \~56 |
| Sfondi di combattimento | 3 | 12 |
| Stanze della Domus | 5 | 9 |
| Icone (stati, nodi, indicatori, oggetti) | \~60 | \~150 |
| Key art di scena narrativa | 4 | \~20 |
| Tavole di epilogo | 0 | 6 |
| Logo, key art e capsule Steam | — | Un set |

Il testo non si genera mai dentro le immagini: tutto il testo (nomi, cifre, titoli) si compone nell’interfaccia.

### 14.4 Pipeline per la coerenza

1. **Style bible:** immagini di riferimento, descrizione testuale, palette con valori esatti, elenco di cose da fare e da evitare.
2. **Reference sheet** per ogni classe, personaggio ricorrente e nemico: pose, volto, silhouette e dettagli fissi.
3. **Modelli di prompt** per tipo di asset, con una parte fissa di stile e una variabile per il soggetto.
4. **Generazione ancorata a riferimenti** (immagine-guida, stile fisso), mai da zero.
5. **Manifesto:** per ogni asset si salvano modello, versione, prompt, seed, riferimenti e data in `assets/manifest.json`; serve anche per la dichiarazione a Steam.
6. **Revisione in due passaggi:** checklist di coerenza (palette, linea, luce, leggibilità della silhouette a 120 px) e correzione manuale dei difetti, soprattutto mani e anatomia.
7. **Post-produzione uniforme:** uno script applica gradazione, grana e overlay a tutto, così generazioni diverse convergono nello stesso aspetto.
8. **Convenzioni di nomi e cartelle,** per portare ogni asset dall’archivio al gioco in modo automatico.

### 14.5 Design system funzionale

- **Token:** colori, tipografia, spaziatura, bordi e profondità definiti una volta e usati ovunque.
- **Componenti:** Carta, Timeline, Barra d’intento, Indicatore, Tessera, Carta evento (swipe), Mappa a nodi, Scheda cliente, Registro del debito, Finestra di dialogo.
- **Leggibilità:** contrasto minimo AA, nessuno stato affidato al solo colore, scala del testo regolabile.
- **Movimento:** opzione *reduce motion* che disattiva shake e glitch.

### 14.6 Rischi dell’arte IA

| Rischio | Mitigazione |
| --- | --- |
| Incoerenza tra asset | Style bible, riferimenti, post-produzione comune |
| Difetti di anatomia e dettagli | Revisione manuale e rigenerazione mirata |
| Policy e diritti | Manifesto dei modelli usati, dichiarazione a Steam, intervento umano su logo e key art |
| Costo e tempo di generazione | Riutilizzo per tag, inventario limitato, priorità sugli asset visibili più a lungo |

## 15. Registro delle decisioni e domande aperte

Le decisioni di progetto prese fin qui sono diciassette; restano quattordici domande aperte, ciascuna con una proposta di partenza.

### 15.1 Decisioni prese

| Data | Decisione | Sezione |
| --- | --- | --- |
| 2026-12-18 | Titolo **AES ALIENUM** | 1 |
| 2026-12-18 | Web app per PC; rilascio su Steam tramite wrapper Electron | 1, 13 |
| 2026-12-18 | Party di 3 personaggi; 3 classi all’inizio, 6 a regime | 6 |
| 2026-12-18 | Ambientazione: impero romano cyberpunk nel 2111, con Roma come megalopoli mediterranea | 2 |
| 2026-12-18 | Protagonista: erede definita (Decima Vettia), con la Lares come voce di casa | 10 |
| 2026-12-18 | Campagna di 3 Lustra × 4 munera (8–10 ore) più modalità Endless | 4 |
| 2026-12-18 | Più finali, determinati da scelte dirimenti alla Citizen Sleeper | 10 |
| 2026-12-18 | Tono cupo, decadente e crudo; violenza e sfruttamento mostrati; prostituzione, schiavitù per debito e droghe trattate in modo esplicito anche nelle illustrazioni, senza pornografia | 1, 3 |
| 2026-12-18 | Lingua inglese, testi brevi, slang coniato fondendo latino e gergo cyberpunk, senza eccedere coi latinismi | 3 |
| 2026-12-18 | Punizione molto dura: se il party muore si riparte con altri tre reclutati, conservando i progressi di base | 6.8 |
| 2026-12-18 | Nessun tutorial esplicito; la prima run (Munus Zero) è guidata | 15.2 |
| 2026-12-18 | Arte interamente generata da IA, con linee guida di coerenza | 14 |
| 2026-12-18 | Interfaccia pulita sopra l’illustrazione; feedback con shake e glitch tipografico; font custom come firma | 5.10, 14 |
| 2026-12-18 | Salvataggi solo locali (IndexedDB) | 12, 13 |
| 2026-12-18 | Il Tempo è l’unica risorsa di combattimento | 5 |
| 2026-12-18 | Stack: TypeScript, React, PixiJS, Zustand, XState, Vitest, Electron | 13 |
| 2026-12-18 | Sviluppo in solitaria con Claude Code | 13 |

### 15.2 Munus Zero: la prima run guidata

Niente finestre di tutorial. La Lares commenta, le mani sono pilotate e ogni nodo introduce una sola idea.

> Aggiornamento 2026-12-22 (DECISIONS C75): dopo i test la prima run ha un tutorial esplicito, guidato dalla Lares. Mani pilotate e ordine delle idee restano questi.

1. **Combat contro un Subura Cutter.** Mani fisse: si vede che le carte costano Tempo e che spenderne meno fa tornare prima.
2. **Combat contro Cutter ed Enforcer.** Il Baton è telegrafato e in mano c’è *Somnus*: si impara Delay e Interrupt.
3. **Latibulum.** La scelta tra Rest e Calm introduce lo Stress.
4. **Carta evento.** Un Publican propone un accordo: primo contatto con gli indicatori e la scelta binaria.
5. **Combat con Flatline pilotata.** Il Medicus non può ignorare il Toll: si impara Stabilize, e il cliente ottiene la sua prima Cicatrice.
6. **Target e debrief.** Si sceglie un Prototype, si raccoglie il bottino e si torna alla Domus.
7. **Primo Interlude.** Solo due luoghi aperti (Tablinum e Fabrica) e poche tesserae: si impara a stabilizzare una carta e si paga la prima Kalends.

### 15.3 Domande aperte

| # | Domanda | Sezione | Proposta |
| --- | --- | --- | --- |
| 1 | Il **Net Dive** (immersione nel Numinet) è un mini-gioco a parte? | 2, 7.8 | Nella 1.0 solo Curio digitali; il Dive come aggiunta successiva |
| 2 | Un party sterminato disperde anche la panchina? | 6.8 | La panchina sopravvive |
| 3 | Il roster massimo di cinque è adeguato? | 6 | Verificare con le simulazioni e il numero di tesserae |
| 4 | Come si tara l’economia (interessi 3%, entrate 1.000–1.800)? | 9.2 | Simulazione dedicata dell’intera campagna |
| 5 | Regole esatte del **Clamor** e dei munera Spectacle | 7.8, 11.4 | Definirle insieme al boss Brutus Kael |
| 6 | Il **Pignus Vitae** è nella 1.0? | 6.7 | Sì, come opzione a costo elevato |
| 7 | Si aggiunge la carica di **Aedile**? | 4 | Rimandata a un’espansione |
| 8 | Nome e genere definitivi dell’erede e della casata | 10.1 | Lasciare la scelta di genere al giocatore |
| 9 | Identità visiva completa | 14.2 | Capitolo dedicato, da svolgere insieme |
| 10 | Direzione sonora e musicale | — | Da definire dopo l’identità visiva |
| 11 | Accessibilità e controller | 14.5, 13.5 | Opzioni di leggibilità nella 1.0; controller dopo |
| 12 | Elenco delle **Clausulae** facoltative | 4 | Preparare dopo la prima simulazione di campagna |
| 13 | Localizzazione in altre lingue | 1 | Dopo la 1.0 |
| 14 | Conferma dei valori di bilanciamento di base | 5.9 | Test con i bot di simulazione |

### 15.4 Prossimi passi

1. **Capitolo sull’identità visiva:** moodboard, palette, tipografia, componenti, style guide per l’arte IA.
2. **Repository e `CLAUDE.md`,** derivati da questo documento (pilastri, glossario, regole di voce).
3. **Fase 1 della roadmap:** il motore di combattimento, i bot di simulazione e una UI minima, fino al Gate 1.
