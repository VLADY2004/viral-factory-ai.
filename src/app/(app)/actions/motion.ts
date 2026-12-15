"use server";

// Vídeo animado: guion visual propuesto por la IA (o pegado en modo manual).
// La voz se pide a /api/voz y el dibujo y el montaje se hacen en el dispositivo;
// el resultado se registra con registerAssetVersion y pasa por QC y aprobación como siempre.

import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { storyboardFromScript, toneSchema, type Storyboard } from "@/lib/media/motion-recipe";
import { validationError, type ActionResult } from "@/server/actions-result";
import { buildPrompt, manualPromptText, type StoryboardInput } from "@/server/ai/prompts";
import { runAiTask } from "@/server/ai/run";
import { AiOutputError, parseAiOutput } from "@/server/ai/schemas";

const optsSchema = z.object({
  item_id: z.uuid(),
  seconds: z.coerce.number().int().min(15).max(70).default(35),
  tone: z.union([toneSchema, z.literal("auto")]).default("auto"),
});

const suggestSchema = optsSchema.extend({
  mode: z.enum(["auto", "manual", "simple"]).default("auto"),
  pasted: z.string().max(20_000).optional().default(""),
});

async function storyboardInput(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  opts: z.infer<typeof optsSchema>,
): Promise<StoryboardInput | null> {
  const { data, error } = await supabase
    .from("content_items")
    .select("title, script, selected_hook")
    .eq("id", opts.item_id)
    .single();
  if (error) return null;
  return {
    title: data.title,
    script: data.script,
    hook: data.selected_hook,
    seconds: opts.seconds,
    tone: opts.tone === "auto" ? null : opts.tone,
  };
}

/** Propone el guion visual: escenas con lo que dice la voz, la plantilla animada, el tono y la voz. */
export async function suggestStoryboard(
  _prev: ActionResult<Storyboard>,
  formData: FormData,
): Promise<ActionResult<Storyboard>> {
  const parsed = suggestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { mode, pasted, ...opts } = parsed.data;

  if (mode === "manual") {
    try {
      const sb = parseAiOutput("storyboard", pasted);
      return { ok: true, data: opts.tone === "auto" ? sb : { ...sb, tone: opts.tone }, message: "Guion visual listo: revísalo." };
    } catch (e) {
      return { ok: false, error: e instanceof AiOutputError ? e.message : "Respuesta no válida." };
    }
  }

  const { supabase } = await requireUser();
  const input = await storyboardInput(supabase, opts);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  if (mode === "simple") {
    if (!input.script?.trim()) return { ok: false, error: "La pieza no tiene guion. Escríbelo o usa la IA." };
    const sb = storyboardFromScript(input.title, input.script, opts.tone === "auto" ? "fun" : opts.tone);
    return { ok: true, data: sb, message: "Guion repartido en escenas. Cambia las plantillas y textos que quieras." };
  }
  const run = await runAiTask(supabase, "storyboard", input);
  if (!run.ok) return run;
  const sb = opts.tone === "auto" ? run.data : { ...run.data, tone: opts.tone };
  return { ok: true, data: sb, message: "Guion visual propuesto: revísalo y cambia lo que quieras." };
}

export async function storyboardManualPrompt(raw: { item_id: string; seconds?: number; tone?: string }): Promise<ActionResult<string>> {
  const parsed = optsSchema.safeParse(raw);
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const input = await storyboardInput(supabase, parsed.data);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  return { ok: true, data: manualPromptText(buildPrompt("storyboard", input)) };
}
