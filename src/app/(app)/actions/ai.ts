"use server";

// Fase 3: tendencias, ideas y asistente de IA. Todo lo que propone la IA es un BORRADOR:
// el usuario lo revisa y lo guarda; nada se aprueba ni se publica desde aquí.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { trendingHints } from "@/lib/radar";
import { requireUser } from "@/lib/supabase/server";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { getTrendsProvider, TrendsError } from "@/server/adapters/trends";
import { buildPrompt, manualPromptText } from "@/server/ai/prompts";
import { runAiTask } from "@/server/ai/run";
import { AiOutputError, parseAiOutput, type AiOutput } from "@/server/ai/schemas";

// ---------------------------------------------------------------------------
// Tendencias
// ---------------------------------------------------------------------------
const trendsSchema = z.object({
  region: z.string().regex(/^[A-Z]{2}$/, "Región no válida."),
  category: z.string().regex(/^\d{0,3}$/, "Categoría no válida.").optional().default(""),
});

export async function refreshTrends(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = trendsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();
  const { region, category } = parsed.data;

  let videos;
  let provider;
  try {
    provider = getTrendsProvider();
    videos = await provider.fetchTrending({ region, categoryId: category || null, max: 50 });
  } catch (e) {
    return { ok: false, error: e instanceof TrendsError ? e.message : "No se pudieron obtener las tendencias." };
  }
  if (!videos.length) return { ok: true, message: "YouTube no devolvió vídeos para esa combinación." };

  const now = new Date().toISOString();
  const rows = videos.map((v) => ({
    owner_id: user.id,
    source: provider.id,
    region,
    category: category || v.categoryId,
    title: v.title,
    external_id: v.externalId,
    channel_title: v.channelTitle,
    thumbnail_url: v.thumbnailUrl,
    duration_s: v.durationS,
    published_at: v.publishedAt,
    views: v.views,
    likes: v.likes,
    comments: v.comments,
    tags: v.tags,
    fetched_at: now,
  }));
  const { error } = await supabase.from("trends").upsert(rows, { onConflict: "owner_id,source,region,external_id" });
  if (error) return dbError(error);
  revalidatePath("/tendencias");
  return { ok: true, message: `${rows.length} vídeos en tendencia actualizados.` };
}

// ---------------------------------------------------------------------------
// Ideas
// ---------------------------------------------------------------------------
const modeField = z.enum(["auto", "manual"]).default("auto");
const pastedField = z.string().max(20000).optional().default("");

const ideasSchema = z.object({
  topic: z.string().trim().min(2, "Escribe un tema.").max(300, "Máximo 300 caracteres."),
  trend_id: z.uuid().optional().or(z.literal("")),
  mode: modeField,
  pasted: pastedField,
});

/** Contexto común para el prompt de ideas: el tema y, si hay, la tendencia elegida o las más vistas. */
async function ideasInput(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], topic: string, trendId?: string) {
  const query = supabase.from("trends").select("id, title, channel_title, views").order("views", { ascending: false });
  const { data } = trendId ? await query.eq("id", trendId).limit(1) : await query.limit(20);
  // El mismo vídeo puede estar guardado en varias regiones: se envía una sola vez.
  const seen = new Set<string>();
  const trends = (data ?? []).filter((t) => !seen.has(t.title) && seen.add(t.title));
  return { topic, trends: trends.map((t) => ({ title: t.title, channel: t.channel_title, views: t.views })) };
}

export async function generateIdeas(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = ideasSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();
  const trendId = parsed.data.trend_id || undefined;

  let result: AiOutput<"ideas">;
  if (parsed.data.mode === "manual") {
    try {
      result = parseAiOutput("ideas", parsed.data.pasted);
    } catch (e) {
      return { ok: false, error: e instanceof AiOutputError ? e.message : "Respuesta no válida." };
    }
  } else {
    const run = await runAiTask(supabase, "ideas", await ideasInput(supabase, parsed.data.topic, trendId));
    if (!run.ok) return run;
    result = run.data;
  }

  const { error } = await supabase.from("ideas").insert(
    result.ideas.map((i) => ({
      owner_id: user.id,
      title: i.title.slice(0, 200),
      angle: i.angle,
      hook: i.hook,
      source: "ai",
      trend_id: trendId ?? null,
    })),
  );
  if (error) return dbError(error);
  revalidatePath("/ideas");
  const n = result.ideas.length;
  return { ok: true, message: `${n} ${n === 1 ? "idea nueva" : "ideas nuevas"} (borradores para revisar).` };
}

/** Texto para el modo manual: el usuario lo copia en cualquier chat de IA y pega la respuesta. */
export async function ideasManualPrompt(topic: string, trendId?: string): Promise<ActionResult<string>> {
  const t = z.string().trim().min(2).max(300).safeParse(topic);
  if (!t.success) return { ok: false, error: "Escribe un tema primero." };
  const { supabase } = await requireUser();
  const input = await ideasInput(supabase, t.data, z.uuid().safeParse(trendId).success ? trendId : undefined);
  return { ok: true, data: manualPromptText(buildPrompt("ideas", input)) };
}

const manualIdeaSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio.").max(200),
  angle: z.string().trim().max(2000).optional().default(""),
  hook: z.string().trim().max(300).optional().default(""),
});

export async function createIdea(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = manualIdeaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("ideas").insert({
    title: parsed.data.title,
    angle: parsed.data.angle || null,
    hook: parsed.data.hook || null,
    source: "manual",
  });
  if (error) return dbError(error);
  revalidatePath("/ideas");
  return { ok: true, message: "Idea guardada." };
}

const idSchema = z.object({ id: z.uuid() });

export async function discardIdea(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("ideas").update({ status: "discarded" }).eq("id", parsed.data.id);
  if (error) return dbError(error);
  revalidatePath("/ideas");
  return { ok: true, message: "Idea descartada." };
}

/** Convierte una idea en una pieza de la biblioteca (con su hook como primer candidato). */
export async function convertIdea(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { data: idea, error: ideaError } = await supabase
    .from("ideas")
    .select("id, title, angle, hook, content_item_id")
    .eq("id", parsed.data.id)
    .single();
  if (ideaError) return dbError(ideaError);
  if (idea.content_item_id) redirect(`/biblioteca/${idea.content_item_id}`);

  const { data: item, error } = await supabase
    .from("content_items")
    .insert({
      title: idea.title,
      idea_id: idea.id,
      script: idea.angle ? `Enfoque: ${idea.angle}` : null,
      hooks: idea.hook ? [idea.hook] : [],
      selected_hook: idea.hook,
    })
    .select("id")
    .single();
  if (error) return dbError(error);
  await supabase.from("ideas").update({ status: "used", content_item_id: item.id }).eq("id", idea.id);
  revalidatePath("/", "layout");
  redirect(`/biblioteca/${item.id}`);
}

// ---------------------------------------------------------------------------
// Asistente de guion y de texto de publicación (devuelve datos; el usuario decide si guardarlos)
// ---------------------------------------------------------------------------
const scriptSchema = z.object({
  item_id: z.uuid(),
  seconds: z.coerce.number().int().min(10).max(180).default(45),
  mode: modeField,
  pasted: pastedField,
});

async function scriptInput(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], itemId: string, seconds: number) {
  const { data, error } = await supabase
    .from("content_items")
    .select("title, script, ideas:idea_id (angle)")
    .eq("id", itemId)
    .single();
  if (error) return null;
  const idea = data.ideas as { angle: string | null } | null;
  return { title: data.title, script: data.script, angle: idea?.angle ?? null, seconds };
}

export async function suggestScript(
  _prev: ActionResult<AiOutput<"script">>,
  formData: FormData,
): Promise<ActionResult<AiOutput<"script">>> {
  const parsed = scriptSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (parsed.data.mode === "manual") {
    try {
      return { ok: true, data: parseAiOutput("script", parsed.data.pasted), message: "Propuesta lista: revísala y guarda." };
    } catch (e) {
      return { ok: false, error: e instanceof AiOutputError ? e.message : "Respuesta no válida." };
    }
  }
  const { supabase } = await requireUser();
  const input = await scriptInput(supabase, parsed.data.item_id, parsed.data.seconds);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  const run = await runAiTask(supabase, "script", input);
  return run.ok ? { ok: true, data: run.data, message: "Propuesta lista: revísala y guarda." } : run;
}

export async function scriptManualPrompt(itemId: string, seconds = 45): Promise<ActionResult<string>> {
  if (!z.uuid().safeParse(itemId).success) return { ok: false, error: "Pieza no válida." };
  const { supabase } = await requireUser();
  const input = await scriptInput(supabase, itemId, Math.min(Math.max(seconds, 10), 180));
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  return { ok: true, data: manualPromptText(buildPrompt("script", input)) };
}

const copySchema = z.object({
  item_id: z.uuid(),
  platform: z.enum(["youtube", "instagram", "tiktok"]).default("youtube"),
  mode: modeField,
  pasted: pastedField,
});
const PLATFORM_NAME = { youtube: "YouTube Shorts", instagram: "Instagram Reels", tiktok: "TikTok" } as const;

async function copyInput(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  itemId: string,
  platform: keyof typeof PLATFORM_NAME,
) {
  const [{ data, error }, { data: settings }] = await Promise.all([
    supabase.from("content_items").select("title, script, selected_hook").eq("id", itemId).single(),
    supabase.from("settings").select("manual_trends, niche_topics").maybeSingle(),
  ]);
  if (error) return null;
  return {
    title: data.title,
    script: data.script,
    hook: data.selected_hook,
    platform: PLATFORM_NAME[platform],
    trending: trendingHints(settings?.manual_trends ?? "", settings?.niche_topics ?? []),
  };
}

export async function suggestCopy(
  _prev: ActionResult<AiOutput<"copy">>,
  formData: FormData,
): Promise<ActionResult<AiOutput<"copy">>> {
  const parsed = copySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (parsed.data.mode === "manual") {
    try {
      return { ok: true, data: parseAiOutput("copy", parsed.data.pasted), message: "Texto propuesto: revísalo antes de guardar." };
    } catch (e) {
      return { ok: false, error: e instanceof AiOutputError ? e.message : "Respuesta no válida." };
    }
  }
  const { supabase } = await requireUser();
  const input = await copyInput(supabase, parsed.data.item_id, parsed.data.platform);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  const run = await runAiTask(supabase, "copy", input);
  return run.ok ? { ok: true, data: run.data, message: "Texto propuesto: revísalo antes de guardar." } : run;
}

export async function copyManualPrompt(itemId: string, platform: string): Promise<ActionResult<string>> {
  const p = copySchema.pick({ item_id: true, platform: true }).safeParse({ item_id: itemId, platform });
  if (!p.success) return { ok: false, error: "Datos no válidos." };
  const { supabase } = await requireUser();
  const input = await copyInput(supabase, p.data.item_id, p.data.platform);
  if (!input) return { ok: false, error: "No se encontró la pieza." };
  return { ok: true, data: manualPromptText(buildPrompt("copy", input)) };
}

// ---------------------------------------------------------------------------
// Ajustes de IA
// ---------------------------------------------------------------------------
const aiSettingsSchema = z.object({
  ai_provider: z.enum(["manual", "gemini"]),
  daily_ai_limit: z.coerce.number().int().min(0, "Mínimo 0.").max(500, "Máximo 500 al día."),
});

export async function updateAiSettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = aiSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("settings").update(parsed.data).eq("owner_id", user.id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Ajustes de IA guardados." };
}
