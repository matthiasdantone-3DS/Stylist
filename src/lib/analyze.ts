import {
  dedupeSwatches,
  hexToRgb,
  hueDistance,
  isNeutral,
  makeSwatch,
  rgbToHex,
  rgbToHsl,
  type RGB,
} from "./color";
import type { GarmentType, Swatch } from "./types";

export type Box = { x: number; y: number; w: number; h: number };

export type Analysis = {
  type: GarmentType;
  typeConfident: boolean;
  mainColors: Swatch[];
  accentColors: Swatch[];
};

export class AnalysisError extends Error {}

/* ---------------- image helpers ---------------- */

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("load"));
    img.src = src;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error("read"));
    fr.readAsDataURL(file);
  });
}

export function downscale(img: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  c.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function toJpegDataUrl(img: HTMLImageElement, maxSide = 900, quality = 0.82): string {
  return downscale(img, maxSide).toDataURL("image/jpeg", quality);
}

/** Accepts a data URL from a File. Returns a compressed JPEG data URL. */
export async function compressDataUrl(dataUrl: string, maxSide = 900): Promise<string> {
  const img = await loadImage(dataUrl);
  return toJpegDataUrl(img, maxSide);
}

export function cropToDataUrl(img: HTMLImageElement, box: Box, maxSide = 900): string {
  const sx = box.x * img.naturalWidth;
  const sy = box.y * img.naturalHeight;
  const sw = box.w * img.naturalWidth;
  const sh = box.h * img.naturalHeight;
  const ratio = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw * ratio));
  c.height = Math.max(1, Math.round(sh * ratio));
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

/** Loads a remote image (with a CORS friendly image proxy) for the "link" source. */
export async function loadRemoteImage(rawUrl: string): Promise<HTMLImageElement> {
  const url = rawUrl.trim();
  if (!/^https?:\/\/\S+$/i.test(url)) throw new Error("link");
  const clean = url.replace(/^https?:\/\//i, "");
  const attempts = [
    `https://images.weserv.nl/?url=${encodeURIComponent(clean)}&w=1200&output=jpg`,
    url,
  ];
  for (const candidate of attempts) {
    try {
      const img = await loadImage(candidate);
      // Force a canvas read so we notice a tainted (CORS blocked) image here.
      const probe = document.createElement("canvas");
      probe.width = 8;
      probe.height = 8;
      const ctx = probe.getContext("2d")!;
      ctx.drawImage(img, 0, 0, 8, 8);
      ctx.getImageData(0, 0, 1, 1);
      return img;
    } catch {
      continue;
    }
  }
  throw new Error("notfound");
}

/* ---------------- quality check ---------------- */

function imageData(img: HTMLImageElement, maxSide = 160): ImageData {
  const c = downscale(img, maxSide);
  return c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
}

export type Quality = { ok: boolean; reason?: "dark" | "blur" };

export function checkQuality(img: HTMLImageElement): Quality {
  const data = imageData(img, 180);
  const { width, height, data: px } = data;
  let sum = 0;
  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = px[i * 4],
      g = px[i * 4 + 1],
      b = px[i * 4 + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    luma[i] = l;
    sum += l;
  }
  const mean = sum / (width * height);
  if (mean < 32) return { ok: false, reason: "dark" };

  // Rough sharpness: mean absolute laplacian on a 3x3 kernel.
  let acc = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap =
        4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width];
      acc += Math.abs(lap);
      count++;
    }
  }
  const sharpness = acc / Math.max(1, count);
  if (sharpness < 3.2 && mean < 200) return { ok: false, reason: "blur" };
  return { ok: true };
}

/* ---------------- palette ---------------- */

function kmeans(samples: RGB[], k: number, iterations = 12): { rgb: RGB; count: number }[] {
  if (!samples.length) return [];
  const centers: RGB[] = [];
  centers.push(samples[Math.floor(samples.length / 2)]);
  while (centers.length < k) {
    let best = samples[0];
    let bestD = -1;
    for (let i = 0; i < samples.length; i += Math.max(1, Math.floor(samples.length / 400))) {
      const s = samples[i];
      let d = Infinity;
      for (const c of centers) {
        const dd = (s.r - c.r) ** 2 + (s.g - c.g) ** 2 + (s.b - c.b) ** 2;
        if (dd < d) d = dd;
      }
      if (d > bestD) {
        bestD = d;
        best = s;
      }
    }
    centers.push({ ...best });
  }

  const assign = new Array(samples.length).fill(0);
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      let bi = 0;
      let bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = (s.r - centers[c].r) ** 2 + (s.g - centers[c].g) ** 2 + (s.b - centers[c].b) ** 2;
        if (d < bd) {
          bd = d;
          bi = c;
        }
      }
      assign[i] = bi;
    }
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const a = sums[assign[i]];
      a.r += s.r;
      a.g += s.g;
      a.b += s.b;
      a.n++;
    }
    for (let c = 0; c < centers.length; c++) {
      if (sums[c].n === 0) continue;
      centers[c] = { r: sums[c].r / sums[c].n, g: sums[c].g / sums[c].n, b: sums[c].b / sums[c].n };
    }
  }

  const clusters = centers.map((rgb, i) => ({
    rgb,
    count: assign.filter((a) => a === i).length,
  }));
  return clusters.filter((c) => c.count > 0).sort((a, b) => b.count - a.count);
}

function pixelsFrom(data: ImageData, box: Box | null, skipBackground: boolean): RGB[] {
  const { width, height, data: px } = data;
  const x0 = Math.floor((box ? box.x : 0) * width);
  const y0 = Math.floor((box ? box.y : 0) * height);
  const x1 = Math.ceil((box ? box.x + box.w : 1) * width);
  const y1 = Math.ceil((box ? box.y + box.h : 1) * height);

  const sampleColor = (x: number, y: number): RGB => {
    const i = (y * width + x) * 4;
    return { r: px[i], g: px[i + 1], b: px[i + 2] };
  };

  // Background estimate from the region border.
  let bg: RGB | null = null;
  if (skipBackground) {
    const border: RGB[] = [];
    for (let x = x0; x < x1; x += Math.max(1, Math.floor((x1 - x0) / 40))) {
      border.push(sampleColor(x, y0));
      border.push(sampleColor(x, Math.max(y0, y1 - 1)));
    }
    for (let y = y0; y < y1; y += Math.max(1, Math.floor((y1 - y0) / 40))) {
      border.push(sampleColor(x0, y));
      border.push(sampleColor(Math.max(x0, x1 - 1), y));
    }
    const avg = border.reduce(
      (a, c) => ({ r: a.r + c.r / border.length, g: a.g + c.g / border.length, b: a.b + c.b / border.length }),
      { r: 0, g: 0, b: 0 }
    );
    const spread =
      border.reduce((a, c) => a + Math.abs(c.r - avg.r) + Math.abs(c.g - avg.g) + Math.abs(c.b - avg.b), 0) /
      border.length;
    if (spread < 34) bg = avg;
  }

  const out: RGB[] = [];
  const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 20000)));
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const c = sampleColor(x, y);
      const alpha = px[(y * width + x) * 4 + 3];
      if (alpha < 200) continue;
      if (bg) {
        const d = Math.abs(c.r - bg.r) + Math.abs(c.g - bg.g) + Math.abs(c.b - bg.b);
        if (d < 42) continue;
      }
      out.push(c);
    }
  }
  return out;
}

export function paletteFromPixels(samples: RGB[]): { hex: string; share: number }[] {
  const clusters = kmeans(samples, 6, 10);
  const total = clusters.reduce((a, c) => a + c.count, 0) || 1;
  return clusters.map((c) => ({ hex: rgbToHex(c.rgb), share: c.count / total }));
}

function colorDistance(a: string, b: string): number {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return Math.sqrt((x.r - y.r) ** 2 + (x.g - y.g) ** 2 + (x.b - y.b) ** 2);
}

function splitMainAccent(
  palette: { hex: string; share: number }[],
  samples: RGB[]
): {
  main: Swatch[];
  accent: Swatch[];
} {
  const mains: { hex: string; share: number }[] = [];
  let covered = 0;
  for (const p of palette) {
    if (mains.length < 3 && (p.share >= 0.14 || (covered < 0.55 && p.share >= 0.08))) {
      mains.push(p);
      covered += p.share;
    }
  }
  if (!mains.length) mains.push(palette[0] ?? { hex: "#cccccc", share: 1 });

  // Accents: pixels that are clearly not any main color (logos, stripes, buttons).
  const residual = samples.filter((s) => {
    const hex = rgbToHex(s);
    return mains.every((m) => colorDistance(m.hex, hex) > 46);
  });
  const accents: { hex: string; share: number }[] = [];
  if (residual.length >= 4 && residual.length / Math.max(1, samples.length) >= 0.0025) {
    const clusters = kmeans(residual, 2, 8);
    for (const c of clusters) {
      if (c.count < 4) continue;
      const hex = rgbToHex(c.rgb);
      const hsl = rgbToHsl(c.rgb);
      if (hsl.l < 0.09) continue;
      if (accents.some((a) => colorDistance(a.hex, hex) < 40)) continue;
      if (mains.some((m) => colorDistance(m.hex, hex) < 60)) continue;
      accents.push({ hex, share: c.count / Math.max(1, samples.length) });
      if (accents.length >= 2) break;
    }
  }
  // Fall back to leftover palette clusters when nothing else stands out.
  if (!accents.length) {
    for (const p of palette) {
      if (mains.some((m) => m.hex === p.hex)) continue;
      if (p.share < 0.012) continue;
      const distinct = mains.every((m) => hueDistance(m.hex, p.hex) > 22);
      if (distinct && rgbToHsl(hexToRgb(p.hex)).l > 0.12) accents.push(p);
      if (accents.length >= 2) break;
    }
  }

  return {
    main: dedupeSwatches(mains.map((m) => makeSwatch(m.hex, m.share)), 3),
    accent: dedupeSwatches(accents.map((a) => makeSwatch(a.hex, a.share)), 2),
  };
}

/* ---------------- garment detection ---------------- */

/** Finds flat-lay garments: mask of "not background", connected boxes, merged. */
export function detectGarments(img: HTMLImageElement): Box[] {
  const data = imageData(img, 140);
  const { width, height, data: px } = data;
  const n = width * height;

  const border: RGB[] = [];
  const bx = Math.max(1, Math.round(width * 0.02));
  const by = Math.max(1, Math.round(height * 0.02));
  for (let x = 0; x < width; x += 2) {
    for (const y of [by, height - 1 - by]) {
      const i = (y * width + x) * 4;
      border.push({ r: px[i], g: px[i + 1], b: px[i + 2] });
    }
  }
  for (let y = 0; y < height; y += 2) {
    for (const x of [bx, width - 1 - bx]) {
      const i = (y * width + x) * 4;
      border.push({ r: px[i], g: px[i + 1], b: px[i + 2] });
    }
  }
  const bg = border.reduce(
    (a, c) => ({ r: a.r + c.r / border.length, g: a.g + c.g / border.length, b: a.b + c.b / border.length }),
    { r: 0, g: 0, b: 0 }
  );

  const mask = new Uint8Array(n);
  let fg = 0;
  for (let i = 0; i < n; i++) {
    const r = px[i * 4],
      g = px[i * 4 + 1],
      b = px[i * 4 + 2];
    const d =
      Math.abs(r - bg.r) * 0.9 + Math.abs(g - bg.g) * 1.2 + Math.abs(b - bg.b) * 0.9;
    if (d > 58) {
      mask[i] = 1;
      fg++;
    }
  }
  // Uniform background (very common in flat lays) covers ~all pixels: one garment.
  if (fg / n > 0.9) return [{ x: 0.04, y: 0.04, w: 0.92, h: 0.92 }];

  // Dilate to close small holes, then label 4-neighbour components.
  const dil = new Uint8Array(n);
  const rad = 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      for (let dy = -rad; dy <= rad; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -rad; dx <= rad; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          dil[yy * width + xx] = 1;
        }
      }
    }
  }

  const labels = new Int32Array(n).fill(-1);
  const comps: { minX: number; minY: number; maxX: number; maxY: number; area: number }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < n; start++) {
    if (!dil[start] || labels[start] !== -1) continue;
    const id = comps.length;
    const comp = { minX: width, minY: height, maxX: 0, maxY: 0, area: 0 };
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const idx = stack.pop()!;
      const x = idx % width;
      const y = Math.floor(idx / width);
      comp.area++;
      if (x < comp.minX) comp.minX = x;
      if (x > comp.maxX) comp.maxX = x;
      if (y < comp.minY) comp.minY = y;
      if (y > comp.maxY) comp.maxY = y;
      const around = [idx - 1, idx + 1, idx - width, idx + width];
      for (const nb of around) {
        if (nb < 0 || nb >= n) continue;
        if (Math.abs((nb % width) - x) > 1) continue;
        if (dil[nb] && labels[nb] === -1) {
          labels[nb] = id;
          stack.push(nb);
        }
      }
    }
    comps.push(comp);
  }

  const boxes: Box[] = comps
    .filter((c) => c.area / n > 0.035)
    .map((c) => ({
      x: c.minX / width,
      y: c.minY / height,
      w: (c.maxX - c.minX + 1) / width,
      h: (c.maxY - c.minY + 1) / height,
    }))
    .filter((b) => b.w > 0.1 && b.h > 0.1);

  if (!boxes.length) return [{ x: 0.04, y: 0.04, w: 0.92, h: 0.92 }];

  // Merge boxes that overlap a lot.
  const merged: Box[] = [];
  for (const b of boxes.sort((a, c) => c.w * c.h - a.w * a.h)) {
    const hit = merged.find((m) => {
      const ix = Math.max(0, Math.min(m.x + m.w, b.x + b.w) - Math.max(m.x, b.x));
      const iy = Math.max(0, Math.min(m.y + m.h, b.y + b.h) - Math.max(m.y, b.y));
      const inter = ix * iy;
      return inter / (b.w * b.h) > 0.55;
    });
    if (hit) {
      const x0 = Math.min(hit.x, b.x);
      const y0 = Math.min(hit.y, b.y);
      const x1 = Math.max(hit.x + hit.w, b.x + b.w);
      const y1 = Math.max(hit.y + hit.h, b.y + b.h);
      hit.x = x0;
      hit.y = y0;
      hit.w = x1 - x0;
      hit.h = y1 - y0;
    } else {
      merged.push({ ...b });
    }
  }

  const withMargin = merged.map((b) => ({
    x: Math.max(0, b.x - 0.02),
    y: Math.max(0, b.y - 0.02),
    w: Math.min(1, b.w + 0.04),
    h: Math.min(1, b.h + 0.04),
  }));

  return withMargin.slice(0, 8);
}

function guessType(box: Box): { type: GarmentType; confident: boolean } {
  const ratio = box.w / Math.max(0.001, box.h);
  if (box.w < 0.22 && box.h < 0.22) return { type: "accessorio", confident: false };
  if (ratio > 1.9) return { type: "scarpe", confident: false };
  if (ratio > 1.15) return { type: "maglietta", confident: true };
  if (ratio < 0.55) return { type: "pantaloni", confident: false };
  return { type: "maglietta", confident: false };
}

export function analyzeBox(img: HTMLImageElement, box: Box): Analysis {
  const data = imageData(img, 220);
  const samples = pixelsFrom(data, box, true);
  const fallback = pixelsFrom(data, box, false);
  const used = samples.length > 200 ? samples : fallback;
  const palette = paletteFromPixels(used);
  const { main, accent } = splitMainAccent(palette, used);
  const guess = guessType(box);
  return {
    type: guess.type,
    typeConfident: guess.confident,
    mainColors: main,
    accentColors: accent,
  };
}
