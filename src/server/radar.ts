// Radar de tendencias: junta lo que se ve hoy (YouTube, Wikipedia y lo que la persona pega de TikTok)
// con su nicho, y pide a la IA vídeos ORIGINALES que aprovechen esas tendencias.
// Lo usan el botón «Actualizar radar» (sesión del usuario) y el ciclo diario (servidor).
// El radar solo propone: nunca crea vídeos, ni aprueba, ni publica.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getTrendsProvider, getWikiTrendsProvider, trendsConfigured } from "@/server/adapters/trends";
import { llmConfigured } from "@/server/adapters/llm";
import type { RadarInput } from "@/server/ai/prompts";
import { runAiTask } from "@/server/ai/run";
import type { AiOutput } from "@/server/ai/schemas";

type Db = SupabaseClient<Database>;
export const WIKI_REGION = "eswiki";

/** Descarga las tendencias de hoy y las guarda (como mucho una vez cada 6 horas por fuente). */
export async function refreshRadarSources(db: Db, ownerId: string, region: string): Promise<string[]> {
  const notes: string[] = [];
  const since = new Date(Date.now() - 6 * 3_600_000).toISOString();
  const fresh = async (source: string, reg: string) => {
    const { count } = await db
      .from("trends")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", ownerId)
      .eq("source", source)
      .eq("region", reg)
      .gte("fetched_at", since);
    return (count ?? 0) > 0;
  };
  const now = new Date().toISOString();

  if (trendsConfigured()) {
    try {
      const provider = getTrendsProvider();
      if (!(await fresh(provider.id, region))) {
        const videos = await provider.fetchTrending({ region, categoryId: null, max: 30 });
        if (videos.length) {
          await db.from("trends").upsert(
            videos.map((v) => ({
              owner_id: ownerId,
              source: provider.id,
              region,
              category: v.categoryId,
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
            })),
            { onConflict: "owner_id,source,region,external_id" },
          );
        }
      }
    } catch (e) {
      notes.push(`YouTube: ${e instanceof Error ? e.message : "no disponible"}`);
    }
  } else {
    notes.push("YouTube: falta la clave (se usa solo Wikipedia y lo que pegues).");
  }

  try {
    if (!(await fresh("wikipedia", WIKI_REGION))) {
      const articles = await getWikiTrendsProvider().fetchTop(25);
      if (articles.length) {
        await db.from("trends").upsert(
          articles.map((a) => ({
            owner_id: ownerId,
            source: "wikipedia",
            region: WIKI_REGION,
            title: a.title,
            external_id: a.article,
            views: a.views,
            fetched_at: now,
          })),
          { onConflict: "owner_id,source,region,external_id" },
        );
      }
    }
  } catch (e) {
    notes.push(`Wikipedia: ${e instanceof Error ? e.message : "no disponible"}`);
  }
  return notes;
}

/** Arma la entrada de la IA con lo guardado en las últimas 48 horas. */
export async function radarInput(db: Db, ownerId: string): Promise<RadarInput> {
  const since = new Date(Date.now() - 48 * 3_600_000).toISOString();
  const [{ data: settings }, { data: yt }, { data: wiki }, { data: recent }] = await Promise.all([
    db.from("settings").select("niche_topics, manual_trends, radar_region").eq("owner_id", ownerId).single(),
    db
      .from("trends")
      .select("title, views, region")
      .eq("owner_id", ownerId)
      .in("source", ["youtube", "mock"])
      .gte("fetched_at", since)
      .order("views", { ascending: false })
      .limit(40),
    db
      .from("trends")
      .select("title, views")
      .eq("owner_id", ownerId)
      .eq("source", "wikipedia")
      .gte("fetched_at", since)
      .order("views", { ascending: false })
      .limit(20),
    db.from("suggestions").select("title").eq("owner_id", ownerId).order("created_at", { ascending: false }).limit(15),
  ]);
  const region = settings?.radar_region ?? "MX";
  const seen = new Set<string>();
  const youtube = (yt ?? [])
    .filter((t) => t.region === region)
    .filter((t) => !seen.has(t.title) && seen.add(t.title))
    .slice(0, 15);
  return {
    niche: settings?.niche_topics ?? [],
    manual: settings?.manual_trends ?? "",
    youtube,
    wikipedia: (wiki ?? []).slice(0, 15),
    recent: (recent ?? []).map((r) => r.title),
  };
}

export async function saveSuggestions(
  db: Db,
  ownerId: string,
  out: AiOutput<"radar">,
  origin: "manual" | "auto" | "cron",
): Promise<number> {
  const rows = out.suggestions.map((s) => ({
    owner_id: ownerId,
    title: s.title,
    hook: s.hook,
    angle: s.angle,
    why_now: s.why_now,
    own_take: s.own_take,
    format: s.format,
    tone: s.tone,
    refs: s.refs,
    origin,
  }));
  const { error } = await db.from("suggestions").insert(rows);
  if (error) throw error;
  return rows.length;
}

/**
 * Ciclo diario (cron): solo para quien activó «Radar automático» y eligió Gemini en Configuración.
 * Cuenta para su límite diario de IA y como mucho genera una tanda al día.
 */
export async function runDailyRadar(admin: Db, opts: { limit?: number } = {}) {
  if (!llmConfigured()) return [{ owner: "-", outcome: "skipped", detail: "Gemini sin configurar" }];

  const { data: owners } = await admin
    .from("settings")
    .select("owner_id, radar_region")
    .eq("radar_auto", true)
    .eq("ai_provider", "gemini")
    .limit(opts.limit ?? 5);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const reports: { owner: string; outcome: string; detail?: string }[] = [];
  for (const o of owners ?? []) {
    const { count } = await admin
      .from("suggestions")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", o.owner_id)
      .eq("origin", "cron")
      .gte("created_at", today.toISOString());
    if ((count ?? 0) > 0) {
      reports.push({ owner: o.owner_id, outcome: "skipped", detail: "ya hay sugerencias de hoy" });
      continue;
    }
    const notes = await refreshRadarSources(admin, o.owner_id, o.radar_region);
    const input = await radarInput(admin, o.owner_id);
    if (!input.youtube.length && !input.wikipedia.length && !input.manual.trim()) {
      reports.push({ owner: o.owner_id, outcome: "skipped", detail: notes.join(" ") || "sin tendencias" });
      continue;
    }
    const run = await runAiTask(admin, "radar", input, o.owner_id);
    if (!run.ok) {
      reports.push({ owner: o.owner_id, outcome: "failed", detail: run.error });
      continue;
    }
    const n = await saveSuggestions(admin, o.owner_id, run.data, "cron");
    reports.push({ owner: o.owner_id, outcome: "succeeded", detail: `${n} sugerencias` });
  }
  return reports;
}
