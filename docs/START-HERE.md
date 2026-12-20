# AES ALIENUM / Primo combattimento

Apri questa cartella in Claude Code accanto al tuo progetto. Se usi una chat, allega il contenuto estratto e comincia dal testo seguente.

## Prompt per Claude

Leggi docs/GDD-v01.md, in particolare §§5, 6.5, 11, 12, 13 e 14. Guarda art/combat-v02.png per lo stile e art/layout-only-v01.png solo per la disposizione dei componenti. Segui docs/ART.md per la nuova direzione. Ricontrolla numeri e regole sul GDD. Le immagini non sono una specifica di bilanciamento.

Ispeziona il repository e riusa i tipi e i comandi che esistono già. Il primo obiettivo è rendere giocabile un solo incontro a mano iniziale controllata, Augur, Gladiator e Medicus contro Subura Cutter e Vigiles Enforcer. Lavora in tre passaggi verificabili.

1. Implementa il motore TypeScript puro e deterministico per questo incontro, il catalogo minimo e un test di regressione che usi tests/opening.json. Rispetta gli slot logici anche quando l’ordine sullo schermo cambia. I nomi degli ID del file sono alias da mappare. Se mancano regole, annota le ipotesi e isola i valori provvisori. Non introdurre servizi remoti per la partita locale.
2. Fissa il confine tra motore e UI descritto in docs/INTERFACE.md. Realizza una sola scena React con componenti indipendenti e dati di prova, poi collega lo stesso schermo al motore. Mantieni le regole fuori da React. Integra ui/tokens.css e usa segnaposto indipendenti per le immagini mancanti. Testi inglesi, selezionabili e aggiornabili. Non usare un PNG di tutta la schermata come interfaccia.
3. Completa l’incontro fino alla vittoria o sconfitta e aggiungi un riavvio deterministico. Verifica input, leggibilità e selezione del bersaglio. Restituisci comandi di avvio e test, esiti effettivi, screenshot a 1920 × 1080 e lista degli asset mancanti con dimensioni reali, punto di ancoraggio e stati. Evidenzia eventuali divergenze dal GDD. Fermati prima di estendere il lavoro a mappa, Domus e campagna.

## Criterio di uscita

Chi gioca vede chi agisce, cosa farà l’avversario e come cambia il prossimo turno prima di confermare. Si può scegliere un bersaglio, annullare, giocare una carta, passare e concludere il combattimento. Il test di apertura passa senza richiedere un browser. Le immagini si possono sostituire senza cambiare il motore.
