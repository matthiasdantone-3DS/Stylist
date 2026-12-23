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
  "script-src 'self'",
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

// Su GitHub Pages il sito vive in /Stylist/, quindi il percorso base si passa con BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH || "/",
  plugins: [react(), securityMeta()],
  server: { host: "0.0.0.0", port: 3000, strictPort: true },
  preview: { host: "0.0.0.0", port: 3000, strictPort: true },
});
