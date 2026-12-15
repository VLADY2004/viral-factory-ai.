import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Reenvía un vídeo de cdn.pixabay.com para que el navegador pueda leerlo (Pixabay no envía CORS).
// - Solo usuarios con sesión: no es un proxy abierto.
// - Solo cdn.pixabay.com y solo archivos .mp4 con una ruta sencilla; nunca se reenvían las cookies ni
//   ninguna cabecera del usuario.
// - Límite de tamaño para no gastar ancho de banda del plan gratuito.
const MAX_BYTES = 60 * 1024 * 1024;
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/stock/file/[...path]">) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { path } = await ctx.params;
  if (
    !path.length ||
    path.length > 8 ||
    !path.every((s) => SAFE_SEGMENT.test(s) && s !== "." && s !== "..") ||
    !path[path.length - 1].toLowerCase().endsWith(".mp4")
  ) {
    return NextResponse.json({ error: "Ruta no válida" }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`https://cdn.pixabay.com/${path.join("/")}`, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return NextResponse.json({ error: "No se pudo descargar el vídeo de Pixabay." }, { status: 502 });
  }
  const type = upstream.headers.get("content-type") ?? "";
  const length = Number(upstream.headers.get("content-length") ?? "0");
  if (!upstream.ok || !upstream.body) return NextResponse.json({ error: "Vídeo no disponible." }, { status: 404 });
  if (!type.startsWith("video/") || length > MAX_BYTES) {
    await upstream.body.cancel();
    return NextResponse.json({ error: "Archivo no admitido." }, { status: 415 });
  }

  return new NextResponse(upstream.body, {
    headers: {
      "content-type": type,
      ...(length ? { "content-length": String(length) } : {}),
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
