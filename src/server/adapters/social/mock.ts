import { createHash } from "node:crypto";
import type { Platform, PublishInput, PublishResult, SocialPublisher } from "./types";

/**
 * Publicador de prueba: no contacta con ninguna red social.
 * Devuelve un id determinista a partir de la clave de idempotencia (reintentar = mismo resultado).
 */
export class MockPublisher implements SocialPublisher {
  readonly id: string;
  readonly isPaid = false;

  constructor(readonly platform: Platform) {
    this.id = `mock-${platform}`;
  }

  readiness() {
    return { ready: true as const };
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const digest = createHash("sha256").update(input.idempotencyKey).digest("hex").slice(0, 12);
    const externalId = `mock_${this.platform}_${digest}`;
    return {
      externalId,
      url: null,
      raw: { simulated: true, bytes: input.file.byteLength, privacy: input.privacy },
    };
  }
}
