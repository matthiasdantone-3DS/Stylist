import assert from "node:assert/strict";
import "./regole.js";

const { valuta } = globalThis.Regole;
const capo = (categoria, colore, stile, fantasia = "tinta unita") => ({
  categoria, colore, colore2: "", stili: [stile], fantasia, stagioni: ["fredda"],
});
const punti = (...capi) => valuta(capi).totale;

assert.equal(punti(capo("sopra", "azzurro", "casual"), capo("sotto", "beige", "casual"), capo("scarpe", "bianco", "casual")), 100);
assert.equal(punti(capo("sopra", "bianco", "elegante"), capo("sotto", "blu scuro", "casual"), capo("scarpe", "bianco", "casual")), 83);
assert.equal(punti(capo("sopra", "rosso", "casual", "quadri"), capo("sotto", "verde", "casual"), capo("scarpe", "nero", "elegante")), 61);
assert.equal(valuta([capo("sopra", "rosso", "sportivo"), capo("sotto", "nero", "elegante")]).escluso, "stile");
console.log("Regole a posto: 100, 83 e 61 punti.");
