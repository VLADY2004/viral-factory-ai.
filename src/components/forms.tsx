"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, Notice } from "@/components/ui";
import type { ActionResult } from "@/server/actions-result";

type FormAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** Formulario conectado a una Server Action que muestra el resultado (éxito o error). */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, { ok: true } as ActionResult);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state.ok && state.message) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <ResultNotice state={state} />
    </form>
  );
}

export function ResultNotice({ state }: { state: ActionResult<unknown> }) {
  if (!state.ok) {
    return (
      <div className="mt-3" role="alert">
        <Notice tone="danger">{state.error}</Notice>
      </div>
    );
  }
  if (state.message) {
    return (
      <div className="mt-3" role="status">
        <Notice tone="ok">{state.message}</Notice>
      </div>
    );
  }
  return null;
}

export function SubmitButton({
  children,
  pendingText = "Procesando…",
  variant = "primary",
  className,
  name,
  value,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} className={className} name={name} value={value}>
      {pending ? pendingText : children}
    </Button>
  );
}

const noopSubscribe = () => () => {};
/** true solo en el navegador (en el servidor no se conoce la zona horaria del usuario). */
function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Fecha y hora en la zona horaria del dispositivo (no la del servidor). */
export function LocalTime({ iso, withTime = true }: { iso: string | null; withTime?: boolean }) {
  const isClient = useIsClient();
  if (!iso) return <span>—</span>;
  const text = isClient
    ? new Date(iso).toLocaleString(
        "es-ES",
        withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
      )
    : iso.slice(0, withTime ? 16 : 10).replace("T", " ");
  return <time dateTime={iso}>{text}</time>;
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Selector de fecha y hora local que envía la fecha en ISO con zona horaria (UTC).
 * Vacío = publicación inmediata tras la aprobación.
 */
export function DateTimeField({ name, defaultValue, id }: { name: string; defaultValue?: string | null; id?: string }) {
  const isClient = useIsClient();
  const [edited, setEdited] = useState<string | null>(null);
  const local = edited ?? (isClient && defaultValue ? toLocalInput(defaultValue) : "");
  const iso = local ? new Date(local).toISOString() : "";
  return (
    <>
      <input
        id={id}
        type="datetime-local"
        value={local}
        onChange={(e) => setEdited(e.target.value)}
        className="min-h-11 w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-base text-fg focus:border-accent focus:outline-none sm:text-sm"
      />
      <input type="hidden" name={name} value={iso} />
    </>
  );
}
