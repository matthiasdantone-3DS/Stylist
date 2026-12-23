import type { Swatch } from "./types";

export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };

export function rgbToHex({ r, g, b }: RGB): string {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
}

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const R = r / 255,
    G = g / 255,
    B = b / 255;
  const max = Math.max(R, G, B),
    min = Math.min(R, G, B);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) * 60;
    else if (max === G) h = ((B - R) / d + 2) * 60;
    else h = ((R - G) / d + 4) * 60;
  }
  return { h, s, l };
}

export function hslToHex({ h, s, l }: HSL): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let rgb: [number, number, number] = [0, 0, 0];
  if (hp < 1) rgb = [c, x, 0];
  else if (hp < 2) rgb = [x, c, 0];
  else if (hp < 3) rgb = [0, c, x];
  else if (hp < 4) rgb = [0, x, c];
  else if (hp < 5) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  const m = l - c / 2;
  return rgbToHex({ r: (rgb[0] + m) * 255, g: (rgb[1] + m) * 255, b: (rgb[2] + m) * 255 });
}

export type Lab = { L: number; a: number; b: number };

function toLinear(c: number) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function rgbToLab({ r, g, b }: RGB): Lab {
  const R = toLinear(r),
    G = toLinear(g),
    B = toLinear(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / 1;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x);
  y = f(y);
  z = f(z);
  return { L: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

export function deltaE(a: RGB, b: RGB): number {
  const la = rgbToLab(a);
  const lb = rgbToLab(b);
  return Math.sqrt((la.L - lb.L) ** 2 + (la.a - lb.a) ** 2 + (la.b - lb.b) ** 2);
}

/* ---------------- naming ---------------- */

type Named = { hex: string; name: string };

const PALETTE: Named[] = [
  { hex: "#ffffff", name: "bianco" },
  { hex: "#f4efe6", name: "bianco panna" },
  { hex: "#efe3cc", name: "crema" },
  { hex: "#d9c7a7", name: "beige" },
  { hex: "#c9b28c", name: "beige scuro" },
  { hex: "#111111", name: "nero" },
  { hex: "#3a3a3a", name: "grigio antracite" },
  { hex: "#6f6f6f", name: "grigio" },
  { hex: "#a8a8a8", name: "grigio chiaro" },
  { hex: "#cdc9c4", name: "grigio perla" },
  { hex: "#6b4a2f", name: "marrone" },
  { hex: "#8b5a2b", name: "marrone chiaro" },
  { hex: "#a0683c", name: "cuoio" },
  { hex: "#4a2f22", name: "marrone scuro" },
  { hex: "#1f2a44", name: "blu navy" },
  { hex: "#2b5fa8", name: "blu" },
  { hex: "#7fb2e5", name: "azzurro" },
  { hex: "#43608c", name: "blu denim" },
  { hex: "#9fd0e8", name: "azzurro chiaro" },
  { hex: "#2f9e9e", name: "turchese" },
  { hex: "#3b7a3b", name: "verde" },
  { hex: "#5a6340", name: "verde militare" },
  { hex: "#7d9b57", name: "verde salvia" },
  { hex: "#a8dcc6", name: "verde menta" },
  { hex: "#1d4d33", name: "verde bosco" },
  { hex: "#c0261f", name: "rosso" },
  { hex: "#6d1f2c", name: "bordeaux" },
  { hex: "#d94f4f", name: "rosso chiaro" },
  { hex: "#e6a0b4", name: "rosa" },
  { hex: "#c724b1", name: "fucsia" },
  { hex: "#e2762b", name: "arancione" },
  { hex: "#e8c92f", name: "giallo" },
  { hex: "#c39a2b", name: "senape" },
  { hex: "#6a3f8f", name: "viola" },
  { hex: "#b7a4d6", name: "lilla" },
  { hex: "#c9a227", name: "oro" },
  { hex: "#bfc3c7", name: "argento" },
];

export function colorName(hex: string): string {
  const rgb = hexToRgb(hex);
  let best = PALETTE[0];
  let bestD = Infinity;
  for (const p of PALETTE) {
    const d = deltaE(rgb, hexToRgb(p.hex));
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best.name;
}

export function makeSwatch(hex: string, share?: number): Swatch {
  return { hex, name: colorName(hex), share };
}

/* ---------------- harmony ---------------- */

export const NEUTRAL_NAMES = new Set([
  "bianco",
  "bianco panna",
  "crema",
  "beige",
  "beige scuro",
  "nero",
  "grigio antracite",
  "grigio",
  "grigio chiaro",
  "grigio perla",
  "argento",
  "oro",
]);

export function isNeutral(hex: string): boolean {
  const hsl = rgbToHsl(hexToRgb(hex));
  if (hsl.s < 0.16) return true;
  if (hsl.l > 0.9 || hsl.l < 0.1) return true;
  if (hsl.s < 0.3 && hsl.l > 0.82) return true;
  return NEUTRAL_NAMES.has(colorName(hex));
}

export function isStrong(hex: string): boolean {
  const { s, l } = rgbToHsl(hexToRgb(hex));
  return s > 0.42 && l > 0.15 && l < 0.8;
}

export function hueDistance(a: string, b: string): number {
  const ha = rgbToHsl(hexToRgb(a)).h;
  const hb = rgbToHsl(hexToRgb(b)).h;
  const d = Math.abs(ha - hb);
  return Math.min(d, 360 - d);
}

/** 0 = bad pair, 1 = very good pair. */
export function pairScore(a: string, b: string): number {
  const na = isNeutral(a);
  const nb = isNeutral(b);
  if (na && nb) return 0.92;
  if (na || nb) return isStrong(na ? b : a) ? 0.88 : 0.95;
  const d = hueDistance(a, b);
  const both = isStrong(a) && isStrong(b);
  if (d < 25) return 0.9; // similar hues
  if (d < 55) return both ? 0.55 : 0.74;
  if (d > 150) return both ? 0.5 : 0.7; // complementary, risky when both strong
  return both ? 0.22 : 0.5;
}

export function scoreColorSets(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0.7;
  let best = 0;
  for (const x of a) for (const y of b) best = Math.max(best, pairScore(x, y));
  return best;
}

/** Returns a clamp of the given colors to at most n, dropping near duplicates. */
export function dedupeSwatches(list: Swatch[], n: number): Swatch[] {
  const out: Swatch[] = [];
  for (const s of list) {
    if (out.some((o) => deltaE(hexToRgb(o.hex), hexToRgb(s.hex)) < 12)) continue;
    out.push(s);
    if (out.length >= n) break;
  }
  return out;
}
