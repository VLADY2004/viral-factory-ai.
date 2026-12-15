// Vídeo automático: guion por escenas + vídeos de archivo con licencia libre + voz sintética.
// Funciones puras y esquemas compartidos entre el navegador (que monta el vídeo) y el servidor (que lo valida).
import { z } from "zod";
import { splitLongSegments, type CaptionSegment } from "./captions";
import { subtitleStyleSchema } from "./edit-recipe";

export const AUTO_OUTPUT = { width: 720, height: 1280, fps: 30 } as const;
/** Pausa entre escenas (segundos) para que la voz respire. */
export const SCENE_GAP_S = 0.3;
export const MAX_SCENES = 8;
export const MAX_AUTO_SECONDS = 180;

/**
 * Voces Piper con licencias que permiten uso comercial (comprobado en su MODEL_CARD).
 * Se descargan de Hugging Face la primera vez y quedan en la caché del navegador.
 */
export const VOICES = {
  "es_MX-claude-high": { label: "Claude (México)", path: "es/es_MX/claude/high", license: "Apache-2.0", sizeMb: 63 },
  "es_MX-ald-medium": { label: "Ald (México)", path: "es/es_MX/ald/medium", license: "Unlicense (dominio público)", sizeMb: 63 },
  "es_ES-davefx-medium": { label: "Davefx (España)", path: "es/es_ES/davefx/medium", license: "CC0", sizeMb: 63 },
} as const;
export type VoiceId = keyof typeof VOICES;
export const DEFAULT_VOICE: VoiceId = "es_MX-claude-high";
export const voiceIdSchema = z.enum(Object.keys(VOICES) as [VoiceId, ...VoiceId[]]);

export function voiceUrls(id: VoiceId) {
  const base = `https://huggingface.co/rhasspy/piper-voices/resolve/main/${VOICES[id].path}/${id}`;
  return { model: `${base}.onnx`, config: `${base}.onnx.json` };
}

/** Escena del guion: lo que dice la voz y qué buscar en el banco de vídeos (en inglés: más resultados). */
export const sceneSchema = z.object({
  text: z.string().trim().min(1).max(400),
  query: z.string().trim().max(80),
});
export type Scene = z.infer<typeof sceneSchema>;

export const stockClipSchema = z.object({
  provider: z.enum(["pixabay", "mock"]),
  id: z.string().max(40),
  pageUrl: z.url().max(500),
  author: z.string().max(120),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  durationS: z.number().positive(),
});
export type StockClipRef = z.infer<typeof stockClipSchema>;

export const autoRecipeSchema = z.object({
  v: z.literal(1),
  kind: z.literal("auto"),
  voice: z.object({ engine: z.literal("piper"), id: voiceIdSchema, synthetic: z.literal(true) }),
  scenes: z
    .array(z.object({ text: z.string().max(400), durationS: z.number().positive().max(120), clip: stockClipSchema }))
    .min(1)
    .max(MAX_SCENES),
  output: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    container: z.enum(["mp4", "webm"]),
    videoCodec: z.string().max(20),
    audioCodec: z.string().max(20).nullable(),
  }),
  subtitles: z.object({ burned: z.literal(true), style: subtitleStyleSchema }),
});
export type AutoRecipe = z.infer<typeof autoRecipeSchema>;

/**
 * Divide un guion en escenas sin IA: una por frase (o por grupos de frases cortas),
 * como máximo MAX_SCENES. La búsqueda de vídeo queda vacía para que la escriba el usuario.
 */
export function splitScriptIntoScenes(script: string, maxScenes = MAX_SCENES): Scene[] {
  const clean = script
    .replace(/^\s*(enfoque|gancho|hook|cierre|cta)\s*:\s*/gim, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?¡¿]*[¡¿]?[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [clean];
  const target = Math.min(maxScenes, Math.max(1, Math.ceil(clean.length / 160)));
  const per = Math.ceil(sentences.length / target);
  const scenes: Scene[] = [];
  for (let i = 0; i < sentences.length; i += per) {
    const text = sentences.slice(i, i + per).join(" ").slice(0, 400).trim();
    if (text) scenes.push({ text, query: "" });
  }
  return scenes.slice(0, maxScenes);
}

/** Línea de tiempo: inicio y fin de cada escena según la duración real de su voz, con una pausa entre escenas. */
export function buildTimeline(voiceDurations: number[], gap = SCENE_GAP_S): { start: number; end: number }[] {
  let t = 0;
  return voiceDurations.map((d, i) => {
    const start = t;
    const end = start + d + (i < voiceDurations.length - 1 ? gap : 0.4);
    t = end;
    return { start: round3(start), end: round3(end) };
  });
}

/** Subtítulos a partir del texto de cada escena: trozos cortos repartidos según su longitud. */
export function captionsFromScenes(scenes: { text: string }[], voiceDurations: number[], maxChars = 32): CaptionSegment[] {
  const timeline = buildTimeline(voiceDurations);
  const base = scenes.map((s, i) => ({
    start: timeline[i].start,
    end: round3(timeline[i].start + voiceDurations[i]),
    text: s.text.slice(0, 200),
  }));
  return splitLongSegments(base, maxChars);
}

/**
 * Qué instante del clip de archivo se muestra en el segundo `t` de la escena.
 * Si la voz dura más que el clip, el clip se repite.
 */
export function clipTimeAt(t: number, clipDuration: number): number {
  if (clipDuration <= 0) return 0;
  const safe = Math.max(0.04, clipDuration - 0.05);
  return round3(t % safe);
}

/** Zoom lento (efecto "Ken Burns") para que las escenas no se vean estáticas: de 1 a 1.08. */
export function kenBurnsScale(progress: number): number {
  return 1 + 0.08 * Math.min(1, Math.max(0, progress));
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}
