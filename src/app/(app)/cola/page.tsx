import type { Metadata } from "next";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { JOB_STATUS_LABEL } from "@/server/domain/workflow";
import { cancelJob, processMyQueue } from "../actions/publishing";

export const metadata: Metadata = { title: "Cola de trabajos" };

const TYPE_LABEL: Record<string, string> = {
  publish: "Publicación",
  metrics_sync: "Sincronizar métricas",
  storage_cleanup: "Limpieza de archivos",
  demo: "Demostración",
};

const TONE: Record<string, "neutral" | "info" | "ok" | "danger" | "warn"> = {
  queued: "info",
  running: "warn",
  succeeded: "ok",
  failed: "danger",
  cancelled: "neutral",
};

export default async function ColaPage() {
  const { supabase } = await requireUser();
  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, type, status, attempts, max_attempts, run_after, error, result, created_at, is_paid")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cola de trabajos"
        description="Tareas en segundo plano con reintentos automáticos. En producción el cron diario la procesa; aquí puedes forzarlo."
        actions={
          <ActionForm action={processMyQueue}>
            <SubmitButton pendingText="Procesando…">Procesar cola ahora</SubmitButton>
          </ActionForm>
        }
      />
      {!jobs?.length ? (
        <EmptyState title="La cola está vacía" />
      ) : (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y divide-border">
            {jobs.map((j) => (
              <li key={j.id} className="space-y-1 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{TYPE_LABEL[j.type] ?? j.type}</span>
                  <span className="flex items-center gap-2">
                    {j.is_paid ? <Badge tone="warn">De pago</Badge> : <Badge>Gratis</Badge>}
                    <Badge tone={TONE[j.status]}>{JOB_STATUS_LABEL[j.status]}</Badge>
                  </span>
                </div>
                <p className="text-xs text-subtle">
                  Creado <LocalTime iso={j.created_at} /> · ejecutar desde <LocalTime iso={j.run_after} /> · intentos{" "}
                  {j.attempts}/{j.max_attempts}
                </p>
                {j.error ? <p className="text-xs text-danger">{j.error}</p> : null}
                {j.status === "queued" ? (
                  <ActionForm action={cancelJob}>
                    <input type="hidden" name="job_id" value={j.id} />
                    <SubmitButton variant="ghost" className="min-h-9 px-2" pendingText="…">
                      Cancelar
                    </SubmitButton>
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
