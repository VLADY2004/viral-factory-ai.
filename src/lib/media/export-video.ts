// Exportación del vídeo editado en el propio dispositivo (WebCodecs mediante Mediabunny).
// Solo se carga en el navegador: el editor importa este módulo de forma dinámica.
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
  canEncodeVideo,
  type VideoCodec,
} from "mediabunny";
import { activeSegment, shiftSegmentsToTrim, type CaptionSegment } from "./captions";
import { chooseOutputSize, type CropRect, type EditRecipe, type SubtitleStyle } from "./edit-recipe";
import { drawSubtitle } from "./subtitle-render";

export type SourceInfo = { width: number; height: number; durationS: number; hasAudio: boolean };

/** Lee dimensiones, duración y si hay audio del clip local (sin subirlo). */
export async function readSourceInfo(file: Blob): Promise<SourceInfo> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error("El archivo no contiene vídeo.");
    const audio = await input.getPrimaryAudioTrack();
    return {
      width: video.displayWidth,
      height: video.displayHeight,
      durationS: await input.computeDuration(),
      hasAudio: !!audio,
    };
  } finally {
    input.dispose();
  }
}

export type EncoderChoice = { container: "mp4" | "webm"; videoCodec: VideoCodec };

/**
 * Elige el formato de salida que este dispositivo sabe codificar.
 * Preferencia: MP4/H.264 (el más compatible con las redes) → WebM/VP9 → WebM/VP8.
 * Devuelve null si el navegador no puede codificar vídeo (sin WebCodecs).
 */
export async function chooseEncoder(width: number, height: number): Promise<EncoderChoice | null> {
  if (typeof VideoEncoder === "undefined") return null;
  const candidates: EncoderChoice[] = [
    { container: "mp4", videoCodec: "avc" },
    { container: "webm", videoCodec: "vp9" },
    { container: "webm", videoCodec: "vp8" },
  ];
  for (const c of candidates) {
    if (await canEncodeVideo(c.videoCodec, { width, height }).catch(() => false)) return c;
  }
  return null;
}

export type ExportParams = {
  file: Blob;
  fileName: string;
  source: SourceInfo;
  trim: { start: number; end: number };
  crop: CropRect;
  pan: number;
  segments: CaptionSegment[] | null;
  style: SubtitleStyle | null;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

export type ExportResult = { blob: Blob; mimeType: string; extension: "mp4" | "webm"; recipe: EditRecipe; warnings: string[] };

export async function exportEditedVideo(p: ExportParams): Promise<ExportResult> {
  const out = chooseOutputSize(p.crop);
  const encoder = await chooseEncoder(out.width, out.height);
  if (!encoder) {
    throw new Error("Este navegador no puede codificar vídeo. Prueba con Chrome actualizado o sube el clip sin editar.");
  }

  const burn = !!(p.segments?.length && p.style);
  const segments = burn ? shiftSegmentsToTrim(p.segments!, p.trim.start, p.trim.end) : [];
  const canvas = burn ? new OffscreenCanvas(out.width, out.height) : null;
  const ctx = canvas?.getContext("2d") ?? null;

  const input = new Input({ source: new BlobSource(p.file), formats: ALL_FORMATS });
  const target = new BufferTarget();
  const output = new Output({
    format: encoder.container === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target,
  });

  try {
    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      trim: { start: p.trim.start, end: p.trim.end },
      video: {
        crop: { left: p.crop.x, top: p.crop.y, width: p.crop.width, height: p.crop.height },
        width: out.width,
        height: out.height,
        fit: "fill",
        codec: encoder.videoCodec,
        quality: QUALITY_HIGH,
        forceTranscode: true,
        allowTransformationMetadata: false,
        ...(burn && ctx && canvas
          ? {
              process: (sample) => {
                ctx.clearRect(0, 0, out.width, out.height);
                sample.draw(ctx, 0, 0, out.width, out.height);
                // Los tiempos de salida empiezan en 0 tras el recorte.
                const seg = activeSegment(segments, sample.timestamp + 0.001);
                if (seg) drawSubtitle(ctx, out.width, out.height, seg.text, p.style!);
                return canvas;
              },
              processedWidth: out.width,
              processedHeight: out.height,
            }
          : {}),
      },
      showWarnings: false,
    });

    const warnings: string[] = [];
    if (!conversion.isValid) {
      throw new Error("No se puede convertir este vídeo en este dispositivo.");
    }
    if (p.source.hasAudio && conversion.discardedTracks.some((d) => d.track.type === "audio")) {
      warnings.push("Este dispositivo no pudo procesar el audio: el vídeo exportado no tendrá sonido.");
    }

    const onAbort = () => void conversion.cancel();
    p.signal?.addEventListener("abort", onAbort, { once: true });
    conversion.onProgress = (fraction) => p.onProgress?.(fraction);
    try {
      await conversion.execute();
    } finally {
      p.signal?.removeEventListener("abort", onAbort);
    }

    const buffer = target.buffer;
    if (!buffer) throw new Error("La exportación no produjo ningún archivo.");
    const mimeType = encoder.container === "mp4" ? "video/mp4" : "video/webm";
    const audioTrack = (await output.getMimeType()).match(/mp4a|opus|vorbis/)?.[0] ?? null;

    const recipe: EditRecipe = {
      v: 1,
      source: {
        name: p.fileName.slice(0, 200),
        width: p.source.width,
        height: p.source.height,
        durationS: Math.round(p.source.durationS * 100) / 100,
      },
      trim: p.trim,
      crop: p.crop,
      pan: p.pan,
      output: {
        width: out.width,
        height: out.height,
        container: encoder.container,
        videoCodec: encoder.videoCodec,
        audioCodec: audioTrack,
      },
      subtitles: burn ? { burned: true, style: p.style! } : null,
    };
    return { blob: new Blob([buffer], { type: mimeType }), mimeType, extension: encoder.container, recipe, warnings };
  } finally {
    input.dispose();
  }
}
