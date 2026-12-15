import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { DEFAULT_SUBTITLE_STYLE, subtitleStyleSchema } from "@/lib/media/edit-recipe";
import { fakeProvidersEnabled } from "@/server/adapters/fake";
import { stockConfigured } from "@/server/adapters/stock";
import { aiAutoAvailable } from "@/server/ai/mode";
import { AutoVideo } from "./auto-video";

export const metadata: Metadata = { title: "Vídeo automático" };

export default async function AutoVideoPage({ params }: PageProps<"/biblioteca/[id]/auto">) {
  const { id } = await params;
  const { supabase, user } = await requireUser();

  const [{ data: item }, { data: settings }, aiAuto] = await Promise.all([
    supabase.from("content_items").select("id, title, script").eq("id", id).maybeSingle(),
    supabase.from("settings").select("brand_kit").eq("owner_id", user.id).single(),
    aiAutoAvailable(supabase, user.id),
  ]);
  if (!item) notFound();

  const brand = (settings?.brand_kit ?? {}) as Record<string, unknown>;
  const parsedStyle = subtitleStyleSchema.safeParse(brand.subtitles);

  return (
    <div className="space-y-5">
      <Link href={`/biblioteca/${item.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> {item.title}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Vídeo automático</h1>
        <p className="text-sm text-muted">
          Tu guion + vídeos de archivo con licencia libre + voz sintética, montado en este dispositivo. Sin grabar
          nada. El resultado pasa por el control de calidad y tu aprobación, como cualquier otro vídeo.
        </p>
      </header>
      <AutoVideo
        userId={user.id}
        contentItemId={item.id}
        hasScript={Boolean(item.script?.trim())}
        aiAuto={aiAuto}
        stockReady={stockConfigured()}
        defaultStyle={parsedStyle.success ? parsedStyle.data : DEFAULT_SUBTITLE_STYLE}
        // Solo en pruebas automáticas locales: voz simulada (tono) para no descargar el modelo.
        fakeVoice={fakeProvidersEnabled() && process.env.E2E_PIPER !== "1"}
      />
    </div>
  );
}
