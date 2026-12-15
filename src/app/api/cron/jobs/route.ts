import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { isAuthorizedCron } from "@/server/security/hash";
import { processJobs } from "@/server/jobs/worker";
import { runDailyRadar } from "@/server/radar";

// Gemini puede tardar: margen suficiente para la cola y el radar.
export const maxDuration = 120;

/**
 * Procesa la cola de trabajos y genera el radar diario. Lo invoca Vercel Cron (plan Hobby: una vez
 * al día) con "Authorization: Bearer <CRON_SECRET>". Sin secreto válido responde 401.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), serverEnv.cronSecret())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const admin = createAdminClient();
  const reports = await processJobs(admin, "cron", { limit: 20 });
  let radar;
  try {
    radar = await runDailyRadar(admin, { limit: 5 });
  } catch (e) {
    console.error("Radar diario", e);
    radar = [{ owner: "-", outcome: "failed", detail: "error inesperado" }];
  }
  // No se devuelven ids de usuario en la respuesta.
  return NextResponse.json({
    processed: reports.length,
    reports,
    radar: radar.map((r) => ({ outcome: r.outcome, detail: r.detail })),
  });
}
