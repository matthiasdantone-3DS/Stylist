// Scarica il modello u2netp (U²-Net small) in public/models se manca o non è valido.
// Stesso file pubblicato da rembg, con controllo SHA-256. Serve alla build e alla pubblicazione.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const MODEL_URL = "https://huggingface.co/edgetools/u2netp/resolve/main/u2netp.onnx";
const SHA256 = "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8";
const file = resolve("public/models/u2netp.onnx");

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

if (existsSync(file) && sha256(readFileSync(file)) === SHA256) {
  console.log("modello u2netp già presente");
} else {
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`download modello: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (sha256(buf) !== SHA256) throw new Error("SHA-256 del modello non valido");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buf);
  console.log("scaricato public/models/u2netp.onnx:", buf.length, "byte");
}
