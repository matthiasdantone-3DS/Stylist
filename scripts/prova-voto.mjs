import assert from "node:assert/strict";
import { build } from "esbuild";

const { outputFiles } = await build({
  stdin: { contents: 'export * from "./src/lib/voto"; export * from "./src/lib/outfit";', resolveDir: process.cwd() },
  bundle: true,
  format: "esm",
  write: false,
});
const { valuta, buildOutfits } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);

const HEX = { azzurro: "#7fb2e5", beige: "#d9c7a7", bianco: "#ffffff", navy: "#1f2a44", rosso: "#c0261f", verde: "#3b7a3b", nero: "#111111" };
let n = 0;
const capo = (type, colore, styles, pattern = "tinta unita") => ({
  id: `c${++n}`, type, name: type, status: "available", styles, pattern, mainColors: [{ hex: HEX[colore] }], accentColors: [],
});
const C = ["casual"], E = ["elegante"], S = ["sportivo"];

const cinque = [capo("camicia", "azzurro", C), capo("pantaloni", "beige", C), capo("scarpe", "bianco", C)];
const quattro = [capo("camicia", "bianco", E), capo("pantaloni", "navy", C), capo("scarpe", "bianco", C)];
const tre = [capo("camicia", "rosso", C, "quadri"), capo("pantaloni", "verde", C), capo("scarpe", "nero", E)];
assert.deepEqual([cinque, quattro, tre].map((o) => [valuta(o).totale, valuta(o).stelle]), [[100, 5], [83, 4], [61, 3]]);
assert.equal(valuta([capo("camicia", "nero", E), capo("pantaloni", "nero", S)]), null);

// Un capo salvato prima del voto non ha stile né fantasia: voto provvisorio, mai 5 stelle.
const vecchio = { ...cinque[0], styles: undefined, pattern: undefined };
const provvisorio = valuta([vecchio, cinque[1], cinque[2]]);
assert.equal(provvisorio.provvisorio, true);
assert.equal(provvisorio.stelle, 4);

const tutti = [...cinque, ...quattro, ...tre];
for (let seed = 1; seed < 200; seed++) {
  const r = buildOutfits(tutti, [], seed * 1000);
  assert.equal(r.kind, "ok");
  assert.ok(r.proposals.length >= 3 && r.proposals.length <= 6);
  const voti = r.proposals.map((p) => valuta(p.garmentIds.map((id) => tutti.find((g) => g.id === id))));
  assert.ok(voti.every((v) => v && v.stelle >= 3));
  assert.ok(voti.some((v) => v.insolito));
  for (const p of r.proposals) assert.ok(p.garmentIds.some((id) => tutti.find((g) => g.id === id).type === "scarpe"));
}
console.log("Voto a posto: 100, 83 e 61 punti; proposte complete e da 3 stelle in su.");
