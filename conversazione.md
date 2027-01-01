# conversazione.md

Istruzioni per lavorare sulla repo Stylist con Buffy, l'assistente di Freebuff, anche in due o più persone (Matthias, il suo amico e il suo Claude).

## Chi fa cosa

- **Matthias**: decide cosa deve fare l'app, approva le modifiche e prova l'app sull'iPhone.
- **Amico**: propone idee, scrive richieste, controlla il lavoro dal suo account GitHub (se aggiunto come collaboratore).
- **Buffy**: legge il repo, scrive il codice, controlla la build, fa il commit su GitHub e riporta cosa ha fatto.
- **Claude dell'amico**: può scrivere richieste o modifiche. Prima di toccare il codice legge questo file.

Regole comuni:

- Un messaggio, un compito chiaro.
- Nessuno condivide password o chiavi dentro la repo o in chat.
- Ogni modifica che cambia l'app va scritta nella richiesta, con il risultato che si vuole ottenere.

## Struttura della repo

```
Stylist/
├─ README.md                  descrizione, link al sito, funzioni, sicurezza, come installare l'app
├─ conversazione.md           questo file: come si lavora insieme nella repo
├─ index.html                 pagina che apre l'app (meta per iPhone, service worker)
├─ package.json               comandi: npm run dev, npm run build
├─ vite.config.ts             build Vite con percorsi /Stylist/
├─ .github/workflows/deploy.yml   pubblicazione automatica su GitHub Pages
├─ public/
│  ├─ manifest.webmanifest    nome, icone, modalità app
│  ├─ sw.js, register-sw.js   app che si apre anche senza rete
│  ├─ icon-192.png, icon-512.png, apple-touch-icon.png, icon.svg   icone
├─ scripts/gen-icons.mjs      crea le icone
└─ src/
   ├─ main.tsx, App.tsx, styles.css, app-shell.css
   ├─ components/
   │  ├─ InstallHint.tsx      avviso "Metti Stylist sulla Home" su iPhone
   │  └─ ui.tsx               pezzi di interfaccia comuni
   ├─ lib/
   │  ├─ types.ts             tipi dei dati (capo, outfit, post, utente)
   │  ├─ db.ts                salvataggio locale dei dati
   │  ├─ store.tsx            stato dell'app e azioni
   │  ├─ access.ts            permessi: ognuno vede solo i propri dati
   │  ├─ crypto.ts            hash della password (PBKDF2), token di sessione
   │  ├─ validate.ts          controllo degli input e dei link
   │  ├─ analyze.ts           riconosce tipo e colori di un capo da una foto
   │  ├─ color.ts             nomi e confronti tra colori
   │  ├─ outfit.ts            proposte di outfit con spiegazione
   │  ├─ perfume.ts           consiglio profumo per occasione
   │  ├─ similar.ts           capi simili da uno screenshot
   │  └─ share.ts             condivisione delle immagini
   └─ screens/
      ├─ AuthScreen.tsx       accesso e registrazione
      ├─ WardrobeScreen.tsx   guardaroba
      ├─ AddGarmentScreen.tsx aggiungi capo da foto
      ├─ GarmentScreen.tsx    scheda del capo, lavaggio
      ├─ CreateOutfitScreen.tsx crea outfit
      ├─ SavedOutfitsScreen.tsx outfit salvati
      ├─ FriendsScreen.tsx    bacheca amici
      ├─ IdeasScreen.tsx      profumo e outfit da screenshot
      └─ SettingsScreen.tsx   impostazioni e uscita
```

## Come scrivere a Buffy

Una richiesta chiara, con dentro:

1. cosa deve fare l'app (risultato visibile);
2. dove: schermata, file o funzione;
3. cosa non cambiare;
4. una prova per capire se è riuscito.

Esempio:

> Nella schermata Guardaroba aggiungi un filtro per colore. Non cambiare le altre schermate. Alla fine apri la build e dimmi se compila.

Buffy risponde sempre con: cosa ha fatto, cosa non ha potuto fare, ultimo commit, e come usarlo.

## Cosa fa Buffy

- Legge il codice e il README prima di cambiare.
- Scrive pochissimo codice, chiaro, con nomi espliciti, come un senior developer.
- Fa le modifiche piccole, un file per volta, con messaggi di commit chiari.
- Lancia il controllo dei tipi e la build (`npm run build`).
- Controlla che il sito online risponda e abbia la versione nuova.
- Chiede "sì" prima di cambiare qualcosa che cancella dati o che non si può annullare.

## Cosa Buffy deve fare sempre

- Tenere il link al sito in cima al README: https://matthiasdantone-3ds.github.io/Stylist/
- Non mettere chiavi, password o codici segreti nel codice.
- Non rompere le funzioni esistenti: guardaroba, outfit, lavaggio, amici, profumo, outfit da screenshot.
- Non toccare i dati degli altri utenti: ogni utente vede solo i propri capi, outfit e post.
- Controllare gli input (testi, immagini, link) con le funzioni già presenti in `src/lib/validate.ts`.
- Verificare con `npm run build` prima di dire che è finito.
- Proporre una modifica grande con un piano, prima di scriverla.
- Dire sempre la verità: se qualcosa non è stato provato, scriverlo.

## Come passarsi il lavoro

- Ogni cambiamento va fatto con un commit che dice cosa cambia.
- Se una persona cambia idea, scrive la richiesta nuova senza tagliare quella vecchia: l'ultima che arriva vince.
- Prima di riprendere il lavoro di un altro, leggere l'ultimo commit e il README.
- Le decisioni importanti (nome dell'app, cosa vede l'amico, cosa si pubblica) vanno scritte qui sotto, nella sezione Decisioni.

## Decisioni

- App installabile su iPhone dalla Home: https://matthiasdantone-3ds.github.io/Stylist/
- Dati salvati sul telefono di chi usa l'app; nessun servizio esterno obbligatorio.
- Chi lavora nella repo deve essere collaboratore di Matthias sul suo GitHub.

## Cosa ha fatto Buffy

### 2027-01-01 — Fase 1: pulizia foto capo

- Nuovo `src/lib/cleanup.ts`: la funzione `cleanGarment` toglie uno sfondo uniforme (bordo quasi di un solo colore), tiene solo i pezzi grandi del capo, ritaglia stretto sul capo e salva la foto in WebP con trasparenza (PNG come ripiego). Se lo sfondo non è abbastanza uniforme, o se il capo resta troppo piccolo o troppo grande, torna `null` e resta il ritaglio rettangolare di prima.
- `src/screens/AddGarmentScreen.tsx`: ogni bozza tiene la foto originale e quella pulita. Nella scheda compare l'interruttore **Originale / Sfondo tolto** (solo se la pulizia riesce) e si salva la versione scelta. I capi già salvati non cambiano.
- Nessuna funzione esistente tolta o cambiata. Nessun servizio esterno.
- Commit: https://github.com/matthiasdantone-3DS/Stylist/commit/a2b517e8c3008af2905145ee35f4088dc5f7cfd1 (`cleanup.ts`) e https://github.com/matthiasdantone-3DS/Stylist/commit/1670199db02797bfb353436518c2e2322f580432 (`AddGarmentScreen.tsx`).
- Verificato: `npm run build` passa (controllo dei tipi e build Vite).
- Non provato: qualità su foto vere (sfondo bianco, tavolo di legno, muro, capo bianco su bianco, sfondo confuso) e prova su iPhone.

### 2027-01-01 — Fase 2: togliere lo sfondo con la AI

- Pulsante **Togli lo sfondo con AI** in `src/screens/AddGarmentScreen.tsx`: aggiunge la versione con AI accanto all'interruttore **Originale / Sfondo tolto** della Fase 1. Si scarica il modello solo quando si preme il pulsante, con barra di avanzamento. Se la AI non riesce, resta la Fase 1.
- Nuovi file: `src/lib/bgRemove.ts` (ritaglio e maschera), `src/lib/bgRemove.worker.ts` (Web Worker con onnxruntime-web), `src/onnx-env.d.ts`, `scripts/fetch-model.mjs`, `public/models/LICENSE.txt`.
- Modello: u2netp / U²-Net small, `public/models/u2netp.onnx` (4.574.861 byte, Apache-2.0, SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`). Non sta nella repo: `npm run build` lo scarica con `scripts/fetch-model.mjs` e controlla lo SHA-256.
- Runtime onnxruntime-web copiato in `dist/ort/` dalla build (`vite.config.ts`), circa 14,9 MB di WebAssembly. Solo WebAssembly a 1 thread: WebGPU non si usa perché u2netp ha MaxPool con ceil e onnxruntime-web WebGPU non lo supporta.
- `vite.config.ts`: CSP con `'wasm-unsafe-eval'` in `script-src` e `worker-src 'self' blob:`. `public/sw.js`: versione `stilista-v2`, salva in cache anche modello e runtime. `package.json`: aggiunto `onnxruntime-web`.
- La maschera è 320 × 320 (misura fissa del modello, non 512–768); l'immagine finale è ritagliata sul capo, lato massimo 900 px, WebP con trasparenza (PNG come ripiego).
- Commit: https://github.com/matthiasdantone-3DS/Stylist/commit/51828bff4dc6931be7e85100350732d0755ea15e (runtime e worker), https://github.com/matthiasdantone-3DS/Stylist/commit/66024cdc02177b69d238b5df313ac049e409640f (pulsante AI e licenza), https://github.com/matthiasdantone-3DS/Stylist/commit/436a2668de085e449aba4c54c3392497923ce21f (README), https://github.com/matthiasdantone-3DS/Stylist/commit/bf7771b45a7c9bcbcb18bac6d41f2ce8200a2c09 (solo runtime WASM, meno peso). README aggiornato con funzione, licenza Apache-2.0 del modello e cosa serve.
- Verificato in locale: `npm run build`; prova in browser su due foto di prova (sfondo non uniforme e sfondo uniforme): la AI toglie lo sfondo, Originale / Sfondo tolto continuano a funzionare, il capo si salva.
- Verificato sul sito pubblicato (prova automatica in browser vero, schermo 390×844, cache svuotata): il pulsante **Togli lo sfondo con AI** funziona; `models/u2netp.onnx` (4.574.861 byte, SHA-256 atteso) e i file `ort/` arrivano da https://matthiasdantone-3ds.github.io/Stylist/ con HTTP 200; il service worker attivo è `stilista-v2`; il capo si salva nel guardaroba; i pulsanti della Fase 1 ci sono. Il file wasm grande non è ancora comparso nella cache del service worker (GitHub Pages tiene in cache `sw.js` per qualche minuto); per questo ho aggiunto in `public/sw.js` `event.waitUntil` sul salvataggio in cache, pubblicato con commit https://github.com/matthiasdantone-3DS/Stylist/commit/8e2797f9e7ffd9cc2604a0e65d5e793094eaf142.
- Resta da provare su un iPhone vero: memoria e velocità di Safari con il modello AI, uso offline dopo il primo download, fotocamera, qualità su foto vere di capi (bianco su bianco, sfondi complessi, manichini).
