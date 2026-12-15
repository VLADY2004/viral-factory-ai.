import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { ShareInbox } from "./share-inbox";

export const metadata: Metadata = { title: "Clip compartido" };

const ERRORS: Record<string, string> = {
  formato: "Lo que compartiste no es un vídeo.",
  grande: "El vídeo supera 1 GB. Recórtalo en la galería o elige otro.",
  lectura: "No se pudo leer el vídeo compartido. Inténtalo de nuevo.",
  "sin-sw": "La app aún no estaba lista para recibir vídeos. Ábrela una vez y vuelve a compartir, o elige el vídeo a mano.",
};

export default async function CompartirPage({ searchParams }: PageProps<"/compartir">) {
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const { data: items } = await supabase
    .from("content_items")
    .select("id, title, status")
    .in("status", ["idea", "script", "editing", "qc"])
    .order("updated_at", { ascending: false })
    .limit(30);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clip compartido"
        description="El vídeo está solo en este dispositivo. Elige a qué pieza pertenece y se abrirá en el editor."
      />
      <ShareInbox items={items ?? []} error={typeof sp.error === "string" ? (ERRORS[sp.error] ?? null) : null} />
    </div>
  );
}
