import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inter, Poppins } from "next/font/google";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { googleQuotaDay } from "@/lib/voice-quota";
import { fakeProvidersEnabled } from "@/server/adapters/fake";
import { ttsConfigured } from "@/server/adapters/tts";
import { aiAutoAvailable } from "@/server/ai/mode";
import { MotionVideo } from "./motion-video";

export const metadata: Metadata = { title: "Vídeo animado" };

// Fuentes del vídeo (alojadas por la propia app; se descargan una vez al compilar).
const poppins = Poppins({ subsets: ["latin"], weight: ["700", "800", "900"], display: "block" });
const inter = Inter({ subsets: ["latin"], weight: ["500", "600", "700"], display: "block" });

export default async function MotionVideoPage({ params }: PageProps<"/biblioteca/[id]/animado">) {
  const { id } = await params;
  const { supabase, user } = await requireUser();

  const quotaDay = googleQuotaDay();
  const [{ data: item }, aiAuto, { count: voicesToday }] = await Promise.all([
    supabase.from("content_items").select("id, title, script").eq("id", id).maybeSingle(),
    aiAutoAvailable(supabase, user.id),
    supabase
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .eq("operation", "tts")
      .eq("status", "ok")
      .gte("created_at", quotaDay.start.toISOString()),
  ]);
  if (!item) notFound();

  return (
    <div className="space-y-5">
      <Link href={`/biblioteca/${item.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> {item.title}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Vídeo animado</h1>
        <p className="text-sm text-muted">
          La IA convierte el tema en escenas animadas con voz natural, música y efectos. Se monta en este
          dispositivo, sin grabar nada, y pasa por el control de calidad y tu aprobación como cualquier vídeo.
        </p>
      </header>
      {/* Elementos invisibles que obligan al navegador a cargar las fuentes que usa el lienzo. */}
      <span aria-hidden className={`${poppins.className} pointer-events-none absolute h-0 overflow-hidden opacity-0`}>
        <b style={{ fontWeight: 700 }}>a</b>
        <b style={{ fontWeight: 800 }}>a</b>
        <b style={{ fontWeight: 900 }}>a</b>
      </span>
      <span aria-hidden className={`${inter.className} pointer-events-none absolute h-0 overflow-hidden opacity-0`}>
        <b style={{ fontWeight: 500 }}>a</b>
        <b style={{ fontWeight: 600 }}>a</b>
        <b style={{ fontWeight: 700 }}>a</b>
      </span>
      <MotionVideo
        userId={user.id}
        contentItemId={item.id}
        title={item.title}
        hasScript={Boolean(item.script?.trim())}
        aiAuto={aiAuto}
        geminiVoice={ttsConfigured()}
        fonts={{ display: poppins.style.fontFamily, body: inter.style.fontFamily }}
        fakePiper={fakeProvidersEnabled() && process.env.E2E_PIPER !== "1"}
        voicesToday={voicesToday ?? 0}
        voiceResetAt={quotaDay.reset.toISOString()}
      />
    </div>
  );
}
