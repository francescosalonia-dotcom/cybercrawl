# AES ALIENUM · memoria del progetto

Deckbuilding roguelite tattico, Roma cyberpunk 2111. Il giocatore è il capofamiglia (Decima Vettia) che manda tre clienti a combattere per pagare un debito. Documenti di riferimento: `docs/GDD-v01.md` (meccaniche, fonte principale), `docs/ART.md` (identità visiva v0.2, fonte principale per l'arte), `docs/INTERFACE.md` (confine motore/UI), `docs/DECISIONS.md` (registro decisioni e incongruenze), `docs/PLAN.md` (piano e stato), `docs/HONORES-PLAN.md` (Fase 4 Honores: Lustra II–III, finali, Endless; fette M0–M21).

## Stato

- **Fase corrente:** Fase 3, **Cursus** (piano: `docs/CAMPAIGN-PLAN.md`, fette L0–L21, decisioni Cursus D1–D16 in DECISIONS §F). Fatto: L0 (ciclo del Lustrum nello stato, orologi del mondo, Kalends di fila ed Exactores, salvataggio v4, C45), L1 (mappe generate a tre atti con bivi, `mapgen.ts`, mappa salvata nella run, tipi nascosti negli atti successivi, contratto provvisorio *street job*, C46), L2 (bacheca del Tablinum con tre contratti ricavati dallo stato, firma, Preparazione con scelta della squadra, compenso ed Extract al 40%, sigilli dei patroni in coda all'arte, C47), L3 (quattro munera per Lustrum con il Target del Lustrum provvisorio *The Ludus Gate*, fine Lustrum, Damnatio Memoriae con schermata e casata nuova che tiene il profilo, Starter Trio a credito, `pnpm sim:campaign`, C48). Tappa A chiusa. L4 (Vigiles Alert pieno: rinforzi a 30, pattuglie élite a 60, Lockdown a 100, bottino +10% ogni 20, Alert di partenza dall'Invidia, C49), L5 (Prototype per rarità spostata dall'Alert, élite con due offerte, 12 Prototype nuovi, C50), L6 (zaino a 12 slot, 4 consumabili usabili in combattimento con `useItem`, 8 Votive, 2 shard, C51), L7 (8 Curio con una tessera per cliente per atto, d6 + statistica, C52), L8 (versioni + di 43 carte, Refine al Latibulum, Upgrade in Fabrica, Black Market e Ferrer, C53), L9 (9 nemici nuovi, 18 incontri del Lustrum I nelle fasce §5.9, cinque template, C54). Tappa B chiusa. L10 (carte della Domus a inizio Interlude, 18 di casa e 12 di run, effetti alleanza, recluta, orologio, oggetto, tratto e cicatrice; Fortuna e bruciare le tesserae, C55), L11 (Atrium con reclute Nexi, Auctorati e Vets, roster a 5 con panchina, tratti §6.9, udienze con 8 scene, C56), L12 (sei impianti e Load, Valetudinarium con Fit, Remove, Treat a Scar e Detox, pegno Claudia, mantenimento Aurum, Cicatrici Crushed Arm, Hollow Look e Blind Eye, quarta Cicatrice, C57), L13 (Manes con le ultime parole, lutto, Memoria, Engram con il difetto Echo, 8 Imagines nell'Atrium, Lararium, talenti ai livelli 2 e 4, C58), L14 (soglie degli indicatori §9.1, carte Crisis, Collegia Uprising e Father's Ledger, Subura, Forum e Thermae, C59). Tappa C chiusa. L15 (Clamor 0–20 nel combattimento con indicatore e anteprima, compenso Spectacle, footage al Forum, C60), L16 (Brutus Kael a fasi con voto della folla e Call Gladiators, template The Ludus, Comitia I, C61), L17 (bilanciamento del Lustrum I con tabella D14 in `sim:campaign`, Rest 40% sui contratti, compensi −25%, Brutus 300 PS; Lustrum chiuso all'88%, fuori fascia per la regola delle tre Kalends di fila, C62). Tappa D chiusa: Gate 3 = playtest di Francesco su un Lustrum intero. Tappa E avviata (2026-12-21): L18 (Mimus, sesta classe: Clamor come costo con `clamorCost`, passiva Stage Presence, 16 carte, sblocco al primo Spectacle vinto, C66), L19 (Faber, quinta classe, e costrutti: unità alleate senza mazzo sulla timeline, al massimo 2, distrutte senza Flatline; passiva Field Rig, 16 carte, sblocco con l'apprendista di Gallus, C67), L20 (Speculator: un intento in più visibile, bottino +15%, estrazione di emergenza una volta a munus anche in Lockdown, denari intascati in combattimento con `op: 'loot'`, 16 carte, sblocco al primo contratto vinto a Ostia, C68), L21 (`pnpm sim:parties` sulle 20 squadre di tre classi, cure ritoccate, bot che usa lo zaino; fuori dal minimo restano le squadre con l'Augur e senza Medicus, C69). Tappa E chiusa. Medicus depotenziato su richiesta di Francesco (cure circa dimezzate, C70). In parallelo, **ridisegno dell'Interlude** alla Citizen Sleeper (`docs/INTERLUDE-REDESIGN.md`, fette I1–I4): I1 vista città e vista luogo (C63), I2 motore delle Opere con Father's Ledger e Vell's Offer (C64), I3 le altre sei Opere del Lustrum I (C65), I4 occasioni che decadono, bot delle Opere in `sim:campaign` (C71). **Tutorial della prima run** (C75, 2026-12-22): la Lares evidenzia e spiega ogni componente dal Domus alla chiusura del Munus Zero; lezioni in `src/content/src/data/munera/tutorial.json`, chiavi dei componenti in `src/app/src/game/guide-targets.ts`. Un componente nuovo o spostato nelle schermate della prima run: controlla che il suo selettore esista ancora (`pnpm smoke:meta` fallisce se una lezione non trova il bersaglio).
- **Fase 4 Honores avviata** (piano `docs/HONORES-PLAN.md`, decisioni H1–H14 in DECISIONS §G, approvato il 2026-12-22): via alla Tappa F (M0–M3); la Tappa G aspetta il playtest del Lustrum I. Fatto: M0 (`sim:campaign --lustra=3`, nemici +6% per Lustrum sopra il `tier` del contratto, C77), M1 (alleanze dai contratti, offerta garantita, pagamento del capitale, pannello Paths, salvataggio v5, C78), M2 (scene lunghe e Comitia I–III come dati, munus finale *The Last Gate*, Exile ed epilogo, C79), M3 (slot di loadout ai livelli 3 e 5, 12 capstone al livello 6, rimpiazzi al livello del Lustrum, C80). Tappa F chiusa.
- **Difficoltà del Lustrum I** (C76, 2026-12-22): Damnatio dopo due Kalends saltate di fila, interessi al 3%, debito −10% per ogni casata caduta (massimo −30%). Obiettivo: giocatore medio (`mixed`) circa 50% alla prima casata, poi in salita; si misura con `pnpm sim:career`.
- **Fase precedente:** Fase 2, **Munus Zero** (piano: `docs/MUNUS-ZERO-PLAN.md`, fette S0–S9, decisioni D1–D15). Gate 1 chiuso. Fatto: S0 (stato di gioco e salvataggio IndexedDB, C21–C24), S1 (run, mappa del Munus Zero, combattimenti che portano PS e Stress da un nodo all'altro, debrief, C25–C27), S2 (kit a inizio run, preset della Lares, carte della run con aggiungi/sostituisci/lascia, 6 Prototype, C28–C29), S3 (mani pilotate al primo tentativo, battute della Lares, salvataggio v2, C30–C32), S4 (Latibulum con Rest, Calm, Extract; afflizioni fino a fine munus, C33–C34), S5 (carte evento con condizioni ed effetti, *The Quiet Tax* al nodo 4, frecce al posto dei numeri, C35–C36), S6 (Flatline pilotata al nodo 5, Cicatrice scritta Cold Lungs, effetti di 5 Cicatrici, C37–C38), S7 (Target Optio + Enforcer, bottino, debrief con compenso, XP, livelli e Prototype in attesa, salvataggio v3, C39–C40), S8 (Interlude con tesserae, Tablinum e Fabrica, Kalends, Lustrum I, C41–C42), S9 (sostituti a credito per i morti, `pnpm sim:run`, taratura al 68% di completamento al primo tentativo, C43–C44). Munus Zero completo, Gate 2 chiuso (2026-12-20). Difficoltà punitiva confermata; l'arte arriva in parallelo, con ingombri segnaposto e richieste in `art/REQUESTS.md`. Le PR delle fette le unisce Claude quando sono verdi (Francesco, 2026-12-20).
- v0.2 (2026-12-20): tooltip parole chiave, mano a ventaglio oltre 4 carte, vista pianificazione delle mani (DECISIONS C13–C16); pesca della mano successiva a fine turno (C18); decisioni A1–A4, A9, A11 applicate (Shield Bash, mazzi da 8, fazione Vigiles, Strain dei Program); bilanciamento Gate 1: apertura con 2 rinforzi e scontro élite `vigiles-optio` nelle fasce §5.9 (C19).
- Test: 343 verdi (clienti di alto livello, tutorial della Lares, stazza dei personaggi, sei classi, Speculator ed estrazione di emergenza, Faber e costrutti, Mimus e Clamor come costo, Opere del Lustrum I, Opere, bilanciamento L17, Brutus Kael e Comitia I, Clamor e Spectacle, soglie degli indicatori, città, Devotio, morte ed eredità, Imagines, talenti, Echo, cromo, Valetudinarium e Cicatrici, Atrium, reclute e tratti, eventi della Domus, Fortuna e bruciare, incontri del Lustrum I nelle fasce §5.9, carte +, Black Market, Ferrer, Refine e Upgrade, Curio, zaino, consumabili e Votive, rarità dei Prototype, Vigiles Alert e soglie, ciclo del Lustrum, Damnatio e Starter Trio, contratti e Preparazione, generatore di mappe su 10.000 semi, Cursus e orologi, debrief e Target misurato dallo stato reale della run, fasce §5.9, stato di gioco, salvataggio, run, mazzi, pilotaggio e Lares, rifugio, eventi, Flatline pilotata e Cicatrici, Interlude, tentativi e sostituti, fascia di completamento D13). Smoke test Playwright verdi (combattimento e meta). Asset: sfondo Subura, 5 sprite e 13 carte dall'arte (branch art/subura-idle e art/opening-cards uniti); il resto segnaposto (vedi `docs/ASSET-INVENTORY.md`).

## Comandi

```bash
pnpm install
pnpm dev                 # http://localhost:5173 = gioco (titolo/Domus) · ?lustrum=1&munus=N[&damnatio=1][&comitia=1|2|3][&homeevent=<id>][&interlude=1][&level=1..6][&mimus=1][&faber=1][&speculator=1] = casata di prova nel Lustrum (caduta) · ?encounter=subura-opening|vigiles-optio|subura-crowd|ludus-brutus|<id del Lustrum I> = banco di prova del combattimento · ?seed=N · ?motion=reduced
pnpm test                # vitest: regressione opening.json, parole chiave, bot
pnpm typecheck           # motore/contenuti/sim + app
pnpm sim --runs=1000 [--bot=heuristic] [--encounter=subura-crowd]
pnpm sim:run --runs=1000 [--bot=greedy] [--attempts=6]   # Munus Zero per tentativo (fascia D13)
pnpm sim:campaign --houses=500 [--lustra=3] [--bot=greedy|mixed] [--swap=augur:mimus|augur:faber|augur:speculator]   # casate intere nel Lustrum I, tabella D14 (C62); --swap cambia la classe di un cliente
pnpm sim:career --players=300 [--bot=mixed] [--houses=4] [--jobs=4]   # Lustrum I per tentativo: Munus Zero, poi casata dopo casata sullo stesso profilo (C76)
pnpm sim:parties --houses=150 [--only=gladiator+augur+faber] [--shard=1/4]   # le 20 squadre di tre classi nel Lustrum I contro la fascia D14 (C69)
pnpm bands [--runs=100] [--filter=l2-]                   # fasce §5.9 di ogni incontro del Lustrum I
pnpm replay              # apertura §5.8 evento per evento
pnpm validate:content    # Zod + riferimenti incrociati
pnpm assets              # rigenera docs/ASSET-INVENTORY.md e verifica i file
pnpm screenshots         # con pnpm dev attivo: smoke test + screenshot (CHROME_PATH=...)
pnpm screenshots:ui      # con pnpm dev attivo: tooltip, ventaglio, vista pianificazione
pnpm smoke:meta          # con pnpm dev attivo (LESSON_SHOTS=1 salva ogni passo del tutorial): tutorial della Lares, nuova casata, salvataggio, ricarica, mappa, nodi 1–2 giocati da tastiera, kit, ricompensa, rifugio, evento, nodo 5 con la Flatline, Target e debrief, Interlude con Fabrica, Kalends e Lustrum I, bacheca dei contratti e mappa generata, Lockdown, zaino su mappa e in combattimento, Curio, Black Market, Ferrer, Refine, Target del Lustrum, Damnatio e casata nuova, carta della Domus, Fortuna, reclutamento nell'Atrium, Valetudinarium, Imagines, Lararium e città, indicatore del Clamor, Comitia I, Brutus Kael, casata con il Mimus, casata con il Faber ed estrazione di emergenza dello Speculator
```

## Repository

Repo condiviso github.com/francescosalonia-dotcom/cybercrawl. Il codice sta in `src/` e `tests/`; `art/` e i file in `public/assets/{environments,characters,...}` li produce l'arte (GPT): non modificarli. Lavora su branch e apri PR, mai push su main.

**Coda richieste arte:** `art/REQUESTS.md` (regola anche in `AGENTS.md`, letto da GPT/Codex). Quando introduci un asset nuovo nel manifest, aggiungi lì una richiesta con chiave, scopo, specifiche e priorità; quando l'arte la segna `delivered`, verificala in gioco e segnala `verified`. Un'unità senza arte può usare lo sprite di un'altra con il campo `standIn` del manifest: alla consegna della chiave `runtime` il gioco passa da solo all'arte nuova.

## Architettura (non negoziabile)

```
src/engine        regole pure (combat.ts; meta.ts/game.ts/save.ts per casata, profilo e salvataggio; run.ts per la run, reduceGame; mapgen.ts per le mappe generate; cursus.ts per bacheca, Damnatio e casata nuova; alert.ts per le soglie del Vigiles Alert; rewards.ts per le offerte per rarità; items.ts per zaino, consumabili e Votive; curio.ts per i Curio; nodes.ts per Black Market, Ferrer e carte +; clocks.ts per gli orologi del mondo; events.ts per condizioni ed effetti delle carte evento; domus.ts per Interlude, tesserae e Kalends; atrium.ts per reclute, udienze, tratti e salari; chrome.ts per impianti, Load, pegno e Cicatrici; legacy.ts per Manes, Engram, Memoria, Imagines e talenti; thresholds.ts per le soglie degli indicatori; alliances.ts per lo standing con le forze; endings.ts per le strade verso i finali; scenes.ts per scene lunghe e Comitia; opera.ts per le Opere dell'Interlude). Nessun import da UI, content o browser. reduce(state, action) → { state, events }
src/content       dati JSON + schemi Zod + buildCatalog(). Nessuna logica di regole.
src/sim           bot random/greedy/heuristic, report di bilanciamento, playRun (run intera).
src/app           Vite + React + Zustand. Legge il motore tramite present.ts (adattatore). Nessuna regola in React.
public/assets/    arte runtime; public/assets/manifest.json è l'unica fonte delle chiavi. Importata via import.meta.glob (publicDir disattivata).
art/              di proprietà dell'arte (GPT): reference, manifest di produzione, art/*.runtime.json letti da app/src/game/assets.ts.
tests/            regressione degli scenari tests/scenarios/opening.json e flatline.json + test per parola chiave.
```

Regole operative:

1. Lo stato di combattimento è JSON puro. Niente classi, funzioni o riferimenti circolari. Il motore non muta mai lo stato in ingresso.
2. Tutta la casualità passa da `state.rng` (seed + cursore). Mai `Math.random` nel motore. I bot usano un RNG separato.
3. Una regola nuova = una funzione nel motore + un test in `tests/keywords.test.ts` + una riga in `docs/DECISIONS.md` se il GDD non è esplicito.
4. Un contenuto nuovo (carta, nemico, intento, incontro) = solo JSON in `src/content/src/data`. Se serve un nuovo tipo di effetto, aggiungi un `op` a `Effect` (engine/types.ts), allo schema Zod e a `applyEffectTo`.
5. Valori di bilanciamento provvisori: `src/engine/src/rules.ts`, marcati PROVISIONAL.
6. Le anteprime usano `engine.preview` su una copia. La UI mostra solo informazioni pubbliche: la mano successiva sì (si pesca a fine turno, DECISIONS C18), l'ordine del mazzo di pesca mai.
7. La UI risolve l'arte per chiave (`artUrl`). Per sostituire un asset: file in `public/assets/<percorso>` con `"status": "final"` nel manifest (poi `pnpm assets`), oppure una voce in `art/*.runtime.json` con la chiave `runtime` del manifest. Uno sprite di unità richiede anche statura e altezza della testa in `src/app/src/game/stature.ts` (C73).
8. Aggiorna questo file e `docs/DECISIONS.md` a fine di ogni fase; esegui `pnpm test` e `pnpm typecheck` prima di dichiarare finita una modifica.

## Glossario minimo (GDD §3)

Munus (pl. munera) contratto/run · Domus base · Kalends scadenza del debito · Aes debito · Tempo unica risorsa di combattimento · Toll timer di morte dopo la Flatline · Flatline 0 PS · Furor cyberpsicosi · Strain Stress immediato di una carta · Numen (pl. numina) programma · Numinet la rete · Ferro/Aurum cromo economico/di status · Vigs i Vigiles · Subura il quartiere.

## Regole di voce (tutti i testi di gioco sono in inglese)

- Un latinismo per frase al massimo. Plurali latini solo per gentes, munera, numina, manes, imagines, tesserae, nexi, auctorati.
- Testi brevi: testo carta in una o due frasi, scelta ≤ 4 parole, dialogo ≤ 14 parole.
- Crudo sì, esplicito no.

## Direzione artistica (ART.md v0.2) in breve

- Almeno 50% cyberpunk in ogni soggetto, di più per Numinet, impianti e combattimento (Augur 25/75, Subura 35/65).
- Inchiostro fine, grana di carta, pioggia, travertino, stoffe rattoppate. Un solo accento giallo acido `--aes-sulfur #d5eb19`. Niente viola, niente ciano, niente ologrammi.
- Nessun testo nelle immagini. Fondale vuoto, figure trasparenti separate, effetti e UI indipendenti.
- Mai usare uno screenshot completo come interfaccia.

## Convenzioni di codice

TypeScript strict con `noUncheckedIndexedAccess`. ID di contenuto `classe.nome-carta` in kebab-case. ID di istanza carta `unitId.cN`. Eventi di dominio in PascalCase (`CardPlayed`, `UnitFlatlined`). Testi UI in inglese, documentazione in italiano.
