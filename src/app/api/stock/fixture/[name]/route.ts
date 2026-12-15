import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { fakeProvidersEnabled } from "@/server/adapters/fake";

// Vídeos de archivo simulados para las pruebas automáticas. Desactivado en Vercel.
const FILES: Record<string, string> = { vertical: "demo-vertical.mp4", horizontal: "demo-horizontal.mp4" };

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/stock/fixture/[name]">) {
  const { name } = await ctx.params;
  if (!fakeProvidersEnabled() || !FILES[name]) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const bytes = await readFile(path.join(process.cwd(), "scripts", "fixtures", FILES[name]));
  return new NextResponse(new Uint8Array(bytes), { headers: { "content-type": "video/mp4", "cache-control": "no-store" } });
}
