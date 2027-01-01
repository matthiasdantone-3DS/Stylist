/**
 * Web Worker per togliere lo sfondo con il modello u2netp (U²-Net small).
 * Il modello si scarica solo la prima volta, poi resta nella cache del service worker.
 * WebAssembly a un solo thread (niente SharedArrayBuffer).
 */
const SIDE = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

type Ort = typeof import("onnxruntime-web");
type Session = import("onnxruntime-web").InferenceSession;

type RunRequest = {
  type: "run";
  rgba: ArrayBuffer; // 320 x 320 x 4
  modelUrl: string;
  wasmPath: string;
};

type Reply =
  | { type: "progress"; phase: "download" | "compute"; ratio: number }
  | { type: "done"; alpha: ArrayBuffer }
  | { type: "error"; message: string };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<RunRequest>) => void) | null;
  postMessage: (msg: Reply, transfer?: Transferable[]) => void;
};

let ortPromise: Promise<Ort> | null = null;
let bytesPromise: Promise<Uint8Array> | null = null;
let sessionPromise: Promise<Session> | null = null;

function report(phase: "download" | "compute", ratio: number) {
  scope.postMessage({ type: "progress", phase, ratio: Math.max(0, Math.min(1, ratio)) });
}

/** Carica onnxruntime-web dal sito (/ort/), non da una CDN. */
function loadOrt(wasmPath: string): Promise<Ort> {
  if (!ortPromise) {
    const url = `${wasmPath}ort.wasm.bundle.min.mjs`;
    ortPromise = import(/* @vite-ignore */ url) as Promise<Ort>;
    ortPromise.catch(() => {
      ortPromise = null;
    });
  }
  return ortPromise;
}

async function fetchModel(modelUrl: string): Promise<Uint8Array> {
  const res = await fetch(modelUrl);
  if (!res.ok) throw new Error("model");
  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body) return new Uint8Array(await res.arrayBuffer());

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    report("download", total ? loaded / total : 0);
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

function getModelBytes(modelUrl: string): Promise<Uint8Array> {
  if (!bytesPromise) {
    const loading = fetchModel(modelUrl);
    bytesPromise = loading;
    loading.catch(() => {
      if (bytesPromise === loading) bytesPromise = null;
    });
  }
  return bytesPromise;
}

async function getSession(modelUrl: string, wasmPath: string): Promise<Session> {
  if (!sessionPromise) {
    const loading = (async () => {
      const ort = await loadOrt(wasmPath);
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmPaths = wasmPath;
      const bytes = await getModelBytes(modelUrl);
      // u2netp usa MaxPool con ceil: su onnxruntime-web WebGPU non va, quindi si usa WASM a 1 thread.
      return ort.InferenceSession.create(bytes, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    })();
    sessionPromise = loading;
    loading.catch(() => {
      if (sessionPromise === loading) sessionPromise = null;
    });
  }
  return sessionPromise;
}

scope.onmessage = async (e) => {
  const msg = e.data;
  if (!msg || msg.type !== "run") return;
  try {
    const rgba = new Uint8ClampedArray(msg.rgba);
    const plane = SIDE * SIDE;
    const input = new Float32Array(3 * plane);
    for (let i = 0; i < plane; i++) {
      input[i] = (rgba[i * 4] / 255 - MEAN[0]) / STD[0];
      input[plane + i] = (rgba[i * 4 + 1] / 255 - MEAN[1]) / STD[1];
      input[2 * plane + i] = (rgba[i * 4 + 2] / 255 - MEAN[2]) / STD[2];
    }
    const ort = await loadOrt(msg.wasmPath);
    const tensor = new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]);

    const session = await getSession(msg.modelUrl, msg.wasmPath);
    report("compute", 0);
    const out = await session.run({ [session.inputNames[0]]: tensor });
    const data = out[session.outputNames[0]].data as Float32Array;

    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < plane; i++) {
      const v = data[i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const span = hi - lo || 1;
    const alpha = new Uint8Array(plane);
    for (let i = 0; i < plane; i++) {
      const v = (data[i] - lo) / span;
      // Toglie il velo di sfondo e lascia pieno il capo.
      const clean = Math.max(0, Math.min(1, (v - 0.08) / 0.83));
      alpha[i] = Math.round(clean * 255);
    }

    report("compute", 1);
    scope.postMessage({ type: "done", alpha: alpha.buffer }, [alpha.buffer]);
  } catch (err) {
    sessionPromise = null;
    scope.postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
