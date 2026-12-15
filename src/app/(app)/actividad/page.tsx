import type { Metadata } from "next";
import { LocalTime } from "@/components/forms";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { auditLabel, auditTone } from "@/server/domain/audit-labels";

export const metadata: Metadata = { title: "Actividad" };

export default async function ActividadPage() {
  const { supabase } = await requireUser();
  const { data: rows } = await supabase
    .from("audit_log")
    .select("id, action, entity, entity_id, after, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Actividad"
        description="Registro de auditoría de solo inserción: nadie puede modificarlo ni borrarlo, ni siquiera desde la app."
      />
      {!rows?.length ? (
        <EmptyState title="Sin actividad todavía" />
      ) : (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <div className="min-w-0 space-y-1">
                  <Badge tone={auditTone(r.action)}>{auditLabel(r.action, r.entity)}</Badge>
                  {r.entity_id ? <p className="truncate font-mono text-xs text-subtle">{r.entity}/{r.entity_id}</p> : null}
                </div>
                <span className="text-xs text-subtle">
                  <LocalTime iso={r.created_at} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
