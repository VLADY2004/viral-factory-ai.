import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { isAuthorizedCron } from "@/server/security/hash";
import { processJobs } from "@/server/jobs/worker";

/**
 * Procesa la cola de trabajos. Lo invoca Vercel Cron (plan Hobby: una vez al día) con
 * "Authorization: Bearer <CRON_SECRET>". Sin secreto válido responde 401.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), serverEnv.cronSecret())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const reports = await processJobs(createAdminClient(), "cron", { limit: 20 });
  return NextResponse.json({ processed: reports.length, reports });
}
