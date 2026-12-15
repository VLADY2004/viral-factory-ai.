// Genera la voz del vídeo animado con Gemini (gratis, con límite diario) y la devuelve como PCM.
// - Solo usuarios con sesión; cada llamada cuenta en el límite diario de IA (operación «tts»).
// - El audio no se guarda en el servidor: el móvil lo mezcla con la música y monta el vídeo.
// - Se limita el texto para que el audio (~3,6 MB por 75 s) quepa en la respuesta y no se pase de tiempo.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { VOICE_PRESETS, voicePresetSchema } from "@/lib/media/motion-recipe";
import { getTtsProvider, TtsError } from "@/server/adapters/tts";

export const maxDuration = 120;

const MAX_TTS_CHARS = 1400;

const bodySchema = z.object({
  preset: voicePresetSchema,
  lines: z
    .array(z.string().trim().min(1).max(300))
    .min(1)
    .max(10)
    .refine((l) => l.join("\n").length <= MAX_TTS_CHARS, "El texto es demasiado largo para un vídeo corto."),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Petición no válida" }, { status: 400 });

  let provider;
  try {
    provider = getTtsProvider();
  } catch (e) {
    return NextResponse.json({ error: e instanceof TtsError ? e.message : "Voz no disponible" }, { status: 503 });
  }

  const { data: reserved, error: reserveError } = await supabase.rpc("reserve_ai_call", {
    p_provider: provider.id,
    p_operation: "tts",
  });
  if (reserveError) {
    const msg = reserveError.code === "P0001" ? reserveError.message : "No se pudo registrar el uso de IA.";
    return NextResponse.json({ error: msg }, { status: 429 });
  }
  const callId = Number(reserved);
  const preset = VOICE_PRESETS[parsed.data.preset];
  try {
    const out = await provider.synthesize({ voice: preset.voice, style: preset.style, text: parsed.data.lines.join("\n") });
    await supabase.rpc("finish_ai_call", { p_id: callId, p_ok: true, p_tokens_in: 0, p_tokens_out: 0 });
    return new NextResponse(Buffer.from(out.pcm), {
      headers: {
        "content-type": "application/octet-stream",
        "x-sample-rate": String(out.sampleRate),
        "x-voice-model": out.model,
        "x-voice-fallback": out.fallback ? "1" : "0",
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    await supabase.rpc("finish_ai_call", { p_id: callId, p_ok: false });
    if (e instanceof TtsError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.code === "quota" ? 429 : 502 });
    console.error("Error inesperado de voz", e);
    return NextResponse.json({ error: "Error inesperado al generar la voz." }, { status: 500 });
  }
}
