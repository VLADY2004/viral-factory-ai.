import { MockPublisher } from "./mock";
import { YouTubePublisher } from "./youtube";
import { AdapterNotConfiguredError, type Platform, type SocialPublisher } from "./types";

/**
 * Elige el adaptador según la plataforma y el tipo de cuenta.
 * Las cuentas "mock" siempre usan el publicador simulado.
 */
export function getPublisher(platform: Platform, accountStatus: string): SocialPublisher {
  if (accountStatus === "mock") return new MockPublisher(platform);
  if (platform === "youtube") return new YouTubePublisher();
  throw new AdapterNotConfiguredError(platform, [`Integración de ${platform} (fase 6, opcional)`]);
}

export * from "./types";
