# Confine fra motore e schermata

Il motore locale riceve CombatAction e restituisce lo stato successivo e gli eventi come nel §12.7. Un adattatore trasforma lo stato in dati di presentazione. Il componente React gestisce focus, bersaglio provvisorio e animazioni. Per una partita in corso deve esistere una sola fonte per PS, Stress, mazzi, costi, iniziativa e intenti.

| Componente | Dati in lettura | Interazione |
|---|---|---|
| Timeline | Tick corrente, ordine, Toll, previsioni con grado di certezza | Evidenziare unità e ritorno previsto |
| Campo | ID istanza, lato, slot, risorsa grafica, PS, Block, Stress, stati | Scegliere solo bersagli validi |
| Intento | ID nemico, azione, valore, tick e heavy | Confrontare prima e dopo |
| Mano | Proprietario, carte, costo effettivo, effetto e motivo del blocco | Selezionare, ispezionare, annullare |
| Conferma | Tempo disponibile, cambiamenti e ritorno se si passa | playCard, endTurn, playReaction |

## Anteprima affidabile

Per valutare una carta, chiedi al motore di simularla su una copia immutabile che include lo stato del generatore casuale. Mostra soltanto ciò che è pubblico. Scarta la copia quando cambia il bersaglio. Non consumare casualità, rivelare la pesca futura, riprodurre effetti o aggiornare il salvataggio prima della conferma. Se due carte uguali possono coesistere, separa l’ID di istanza dall’ID del catalogo nell’adattatore e documenta la scelta.

La timeline ha dieci posizioni. Le azioni future che dipendono da decisioni ancora aperte vanno segnalate come stime o lasciate in sospeso. Non codificare i valori dello screenshot. Al tick 0, Somnus da sola e fine turno riportano l’Augur al tick 5. Con Ping, Somnus e Mercurius torna al 7. In entrambi i casi il nuovo intento dell’Enforcer è Shock Net al tick 7.

## Verifiche

1. Il passaggio del mouse su Somnus non modifica lo stato e l’annullamento ripristina la vista. Confermare una volta produce una sola azione.
2. La mano iniziale ha quattro carte. Dopo Mercurius la pesca avviene anche se il giocatore decide di passare subito. Mostrare una motivazione per le azioni indisponibili.
3. Provare sia mouse sia tastiera. Con movimento ridotto il feedback deve restare comprensibile senza vibrazioni o glitch. Affiancare forma, testo o simboli al colore.
4. Verificare a 1080p e 4K. Controllare nomi lunghi, quattro nemici, quattro carte, più stati contemporanei e ordinamento a parità di tick.
5. In un secondo scenario mettere un alleato in Flatline. Tenere separati i bersagli ordinari e quelli di Stabilize. Mostrare il Toll e rimuoverlo dopo il salvataggio.
