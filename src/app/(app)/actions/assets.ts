"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { ALLOWED_VIDEO_MIME, runQualityChecks } from "@/server/domain/qc";
import { sha256Hex } from "@/server/security/hash";
import { MEDIA_BUCKET } from "@/server/jobs/constants";

const schema = z.object({
  contentItemId: z.uuid(),
  storagePath: z.string().min(1).max(500),
  durationS: z.number().nonnegative().max(36000).nullable(),
  width: z.number().int().positive().max(10000).nullable(),
  height: z.number().int().positive().max(10000).nullable(),
});

/**
 * Registra una versión subida por el navegador.
 * El hash SHA-256 y el tamaño los calcula SIEMPRE el servidor a partir del archivo almacenado:
 * no se confía en lo que diga el cliente.
 */
export async function registerAssetVersion(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ versionId: string; passed: boolean }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const { contentItemId, storagePath, durationS, width, height } = parsed.data;
  const { supabase, user } = await requireUser();

  if (!storagePath.startsWith(`${user.id}/${contentItemId}/`) || storagePath.includes("..")) {
    return { ok: false, error: "Ruta de archivo no válida." };
  }

  const cleanup = async () => {
    await supabase.storage.from(MEDIA_BUCKET).remove([storagePath]);
  };

  const { data: blob, error: dlError } = await supabase.storage.from(MEDIA_BUCKET).download(storagePath);
  if (dlError || !blob) return { ok: false, error: "No se encontró el archivo subido." };

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const mimeType = blob.type || "application/octet-stream";
  if (!(ALLOWED_VIDEO_MIME as readonly string[]).includes(mimeType)) {
    await cleanup();
    return { ok: false, error: `Formato no admitido (${mimeType}). Usa MP4, WebM o MOV.` };
  }

  const [{ data: settings }, { data: item }] = await Promise.all([
    supabase.from("settings").select("max_video_seconds").eq("owner_id", user.id).single(),
    supabase.from("content_items").select("status").eq("id", contentItemId).single(),
  ]);
  if (!item) {
    await cleanup();
    return { ok: false, error: "Pieza de contenido no encontrada." };
  }

  const qc = runQualityChecks({
    mimeType,
    sizeBytes: bytes.byteLength,
    durationS,
    width,
    height,
    maxVideoSeconds: settings?.max_video_seconds ?? 180,
  });

  const { data: version, error } = await supabase
    .from("asset_versions")
    .insert({
      content_item_id: contentItemId,
      storage_path: storagePath,
      sha256: sha256Hex(bytes),
      mime_type: mimeType,
      size_bytes: bytes.byteLength,
      duration_s: durationS,
      width,
      height,
      source: "upload",
    })
    .select("id")
    .single();
  if (error) {
    await cleanup();
    return dbError(error);
  }

  const { error: qcError } = await supabase.from("qc_reports").insert({
    asset_version_id: version.id,
    checks: qc.checks,
    passed: qc.passed,
    notes: "Metadatos medidos por el navegador al subir (fase 1).",
  });
  if (qcError) return dbError(qcError);

  if (item.status === "editing") {
    await supabase.from("content_items").update({ status: "qc" }).eq("id", contentItemId);
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: qc.passed ? "Versión subida y control de calidad superado." : "Versión subida, pero no supera el control de calidad.",
    data: { versionId: version.id, passed: qc.passed },
  };
}
