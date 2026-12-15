// Cliente de transcripción: decodifica el audio del tramo elegido y lo envía al worker de Whisper.
import { splitLongSegments, type CaptionSegment } from "./captions";
import type { WhisperMessage } from "./whisper.worker";

export const WHISPER_MODELS = {
  base: { id: "onnx-community/whisper-base", label: "Preciso (descarga mayor)" },
  tiny: { id: "onnx-community/whisper-tiny", label: "Rápido (descarga menor, menos preciso)" },
} as const;
export type WhisperModelKey = keyof typeof WHISPER_MODELS;

/** Idiomas de transcripción (código para los subtítulos → nombre que espera Whisper). */
export const WHISPER_LANGUAGES = {
  es: { whisper: "spanish", label: "Español" },
  en: { whisper: "english", label: "Inglés" },
  pt: { whisper: "portuguese", label: "Portugués" },
} as const;
export type CaptionLanguage = keyof typeof WHISPER_LANGUAGES;

const SAMPLE_RATE = 16_000;

/** Decodifica el audio del clip, lo recorta al tramo elegido y lo pasa a mono 16 kHz (lo que espera Whisper). */
export async function decodeAudio(file: Blob, start: number, end: number): Promise<Float32Array> {
  const data = await file.arrayBuffer();
  const ctx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(data);
  } catch {
    throw new Error("No se pudo leer el audio del clip.");
  } finally {
    void ctx.close();
  }
  const from = Math.max(0, Math.floor(start * decoded.sampleRate));
  const to = Math.min(decoded.length, Math.ceil(end * decoded.sampleRate));
  const length = Math.max(1, Math.ceil(((to - from) / decoded.sampleRate) * SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, length, SAMPLE_RATE);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0, from / decoded.sampleRate, (to - from) / decoded.sampleRate);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

export type TranscribeProgress = { stage: "download"; fraction: number } | { stage: "status"; text: string };

/**
 * Transcribe el tramo [start, end] del clip. Devuelve subtítulos en tiempos del clip ORIGINAL,
 * divididos en frases cortas para pantalla vertical.
 */
export async function transcribe(
  file: Blob,
  range: { start: number; end: number },
  opts: { model: WhisperModelKey; language: CaptionLanguage; onProgress?: (p: TranscribeProgress) => void; signal?: AbortSignal },
): Promise<CaptionSegment[]> {
  opts.onProgress?.({ stage: "status", text: "Extrayendo el audio…" });
  const audio = await decodeAudio(file, range.start, range.end);

  const worker = new Worker(new URL("./whisper.worker.ts", import.meta.url), { type: "module" });
  const downloads = new Map<string, { loaded: number; total: number }>();
  try {
    return await new Promise<CaptionSegment[]>((resolve, reject) => {
      opts.signal?.addEventListener("abort", () => reject(new DOMException("Cancelado", "AbortError")), { once: true });
      worker.onerror = (e) => reject(new Error(e.message || "Error en el proceso de transcripción."));
      worker.onmessage = (e: MessageEvent<WhisperMessage>) => {
        const m = e.data;
        if (m.type === "progress") {
          downloads.set(m.file, { loaded: m.loaded, total: m.total });
          const all = [...downloads.values()];
          const total = all.reduce((a, d) => a + d.total, 0);
          opts.onProgress?.({ stage: "download", fraction: total ? all.reduce((a, d) => a + d.loaded, 0) / total : 0 });
        } else if (m.type === "status") {
          opts.onProgress?.({ stage: "status", text: m.text });
        } else if (m.type === "error") {
          reject(new Error(m.message));
        } else {
          const segments: CaptionSegment[] = m.chunks
            .map((c) => ({
              start: range.start + c.timestamp[0],
              end: range.start + (c.timestamp[1] ?? range.end - range.start),
              text: c.text.trim(),
            }))
            .filter((s) => s.text && s.end > s.start);
          resolve(splitLongSegments(segments));
        }
      };
      worker.postMessage(
        { audio, model: WHISPER_MODELS[opts.model].id, language: WHISPER_LANGUAGES[opts.language].whisper },
        [audio.buffer],
      );
    });
  } finally {
    worker.terminate();
  }
}
