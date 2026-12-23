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
- **Outfit**: almeno 3 proposte con una spiegazione; salvataggio e condivisione come immagine.
- **Lavaggio**: 1 o 2 settimane; il capo torna disponibile da solo.
- **Amici**: bacheca con "mi piace" e commenti, visibilità "amici" o "solo io".
- **Idee · Profumo per occasione**: consiglio di famiglia olfattiva, note e intensità per scuola, lavoro,
  sera, sport, appuntamento, mare.
- **Idee · Outfit da screenshot**: carica lo screenshot di un outfit visto sui social, l'app trova tipo e
  colori e propone capi simili (dal tuo guardaroba e con link di ricerca nei negozi).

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

## Note

- I dati (capi, foto, outfit, post) restano nel telefono del browser, in IndexedDB.
- La pubblicazione su GitHub Pages avviene da sola a ogni push su `main` (vedi `.github/workflows/deploy.yml`).
- L'analisi delle foto (tipo e colori) gira nel telefono, senza servizi esterni.
- Il login con Google e la sincronizzazione fra telefoni non sono attivi.
