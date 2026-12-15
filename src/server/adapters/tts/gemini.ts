// Voz de Gemini (nivel gratuito de Google AI Studio). Probado con una clave real:
// - gemini-2.5-flash-preview-tts devuelve PCM 16 bits a 24 kHz y sigue la indicación de estilo;
// - los modelos de voz más nuevos probados (gemini-3.8-flash-tts) leían en voz alta la indicación,
//   por eso el modelo por defecto es el 2.5 y se puede cambiar con GEMINI_TTS_MODEL.
// A veces Gemini devuelve una respuesta sin audio (finishReason OTHER): se reintenta una vez.
// Modelo de reserva: Google cuenta el límite diario gratuito por modelo. Si el principal lo agota,
// se usa gemini-3.1-flash-tts-preview (probado con una clave real: sigue el tono y NO lee la indicación).
import { TtsError, type TtsProvider, type TtsRequest, type TtsResult } from "./types";

export const DEFAULT_GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts";
export const DEFAULT_GEMINI_TTS_FALLBACK_MODEL = "gemini-3.1-flash-tts-preview";

type Part = { inlineData?: { mimeType?: string; data?: string } };
type Detail = { "@type"?: string; retryDelay?: string; violations?: { quotaId?: string }[] };
type Body = {
  candidates?: { content?: { parts?: Part[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  modelVersion?: string;
  error?: { status?: string; message?: string; details?: Detail[] };
};

/** Si el límite superado es «por minuto», cuántos segundos hay que esperar (null si es diario o no se sabe). */
export function perMinuteRetrySeconds(body: Body | null): number | null {
  const details = body?.error?.details ?? [];
  const perDay = details.some((d) => d.violations?.some((v) => /PerDay/i.test(v.quotaId ?? "")));
  if (perDay) return null;
  const delay = details.find((d) => d.retryDelay)?.retryDelay;
  const secs = delay ? Number.parseFloat(delay) : NaN;
  return Number.isFinite(secs) && secs <= 30 ? Math.ceil(secs) : null;
}

/** «audio/L16;codec=pcm;rate=24000» → 24000. */
export function parsePcmRate(mime: string | undefined): number | null {
  if (!mime || !/^audio\/l16/i.test(mime)) return null;
  const m = /rate=(\d{4,6})/i.exec(mime);
  return m ? Number(m[1]) : 24_000;
}

export function ttsPromptText(req: Pick<TtsRequest, "style" | "text">): string {
  return `Lee el siguiente texto como ${req.style}.\n\n${req.text}`;
}

export class GeminiTtsProvider implements TtsProvider {
  readonly id = "gemini" as const;
  readonly isPaid = false as const;

  private readonly models: string[];

  constructor(
    private readonly apiKey: string,
    model: string | string[] = DEFAULT_GEMINI_TTS_MODEL,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.models = [...new Set((Array.isArray(model) ? model : [model]).filter(Boolean))];
    if (!this.models.length || this.models.some((m) => !/^[a-z0-9][a-z0-9.\-]{1,80}$/i.test(m)))
      throw new TtsError("GEMINI_TTS_MODEL no es válido.", "bad_model");
  }

  /** Prueba el modelo principal y, si agotó su límite diario (o no existe), el de reserva. */
  async synthesize(req: TtsRequest): Promise<TtsResult> {
    if (!this.apiKey) throw new TtsError("Falta GEMINI_API_KEY.", "not_configured");
    let last: TtsError | null = null;
    for (const [i, model] of this.models.entries()) {
      try {
        const out = await this.withRetries(model, req);
        return { ...out, fallback: i > 0 };
      } catch (e) {
        if (!(e instanceof TtsError) || (e.code !== "quota" && e.code !== "bad_model")) throw e;
        last = e;
      }
    }
    if (last?.code === "quota" && this.models.length > 1)
      throw new TtsError(
        "Voz de Gemini: se acabó el límite gratuito de hoy de la voz principal y de la de reserva. Usa la voz del móvil o inténtalo mañana.",
        "quota",
      );
    throw last ?? new TtsError("Gemini no devolvió audio.", "empty");
  }

  private async withRetries(model: string, req: TtsRequest): Promise<TtsResult> {
    let last: TtsError | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await this.once(model, req);
      } catch (e) {
        if (!(e instanceof TtsError) || (e.code !== "empty" && e.code !== "busy")) throw e;
        last = e;
        if (e.code === "busy") await new Promise((r) => setTimeout(r, (e.retryAfterS ?? 2) * 1000));
      }
    }
    throw last ?? new TtsError("Gemini no devolvió audio.", "empty");
  }

  private async once(model: string, req: TtsRequest): Promise<TtsResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: ttsPromptText(req) }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: req.voice } } },
          },
        }),
        signal: AbortSignal.timeout(80_000),
        cache: "no-store",
      });
    } catch {
      throw new TtsError("No se pudo conectar con la voz de Gemini. Inténtalo de nuevo.", "network");
    }
    const body = (await res.json().catch(() => null)) as Body | null;
    if (!res.ok) {
      const status = body?.error?.status ?? "";
      if (res.status === 429 || status === "RESOURCE_EXHAUSTED") {
        const wait = perMinuteRetrySeconds(body);
        if (wait !== null) throw new TtsError(`Voz de Gemini: demasiadas peticiones seguidas. Espera ${wait} s.`, "busy", wait);
        throw new TtsError("Voz de Gemini: se alcanzó el límite gratuito de hoy. Usa la voz gratuita del móvil o inténtalo mañana.", "quota");
      }
      if ((res.status === 400 && /API key/i.test(body?.error?.message ?? "")) || res.status === 401 || res.status === 403)
        throw new TtsError("La clave de Gemini no es válida o no tiene permiso para la voz.", "invalid_key");
      if (res.status === 503 || status === "UNAVAILABLE")
        throw new TtsError("La voz de Gemini está saturada en este momento. Prueba en un minuto o usa la voz gratuita del móvil.", "busy");
      if (res.status === 404)
        throw new TtsError(`El modelo de voz «${model}» no existe. Cambia GEMINI_TTS_MODEL.`, "bad_model");
      throw new TtsError(`La voz de Gemini respondió con un error (${res.status}).`, "unknown");
    }
    if (body?.promptFeedback?.blockReason)
      throw new TtsError("Gemini bloqueó el texto por sus filtros de seguridad. Cambia el guion.", "blocked");
    const cand = body?.candidates?.[0];
    const part = cand?.content?.parts?.find((p) => p.inlineData?.data);
    const rate = parsePcmRate(part?.inlineData?.mimeType);
    if (!part?.inlineData?.data || !rate) {
      if (cand?.finishReason === "SAFETY") throw new TtsError("Gemini bloqueó el texto por sus filtros de seguridad.", "blocked");
      throw new TtsError("Gemini no devolvió audio. Prueba otra vez o con otra voz.", "empty");
    }
    const pcm = Uint8Array.from(Buffer.from(part.inlineData.data, "base64"));
    if (pcm.length < 2) throw new TtsError("Gemini devolvió un audio vacío.", "empty");
    return { pcm: pcm.length % 2 ? pcm.subarray(0, pcm.length - 1) : pcm, sampleRate: rate, model: body?.modelVersion ?? model };
  }
}
