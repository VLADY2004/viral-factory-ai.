import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { QcCheck } from "@/server/domain/qc";

export function QcList({ checks }: { checks: QcCheck[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {checks.map((c) => (
        <li key={c.id} className="flex items-start gap-2">
          {c.severity === "ok" ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Correcto" />
          ) : c.severity === "warning" ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-label="Aviso" />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Error" />
          )}
          <span>
            <span className="font-medium">{c.label}:</span> <span className="text-muted">{c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
