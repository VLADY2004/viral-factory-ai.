"use server";

// Vídeo automático: escenas (IA o reparto del guion), búsqueda de vídeos de archivo con licencia libre
// y nada más. La voz y el montaje se hacen en el dispositivo; el resultado se registra con
// registerAssetVersion y pasa por el control de calidad y la aprobación de siempre.

import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { splitScriptIntoScenes, type Scene } from "@/lib/media/auto-recipe";
import { validationError, type ActionResult } from "@/server/actions-result";
import { getStockProvider, StockError, type StockClip } from "@/server/adapters/stock";
import { buildPrompt, manualPromptText, type ScenesInput } from "@/server/ai/prompts";
import { runAiTask } from "@/server/ai/run";
import { AiOutputError, parseAiOutput } from "@/server/ai/schemas";

const scenesSchema = z.object({
  item_id: z.uuid(),
  mode: z.enum(["auto", "manual", "simple"]).default("simple"),
  pasted: z.string().max(20_000).optional().default(""),
});

async function scenesInput(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  itemId: string,
): Promise<ScenesInput | null> {
  const { data, error } = await supabase.from("content_items").select("title, script, selected_hook").eq("id", itemId).single();
  if (error) return null;
  return { title: data.title, script: data.script ?? "", hook: data.selected_hook };
}

/**
 * Propone las escenas del vídeo:
 * - simple: reparte el guion por frases (sin IA, siempre disponible);
 * - auto: la IA configurada (Gemini) propone escenas y términos de búsqueda;
 * - manual: el usuario pega la respuesta de un chat de IA.
 */
export async function suggestScenes(
  _prev: ActionResult<Scene[]>,
  formData: FormData,
): Promise<ActionResult<Scene[]>> {
  const parsed = scenesSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { mode, pasted, item_id } = parsed.data;

  if (mode === "manual") {
    try {
      return { ok: true, data: parseAiOutput("scenes", pasted).scenes, message: "Escenas listas: revísalas." };
    } catch (e) {
      return { ok: false, error: e instanceof AiOutputError ? e.message : "Respuesta no válida." };
    }
  }

  const { supabase } = await requireUser();
  const input = await scenesInput(supabase, item_id);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  if (!input.script.trim()) return { ok: false, error: "La pieza no tiene guion. Escríbelo o pídeselo a la IA primero." };

  if (mode === "simple") {
    const scenes = splitScriptIntoScenes(input.script);
    return scenes.length
      ? { ok: true, data: scenes, message: "Guion repartido en escenas. Escribe qué vídeo buscar en cada una." }
      : { ok: false, error: "No se pudo repartir el guion." };
  }
  const run = await runAiTask(supabase, "scenes", input);
  return run.ok ? { ok: true, data: run.data.scenes, message: "Escenas propuestas: revísalas." } : run;
}

export async function scenesManualPrompt(itemId: string): Promise<ActionResult<string>> {
  if (!z.uuid().safeParse(itemId).success) return { ok: false, error: "Pieza no válida." };
  const { supabase } = await requireUser();
  const input = await scenesInput(supabase, itemId);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  if (!input.script.trim()) return { ok: false, error: "La pieza no tiene guion." };
  return { ok: true, data: manualPromptText(buildPrompt("scenes", input)) };
}

const searchSchema = z
  .string()
  .trim()
  .min(2, "Escribe al menos 2 letras.")
  .max(80)
  .regex(/^[\p{L}\p{N} ]+$/u, "Usa solo letras, números y espacios.");

/** Busca vídeos de archivo con licencia libre. No gasta nada: la API de Pixabay es gratuita. */
export async function searchStock(query: string): Promise<ActionResult<StockClip[]>> {
  const parsed = searchSchema.safeParse(query);
  if (!parsed.success) return validationError(parsed.error);
  await requireUser();
  try {
    const clips = await getStockProvider().search(parsed.data, { perPage: 20 });
    return clips.length
      ? { ok: true, data: clips.slice(0, 12) }
      : { ok: false, error: "Sin resultados. Prueba con otras palabras (en inglés suele haber más)." };
  } catch (e) {
    return { ok: false, error: e instanceof StockError ? e.message : "No se pudo buscar vídeos." };
  }
}
