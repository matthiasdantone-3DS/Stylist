import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Su GitHub Pages il sito vive in /Stylist/, quindi il percorso base si passa con BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH || "/",
  plugins: [react()],
  server: { host: "0.0.0.0", port: 3000, strictPort: true },
  preview: { host: "0.0.0.0", port: 3000, strictPort: true },
});
