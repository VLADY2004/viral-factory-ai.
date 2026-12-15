"use server";

// Fase 4: radar de tendencias. Las sugerencias son borradores: «Crear vídeo» solo crea la pieza
// en la biblioteca; el vídeo, el control de calidad y la aprobación siguen siendo los de siempre.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { buildPrompt, manualPromptText } from "@/server/ai/prompts";
import { runAiTask } from "@/server/ai/run";
import { AiOutputError, parseAiOutput, type AiOutput } from "@/server/ai/schemas";
import { parseNiche } from "@/lib/radar";
import { radarInput, refreshRadarSources, saveSuggestions } from "@/server/radar";

const settingsSchema = z.object({
  niche_topics: z.string().max(800, "Demasiado largo."),
  manual_trends: z.string().max(2000, "Máximo 2000 caracteres."),
  radar_region: z.string().regex(/^[A-Z]{2}$/, "Región no válida."),
  radar_auto: z.literal("on").optional(),
});

export async function saveRadarSettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("settings")
    .update({
      niche_topics: parseNiche(parsed.data.niche_topics),
      manual_trends: parsed.data.manual_trends.trim(),
      radar_region: parsed.data.radar_region,
      radar_auto: parsed.data.radar_auto === "on",
    })
    .eq("owner_id", user.id);
  if (error) return dbError(error);
  revalidatePath("/radar");
  return { ok: true, message: "Ajustes del radar guardados." };
}

const runSchema = z.object({
  mode: z.enum(["auto", "manual"]).default("auto"),
  pasted: z.string().max(20000).optional().default(""),
});

export async function runRadar(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = runSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();

  let out: AiOutput<"radar">;
  let notes: string[] = [];
  if (parsed.data.mode === "manual") {
    try {
      out = parseAiOutput("radar", parsed.data.pasted);
    } catch (e) {
      return { ok: false, error: e instanceof AiOutputError ? e.message : "Respuesta no válida." };
    }
  } else {
    const { data: s } = await supabase.from("settings").select("radar_region").eq("owner_id", user.id).single();
    notes = await refreshRadarSources(supabase, user.id, s?.radar_region ?? "MX");
    const input = await radarInput(supabase, user.id);
    if (!input.youtube.length && !input.wikipedia.length && !input.manual.trim()) {
      return { ok: false, error: `No hay tendencias disponibles ahora. ${notes.join(" ")}`.trim() };
    }
    const run = await runAiTask(supabase, "radar", input);
    if (!run.ok) return run;
    out = run.data;
  }
  try {
    const n = await saveSuggestions(supabase, user.id, out, parsed.data.mode);
    revalidatePath("/radar");
    revalidatePath("/inicio");
    return { ok: true, message: `${n} sugerencias nuevas.${notes.length ? ` (${notes.join(" ")})` : ""}` };
  } catch (e) {
    return dbError(e as { code: string; message: string });
  }
}

/** Modo manual: descarga las tendencias y devuelve el texto para pegar en cualquier chat de IA. */
export async function radarManualPrompt(): Promise<ActionResult<string>> {
  const { supabase, user } = await requireUser();
  const { data: s } = await supabase.from("settings").select("radar_region").eq("owner_id", user.id).single();
  await refreshRadarSources(supabase, user.id, s?.radar_region ?? "MX");
  return { ok: true, data: manualPromptText(buildPrompt("radar", await radarInput(supabase, user.id))) };
}

const idSchema = z.object({ id: z.uuid() });

/** «Crear vídeo»: crea la pieza con el hook y el enfoque, y abre el creador de vídeo adecuado. */
export async function startFromSuggestion(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { data: s, error } = await supabase
    .from("suggestions")
    .select("id, title, hook, angle, own_take, format, content_item_id")
    .eq("id", parsed.data.id)
    .single();
  if (error) return dbError(error);
  const path = (itemId: string) => `/biblioteca/${itemId}/${s.format === "auto" ? "auto" : "animado"}`;
  if (s.content_item_id) redirect(path(s.content_item_id));

  // El aporte propio va en el guion para que la IA lo incluya: es lo que hace el vídeo auténtico.
  const script = [s.hook, s.angle, s.own_take && `Mi aporte: ${s.own_take}`].filter(Boolean).join("\n\n");
  const { data: item, error: itemError } = await supabase
    .from("content_items")
    .insert({
      title: s.title,
      script,
      hooks: [s.hook],
      selected_hook: s.hook,
    })
    .select("id")
    .single();
  if (itemError) return dbError(itemError);
  await supabase.from("suggestions").update({ status: "used", content_item_id: item.id }).eq("id", s.id);
  revalidatePath("/", "layout");
  redirect(path(item.id));
}

export async function dismissSuggestion(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("suggestions").update({ status: "dismissed" }).eq("id", parsed.data.id);
  if (error) return dbError(error);
  revalidatePath("/radar");
  revalidatePath("/inicio");
  return { ok: true, message: "Sugerencia descartada." };
}
