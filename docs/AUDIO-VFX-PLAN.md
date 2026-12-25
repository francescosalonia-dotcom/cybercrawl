# Fase 5 · Audio ed effetti di combattimento

Approvato il 2026-12-23 con le proposte V1–V8 (DECISIONS §H). Fette E0–E2 fatte (C101); al **Gate 6** la direzione è cambiata (C102). Fuori: Net Dive e Steam.

## Direzione (rivista al Gate 6, 2026-12-24, C102)

- **Visiva: il segnale che si rompe.** Tagli segmentati, tracce dati ad angolo retto, righe d'immagine che scivolano, blocchi di pixel, celle di corazza, scintille da cavo. Forme nette, giallo acido solo dove c'è qualcosa da leggere. Niente viola, ciano, ologrammi (ART.md) e mai sangue rosso.
- **Sonora: elettronica cibernetica e industriale.** Impianti, servomotori, corrente, linee dati, sub. Roma resta nella campana, nella folla e nel corno, sentiti attraverso un feed. Niente doppiaggio.
- **Colpi, parate, cure e abbattimenti usano gli effetti ufficiali** dell'arte (REQ-083, 084, 085, consegnati il 2026-12-24); i segni in codice restano come riserva e per ciò che dipende dalla scena: linee fra alleati, cornici, rintocchi, campo che si scurisce.

| Famiglia | Classe | Segno | Suono |
|---|---|---|---|
| Blade | Gladiator | Taglio che esce di registro, scintille | Lama alimentata, filo che vibra |
| Net | Augur | Traccia dati, immagine strappata, mirino | Pacchetto dati, scarica |
| Med | Medicus | Ago, battito sul monitor, gocce quadrate | Iniettore, pressione |
| Crowd | Mimus | Fronti d'onda, livelli che saturano | Arma sonica, feed della folla |
| Forge | Faber | Nucleo di plasma, urto esagonale, scorie | Rivetto al plasma, lamiera |
| Shadow | Speculator | Serrande che si chiudono, un taglio | Segnale tagliato, colpo soppresso |

I nemici aggiungono *blunt* (mazze, scudi) e *shot* (balestre, armi da fuoco). Una carta senza parola chiave usa la famiglia della sua classe (il Gladiator: *blunt*).

## Fette

| Fetta | Alla fine | Stato |
|---|---|---|
| E0 · Ritmo | Strisce corrette, colpi in sequenza, pannello impostazioni | Fatta |
| E1 · Colpi | Le figure si muovono, famiglie di segni, Block distinto dal danno | Fatta |
| E2 · Suoni di combattimento | Colpi, stati, nemici e folla, con varianti | Fatta |
| **Gate 6** | **Prova dell'apertura e di Brutus Kael** | **2026-12-24: più cibernetico, musica a costo zero, effetti ufficiali dall'arte** |
| Revisione | Suoni, segni e prima musica nella nuova direzione (C102) | Fatta, da provare |
| E3 · Momenti chiave | Sync (filo fra i due alleati), Combo, Interrupt, Flatline, Toll a ogni tick, Stabilize, Furor, morte | Fatta (C103) |
| E4 · Luoghi vivi | Pioggia, vapore, polvere e luci sui fondali, con gli ambienti sonori | Fatta (C104) |
| E5 · Musica | Otto brani, tre strati in combattimento (calma, tensione, Flatline) | Fatta (C105) |
| E6 · Boss | Entrata, cambio di fase e firma dei cinque boss | Fatta (C106) |
| E7 · Fuori dal combattimento | Carte, tesserae, Kalends, Damnatio, epiloghi, firma della Lares | |
| E8 · Rifinitura | Volumi uniformi, prestazioni a 1080p e 4K, accessibilità | |

Richieste all'arte dopo il Gate 6: Stabilize, Furor e morte (REQ-086) e 18 pose per le sei classi (attacco, colpo subito, caduta: REQ-087, 088), in coda dal 2026-12-24. Con E6, dal 2026-12-25: 15 pose per i cinque boss (REQ-089) e le loro cinque firme (REQ-090).

## Regole

1. **Il giocatore non aspetta mai.** Una nuova azione chiude subito la sequenza in corso. Azione normale ≤ 0,9 s, momento raro ≤ 1,6 s, movimento ridotto ≤ 0,45 s.
2. **Nessuna informazione solo sonora.**
3. Lampi: mai più di tre al secondo, e si spengono.
4. Movimento ridotto: restano numeri, icone e suoni; spariscono vibrazione, spostamenti ed effetti.
5. L'audio parte al primo clic o tasto (regola dei browser). Ogni errore audio finisce nel silenzio, mai in un errore di gioco.
6. Effetti ≤ 4 ms per fotogramma con quattro nemici a 1080p.
7. **Il repository è pubblico:** solo suoni sintetizzati qui o CC0. Librerie che vietano di distribuire i file come suoni sciolti (Sonniss, ElevenLabs) non ci entrano.

## Come funziona

```
eventi del motore → fx/cues.ts (puro) → elenco di segnali con un tempo
                       ├─ game/store.ts   pose, spostamenti, numeri, PS mostrati all'impatto
                       ├─ fx/marks.ts     segni su Canvas 2D (FxCanvas), o il foglio dell'arte se c'è
                       └─ audio/sounds.ts quali suoni, a che volume → audio/play.ts (Web Audio)
```

- Un evento nuovo del motore va in `CUED_EVENTS` o in `SILENT_EVENTS`; un nemico nuovo in `ENEMY_FAMILY` (`fx/styles.ts`). `tests/cues.test.ts` lo pretende.
- **Boss:** firma e mosse che la portano in `BOSSES` (`fx/styles.ts`), entrata in `buildEntrance` (`fx/cues.ts`), disegno in `bossMark` (`fx/marks.ts`) finché non arriva `fx.boss.<nome>`, suoni `enter.<nome>` e `sign.<nome>`. Un boss nuovo vuole una riga in `BOSSES`, un `title` e i due suoni: il test lo pretende.
- **Suoni:** ricette in `tools/audio/recipes.ts`, `pnpm audio` (serve ffmpeg, `--only=hit.` per una parte) scrive `public/assets/audio/*.ogg` e `audio.json` con origine e licenza. Per sostituire un suono a mano: file al suo posto e `"origin": "file"` in `audio.json`; il generatore non lo tocca più. Il bilanciamento fra i suoni sta in `audio/sounds.ts`.
- **Musica:** `pnpm audio:music` (`tools/audio/music.ts`) scrive `public/assets/audio/music/`. Gli strati di un brano partono insieme e girano senza stacco; `audio/score.ts` (puro) decide brano e livelli dallo stato, `audio/music.ts` li suona. Uno strato deve durare un sottomultiplo esatto del primo. Brani: `domus`, `road` (viaggio, con l'Alert), `fight`, `march`, `crypt` (scontri dei Lustra I, II, III), `boss`, `defeat`, `ending`. `--only=march,crypt` ne rigenera alcuni; i primi tre (`fight`, `boss`, `domus`) si generano sempre insieme.
- **Luoghi:** `fx/places.ts` è l'elenco, un luogo per fondale di combattimento: posizioni di lampade, fiamme, grate e riflessi in pixel del palco (1920 × 616) e i suoni con il loro livello. `fx/weather.ts` lo disegna in funzione del tempo, `audio/ambience.ts` lo suona. `pnpm audio:ambience` (`tools/audio/ambience.ts`, circa 30 secondi) scrive `public/assets/audio/ambience/`. Un fondale nuovo, o ridisegnato dall'arte, vuole la sua voce aggiornata; `tests/cues.test.ts` pretende che ci sia.
- **Impostazioni** del dispositivo in `localStorage` (`game/settings.ts`), fuori dal salvataggio. Tasto O.
- Formato Ogg Opus: i browser che non lo decodificano (Safari non recenti) restano muti.
