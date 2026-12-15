import { serverEnv } from "@/lib/env";
import { fakeProvidersEnabled } from "../fake";
import { MockTrendsProvider } from "./mock";
import { TrendsError, type TrendsProvider } from "./types";
import { YouTubeTrendsProvider } from "./youtube";
import { MockWikiTrendsProvider, WikipediaTrendsProvider, type WikiTrendsProvider } from "./wikipedia";

export function getTrendsProvider(): TrendsProvider {
  if (fakeProvidersEnabled()) return new MockTrendsProvider();
  const key = serverEnv.youtubeApiKey();
  if (!key)
    throw new TrendsError(
      "Las tendencias de YouTube están pendientes de configurar: falta YOUTUBE_API_KEY (ver Configuración).",
      "not_configured",
    );
  return new YouTubeTrendsProvider(key);
}

export function trendsConfigured(): boolean {
  return fakeProvidersEnabled() || Boolean(serverEnv.youtubeApiKey());
}

export * from "./types";
export { parseIsoDuration } from "./youtube";

export function getWikiTrendsProvider(): WikiTrendsProvider {
  return fakeProvidersEnabled() ? new MockWikiTrendsProvider() : new WikipediaTrendsProvider();
}
export { mapWikiTop, type WikiArticle, type WikiTrendsProvider } from "./wikipedia";
