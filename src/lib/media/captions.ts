// Subtítulos: modelo, validación y exportación a SRT/VTT. Funciones puras (cliente y servidor).
import { z } from "zod";

export const MAX_SEGMENTS = 2000;
export const MAX_SEGMENT_CHARS = 200;

export const segmentSchema = z
  .object({
    start: z.number().nonnegative(),
    end: z.number().positive(),
    text: z.string().trim().min(1).max(MAX_SEGMENT_CHARS),
  })
  .refine((s) => s.end > s.start, { message: "Cada subtítulo debe terminar después de empezar" });
export type CaptionSegment = z.infer<typeof segmentSchema>;

export const captionSchema = z.object({
  language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  source: z.enum(["whisper", "manual", "tts"]),
  edited: z.boolean(),
  segments: z.array(segmentSchema).min(1).max(MAX_SEGMENTS),
});
export type CaptionTrack = z.infer<typeof captionSchema>;

/** Ordena, elimina vacíos y corrige solapes (un subtítulo termina cuando empieza el siguiente). */
export function normalizeSegments(segments: CaptionSegment[]): CaptionSegment[] {
  const clean = segments
    .map((s) => ({ start: round3(s.start), end: round3(s.end), text: s.text.replace(/\s+/g, " ").trim() }))
    .filter((s) => s.text.length > 0 && s.end > s.start)
    .sort((a, b) => a.start - b.start);
  for (let i = 0; i < clean.length - 1; i++) {
    if (clean[i].end > clean[i + 1].start) clean[i].end = Math.max(clean[i].start + 0.05, clean[i + 1].start);
  }
  return clean;
}

/**
 * Ajusta los subtítulos a un recorte temporal: descarta lo que queda fuera
 * y desplaza los tiempos para que empiecen en 0.
 */
export function shiftSegmentsToTrim(segments: CaptionSegment[], start: number, end: number): CaptionSegment[] {
  return segments
    .filter((s) => s.end > start && s.start < end)
    .map((s) => ({
      start: round3(Math.max(0, s.start - start)),
      end: round3(Math.min(end, s.end) - start),
      text: s.text,
    }))
    .filter((s) => s.end > s.start);
}

/**
 * Divide los segmentos largos (Whisper los da de hasta ~30 s) en frases cortas para vídeo vertical.
 * El tiempo se reparte proporcionalmente al número de caracteres de cada trozo.
 */
export function splitLongSegments(segments: CaptionSegment[], maxChars = 42): CaptionSegment[] {
  const out: CaptionSegment[] = [];
  for (const s of segments) {
    const pieces = wrapCaption(s.text, maxChars);
    if (pieces.length <= 1) {
      out.push(s);
      continue;
    }
    const total = pieces.reduce((a, p) => a + p.length, 0);
    let t = s.start;
    pieces.forEach((p, i) => {
      const end = i === pieces.length - 1 ? s.end : t + ((s.end - s.start) * p.length) / total;
      out.push({ start: round3(t), end: round3(end), text: p });
      t = end;
    });
  }
  return out;
}

/** Divide un texto largo en líneas cortas para que quepan en pantalla vertical. */
export function wrapCaption(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if ((line + " " + w).length <= maxChars) line += " " + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Subtítulo activo en el instante `t` (segundos), o null. */
export function activeSegment(segments: CaptionSegment[], t: number): CaptionSegment | null {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = segments[mid];
    if (t < s.start) hi = mid - 1;
    else if (t >= s.end) lo = mid + 1;
    else return s;
  }
  return null;
}

export function toSrt(segments: CaptionSegment[]): string {
  return segments
    .map((s, i) => `${i + 1}\n${timestamp(s.start, ",")} --> ${timestamp(s.end, ",")}\n${s.text}\n`)
    .join("\n");
}

export function toVtt(segments: CaptionSegment[]): string {
  return `WEBVTT\n\n${segments.map((s) => `${timestamp(s.start, ".")} --> ${timestamp(s.end, ".")}\n${s.text}\n`).join("\n")}`;
}

function timestamp(seconds: number, sep: "," | "."): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const rest = ms % 1000;
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}${sep}${pad(rest, 3)}`;
}

const pad = (n: number, w: number) => String(n).padStart(w, "0");
const round3 = (n: number) => Math.round(n * 1000) / 1000;
