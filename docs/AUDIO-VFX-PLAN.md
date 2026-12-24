# Fase 5 · Audio ed effetti di combattimento

Approvato il 2026-12-23 con le proposte V1–V8 (DECISIONS §H). Fette E0–E2 fatte (C101), poi pausa al **Gate 6**. Fuori: Net Dive e Steam.

## Direzione

- **Visiva: inchiostro che si muove, non luci al neon.** Tratti neri e carta, a scatti (15 fotogrammi al secondo), giallo acido solo dove c'è qualcosa da leggere. Ferite in inchiostro nero, mai sangue rosso. Block: schegge di travertino e arresto secco.
- **Sonora: strumenti romani suonati da macchine guaste.** Corno, tibia, organo ad acqua, sistro e tamburi attraverso altoparlanti rotti, ronzii e pioggia. Niente synthwave, niente doppiaggio.

| Famiglia | Classe | Segno | Suono |
|---|---|---|---|
| Blade | Gladiator | Taglio a pennello, scintille | Ferro, pistoni, un colpo grave |
| Net | Augur | Fasce spostate, righe interrotte | Modem, sussurro, corrente |
| Med | Medicus | Gocce, filo di sutura | Iniettore, valvola, battito |
| Crowd | Mimus | Onde d'urto, coriandoli di carta | Megafono, folla |
| Forge | Faber | Rivetti, schegge calde | Martello, servomotore |
| Shadow | Speculator | Macchia che si chiude | Lama corta, stoffa |

I nemici aggiungono *blunt* (mazze, scudi) e *shot* (balestre, armi da fuoco). Una carta senza parola chiave usa la famiglia della sua classe (il Gladiator: *blunt*).

## Fette

| Fetta | Alla fine | Stato |
|---|---|---|
| E0 · Ritmo | Strisce corrette, colpi in sequenza, pannello impostazioni | Fatta |
| E1 · Colpi | Le figure si muovono, famiglie di segni, Block distinto dal danno | Fatta |
| E2 · Suoni di combattimento | Colpi, stati, nemici e folla, con varianti | Fatta |
| **Gate 6** | **Prova dell'apertura e di Brutus Kael con audio ed effetti: stile, volume, musica** | **In attesa** |
| E3 · Momenti chiave | Sync (filo fra i due alleati), Combo, Interrupt, Flatline, Toll a ogni tick, Stabilize, Furor, morte | |
| E4 · Luoghi vivi | Pioggia, vapore, polvere e luci sui fondali, con gli ambienti sonori | |
| E5 · Musica | Otto brani, tre strati in combattimento (calma, tensione, Flatline) | |
| E6 · Boss | Entrata, cambio di fase e firma dei cinque boss | |
| E7 · Fuori dal combattimento | Carte, tesserae, Kalends, Damnatio, epiloghi, firma della Lares | |
| E8 · Rifinitura | Volumi uniformi, prestazioni a 1080p e 4K, accessibilità | |

Richieste all'arte dopo il Gate 6: 18 pose per le sei classi (attacco, colpo subito, caduta), poi 15 per i cinque boss.

## Regole

1. **Il giocatore non aspetta mai.** Una nuova azione chiude subito la sequenza in corso. Azione normale ≤ 0,9 s, momento raro ≤ 1,6 s, movimento ridotto ≤ 0,45 s.
2. **Nessuna informazione solo sonora.**
3. Lampi: mai più di tre al secondo, e si spengono.
4. Movimento ridotto: restano numeri, icone e suoni; spariscono vibrazione, spostamenti e inchiostro.
5. L'audio parte al primo clic o tasto (regola dei browser). Ogni errore audio finisce nel silenzio, mai in un errore di gioco.
6. Inchiostro ≤ 4 ms per fotogramma con quattro nemici a 1080p.
7. **Il repository è pubblico:** solo suoni sintetizzati qui o CC0. Librerie che vietano di distribuire i file come suoni sciolti (Sonniss, ElevenLabs) non ci entrano.

## Come funziona

```
eventi del motore → fx/cues.ts (puro) → elenco di segnali con un tempo
                       ├─ game/store.ts   pose, spostamenti, numeri, PS mostrati all'impatto
                       ├─ fx/ink.ts       segni d'inchiostro su Canvas 2D (FxCanvas)
                       └─ audio/sounds.ts quali suoni, a che volume → audio/play.ts (Web Audio)
```

- Un evento nuovo del motore va in `CUED_EVENTS` o in `SILENT_EVENTS`; un nemico nuovo in `ENEMY_FAMILY` (`fx/styles.ts`). `tests/cues.test.ts` lo pretende.
- **Suoni:** ricette in `tools/audio/recipes.ts`, `pnpm audio` (serve ffmpeg, `--only=hit.` per una parte) scrive `public/assets/audio/*.ogg` e `audio.json` con origine e licenza. Per sostituire un suono a mano: file al suo posto e `"origin": "file"` in `audio.json`; il generatore non lo tocca più. Il bilanciamento fra i suoni sta in `audio/sounds.ts`.
- **Impostazioni** del dispositivo in `localStorage` (`game/settings.ts`), fuori dal salvataggio. Tasto O.
- Formato Ogg Opus: i browser che non lo decodificano (Safari non recenti) restano muti.
