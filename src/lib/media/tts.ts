// Cliente de la voz sintética: texto → fonemas (worker clásico de espeak-ng) → audio (worker ONNX de Piper).
// Todo ocurre en el dispositivo; no se envía el texto a ningún servicio.
import { voiceUrls, type VoiceId } from "./auto-recipe";
import type { PiperConfig, PiperMessage, PiperRequest } from "./piper.worker";

export type TtsProgress =
  | { stage: "download"; fraction: number }
  | { stage: "status"; text: string }
  | { stage: "scene"; index: number; total: number };

export type SceneAudio = { samples: Float32Array; sampleRate: number; durationS: number };

/** Normaliza el texto para la voz: sin emojis ni símbolos que espeak leería en voz alta. */
export function speakableText(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[#*_~`>|]/g, " ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function phonemize(voice: string, texts: string[], signal?: AbortSignal): Promise<number[][]> {
  const worker = new Worker("/piper-phonemize.worker.js");
  return new Promise<number[][]>((resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new DOMException("Cancelado", "AbortError")), { once: true });
    worker.onerror = (e) => reject(new Error(e.message || "No se pudo cargar el fonetizador."));
    worker.onmessage = (e: MessageEvent<{ ids?: number[][]; error?: string }>) =>
      e.data.ids ? resolve(e.data.ids) : reject(new Error(e.data.error ?? "Error del fonetizador."));
    worker.postMessage({ id: 1, voice, texts });
  }).finally(() => worker.terminate());
}

/**
 * Genera la voz de cada escena. Devuelve un audio por escena con su duración real, que fija
 * cuánto dura cada escena en el vídeo.
 */
export async function synthesizeScenes(
  texts: string[],
  opts: { voice: VoiceId; speed?: number; onProgress?: (p: TtsProgress) => void; signal?: AbortSignal },
): Promise<SceneAudio[]> {
  const clean = texts.map(speakableText);
  if (clean.some((t) => !t)) throw new Error("Hay escenas sin texto para leer.");
  const urls = voiceUrls(opts.voice);
  const worker = new Worker(new URL("./piper.worker.ts", import.meta.url), { type: "module" });

  let pending: { resolve: (m: PiperMessage) => void; reject: (e: Error) => void } | null = null;
  const request = (msg: PiperRequest) =>
    new Promise<PiperMessage>((resolve, reject) => {
      pending = { resolve, reject };
      worker.postMessage(msg);
    });
  worker.onerror = (e) => pending?.reject(new Error(e.message || "Error en el proceso de voz."));
  worker.onmessage = (e: MessageEvent<PiperMessage>) => {
    const m = e.data;
    if (m.type === "progress") {
      opts.onProgress?.({ stage: "download", fraction: m.total ? m.loaded / m.total : 0 });
    } else if (m.type === "error") {
      pending?.reject(new Error(m.message));
    } else {
      pending?.resolve(m);
    }
  };
  const abort = () => pending?.reject(new DOMException("Cancelado", "AbortError"));
  opts.signal?.addEventListener("abort", abort, { once: true });

  try {
    opts.onProgress?.({ stage: "status", text: "Preparando la voz (la primera vez se descarga)…" });
    const loaded = await request({ type: "load", modelUrl: urls.model, configUrl: urls.config });
    const config = (loaded as Extract<PiperMessage, { type: "loaded" }>).config as PiperConfig;

    opts.onProgress?.({ stage: "status", text: "Preparando el texto…" });
    const ids = await phonemize(config.espeak.voice, clean, opts.signal);

    const out: SceneAudio[] = [];
    for (let i = 0; i < ids.length; i++) {
      opts.onProgress?.({ stage: "scene", index: i, total: ids.length });
      const m = (await request({ type: "synth", ids: ids[i], speed: opts.speed ?? 1 })) as Extract<
        PiperMessage,
        { type: "audio" }
      >;
      out.push({ samples: m.samples, sampleRate: m.sampleRate, durationS: m.samples.length / m.sampleRate });
    }
    return out;
  } finally {
    opts.signal?.removeEventListener("abort", abort);
    worker.terminate();
  }
}

/**
 * Une la voz de todas las escenas en un solo AudioBuffer estéreo a `rate` Hz (lo que esperan AAC/Opus),
 * colocando cada escena en su inicio de la línea de tiempo.
 */
export async function mixVoiceTrack(
  scenes: SceneAudio[],
  starts: number[],
  totalS: number,
  rate = 48_000,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(totalS * rate)), rate);
  scenes.forEach((s, i) => {
    const buf = ctx.createBuffer(1, s.samples.length, s.sampleRate);
    buf.copyToChannel(s.samples as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(starts[i]);
  });
  return ctx.startRendering();
}
