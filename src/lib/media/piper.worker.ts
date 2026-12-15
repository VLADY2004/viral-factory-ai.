/// <reference lib="webworker" />
// Voz sintética Piper dentro del navegador (onnxruntime-web). El texto nunca sale del dispositivo.
// La voz (.onnx, decenas de MB) se descarga una vez desde Hugging Face y se guarda con la Cache API.
import * as ort from "onnxruntime-web";

export type PiperConfig = {
  audio: { sample_rate: number };
  espeak: { voice: string };
  inference: { noise_scale: number; length_scale: number; noise_w: number };
};
export type PiperRequest =
  | { type: "load"; modelUrl: string; configUrl: string }
  | { type: "synth"; ids: number[]; speed: number };
export type PiperMessage =
  | { type: "progress"; loaded: number; total: number }
  | { type: "loaded"; config: PiperConfig }
  | { type: "audio"; samples: Float32Array; sampleRate: number }
  | { type: "error"; message: string };

ort.env.wasm.wasmPaths = {
  mjs: "/vendor/ort/ort-wasm-simd-threaded.asyncify.mjs",
  wasm: "/vendor/ort/ort-wasm-simd-threaded.asyncify.wasm",
};
ort.env.wasm.numThreads = 1; // sin cabeceras COOP/COEP no hay hilos compartidos.

const CACHE = "vfa-piper-voices-v1";
const post = (m: PiperMessage, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);

let session: ort.InferenceSession | null = null;
let config: PiperConfig | null = null;

async function cachedFetch(url: string, onProgress?: (loaded: number, total: number) => void): Promise<ArrayBuffer> {
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return hit.arrayBuffer();

  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`No se pudo descargar la voz (${res.status}).`);
  const total = Number(res.headers.get("content-length") ?? "0");
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress?.(loaded, total);
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  await cache?.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } })).catch(() => {});
  return bytes.buffer;
}

self.onmessage = async (event: MessageEvent<PiperRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === "load") {
      config = JSON.parse(new TextDecoder().decode(await cachedFetch(msg.configUrl))) as PiperConfig;
      const model = await cachedFetch(msg.modelUrl, (loaded, total) => post({ type: "progress", loaded, total }));
      session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
      post({ type: "loaded", config });
      return;
    }
    if (!session || !config) throw new Error("La voz no está cargada.");
    const ids = msg.ids;
    const { noise_scale, length_scale, noise_w } = config.inference;
    const out = await session.run({
      input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
      // length_scale mayor = más lento; speed 1 = velocidad natural de la voz.
      scales: new ort.Tensor("float32", Float32Array.from([noise_scale, length_scale / msg.speed, noise_w]), [3]),
    });
    const samples = Float32Array.from(out.output.data as Float32Array);
    post({ type: "audio", samples, sampleRate: config.audio.sample_rate }, [samples.buffer]);
  } catch (e) {
    post({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
