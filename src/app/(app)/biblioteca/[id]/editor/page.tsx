import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { DEFAULT_SUBTITLE_STYLE, subtitleStyleSchema } from "@/lib/media/edit-recipe";
import { Editor } from "./editor";

export const metadata: Metadata = { title: "Editor" };

export default async function EditorPage({ params, searchParams }: PageProps<"/biblioteca/[id]/editor">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, user } = await requireUser();

  const [{ data: item }, { data: settings }] = await Promise.all([
    supabase.from("content_items").select("id, title, status").eq("id", id).maybeSingle(),
    supabase.from("settings").select("max_video_seconds, brand_kit").eq("owner_id", user.id).single(),
  ]);
  if (!item) notFound();

  // Estilo de subtítulos guardado en el kit de marca (si existe y es válido).
  const brand = (settings?.brand_kit ?? {}) as Record<string, unknown>;
  const parsedStyle = subtitleStyleSchema.safeParse(brand.subtitles);
  const defaultStyle = parsedStyle.success ? parsedStyle.data : DEFAULT_SUBTITLE_STYLE;

  return (
    <div className="space-y-5">
      <Link href={`/biblioteca/${item.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> {item.title}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Editor</h1>
        <p className="text-sm text-muted">
          Todo se procesa en este dispositivo. Solo se sube a la nube el vídeo final que exportes.
        </p>
      </header>
      <Editor
        userId={user.id}
        contentItemId={item.id}
        maxSeconds={settings?.max_video_seconds ?? 180}
        defaultStyle={defaultStyle}
        fromShare={sp.compartido === "1"}
      />
    </div>
  );
}
