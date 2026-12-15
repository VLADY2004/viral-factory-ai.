// Receta de edición: describe cómo se produjo una versión a partir del clip original.
// Se comparte entre el navegador (que la ejecuta) y el servidor (que la valida y la guarda para auditoría).
import { z } from "zod";

export const TARGET_RATIO = 9 / 16;

/** Resoluciones de salida admitidas (vertical 9:16). */
export const OUTPUT_PRESETS = {
  "1080p": { width: 1080, height: 1920 },
  "720p": { width: 720, height: 1280 },
} as const;
export type OutputPreset = keyof typeof OUTPUT_PRESETS;

export const SUBTITLE_POSITIONS = ["top", "center", "bottom"] as const;
export const SUBTITLE_SIZES = ["s", "m", "l"] as const;

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const subtitleStyleSchema = z.object({
  position: z.enum(SUBTITLE_POSITIONS),
  size: z.enum(SUBTITLE_SIZES),
  color: hexColor,
  outline: hexColor,
  box: z.boolean(),
  uppercase: z.boolean(),
});
export type SubtitleStyle = z.infer<typeof subtitleStyleSchema>;

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  position: "bottom",
  size: "m",
  color: "#FFFFFF",
  outline: "#000000",
  box: false,
  uppercase: false,
};

export const cropSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type CropRect = z.infer<typeof cropSchema>;

export const editRecipeSchema = z.object({
  v: z.literal(1),
  source: z.object({
    name: z.string().max(200),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    durationS: z.number().nonnegative(),
  }),
  trim: z.object({ start: z.number().nonnegative(), end: z.number().positive() }).refine((t) => t.end > t.start, {
    message: "El final del recorte debe ser posterior al inicio",
  }),
  crop: cropSchema,
  pan: z.number().min(0).max(1),
  output: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    container: z.enum(["mp4", "webm"]),
    videoCodec: z.string().max(20),
    audioCodec: z.string().max(20).nullable(),
  }),
  subtitles: z.object({ burned: z.boolean(), style: subtitleStyleSchema }).nullable(),
});
export type EditRecipe = z.infer<typeof editRecipeSchema>;

/**
 * Rectángulo 9:16 más grande que cabe en el vídeo de origen.
 * `pan` (0..1) desplaza el encuadre: 0 = izquierda/arriba, 0.5 = centro, 1 = derecha/abajo.
 * Las coordenadas son pares porque muchos codificadores lo exigen.
 */
export function computeVerticalCrop(srcWidth: number, srcHeight: number, pan = 0.5): CropRect {
  if (!(srcWidth > 0 && srcHeight > 0)) throw new Error("Dimensiones de origen no válidas");
  const p = Math.min(1, Math.max(0, pan));
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);

  if (srcWidth / srcHeight > TARGET_RATIO) {
    // Más ancho que 9:16: se recortan los laterales.
    const width = even(srcHeight * TARGET_RATIO);
    const height = even(srcHeight);
    const x = Math.floor(((srcWidth - width) * p) / 2) * 2;
    return { x: Math.min(Math.max(0, x), srcWidth - width), y: 0, width, height };
  }
  // Más alto (o igual) que 9:16: se recorta arriba y abajo.
  const width = even(srcWidth);
  const height = even(srcWidth / TARGET_RATIO);
  const y = Math.floor(((srcHeight - height) * p) / 2) * 2;
  return { x: 0, y: Math.min(Math.max(0, y), srcHeight - height), width, height };
}

/**
 * Resolución de salida: 1080×1920 si el recorte tiene detalle suficiente; si no, 720×1280
 * (mínimo recomendado por las redes; se amplía ligeramente si el original es pequeño).
 */
export function chooseOutputSize(crop: CropRect, preferred: OutputPreset = "1080p") {
  if (preferred === "1080p" && crop.width >= OUTPUT_PRESETS["1080p"].width) return { ...OUTPUT_PRESETS["1080p"] };
  return { ...OUTPUT_PRESETS["720p"] };
}

/** Normaliza un recorte temporal al rango válido del clip y al máximo permitido. */
export function clampTrim(start: number, end: number, durationS: number, maxSeconds: number) {
  const s = Math.min(Math.max(0, start), Math.max(0, durationS - 0.5));
  let e = Math.min(Math.max(s + 0.5, end), durationS);
  if (e - s > maxSeconds) e = s + maxSeconds;
  return { start: round2(s), end: round2(e) };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
