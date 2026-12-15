import { createHash, timingSafeEqual } from "node:crypto";

export function sha256Hex(data: Uint8Array | ArrayBuffer): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return createHash("sha256").update(bytes).digest("hex");
}

/** Comparación en tiempo constante (evita ataques de temporización). */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Valida la cabecera "Authorization: Bearer <CRON_SECRET>". Sin secreto configurado, deniega. */
export function isAuthorizedCron(authorization: string | null, secret: string): boolean {
  if (!secret || secret.length < 16 || !authorization) return false;
  return safeEqual(authorization, `Bearer ${secret}`);
}
