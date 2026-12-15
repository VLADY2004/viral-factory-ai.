import { serverEnv } from "@/lib/env";
import { fakeProvidersEnabled } from "../fake";
import { DEFAULT_GEMINI_MODEL, GeminiProvider } from "./gemini";
import { MockLlmProvider } from "./mock";
import { LlmError, type LlmProvider } from "./types";

/** Devuelve el proveedor de IA automático. El modo manual no pasa por aquí. */
export function getLlmProvider(): LlmProvider {
  if (fakeProvidersEnabled()) return new MockLlmProvider();
  const key = serverEnv.geminiApiKey();
  if (!key)
    throw new LlmError(
      "Gemini está pendiente de configurar: falta GEMINI_API_KEY. Mientras tanto, usa el modo manual.",
      "not_configured",
    );
  return new GeminiProvider(key, serverEnv.geminiModel() || DEFAULT_GEMINI_MODEL);
}

export function llmConfigured(): boolean {
  return fakeProvidersEnabled() || Boolean(serverEnv.geminiApiKey());
}

export * from "./types";
