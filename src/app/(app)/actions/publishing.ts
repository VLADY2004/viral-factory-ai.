"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/supabase/server";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { processJobs } from "@/server/jobs/worker";

const refreshAll = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------------------
// Destinos de publicación
// ---------------------------------------------------------------------------
const targetSchema = z.object({
  id: z.uuid().optional().or(z.literal("")),
  content_item_id: z.uuid(),
  asset_version_id: z.uuid({ error: "Elige una versión del vídeo." }),
  social_account_id: z.uuid({ error: "Elige una cuenta. Activa «Publicar yo mismo» en Configuración." }),
  title: z.string().trim().min(1, "El título es obligatorio.").max(100, "YouTube admite como máximo 100 caracteres."),
  caption: z.string().max(5000, "Máximo 5000 caracteres."),
  tags: z.string().max(1000),
  pinned_comment: z.string().max(500, "El comentario admite como máximo 500 caracteres.").optional().default(""),
  privacy: z.enum(["private", "unlisted", "public"]),
  scheduled_at: z.union([z.iso.datetime({ offset: true }), z.literal("")]),
  intent: z.enum(["draft", "review"]),
});

export async function saveTarget(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = targetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const d = parsed.data;
  if (d.scheduled_at && new Date(d.scheduled_at).getTime() <= Date.now() + 60_000) {
    return { ok: false, error: "La fecha programada debe ser futura." };
  }
  const tags = d.tags
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 30);

  const { supabase } = await requireUser();
  // La plataforma se toma de la cuenta elegida (la BD también verifica que coincidan).
  const { data: account } = await supabase
    .from("social_accounts")
    .select("platform")
    .eq("id", d.social_account_id)
    .maybeSingle();
  if (!account) return { ok: false, error: "Cuenta no encontrada." };

  const row = {
    content_item_id: d.content_item_id,
    asset_version_id: d.asset_version_id,
    social_account_id: d.social_account_id,
    platform: account.platform,
    title: d.title,
    caption: d.caption,
    tags,
    pinned_comment: d.pinned_comment.trim(),
    privacy: d.privacy,
    scheduled_at: d.scheduled_at || null,
    status: d.intent === "review" ? "awaiting_approval" : "draft",
  };

  const { error } = d.id
    ? await supabase.from("publication_targets").update(row).eq("id", d.id)
    : await supabase.from("publication_targets").insert(row);
  if (error) return dbError(error);
  refreshAll();
  return {
    ok: true,
    message:
      d.intent === "review"
        ? "Enviado a la sala de aprobación."
        : "Borrador guardado. Si estaba aprobado, la aprobación anterior queda invalidada.",
  };
}

const idSchema = z.object({ target_id: z.uuid() });

export async function cancelTarget(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { data: granted } = await supabase
    .from("approvals")
    .select("id")
    .eq("publication_target_id", parsed.data.target_id)
    .eq("status", "granted")
    .maybeSingle();
  if (granted) {
    const { error } = await supabase.rpc("revoke_approval", { p_approval_id: granted.id, p_reason: "Destino cancelado" });
    if (error) return dbError(error);
  }
  const { error } = await supabase
    .from("publication_targets")
    .update({ status: "cancelled" })
    .eq("id", parsed.data.target_id);
  if (error) return dbError(error);
  refreshAll();
  return { ok: true, message: "Destino cancelado." };
}

export async function resetFailedTarget(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("reset_failed_target", { p_target_id: parsed.data.target_id });
  if (error) return dbError(error);
  refreshAll();
  return { ok: true, message: "Destino devuelto a borrador. Revísalo y vuelve a enviarlo a aprobación." };
}

// ---------------------------------------------------------------------------
// Aprobación humana explícita
// ---------------------------------------------------------------------------
const approveSchema = z.object({
  target_id: z.uuid(),
  fingerprint: z.string().regex(/^[0-9a-f]{64}$/, "Huella no válida."),
  confirm: z.literal("on", { error: "Marca la casilla para confirmar que lo has revisado todo." }),
});

export async function approveTarget(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = approveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  // La base de datos comprueba que la huella sigue siendo la que la persona vio.
  const { error } = await supabase.rpc("approve_publication", {
    p_target_id: parsed.data.target_id,
    p_fingerprint: parsed.data.fingerprint,
  });
  if (error) return dbError(error);
  refreshAll();
  redirect("/aprobaciones?aviso=aprobado");
}

const rejectSchema = z.object({ target_id: z.uuid(), reason: z.string().trim().max(500) });

export async function rejectTarget(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = rejectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("publication_targets")
    .update({ status: "draft", last_error: `Rechazado en revisión: ${parsed.data.reason || "sin motivo"}` })
    .eq("id", parsed.data.target_id)
    .eq("status", "awaiting_approval");
  if (error) return dbError(error);
  refreshAll();
  redirect("/aprobaciones?aviso=rechazado");
}

const revokeSchema = z.object({ approval_id: z.uuid(), reason: z.string().trim().max(500).optional() });

export async function revokeApproval(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = revokeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("revoke_approval", {
    p_approval_id: parsed.data.approval_id,
    p_reason: parsed.data.reason || undefined,
  });
  if (error) return dbError(error);
  refreshAll();
  return { ok: true, message: "Aprobación revocada." };
}

// ---------------------------------------------------------------------------
// Publicar (encola un trabajo; nunca publica sin aprobación vigente)
// ---------------------------------------------------------------------------
export async function requestPublish(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();

  const { data: target, error: tErr } = await supabase
    .from("publication_targets")
    .select("id, status, scheduled_at, social_accounts(status)")
    .eq("id", parsed.data.target_id)
    .single();
  if (tErr) return dbError(tErr);
  if (target.status !== "approved") return { ok: false, error: "Solo se puede publicar un destino aprobado." };
  if (target.social_accounts?.status === "manual") {
    return { ok: false, error: "Esta cuenta la publicas tú: abre el kit para publicar." };
  }

  const { data: approval } = await supabase
    .from("approvals")
    .select("id")
    .eq("publication_target_id", target.id)
    .eq("status", "granted")
    .maybeSingle();
  if (!approval) return { ok: false, error: "No hay una aprobación vigente para este destino." };

  const runAfter = target.scheduled_at ?? new Date().toISOString();
  const { error: jobErr } = await supabase.from("jobs").insert({
    type: "publish",
    payload: { target_id: target.id },
    run_after: runAfter,
    max_attempts: 1,
    idempotency_key: `publish:${approval.id}`,
  });
  if (jobErr) {
    if (jobErr.code === "23505") return { ok: false, error: "Esta publicación ya está en la cola." };
    return dbError(jobErr);
  }

  if (target.scheduled_at) {
    refreshAll();
    redirect("/publicaciones?aviso=programado");
  }

  const reports = await processJobs(createAdminClient(), `web:${user.id}`, { ownerId: user.id, limit: 3 });
  refreshAll();
  const mine = reports.find((r) => r.type === "publish");
  if (mine?.outcome === "succeeded") redirect("/publicaciones?aviso=publicado");
  return { ok: false, error: mine?.detail ?? "Encolado; se procesará en el próximo ciclo de la cola." };
}

// ---------------------------------------------------------------------------
// Cola
// ---------------------------------------------------------------------------
export async function processMyQueue(): Promise<ActionResult> {
  const { user } = await requireUser();
  const reports = await processJobs(createAdminClient(), `web:${user.id}`, { ownerId: user.id, limit: 10 });
  refreshAll();
  if (!reports.length) return { ok: true, message: "No había trabajos listos para procesar." };
  const ok = reports.filter((r) => r.outcome === "succeeded").length;
  return { ok: true, message: `Procesados ${reports.length} trabajo(s): ${ok} completado(s).` };
}

export async function enqueueMetricsSync(): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const hour = new Date().toISOString().slice(0, 13);
  const { error } = await supabase.from("jobs").insert({
    type: "metrics_sync",
    idempotency_key: `metrics:${user.id}:${hour}`,
  });
  if (error?.code === "23505") return { ok: false, error: "Ya se solicitó una sincronización en esta hora." };
  if (error) return dbError(error);
  refreshAll();
  return { ok: true, message: "Sincronización de métricas encolada." };
}

const jobSchema = z.object({ job_id: z.uuid() });

export async function cancelJob(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = jobSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("cancel_job", { p_job_id: parsed.data.job_id });
  if (error) return dbError(error);
  refreshAll();
  return { ok: true, message: "Trabajo cancelado." };
}

// ---------------------------------------------------------------------------
// Publicación manual (fase 4): la persona sube el vídeo desde la app oficial y lo registra aquí.
// ---------------------------------------------------------------------------
const MANUAL_NAMES = { youtube: "Mi canal de YouTube", tiktok: "Mi TikTok", instagram: "Mi Instagram" } as const;

/**
 * Crea las cuentas «Publico yo mismo» (una por red) si faltan. No guarda tokens ni contraseñas:
 * solo sirven para atar la aprobación a una red concreta y evitar duplicados.
 */
// Firma compatible con <ActionForm> (no usa el formulario).
export async function enableManualPublishing(...args: [ActionResult?, FormData?]): Promise<ActionResult> {
  void args;
  const { user } = await requireUser();
  const admin = createAdminClient();
  const rows = (Object.keys(MANUAL_NAMES) as (keyof typeof MANUAL_NAMES)[]).map((platform) => ({
    owner_id: user.id,
    platform,
    external_account_id: `manual-${platform}`,
    display_name: MANUAL_NAMES[platform],
    status: "manual",
  }));
  const { error } = await admin
    .from("social_accounts")
    .upsert(rows, { onConflict: "owner_id,platform,external_account_id", ignoreDuplicates: true });
  if (error) return dbError(error);
  refreshAll();
  return { ok: true, message: "Listo: ya puedes crear destinos para YouTube, TikTok e Instagram y publicarlos tú." };
}

const registerSchema = z.object({
  target_id: z.uuid(),
  url: z.url({ protocol: /^https$/, error: "Pega el enlace completo (https://…) de tu publicación." }).max(500),
});

export async function registerManualPublication(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  // La base de datos comprueba la aprobación vigente, la huella, el enlace, la fecha y los duplicados.
  const { error } = await supabase.rpc("register_manual_publication", {
    p_target_id: parsed.data.target_id,
    p_url: parsed.data.url,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: error.message };
    return dbError(error);
  }
  refreshAll();
  return { ok: true, message: "¡Registrado! La aprobación se ha usado y queda en el historial." };
}
