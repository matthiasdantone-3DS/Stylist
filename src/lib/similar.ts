/**
 * Outfit da screenshot: analizza lo screenshot di un outfit visto sui social,
 * riconosce tipo e colori e propone capi simili.
 *
 * I capi simili vengono da due posti:
 * 1. il tuo guardaroba, se hai già qualcosa di simile;
 * 2. una ricerca nei negozi online, con il colore e il tipo trovati.
 */
import { analyzeBox, loadImage, toJpegDataUrl } from "./analyze";
import type { Garment, GarmentType, Swatch } from "./types";
import { typeLabel } from "./types";

export type Shops = { name: string; search: (query: string) => string }[];

export const SHOPS: Shops = [
  {
    name: "Zalando",
    search: (q) => `https://www.zalando.it/ricerca/?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Vinted",
    search: (q) => `https://www.vinted.it/catalog?search_text=${encodeURIComponent(q)}`,
  },
  {
    name: "H&M",
    search: (q) => `https://www2.hm.com/it_it/search-results.html?q=${encodeURIComponent(q)}`,
  },
];

export type SimilarSuggestion = {
  type: GarmentType;
  color: Swatch;
  label: string;
  wardrobeMatches: Garment[];
  shopLinks: { name: string; url: string }[];
};

export type ScreenshotAnalysis = {
  type: GarmentType;
  typeConfident: boolean;
  mainColors: Swatch[];
  accentColors: Swatch[];
  preview: string;
};

export async function analyzeScreenshot(file: File): Promise<ScreenshotAnalysis> {
  const raw = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error("read"));
    fr.readAsDataURL(file);
  });
  const img = await loadImage(raw);
  // Lo screenshot contiene l'outfit intero: analizziamo tutta l'immagine.
  const res = analyzeBox(img, { x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  return {
    type: res.type,
    typeConfident: res.typeConfident,
    mainColors: res.mainColors,
    accentColors: res.accentColors,
    preview: toJpegDataUrl(img, 900),
  };
}

function sameFamily(a: string, b: string): number {
  const ra = parseInt(a.slice(1, 3), 16);
  const ga = parseInt(a.slice(3, 5), 16);
  const ba = parseInt(a.slice(5, 7), 16);
  const rb = parseInt(b.slice(1, 3), 16);
  const gb = parseInt(b.slice(3, 5), 16);
  const bb = parseInt(b.slice(5, 7), 16);
  return Math.abs(ra - rb) + Math.abs(ga - gb) + Math.abs(ba - bb);
}

export function buildSuggestions(analysis: ScreenshotAnalysis, garments: Garment[]): SimilarSuggestion[] {
  const colors = (analysis.mainColors.length ? analysis.mainColors : analysis.accentColors).slice(0, 3);
  const types: GarmentType[] = analysis.type === "maglietta" ? ["maglietta", "camicia", "maglione"] : [analysis.type];

  return colors.map((color) => {
    const type = types[0];
    const query = `${typeLabel(type)} ${color.name}`;
    const wardrobeMatches = garments
      .filter((g) => g.status === "available")
      .map((g) => {
        const dist = g.mainColors.length ? Math.min(...g.mainColors.map((c) => sameFamily(c.hex, color.hex))) : 999;
        return { g, dist };
      })
      .filter((x) => x.dist < 90)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3)
      .map((x) => x.g);

    return {
      type,
      color,
      label: `${typeLabel(type)} ${color.name}`,
      wardrobeMatches,
      shopLinks: SHOPS.map((s) => ({ name: s.name, url: s.search(query) })),
    };
  });
}
