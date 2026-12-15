// Montaje del vídeo animado en el dispositivo: dibuja cada fotograma con las plantillas, genera la música y
// los efectos, los mezcla con la voz y codifica con WebCodecs (Mediabunny). Solo navegador (import dinámico).
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, QUALITY_MEDIUM, WebMOutputFormat, canEncodeVideo } from "mediabunny";
import { pickAvEncoder } from "./auto-compose";
import { MIX_RATE, motionSoundtrack } from "./motion-audio";
import { DESIGN_H, DESIGN_W, drawMotionFrame, type Fonts } from "./motion-draw";
import type { MotionPlan } from "./motion-plan";
import { MOTION_OUTPUT, type MotionRecipe, type Storyboard } from "./motion-recipe";

export type MotionComposeParams = {
  storyboard: Storyboard;
  plan: MotionPlan;
  timeline: { start: number; end: number }[];
  voice: Float32Array;
  voiceRate: number;
  voiceEngine: MotionRecipe["voice"]["engine"];
  voiceId: string;
  fonts: Fonts;
  onProgress?: (fraction: number, stage: "audio" | "video") => void;
  signal?: AbortSignal;
};

export type MotionComposeResult = { blob: Blob; mimeType: string; extension: "mp4" | "webm"; recipe: MotionRecipe; warnings: string[] };

export async function composeMotionVideo(p: MotionComposeParams): Promise<MotionComposeResult> {
  const fps = MOTION_OUTPUT.fps;
  // 1080×1920 si el dispositivo lo admite; si no, 720×1280.
  let W: number = MOTION_OUTPUT.width;
  let H: number = MOTION_OUTPUT.height;
  const fullHd = await canEncodeVideo("avc", { width: W, height: H }).catch(() => false);
  const fullHdVp9 = fullHd || (await canEncodeVideo("vp9", { width: W, height: H }).catch(() => false));
  if (!fullHdVp9) {
    W = 720;
    H = 1280;
  }
  const warnings: string[] = [];
  const { encoder, audioCodec } = await pickAvEncoder(W, H, MIX_RATE, warnings);

  p.onProgress?.(0, "audio");
  await new Promise((r) => setTimeout(r, 0));
  const mono = motionSoundtrack(p.plan, p.voice, p.voiceRate);
  const audio = new AudioBuffer({ length: mono.length, sampleRate: MIX_RATE, numberOfChannels: 2 });
  audio.copyToChannel(mono as Float32Array<ArrayBuffer>, 0);
  audio.copyToChannel(mono as Float32Array<ArrayBuffer>, 1);

  // Lienzo del documento (no OffscreenCanvas) para que use las fuentes cargadas en la página.
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false });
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

  const totalFrames = Math.ceil(p.plan.total * fps);
  try {
    await output.start();
    if (audioSource) await audioSource.add(audio);
    for (let f = 0; f < totalFrames; f++) {
      if (p.signal?.aborted) throw new DOMException("Cancelado", "AbortError");
      const t = f / fps;
      ctx.setTransform(W / DESIGN_W, 0, 0, H / DESIGN_H, 0, 0);
      drawMotionFrame(ctx, p.plan, t, p.fonts);
      await videoSource.add(t, 1 / fps);
      if (f % 10 === 0) p.onProgress?.(Math.min(0.99, f / totalFrames), "video");
    }
    videoSource.close();
    audioSource?.close();
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  const buffer = target.buffer;
  if (!buffer) throw new Error("El montaje no produjo ningún archivo.");
  p.onProgress?.(1, "video");
  const mimeType = encoder.container === "mp4" ? "video/mp4" : "video/webm";
  const recipe: MotionRecipe = {
    v: 1,
    kind: "motion",
    storyboard: p.storyboard,
    voice: { engine: p.voiceEngine, id: p.voiceId.slice(0, 40), synthetic: true },
    timeline: p.timeline,
    output: { width: W, height: H, container: encoder.container, videoCodec: encoder.videoCodec, audioCodec },
  };
  return { blob: new Blob([buffer], { type: mimeType }), mimeType, extension: encoder.container, recipe, warnings };
}
