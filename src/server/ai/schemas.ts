// Formato EXACTO que debe devolver la IA (Gemini o el modo manual).
// Todo se valida con Zod antes de guardarse: si la respuesta no encaja, se descarta.
import { z } from "zod";
import { storyboardSchema, toneSchema } from "@/lib/media/motion-recipe";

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
  // Comentario para fijar debajo del vídeo (pregunta que invite a comentar). Opcional.
  pinned_comment: z.string().trim().max(300).optional().default(""),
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

export const radarOutputSchema = z.object({
  suggestions: z
    .array(
      z.object({
        title: text(120),
        hook: text(200),
        angle: text(500),
        why_now: text(300),
        own_take: text(300),
        format: z.enum(["animado", "auto"]),
        tone: toneSchema,
        refs: z.array(z.string().trim().min(1).max(200)).max(3).default([]),
      }),
    )
    .min(1)
    .max(6),
});

export const AI_TASKS = {
  ideas: { schema: ideasOutputSchema, label: "Ideas" },
  script: { schema: scriptOutputSchema, label: "Guion y hooks" },
  copy: { schema: copyOutputSchema, label: "Título, descripción y hashtags" },
  scenes: { schema: scenesOutputSchema, label: "Escenas para el vídeo automático" },
  storyboard: { schema: storyboardSchema, label: "Guion visual del vídeo animado" },
  radar: { schema: radarOutputSchema, label: "Sugerencias del radar" },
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
    try {
      data = JSON.parse(repairPastedJson(candidate));
    } catch {
      throw new AiOutputError(
        "La respuesta no es un JSON válido. Copia la respuesta completa con el botón «Copiar» del chat de IA (sin cambiar nada) y pégala aquí.",
      );
    }
  }
  const parsed = AI_TASKS[task].schema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new AiOutputError(`La respuesta no tiene el formato esperado (${issue?.path.join(".") || "raíz"}: ${issue?.message}).`);
  }
  return parsed.data as AiOutput<T>;
}

export class AiOutputError extends Error {}

/**
 * Arregla lo que suelen estropear los chats y los teclados al copiar JSON:
 * - escapes de Markdown (`\[`, `\]`, `\_`, `\*`…), que no son válidos en JSON;
 * - comillas tipográficas (“ ” „) que algunos teclados ponen en lugar de ".
 * Los escapes válidos de JSON (\" \\ \/ \b \f \n \r \t \u) se respetan.
 */
export function repairPastedJson(raw: string): string {
  return raw
    .replace(/\\([^"\\/bfnrtu])/g, "$1")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\u00A0/g, " ");
}

const SCHEMA_KEYS_TO_DROP = new Set([
  "$schema", "maxLength", "minLength", "maxItems", "minItems", "minimum", "maximum",
  "exclusiveMinimum", "exclusiveMaximum", "pattern", "additionalProperties", "format",
]);
function simplify(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(simplify);
  if (node && typeof node === "object")
    return Object.fromEntries(
      Object.entries(node)
        .filter(([k]) => !SCHEMA_KEYS_TO_DROP.has(k))
        // Dentro de "properties" las claves son NOMBRES de campos (p. ej. un campo llamado "format"): no se filtran.
        .map(([k, v]) => [k, k === "properties" ? simplifyProperties(v) : simplify(v)]),
    );
  return node;
}
function simplifyProperties(props: unknown): unknown {
  if (!props || typeof props !== "object" || Array.isArray(props)) return simplify(props);
  return Object.fromEntries(Object.entries(props).map(([name, schema]) => [name, simplify(schema)]));
}

/**
 * Esquema JSON simplificado (solo forma y valores permitidos) que se pide a Gemini como «salida estructurada»:
 * evita respuestas con JSON roto. Los límites de longitud se siguen comprobando con Zod al recibirla.
 */
export function responseSchemaFor(task: AiTask): object {
  return simplify(z.toJSONSchema(AI_TASKS[task].schema, { io: "input", target: "draft-7" })) as object;
}
