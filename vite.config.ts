import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Header di sicurezza che GitHub Pages non permette di impostare davvero:
 * li mettiamo come <meta> nel file compilato, solo nella build di produzione
 * (in sviluppo bloccherebbero il ricaricamento automatico di Vite).
 */
const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.weserv.nl",
  "media-src 'self' data: blob:",
  "connect-src 'self' https://images.weserv.nl",
  "font-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

function securityMeta(): Plugin {
  return {
    name: "stilista-security-meta",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "</head>",
        `    <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <meta http-equiv="X-Content-Type-Options" content="nosniff" />\n  </head>`
      );
    },
  };
}

/**
 * Copia i file WebAssembly di onnxruntime-web in dist/ort (e li serve in sviluppo).
 * Così il runtime non arriva da una CDN e non si committono 23 MB di binari nella repo.
 */
const ORT_FILES = [
  "ort.bundle.min.mjs",
  "ort-wasm-simd-threaded.jsep.wasm",
  "ort-wasm-simd-threaded.jsep.mjs",
];

function ortRuntime(): Plugin {
  const source = resolve("node_modules/onnxruntime-web/dist");
  return {
    name: "stilista-ort-runtime",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = req.url?.match(/\/ort\/(ort\.bundle\.min\.mjs|ort-wasm-simd-threaded\.jsep\.(?:wasm|mjs))$/);
        if (!match) return next();
        const file = resolve(source, match[1]);
        if (!existsSync(file)) return next();
        res.setHeader(
          "Content-Type",
          match[1].endsWith(".wasm") ? "application/wasm" : "text/javascript"
        );
        res.end(readFileSync(file));
      });
    },
    closeBundle() {
      const out = resolve("dist/ort");
      mkdirSync(out, { recursive: true });
      for (const name of ORT_FILES) copyFileSync(resolve(source, name), resolve(out, name));
    },
  };
}

// Su GitHub Pages il sito vive in /Stylist/, quindi il percorso base si passa con BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH || "/",
  plugins: [react(), securityMeta(), ortRuntime()],
  server: { host: "0.0.0.0", port: 3000, strictPort: true },
  preview: { host: "0.0.0.0", port: 3000, strictPort: true },
});
