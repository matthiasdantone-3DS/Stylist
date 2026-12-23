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

## Note

- I dati (capi, foto, outfit, post) restano nel telefono del browser, in IndexedDB.
- La pubblicazione su GitHub Pages avviene da sola a ogni push su `main` (vedi `.github/workflows/deploy.yml`).
- L'analisi delle foto (tipo e colori) gira nel telefono, senza servizi esterni.
