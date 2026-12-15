import { serverEnv } from "@/lib/env";
import { fakeProvidersEnabled } from "../fake";
import { MockStockProvider } from "./mock";
import { PixabayProvider } from "./pixabay";
import { StockError, type StockProvider } from "./types";

export function getStockProvider(): StockProvider {
  if (fakeProvidersEnabled()) return new MockStockProvider();
  const key = serverEnv.pixabayApiKey();
  if (!key)
    throw new StockError(
      "Los vídeos de archivo están pendientes de configurar: falta PIXABAY_API_KEY (ver Configuración).",
      "not_configured",
    );
  return new PixabayProvider(key);
}

export function stockConfigured(): boolean {
  return fakeProvidersEnabled() || Boolean(serverEnv.pixabayApiKey());
}

export * from "./types";
