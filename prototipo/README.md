# Prototipo guardaroba

Prototipo separato dall'app in `src/`. Serve come base per le regole degli outfit e per il voto in stelle.

- `regole.js`: regole di armonia, punti, soglie e scelta degli outfit. Non dipende dalla pagina, quindi si può riutilizzare.
- `index.html`: la pagina. Dati, foto e lettura delle foto usano funzioni degli artefatti Claude (`window.claude`). Fuori da Claude funzionano solo i capi di esempio.
- `prova-regole.mjs`: controlla le regole. Si avvia con `node prototipo/prova-regole.mjs`.

Le regole sono descritte in [docs/progetto-prototipo.md](../docs/progetto-prototipo.md).
