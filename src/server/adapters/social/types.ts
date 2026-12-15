// Contrato común para publicar en cualquier red. Cada red es un adaptador intercambiable.

export type Platform = "youtube" | "instagram" | "tiktok";
export type Privacy = "private" | "unlisted" | "public";

export type PublishInput = {
  /** Clave de idempotencia: reintentar con la misma clave nunca debe crear dos publicaciones. */
  idempotencyKey: string;
  title: string;
  caption: string;
  tags: string[];
  privacy: Privacy;
  scheduledAt: string | null;
  mimeType: string;
  file: Uint8Array;
  accessToken?: string;
};

export type PublishResult = { externalId: string; url: string | null; raw?: Record<string, unknown> };

export type AdapterReadiness =
  | { ready: true }
  | { ready: false; missing: string[] };

export interface SocialPublisher {
  readonly id: string;
  readonly platform: Platform;
  readonly isPaid: boolean;
  readiness(): AdapterReadiness;
  publish(input: PublishInput): Promise<PublishResult>;
}

export class AdapterNotConfiguredError extends Error {
  constructor(
    public readonly adapterId: string,
    public readonly missing: string[],
  ) {
    super(`El adaptador ${adapterId} está pendiente de configuración. Falta: ${missing.join(", ")}`);
    this.name = "AdapterNotConfiguredError";
  }
}
