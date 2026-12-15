import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { segmentSchema, toSrt } from "@/lib/media/captions";

/** Descarga los subtítulos de una versión en formato .srt. RLS garantiza que solo los ve su dueño. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/subtitulos/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { data } = await supabase
    .from("captions")
    .select("segments, asset_versions(version)")
    .eq("asset_version_id", id)
    .maybeSingle();
  const segments = z.array(segmentSchema).safeParse(data?.segments);
  if (!data || !segments.success) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  return new NextResponse(toSrt(segments.data), {
    headers: {
      "content-type": "application/x-subrip; charset=utf-8",
      "content-disposition": `attachment; filename="subtitulos-v${data.asset_versions?.version ?? ""}.srt"`,
      "cache-control": "private, no-store",
    },
  });
}
