// Google Gemini (nivel gratuito) vía la API REST oficial de Google AI Studio.
// La clave va en la cabecera x-goog-api-key, nunca en la URL.
// En el nivel gratuito Google puede usar el contenido enviado para mejorar sus productos:
// por eso solo se envían temas, títulos y guiones (nunca vídeos ni datos personales).
import type { Prompt } from "@/server/ai/prompts";
import { LlmError, type LlmProvider, type LlmResult } from "./types";

/** Alias de Google que apunta siempre al modelo Flash estable más reciente (se puede cambiar con GEMINI_MODEL). */
export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";
/** Modelo de reserva cuando el principal está saturado (503): más ligero y con más disponibilidad. */
export const FALLBACK_GEMINI_MODEL = "gemini-flash-lite-latest";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  modelVersion?: string;
  error?: { code?: number; status?: string; message?: string };
};

export class GeminiProvider implements LlmProvider {
  readonly id = "gemini" as const;
  readonly isPaid = false as const;

  constructor(
    private readonly apiKey: string,
    private readonly model: string = DEFAULT_GEMINI_MODEL,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    if (!/^[a-z0-9][a-z0-9.\-]{1,80}$/i.test(model)) throw new LlmError("GEMINI_MODEL no es válido.", "bad_model");
  }

  async generateJson(prompt: Prompt, opts: { schema?: object } = {}): Promise<LlmResult> {
    if (!this.apiKey) throw new LlmError("Falta GEMINI_API_KEY.", "not_configured");
    const models = this.model === FALLBACK_GEMINI_MODEL ? [this.model] : [this.model, FALLBACK_GEMINI_MODEL];
    let lastError: LlmError | null = null;
    for (const model of models) {
      try {
        return await this.call(model, prompt, opts.schema);
      } catch (e) {
        if (!(e instanceof LlmError)) throw e;
        // Esquema rechazado por Gemini: se repite sin salida estructurada (Zod sigue validando).
        if (e.kind === "schema" && opts.schema) return this.call(model, prompt, undefined);
        if (e.kind !== "busy") throw e;
        lastError = e;
      }
    }
    throw lastError ?? new LlmError("Gemini no está disponible.", "busy");
  }

  private async call(model: string, prompt: Prompt, schema: object | undefined): Promise<LlmResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: prompt.system }] },
          contents: [{ role: "user", parts: [{ text: prompt.user }] }],
          generationConfig: {
            responseMimeType: "application/json",
            ...(schema ? { responseJsonSchema: schema } : {}),
            temperature: 0.9,
            maxOutputTokens: 8192,
          },
        }),
        signal: AbortSignal.timeout(60_000),
        cache: "no-store",
      });
    } catch (e) {
      // Si tarda demasiado suele ser saturación: se prueba el modelo de reserva.
      if (e instanceof Error && e.name === "TimeoutError")
        throw new LlmError("Gemini tarda demasiado en responder. Prueba en un minuto o usa el modo manual.", "busy");
      throw new LlmError("No se pudo conectar con Gemini. Inténtalo de nuevo.", "network");
    }

    const body = (await res.json().catch(() => null)) as GeminiResponse | null;
    if (!res.ok) {
      const status = body?.error?.status ?? "";
      if (res.status === 429 || status === "RESOURCE_EXHAUSTED")
        throw new LlmError("Gemini: se alcanzó el límite gratuito por minuto o por día. Espera un poco o usa el modo manual.", "quota");
      if (res.status === 400 && /API key/i.test(body?.error?.message ?? ""))
        throw new LlmError("La clave de Gemini no es válida. Revísala en Vercel (GEMINI_API_KEY).", "invalid_key");
      if (res.status === 403)
        throw new LlmError("La clave de Gemini no tiene permiso para este modelo.", "invalid_key");
      if (res.status === 404)
        throw new LlmError(`El modelo «${model}» no existe o ya no está disponible. Cambia GEMINI_MODEL.`, "bad_model");
      if (res.status === 503 || status === "UNAVAILABLE")
        throw new LlmError("Gemini está saturado en este momento (le pasa a todo el mundo). Prueba en un minuto o usa el modo manual.", "busy");
      if (res.status === 400 && schema && /schema/i.test(body?.error?.message ?? ""))
        throw new LlmError("Gemini no admite el esquema de respuesta.", "schema");
      throw new LlmError(`Gemini respondió con un error (${res.status}).`, "unknown");
    }

    if (body?.promptFeedback?.blockReason)
      throw new LlmError("Gemini bloqueó la petición por sus filtros de seguridad. Reformula el tema.", "blocked");
    const candidate = body?.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("");
    if (!text) {
      if (candidate?.finishReason === "SAFETY")
        throw new LlmError("Gemini bloqueó la respuesta por sus filtros de seguridad.", "blocked");
      throw new LlmError("Gemini devolvió una respuesta vacía. Inténtalo de nuevo.", "unknown");
    }
    const u = body?.usageMetadata ?? {};
    return {
      text,
      tokensIn: u.promptTokenCount ?? 0,
      tokensOut: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
      model: body?.modelVersion ?? model,
    };
  }
}
