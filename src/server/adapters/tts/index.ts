import "server-only";
import { serverEnv } from "@/lib/env";
import { fakeProvidersEnabled } from "../fake";
import { DEFAULT_GEMINI_TTS_FALLBACK_MODEL, DEFAULT_GEMINI_TTS_MODEL, GeminiTtsProvider } from "./gemini";
import { MockTtsProvider } from "./mock";
import { TtsError, type TtsProvider } from "./types";

export function getTtsProvider(): TtsProvider {
  if (fakeProvidersEnabled()) return new MockTtsProvider();
  const key = serverEnv.geminiApiKey();
  if (!key) throw new TtsError("La voz de Gemini está pendiente: falta GEMINI_API_KEY. Usa la voz gratuita del móvil.", "not_configured");
  // GEMINI_TTS_FALLBACK_MODEL=none desactiva la voz de reserva.
  const fallback = serverEnv.geminiTtsFallbackModel() || DEFAULT_GEMINI_TTS_FALLBACK_MODEL;
  return new GeminiTtsProvider(key, [
    serverEnv.geminiTtsModel() || DEFAULT_GEMINI_TTS_MODEL,
    ...(fallback.toLowerCase() === "none" ? [] : [fallback]),
  ]);
}

export function ttsConfigured(): boolean {
  return fakeProvidersEnabled() || Boolean(serverEnv.geminiApiKey());
}

export * from "./types";
