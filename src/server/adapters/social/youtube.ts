import { serverEnv } from "@/lib/env";
import { AdapterNotConfiguredError, type PublishInput, type PublishResult, type SocialPublisher } from "./types";

/**
 * Publicador de YouTube (Data API v3, subida reanudable).
 * FASE 4: todavía NO está implementado ni probado. Hasta entonces informa de qué falta
 * y rechaza cualquier publicación. No se afirma que funcione.
 */
export class YouTubePublisher implements SocialPublisher {
  readonly id = "youtube";
  readonly platform = "youtube" as const;
  readonly isPaid = false;

  readiness() {
    const missing: string[] = [];
    if (!serverEnv.youtubeOAuthClientId()) missing.push("YOUTUBE_OAUTH_CLIENT_ID");
    if (!serverEnv.youtubeOAuthClientSecret()) missing.push("YOUTUBE_OAUTH_CLIENT_SECRET");
    missing.push("Implementación de la fase 4 (OAuth + subida)");
    return { ready: false as const, missing };
  }

  async publish(_input: PublishInput): Promise<PublishResult> {
    void _input;
    const r = this.readiness();
    throw new AdapterNotConfiguredError(this.id, r.missing);
  }
}
