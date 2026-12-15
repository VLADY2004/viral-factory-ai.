import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { getPublisher } from "@/server/adapters/social";
import { errorMessage, publishTarget, type PublishDeps, type StartResult } from "./publish";

import { MEDIA_BUCKET } from "./constants";

export function publishDepsFromAdmin(admin: AdminClient): PublishDeps {
  return {
    async startPublication(targetId, worker) {
      const { data, error } = await admin.rpc("start_publication", { p_target_id: targetId, p_worker: worker });
      if (error) throw new Error(error.message);
      return data as unknown as StartResult;
    },
    async completePublication(publicationId, externalId, url, raw) {
      const { error } = await admin.rpc("complete_publication", {
        p_publication_id: publicationId,
        p_external_id: externalId,
        p_external_url: url ?? undefined,
        p_response: (raw ?? null) as Json,
      });
      if (error) throw new Error(error.message);
    },
    async failPublication(publicationId, err) {
      const { error } = await admin.rpc("fail_publication", { p_publication_id: publicationId, p_error: err });
      if (error) throw new Error(error.message);
    },
    async downloadFile(path) {
      const { data, error } = await admin.storage.from(MEDIA_BUCKET).download(path);
      if (error || !data) throw new Error(error?.message ?? "archivo no encontrado");
      return new Uint8Array(await data.arrayBuffer());
    },
    getPublisher,
  };
}

type JobRow = { id: string; type: string; payload: Json; owner_id: string; attempts: number };

export type JobReport = { id: string; type: string; outcome: "succeeded" | "retry" | "failed"; detail: string };

/** Procesa hasta `limit` trabajos listos. Lo llaman el cron diario y el botón "Procesar cola". */
export async function processJobs(
  admin: AdminClient,
  worker: string,
  opts: { limit?: number; ownerId?: string } = {},
): Promise<JobReport[]> {
  const { data: jobs, error } = await admin.rpc("claim_jobs", {
    p_worker: worker,
    p_limit: opts.limit ?? 5,
    p_owner: opts.ownerId,
  });
  if (error) throw new Error(error.message);

  const reports: JobReport[] = [];
  for (const job of (jobs ?? []) as JobRow[]) {
    try {
      const result = await runJob(admin, job, worker);
      if (result.retry) {
        await admin.rpc("fail_job", { p_job_id: job.id, p_error: result.detail, p_retry: true });
        reports.push({ id: job.id, type: job.type, outcome: "retry", detail: result.detail });
      } else if (result.ok) {
        await admin.rpc("finish_job", { p_job_id: job.id, p_result: result.data as Json });
        reports.push({ id: job.id, type: job.type, outcome: "succeeded", detail: result.detail });
      } else {
        await admin.rpc("fail_job", { p_job_id: job.id, p_error: result.detail, p_retry: false });
        reports.push({ id: job.id, type: job.type, outcome: "failed", detail: result.detail });
      }
    } catch (e) {
      // Error inesperado: se reintenta salvo en publicaciones (nunca se reintenta publicar a ciegas).
      const retry = job.type !== "publish";
      await admin.rpc("fail_job", { p_job_id: job.id, p_error: errorMessage(e), p_retry: retry });
      reports.push({ id: job.id, type: job.type, outcome: retry ? "retry" : "failed", detail: errorMessage(e) });
    }
  }
  return reports;
}

type RunResult = { ok: boolean; retry?: boolean; detail: string; data?: unknown };

async function runJob(admin: AdminClient, job: JobRow, worker: string): Promise<RunResult> {
  const payload = (job.payload ?? {}) as Record<string, unknown>;
  switch (job.type) {
    case "publish": {
      const targetId = String(payload.target_id ?? "");
      const outcome = await publishTarget(publishDepsFromAdmin(admin), targetId, worker);
      if (outcome.status === "published") {
        return { ok: true, detail: `Publicado (${outcome.externalId})`, data: outcome };
      }
      if (outcome.status === "rejected" && outcome.reason === "too_early") {
        return { ok: false, retry: true, detail: "Aún no es la hora programada" };
      }
      return {
        ok: false,
        detail: outcome.status === "rejected" ? `Rechazado: ${outcome.reason}` : outcome.error,
        data: outcome,
      };
    }
    case "metrics_sync":
      return syncMockMetrics(admin, job.owner_id);
    case "demo":
      return { ok: true, detail: "Trabajo de demostración completado" };
    default:
      return { ok: false, detail: `Tipo de trabajo no implementado todavía: ${job.type}` };
  }
}

/** Métricas SIMULADAS para publicaciones de prueba (marcadas con is_mock). */
async function syncMockMetrics(admin: AdminClient, ownerId: string): Promise<RunResult> {
  const { data: pubs, error } = await admin
    .from("publications")
    .select("id, published_at, social_accounts!inner(status)")
    .eq("owner_id", ownerId)
    .eq("status", "published")
    .eq("social_accounts.status", "mock");
  if (error) return { ok: false, retry: true, detail: error.message };

  const rows = (pubs ?? []).map((p) => {
    const hours = Math.max(1, (Date.now() - new Date(p.published_at ?? Date.now()).getTime()) / 3_600_000);
    const views = Math.round(40 * Math.log2(1 + hours) * 10);
    return {
      owner_id: ownerId,
      publication_id: p.id,
      views,
      likes: Math.round(views * 0.06),
      comments: Math.round(views * 0.008),
      avg_view_duration_s: 11.5,
      is_mock: true,
    };
  });
  if (rows.length) {
    const { error: insErr } = await admin.from("post_metrics").insert(rows);
    if (insErr) return { ok: false, retry: true, detail: insErr.message };
  }
  return { ok: true, detail: `Métricas simuladas para ${rows.length} publicación(es)` };
}
