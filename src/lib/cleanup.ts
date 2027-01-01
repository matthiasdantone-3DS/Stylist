/**
 * Pulizia foto capo senza servizi esterni: toglie uno sfondo uniforme
 * (flat lay, muro, tavolo) e ritaglia sul capo, con bordo trasparente.
 * Se lo sfondo non è abbastanza uniforme torna null: chi chiama usa il ritaglio normale.
 */
import type { Box } from "./analyze";
import { isImageDataUrl } from "./validate";

export type CleanedGarment = { image: string; box: Box };

const WORK_SIDE = 420; // lato massimo della maschera
const BG_SPREAD_MAX = 30; // il bordo deve essere quasi di un solo colore
const BG_MATCH_MIN = 0.75; // almeno il 75% del bordo è sfondo
const BG_DIST = 46; // sotto questa distanza un pixel è sfondo
const EDGE_DIST = 80; // sopra questa distanza un pixel è pieno
const MIN_SHARE = 0.04; // il capo deve occupare almeno il 4% del riquadro
const MAX_SHARE = 0.82; // e non più dell'82%
const MIN_PART_SHARE = 0.08; // pezzi staccati più piccoli del capo vengono tolti

type Bg = { r: number; g: number; b: number };

function colorDist(r: number, g: number, b: number, bg: Bg): number {
  return Math.abs(r - bg.r) * 0.9 + Math.abs(g - bg.g) * 1.2 + Math.abs(b - bg.b) * 0.9;
}

function estimateBackground(data: ImageData): { bg: Bg; spread: number; match: number } | null {
  const { width: w, height: h, data: px } = data;
  const pts: number[] = [];
  for (let x = 0; x < w; x++) {
    pts.push(x);
    pts.push((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    pts.push(y * w);
    pts.push(y * w + w - 1);
  }
  if (pts.length < 8) return null;
  let r = 0,
    g = 0,
    b = 0;
  for (const p of pts) {
    r += px[p * 4];
    g += px[p * 4 + 1];
    b += px[p * 4 + 2];
  }
  const bg = { r: r / pts.length, g: g / pts.length, b: b / pts.length };
  let spread = 0;
  let match = 0;
  for (const p of pts) {
    const d = colorDist(px[p * 4], px[p * 4 + 1], px[p * 4 + 2], bg);
    spread += d;
    if (d < BG_DIST) match++;
  }
  return { bg, spread: spread / pts.length, match: match / pts.length };
}

/** Segna i pixel di sfondo collegati al bordo del riquadro (riempimento a inondazione). */
function outsideMask(data: ImageData, bg: Bg): Uint8Array {
  const { width: w, height: h, data: px } = data;
  const n = w * h;
  const outside = new Uint8Array(n);
  const stack = new Int32Array(n);
  let top = 0;
  const push = (i: number) => {
    if (outside[i]) return;
    if (colorDist(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], bg) >= BG_DIST) return;
    outside[i] = 1;
    stack[top++] = i;
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (top > 0) {
    const i = stack[--top];
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < n - w) push(i + w);
  }
  return outside;
}

/** Tiene solo i pezzi collegati abbastanza grandi (capi e loro parti, non puntini). */
function keepLargeParts(mask: Uint8Array, w: number, h: number): Uint8Array {
  const n = w * h;
  const label = new Int32Array(n).fill(-1);
  const areas: number[] = [];
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (!mask[start] || label[start] !== -1) continue;
    const id = areas.length;
    let area = 0;
    let top = 0;
    label[start] = id;
    stack[top++] = start;
    while (top > 0) {
      const i = stack[--top];
      area++;
      const x = i % w;
      if (x > 0 && mask[i - 1] && label[i - 1] === -1) {
        label[i - 1] = id;
        stack[top++] = i - 1;
      }
      if (x < w - 1 && mask[i + 1] && label[i + 1] === -1) {
        label[i + 1] = id;
        stack[top++] = i + 1;
      }
      if (i >= w && mask[i - w] && label[i - w] === -1) {
        label[i - w] = id;
        stack[top++] = i - w;
      }
      if (i < n - w && mask[i + w] && label[i + w] === -1) {
        label[i + w] = id;
        stack[top++] = i + w;
      }
    }
    areas.push(area);
  }
  const largest = areas.reduce((a, b) => Math.max(a, b), 0);
  const keep = new Uint8Array(n);
  if (!largest) return keep;
  for (let i = 0; i < n; i++) {
    const id = label[i];
    if (id >= 0 && areas[id] >= 12 && areas[id] >= largest * MIN_PART_SHARE) keep[i] = 1;
  }
  return keep;
}

export function cleanGarment(img: HTMLImageElement, box: Box, maxSide = 900): CleanedGarment | null {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw < 4 || nh < 4) return null;
  const sx = Math.max(0, Math.round(box.x * nw));
  const sy = Math.max(0, Math.round(box.y * nh));
  const sw = Math.min(nw - sx, Math.max(1, Math.round(box.w * nw)));
  const sh = Math.min(nh - sy, Math.max(1, Math.round(box.h * nh)));
  if (sw < 4 || sh < 4) return null;

  // 1. Maschera a bassa risoluzione.
  const scale = Math.min(1, WORK_SIDE / Math.max(sw, sh));
  const w = Math.max(2, Math.round(sw * scale));
  const h = Math.max(2, Math.round(sh * scale));
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  if (!wctx) return null;
  wctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const data = wctx.getImageData(0, 0, w, h);
  const px = data.data;

  // 2. Sfondo uniforme? Altrimenti niente pulizia.
  const est = estimateBackground(data);
  if (!est || est.spread > BG_SPREAD_MAX || est.match < BG_MATCH_MIN) return null;
  const bg = est.bg;

  // 3. Capo = tutto tranne lo sfondo collegato al bordo del riquadro.
  const outside = outsideMask(data, bg);
  const hard = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!outside[i] && px[i * 4 + 3] > 16) hard[i] = 1;
  }
  const keep = keepLargeParts(hard, w, h);

  let kept = 0;
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!keep[y * w + x]) continue;
      kept++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const share = kept / (w * h);
  if (!kept || share < MIN_SHARE || share > MAX_SHARE) return null;

  // 4. Maschera con trasparenza e bordo morbido di 1 pixel.
  const cut = new ImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!keep[i]) continue;
      const d = colorDist(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], bg);
      const edge =
        (x > 0 && !keep[i - 1]) ||
        (x < w - 1 && !keep[i + 1]) ||
        (y > 0 && !keep[i - w]) ||
        (y < h - 1 && !keep[i + w]);
      const a = edge ? Math.round(255 * Math.min(1, Math.max(0, (d - BG_DIST) / (EDGE_DIST - BG_DIST)))) : 255;
      cut.data[i * 4] = px[i * 4];
      cut.data[i * 4 + 1] = px[i * 4 + 1];
      cut.data[i * 4 + 2] = px[i * 4 + 2];
      cut.data[i * 4 + 3] = a;
    }
  }

  const cutCanvas = document.createElement("canvas");
  cutCanvas.width = w;
  cutCanvas.height = h;
  const cctx = cutCanvas.getContext("2d");
  if (!cctx) return null;
  cctx.putImageData(cut, 0, 0);

  // 5. Ritaglio stretto sul capo, con un piccolo margine trasparente.
  const pad = Math.max(2, Math.round(Math.max(maxX - minX + 1, maxY - minY + 1) * 0.02));
  const bx0 = Math.max(0, minX - pad);
  const by0 = Math.max(0, minY - pad);
  const bx1 = Math.min(w, maxX + 1 + pad);
  const by1 = Math.min(h, maxY + 1 + pad);
  const bw = bx1 - bx0;
  const bh = by1 - by0;
  const kx = sw / w;
  const ky = sh / h;
  const nx = sx + bx0 * kx;
  const ny = sy + by0 * ky;
  const nwid = bw * kx;
  const nhei = bh * ky;

  // 6. Immagine finale: foto ritagliata, poi maschera applicata con "destination-in".
  const outScale = Math.min(1, maxSide / Math.max(nwid, nhei));
  const ow = Math.max(1, Math.round(nwid * outScale));
  const oh = Math.max(1, Math.round(nhei * outScale));
  const out = document.createElement("canvas");
  out.width = ow;
  out.height = oh;
  const octx = out.getContext("2d");
  if (!octx) return null;
  octx.drawImage(img, nx, ny, nwid, nhei, 0, 0, ow, oh);
  octx.globalCompositeOperation = "destination-in";
  octx.drawImage(cutCanvas, bx0, by0, bw, bh, 0, 0, ow, oh);

  // WebP con trasparenza; se il browser non lo sa salvare, PNG.
  const webp = out.toDataURL("image/webp", 0.85);
  const image = webp.startsWith("data:image/webp") ? webp : out.toDataURL("image/png");
  if (!isImageDataUrl(image)) return null;

  return {
    image,
    box: { x: nx / nw, y: ny / nh, w: nwid / nw, h: nhei / nh },
  };
}
