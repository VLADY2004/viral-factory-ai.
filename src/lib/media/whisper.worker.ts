/// <reference lib="webworker" />
// Transcripción con Whisper dentro del navegador (Transformers.js). El audio nunca sale del dispositivo.
// El modelo se descarga una vez desde Hugging Face y queda en la caché del navegador.
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

export type WhisperRequest = { audio: Float32Array; model: string; language: string };
export type WhisperMessage =
  | { type: "progress"; file: string; loaded: number; total: number }
  | { type: "status"; text: string }
  | { type: "result"; chunks: { timestamp: [number, number | null]; text: string }[] }
  | { type: "error"; message: string };

// Motor ONNX servido por la propia app (no desde un CDN de terceros).
env.allowLocalModels = false;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = {
    mjs: "/vendor/ort/ort-wasm-simd-threaded.asyncify.mjs",
    wasm: "/vendor/ort/ort-wasm-simd-threaded.asyncify.wasm",
  };
}

const post = (m: WhisperMessage) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);
const cache = new Map<string, Promise<AutomaticSpeechRecognitionPipeline>>();

async function load(model: string) {
  let p = cache.get(model);
  if (!p) {
    post({ type: "status", text: "Preparando el modelo de voz…" });
    p = pipeline("automatic-speech-recognition", model, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (info) => {
        if (info.status === "progress") {
          post({ type: "progress", file: info.file, loaded: info.loaded, total: info.total });
        }
      },
    }) as Promise<AutomaticSpeechRecognitionPipeline>;
    cache.set(model, p);
    p.catch(() => cache.delete(model));
  }
  return p;
}

self.onmessage = async (event: MessageEvent<WhisperRequest>) => {
  const { audio, model, language } = event.data;
  try {
    const asr = await load(model);
    post({ type: "status", text: "Transcribiendo…" });
    const out = await asr(audio, {
      language,
      task: "transcribe",
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    const result = Array.isArray(out) ? out[0] : out;
    post({ type: "result", chunks: (result.chunks ?? []) as { timestamp: [number, number | null]; text: string }[] });
  } catch (e) {
    post({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
