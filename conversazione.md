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
