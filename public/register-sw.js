// Registra il service worker. File separato perché la CSP vieta script inline.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* senza registrazione l'app funziona lo stesso, solo senza uso offline */
    });
  });
}
