// Formato EXACTO que debe devolver la IA (Gemini o el modo manual).
// Todo se valida con Zod antes de guardarse: si la respuesta no encaja, se descarta.
import { z } from "zod";
import { storyboardSchema } from "@/lib/media/motion-recipe";

const text = (max: number) => z.string().trim().min(1).max(max);

export const ideasOutputSchema = z.object({
  ideas: z
    .array(z.object({ title: text(120), angle: text(500), hook: text(200) }))
    .min(1)
    .max(8),
});

export const scriptOutputSchema = z.object({
  script: text(4000),
  hooks: z.array(text(200)).min(3).max(6),
});

export const copyOutputSchema = z.object({
  title: text(100),
  description: text(2000),
  hashtags: z
    .array(z.string().trim().regex(/^#?[\p{L}\p{N}_]{1,40}$/u, "Hashtag no válido"))
    .max(10)
    .transform((tags) => [...new Set(tags.map((t) => (t.startsWith("#") ? t : `#${t}`)))]),
});

export const scenesOutputSchema = z.object({
  scenes: z
    .array(
      z.object({
        text: text(400),
        // Búsqueda para el banco de vídeos: en inglés, solo letras, números y espacios.
        query: z.string().trim().min(2).max(60).regex(/^[\p{L}\p{N} ]+$/u, "Búsqueda no válida"),
      }),
    )
    .min(2)
    .max(8),
});

export const AI_TASKS = {
  ideas: { schema: ideasOutputSchema, label: "Ideas" },
  script: { schema: scriptOutputSchema, label: "Guion y hooks" },
  copy: { schema: copyOutputSchema, label: "Título, descripción y hashtags" },
  scenes: { schema: scenesOutputSchema, label: "Escenas para el vídeo automático" },
  storyboard: { schema: storyboardSchema, label: "Guion visual del vídeo animado" },
} as const;
export type AiTask = keyof typeof AI_TASKS;
export type AiOutput<T extends AiTask> = z.infer<(typeof AI_TASKS)[T]["schema"]>;

/**
 * Extrae y valida el JSON de una respuesta. Acepta respuestas envueltas en ```json … ```
 * (habitual al pegar desde un chat en el modo manual).
 */
export function parseAiOutput<T extends AiTask>(task: T, raw: string): AiOutput<T> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : trimmed.slice(trimmed.indexOf("{"), trimmed.lastIndexOf("}") + 1);
  let data: unknown;
  try {
    data = JSON.parse(candidate);
  } catch {
    throw new AiOutputError("La respuesta no es un JSON válido.");
  }
  const parsed = AI_TASKS[task].schema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new AiOutputError(`La respuesta no tiene el formato esperado (${issue?.path.join(".") || "raíz"}: ${issue?.message}).`);
  }
  return parsed.data as AiOutput<T>;
}

export class AiOutputError extends Error {}
