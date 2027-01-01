# Stilista

App per il guardaroba personale: aggiungi i capi da una foto, l'app trova tipo e colori, propone outfit,
gestisce il lavaggio e condivide le idee con gli amici.

## Sito pubblicato

https://matthiasdantone-3ds.github.io/Stylist/

## Come si usa in locale

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # controllo dei tipi e build nella cartella dist
```

## Funzioni

- **Guardaroba**: foto del capo, tipo e colori principali e di accento trovati da soli.
- **Guardaroba · Togli lo sfondo con AI**: toglie lo sfondo anche se il bordo della foto non è uniforme.
  È facoltativo: la prima volta scarica il modello (4,6 MB) e lo salva nel telefono.
- **Outfit**: almeno 3 proposte con una spiegazione; salvataggio e condivisione come immagine.
- **Lavaggio**: 1 o 2 settimane; il capo torna disponibile da solo.
- **Amici**: bacheca con "mi piace" e commenti, visibilità "amici" o "solo io".
- **Idee · Profumo per occasione**: consiglio di famiglia olfattiva, note e intensità per scuola, lavoro,
  sera, sport, appuntamento, mare.
- **Idee · Outfit da screenshot**: carica lo screenshot di un outfit visto sui social, l'app trova tipo e
  colori e propone capi simili (dal tuo guardaroba e con link di ricerca nei negozi).

## Togliere lo sfondo con la AI

- Pulsante **Togli lo sfondo con AI** nella schermata "Aggiungi un capo". Il modello si scarica solo quando
  si preme il pulsante, con una barra di avanzamento, e il service worker lo salva nella cache (versione
  `stilista-v2`). Niente CDN e niente server: dopo il primo download funziona anche senza rete.
- L'elaborazione gira in un Web Worker (`src/lib/bgRemove.worker.ts`) con
  [onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web) (licenza MIT), solo WebAssembly a 1 thread
  (nessun `SharedArrayBuffer`, nessun header COOP/COEP). WebGPU non si usa: u2netp ha MaxPool con ceil e
  onnxruntime-web WebGPU non lo supporta; così il runtime scaricato è ~14 MB invece di ~30 MB.
- Modello: **u2netp** (versione piccola di U²-Net), file `public/models/u2netp.onnx`, 4.574.861 byte
  (4,57 MB), licenza **Apache-2.0**. È la copia di `u2netp.onnx` distribuita da rembg, presa da
  https://huggingface.co/edgetools/u2netp (SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`).
  Il file non sta nella repo (è pesante): `npm run build` lo scarica con `scripts/fetch-model.mjs` e
  controlla lo SHA-256. La copia della licenza è in `public/models/LICENSE.txt`.
  Se usi il modello, cita:
  Qin, Zhang, Huang, Deheghan, Zaiane, Jagersand, "U2-Net: Going Deeper with Nested U-Structure for Salient
  Object Detection", Pattern Recognition 106, 107404 (2020).
- La maschera del modello è 320 × 320 (la misura fissa del modello); l'immagine finale è ritagliata sul capo
  con lato massimo 900 px, in WebP con trasparenza (ripiego PNG).
- Se il modello non si carica o l'elaborazione va male, resta la pulizia della Fase 1 (sfondo uniforme con
  bordo morbido e interruttore Originale / Sfondo tolto).
- I file WebAssembly di onnxruntime-web non stanno nella repo: la build li copia da `node_modules` a
  `dist/ort/` con un plugin in `vite.config.ts`.
- Header di sicurezza aggiornati in `vite.config.ts`: `script-src` include `'wasm-unsafe-eval'` e
  `worker-src 'self' blob:`.

## Sicurezza

- La password non si salva mai in chiaro: solo un hash lento e salato (PBKDF2-HMAC-SHA-256, 210.000 giri,
  salt casuale da 16 byte per ogni utente). Il vecchio formato SHA-256 viene aggiornato al primo accesso.
- L'accesso confronta l'hash, non il testo. Dopo 5 errori l'account si blocca con attesa crescente
  (30 secondi, 1 minuto, 2 minuti… fino a 30 minuti).
- Sessione con token casuale da 256 bit e scadenza dopo 12 ore.
- Regole di accesso per riga: ogni schermata vede solo i capi, gli outfit e i post del proprietario;
  "mi piace", commenti e pubblicazione controllano il permesso prima di cambiare i dati.
- Input controllati: testi ripuliti e limitati, solo immagini con limite di 12 MB, solo link http/https.
- Header di sicurezza nella build (Content-Security-Policy, X-Content-Type-Options, Referrer-Policy).
- Nessuna chiave o password nel codice: l'app non chiama servizi esterni con credenziali.
- Privacy: l'utente può scaricare i suoi dati in JSON ed eliminare account e dati.


## Installare l'app sul telefono

Il sito è una web app installabile (PWA): nessun Mac, nessun Xcode, nessun negozio di app.

**iPhone (Matthias):**
1. Apri https://matthiasdantone-3ds.github.io/Stylist/ con **Safari**.
2. Tocca **Condividi** (il quadrato con la freccia in su).
3. Scorri e tocca **Aggiungi alla Home**, poi **Aggiungi**.
4. Apri l'icona "Stylist" dalla Home: parte a schermo intero, senza la barra di Safari.

**Android:** Chrome mostra "Installa app" nel menu in alto a destra.

Cosa rende possibile l'installazione:
- `public/manifest.webmanifest`: nome, nome corto, colore del tema, `display: standalone`, orientamento portrait.
- Icone: `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180x180).
- `public/sw.js`: service worker che salva in cache index, CSS, JS e immagini, così l'app si apre anche senza rete.
  Si registra con `public/register-sw.js`, richiamato da `index.html`.
- Meta tag per iPhone in `index.html` e avviso "Aggiungi alla Home" (`src/components/InstallHint.tsx`).
- `src/app-shell.css`: altezze `100dvh` e margini di sicurezza (safe area) per lo schermo intero.

## Note

- I dati (capi, foto, outfit, post) restano nel telefono del browser, in IndexedDB.
- La pubblicazione su GitHub Pages avviene da sola a ogni push su `main` (vedi `.github/workflows/deploy.yml`).
- L'analisi delle foto (tipo e colori) e la pulizia dello sfondo girano nel telefono, senza servizi esterni.
  Il modello AI si scarica dal sito solo quando si preme il pulsante dedicato.
- Il login con Google e la sincronizzazione fra telefoni non sono attivi.
