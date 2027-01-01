/**
 * Toglie lo sfondo con la AI (u2netp in un Web Worker) e ritaglia il capo.
 * Il modello sta nel sito (models/u2netp.onnx) e si scarica solo quando si usa questa funzione.
 */
import type { Box } from "./analyze";
import { isImageDataUrl } from "./validate";

const MASK_SIDE = 320;

export type AiProgress = { phase: "download" | "compute"; ratio: number };

type WorkerReply =
  | { type: "progress"; phase: "download" | "compute"; ratio: number }
  | { type: "done"; alpha: ArrayBuffer }
  | { type: "error"; message?: string };

type Job = {
  img: HTMLImageElement;
  box: Box;
  onProgress?: (p: AiProgress) => void;
  resolve: (image: string) => void;
  reject: (err: Error) => void;
};

let worker: Worker | null = null;
let current: Job | null = null;

function stopWorker() {
  worker?.terminate();
  worker = null;
}

function fail(reason: string) {
  const job = current;
  current = null;
  stopWorker();
  job?.reject(new Error(reason));
}

function getWorker(onDone: (alpha: ArrayBuffer) => void): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./bgRemove.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e: MessageEvent<WorkerReply>) => {
    const msg = e.data;
    if (!current) return;
    if (msg.type === "progress") {
      current.onProgress?.({ phase: msg.phase, ratio: msg.ratio });
      return;
    }
    if (msg.type === "done") {
      onDone(msg.alpha);
      return;
    }
    fail(msg.message || "ai");
  };
  w.onerror = () => fail("worker");
  worker = w;
  return w;
}

function cutOut(img: HTMLImageElement, box: Box, alpha: Uint8Array, side: number, maxSide: number): string {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const sx = Math.max(0, box.x * nw);
  const sy = Math.max(0, box.y * nh);
  const sw = Math.min(nw - sx, Math.max(1, box.w * nw));
  const sh = Math.min(nh - sy, Math.max(1, box.h * nh));

  // Ritaglio stretto sul capo (maschera con almeno un po' di colore).
  let minX = side;
  let minY = side;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if (alpha[y * side + x] < 24) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) {
    minX = 0;
    minY = 0;
    maxX = side - 1;
    maxY = side - 1;
  }
  const pad = Math.max(2, Math.round(Math.max(maxX - minX + 1, maxY - minY + 1) * 0.02));
  const bx0 = Math.max(0, minX - pad);
  const by0 = Math.max(0, minY - pad);
  const bx1 = Math.min(side, maxX + 1 + pad);
  const by1 = Math.min(side, maxY + 1 + pad);
  const bw = bx1 - bx0;
  const bh = by1 - by0;
  const kx = sw / side;
  const ky = sh / side;
  const nx = sx + bx0 * kx;
  const ny = sy + by0 * ky;
  const nwid = bw * kx;
  const nhei = bh * ky;

  const scale = Math.min(1, maxSide / Math.max(nwid, nhei));
  const ow = Math.max(1, Math.round(nwid * scale));
  const oh = Math.max(1, Math.round(nhei * scale));

  const out = document.createElement("canvas");
  out.width = ow;
  out.height = oh;
  const octx = out.getContext("2d");
  if (!octx) throw new Error("canvas");
  octx.drawImage(img, nx, ny, nwid, nhei, 0, 0, ow, oh);

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = side;
  maskCanvas.height = side;
  const mctx = maskCanvas.getContext("2d");
  if (!mctx) throw new Error("canvas");
  const mdata = new ImageData(side, side);
  for (let i = 0; i < side * side; i++) {
    mdata.data[i * 4] = 255;
    mdata.data[i * 4 + 1] = 255;
    mdata.data[i * 4 + 2] = 255;
    mdata.data[i * 4 + 3] = alpha[i];
  }
  mctx.putImageData(mdata, 0, 0);
  octx.globalCompositeOperation = "destination-in";
  octx.drawImage(maskCanvas, bx0, by0, bw, bh, 0, 0, ow, oh);

  const webp = out.toDataURL("image/webp", 0.85);
  const image = webp.startsWith("data:image/webp") ? webp : out.toDataURL("image/png");
  if (!isImageDataUrl(image)) throw new Error("image");
  return image;
}

export function removeBackground(
  img: HTMLImageElement,
  box: Box,
  onProgress?: (p: AiProgress) => void
): Promise<string> {
  if (current) return Promise.reject(new Error("busy"));
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw < 4 || nh < 4) return Promise.reject(new Error("image"));

  const sx = Math.max(0, Math.round(box.x * nw));
  const sy = Math.max(0, Math.round(box.y * nh));
  const sw = Math.min(nw - sx, Math.max(1, Math.round(box.w * nw)));
  const sh = Math.min(nh - sy, Math.max(1, Math.round(box.h * nh)));
  if (sw < 4 || sh < 4) return Promise.reject(new Error("image"));

  const work = document.createElement("canvas");
  work.width = MASK_SIDE;
  work.height = MASK_SIDE;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  if (!wctx) return Promise.reject(new Error("canvas"));
  wctx.drawImage(img, sx, sy, sw, sh, 0, 0, MASK_SIDE, MASK_SIDE);
  const rgba = new Uint8Array(wctx.getImageData(0, 0, MASK_SIDE, MASK_SIDE).data).buffer;

  const base = document.baseURI;
  const modelUrl = new URL("./models/u2netp.onnx", base).href;
  const wasmPath = new URL("./ort/", base).href;

  return new Promise<string>((resolve, reject) => {
    const job: Job = { img, box, onProgress, resolve, reject };
    current = job;
    try {
      const w = getWorker((alpha) => {
        const doneJob = current;
        if (!doneJob) return;
        current = null;
        try {
          doneJob.resolve(cutOut(doneJob.img, doneJob.box, new Uint8Array(alpha), MASK_SIDE, 900));
        } catch {
          doneJob.reject(new Error("image"));
        }
      });
      w.postMessage({ type: "run", rgba, modelUrl, wasmPath }, [rgba]);
    } catch {
      fail("worker");
    }
  });
}
