import { Notice } from "@/components/ui";

// Avisos de confirmación tras acciones que hacen desaparecer el elemento de la lista
// (por ejemplo, al aprobar, la tarjeta sale de "pendientes"). Se pasan con ?aviso=clave.
const MESSAGES: Record<string, { tone: "ok" | "info"; text: string }> = {
  aprobado: {
    tone: "ok",
    text: "Aprobado. Ya puedes publicarlo desde «Publicar» (si lo publicas tú, toca «Abrir kit»).",
  },
  rechazado: { tone: "info", text: "Devuelto a borrador. Puedes corregirlo desde la Biblioteca." },
  publicado: { tone: "ok", text: "Publicado correctamente (simulado en la fase 1). Lo verás en el historial." },
  programado: { tone: "ok", text: "Programado. La cola lo publicará a la hora indicada." },
  editado: { tone: "ok", text: "Versión editada guardada y control de calidad superado. Ya puedes pedir su aprobación." },
  auto: { tone: "ok", text: "Vídeo automático guardado y control de calidad superado. Revísalo y pide su aprobación." },
  animado: { tone: "ok", text: "Vídeo animado guardado y control de calidad superado. Revísalo y pide su aprobación." },
  editado_qc: { tone: "info", text: "Versión editada guardada, pero no supera el control de calidad. Revisa el informe." },
};

export async function FlashNotice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const key = typeof sp.aviso === "string" ? sp.aviso : "";
  const msg = MESSAGES[key];
  if (!msg) return null;
  return (
    <div role="status" className="mb-5">
      <Notice tone={msg.tone}>{msg.text}</Notice>
    </div>
  );
}
