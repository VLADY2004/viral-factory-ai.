import { sha256Hex } from "@/server/security/hash";
import type { Platform, Privacy, SocialPublisher } from "@/server/adapters/social/types";

// Publicación de un destino aprobado. Dependencias inyectadas para poder probarlo sin red.
//
// Orden de comprobaciones:
//  1. start_publication (BD): aprobación vigente, no caducada, huella recalculada idéntica,
//     sin duplicados. Consume la aprobación (un solo uso) de forma atómica.
//  2. Se descarga el archivo y se recalcula su SHA-256: debe coincidir con el aprobado.
//  3. Solo entonces se llama al adaptador de la red social.

export type StartResult =
  | {
      ok: true;
      publication_id: string;
      idempotency_key: string;
      platform: Platform;
      account_status: string;
      storage_path: string;
      sha256: string;
      mime_type: string;
      title: string;
      caption: string;
      tags: string[];
      privacy: Privacy;
      scheduled_at: string | null;
    }
  | { ok: false; reason: string; [k: string]: unknown };

export type PublishDeps = {
  startPublication(targetId: string, worker: string): Promise<StartResult>;
  completePublication(publicationId: string, externalId: string, url: string | null, raw: unknown): Promise<void>;
  failPublication(publicationId: string, error: string): Promise<void>;
  downloadFile(storagePath: string): Promise<Uint8Array>;
  getPublisher(platform: Platform, accountStatus: string): SocialPublisher;
};

export type PublishOutcome =
  | { status: "published"; publicationId: string; externalId: string }
  | { status: "rejected"; reason: string }
  | { status: "failed"; publicationId: string; error: string };

export async function publishTarget(deps: PublishDeps, targetId: string, worker: string): Promise<PublishOutcome> {
  const start = await deps.startPublication(targetId, worker);
  if (!start.ok) {
    return { status: "rejected", reason: start.reason };
  }

  const fail = async (error: string): Promise<PublishOutcome> => {
    await deps.failPublication(start.publication_id, error);
    return { status: "failed", publicationId: start.publication_id, error };
  };

  let file: Uint8Array;
  try {
    file = await deps.downloadFile(start.storage_path);
  } catch (e) {
    return fail(`No se pudo leer el archivo aprobado: ${errorMessage(e)}`);
  }

  const actualHash = sha256Hex(file);
  if (actualHash !== start.sha256) {
    return fail("El archivo almacenado no coincide con el aprobado (hash distinto). Publicación bloqueada.");
  }

  try {
    const publisher = deps.getPublisher(start.platform, start.account_status);
    const result = await publisher.publish({
      idempotencyKey: start.idempotency_key,
      title: start.title,
      caption: start.caption,
      tags: start.tags,
      privacy: start.privacy,
      scheduledAt: start.scheduled_at,
      mimeType: start.mime_type,
      file,
    });
    await deps.completePublication(start.publication_id, result.externalId, result.url, result.raw ?? null);
    return { status: "published", publicationId: start.publication_id, externalId: result.externalId };
  } catch (e) {
    return fail(errorMessage(e));
  }
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
