// Montaje del vídeo automático en el dispositivo (WebCodecs mediante Mediabunny):
// cada escena muestra su vídeo de archivo recortado a 9:16 con un zoom lento, encima los subtítulos,
// y debajo la voz sintética. Solo se carga en el navegador (import dinámico desde la página).
import {
  ALL_FORMATS,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  QUALITY_MEDIUM,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
  type VideoCodec,
} from "mediabunny";
import { activeSegment, type CaptionSegment } from "./captions";
import {
  AUTO_OUTPUT,
  buildTimeline,
  clipTimeAt,
  kenBurnsScale,
  type AutoRecipe,
  type StockClipRef,
  type VoiceId,
} from "./auto-recipe";
import type { SubtitleStyle } from "./edit-recipe";
import { chooseEncoder } from "./export-video";
import { drawSubtitle } from "./subtitle-render";

export type AvEncoder = { encoder: { container: "mp4" | "webm"; videoCodec: VideoCodec }; audioCodec: "aac" | "opus" | null };

/**
 * La voz es imprescindible: se elige la primera combinación que este dispositivo sepa codificar ENTERA
 * (MP4 H.264+AAC → WebM VP9+Opus → WebM VP8+Opus). Solo si ninguna admite audio, se crea sin voz (con aviso).
 */
export async function pickAvEncoder(W: number, H: number, sampleRate: number, warnings: string[]): Promise<AvEncoder> {
  const combos = [
    { container: "mp4", videoCodec: "avc", audioCodec: "aac" },
    { container: "webm", videoCodec: "vp9", audioCodec: "opus" },
    { container: "webm", videoCodec: "vp8", audioCodec: "opus" },
  ] as const;
  for (const c of combos) {
    const [v, a] = await Promise.all([
      canEncodeVideo(c.videoCodec, { width: W, height: H }).catch(() => false),
      canEncodeAudio(c.audioCodec, { numberOfChannels: 2, sampleRate }).catch(() => false),
    ]);
    if (v && a) return { encoder: { container: c.container, videoCodec: c.videoCodec }, audioCodec: c.audioCodec };
  }
  const encoder = await chooseEncoder(W, H);
  if (!encoder) throw new Error("Este navegador no puede crear vídeo. Prueba con Chrome actualizado.");
  warnings.push("Este dispositivo no puede codificar audio: el vídeo no tendrá voz.");
  return { encoder, audioCodec: null };
}

export type ComposeScene = { text: string; clip: StockClipRef; file: Blob; voiceDurationS: number };

export type ComposeParams = {
  scenes: ComposeScene[];
  voice: AudioBuffer;
  voiceId: VoiceId;
  captions: CaptionSegment[];
  style: SubtitleStyle;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

export type ComposeResult = { blob: Blob; mimeType: string; extension: "mp4" | "webm"; recipe: AutoRecipe; warnings: string[] };

export async function composeAutoVideo(p: ComposeParams): Promise<ComposeResult> {
  const { width: W, height: H, fps } = AUTO_OUTPUT;
  const warnings: string[] = [];
  const { encoder, audioCodec } = await pickAvEncoder(W, H, p.voice.sampleRate, warnings);

  const timeline = buildTimeline(p.scenes.map((s) => s.voiceDurationS));
  const total = timeline[timeline.length - 1].end;
  const totalFrames = Math.ceil(total * fps);

  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar el lienzo de vídeo.");

  const target = new BufferTarget();
  const output = new Output({
    format: encoder.container === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target,
  });
  const videoSource = new CanvasSource(canvas, { codec: encoder.videoCodec, quality: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(videoSource, { frameRate: fps });
  const audioSource = audioCodec ? new AudioBufferSource({ codec: audioCodec, quality: QUALITY_MEDIUM }) : null;
  if (audioSource) output.addAudioTrack(audioSource);

  const inputs: Input[] = [];
  let cancelled = false;
  const onAbort = () => {
    cancelled = true;
  };
  p.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    await output.start();
    if (audioSource) await audioSource.add(p.voice);

    let frame = 0;
    for (let i = 0; i < p.scenes.length; i++) {
      const scene = p.scenes[i];
      const { start, end } = timeline[i];
      const input = new Input({ source: new BlobSource(scene.file), formats: ALL_FORMATS });
      inputs.push(input);
      const track = await input.getPrimaryVideoTrack();
      if (!track) throw new Error(`El vídeo de la escena ${i + 1} no se puede leer.`);
      const clipDuration = await input.computeDuration();
      const sink = new CanvasSink(track, { width: W, height: H, fit: "cover", poolSize: 2 });

      const lastFrame = Math.min(totalFrames, Math.ceil(end * fps));
      const firstFrame = frame;
      const times = function* () {
        for (let f = firstFrame; f < lastFrame; f++) yield clipTimeAt(f / fps - start, clipDuration);
      };
      let previous: CanvasImageSource | null = null;
      for await (const wrapped of sink.canvasesAtTimestamps(times())) {
        if (cancelled) throw new DOMException("Cancelado", "AbortError");
        const t = frame / fps;
        const image: CanvasImageSource | null = wrapped?.canvas ?? previous;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, H);
        if (image) {
          const scale = kenBurnsScale((t - start) / Math.max(0.1, end - start));
          const dw = W * scale;
          const dh = H * scale;
          ctx.drawImage(image, (W - dw) / 2, (H - dh) / 2, dw, dh);
          previous = image;
        }
        const seg = activeSegment(p.captions, t + 0.001);
        if (seg) drawSubtitle(ctx, W, H, seg.text, p.style);
        await videoSource.add(t, 1 / fps);
        frame++;
        p.onProgress?.(Math.min(0.99, frame / totalFrames));
      }
      input.dispose();
    }
    videoSource.close();
    audioSource?.close();
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    p.signal?.removeEventListener("abort", onAbort);
    inputs.forEach((i) => i.dispose());
  }

  const buffer = target.buffer;
  if (!buffer) throw new Error("El montaje no produjo ningún archivo.");
  const mimeType = encoder.container === "mp4" ? "video/mp4" : "video/webm";
  p.onProgress?.(1);

  const recipe: AutoRecipe = {
    v: 1,
    kind: "auto",
    voice: { engine: "piper", id: p.voiceId, synthetic: true },
    scenes: p.scenes.map((s, i) => ({
      text: s.text.slice(0, 400),
      durationS: Math.round((timeline[i].end - timeline[i].start) * 1000) / 1000,
      clip: s.clip,
    })),
    output: {
      width: W,
      height: H,
      container: encoder.container,
      videoCodec: encoder.videoCodec,
      audioCodec,
    },
    subtitles: { burned: true, style: p.style },
  };
  return { blob: new Blob([buffer], { type: mimeType }), mimeType, extension: encoder.container, recipe, warnings };
}
