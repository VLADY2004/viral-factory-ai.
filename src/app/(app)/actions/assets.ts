"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { captionSchema, normalizeSegments } from "@/lib/media/captions";
import { editRecipeSchema } from "@/lib/media/edit-recipe";
import { autoRecipeSchema } from "@/lib/media/auto-recipe";
import { motionRecipeSchema } from "@/lib/media/motion-recipe";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { runQualityChecks } from "@/server/domain/qc";
import { probeVideo } from "@/server/media/probe";
import { sha256Hex } from "@/server/security/hash";
import { MEDIA_BUCKET } from "@/server/jobs/constants";
import type { Json } from "@/lib/supabase/database.types";

const schema = z.object({
  contentItemId: z.uuid(),
  storagePath: z.string().min(1).max(500),
  parentVersionId: z.uuid().nullable().optional(),
  // Receta del editor (recorte de un clip) o del vídeo automático (escenas + voz sintética).
  editRecipe: z.union([autoRecipeSchema, motionRecipeSchema, editRecipeSchema]).nullable().optional(),
  caption: captionSchema.nullable().optional(),
});

/**
 * Registra una versión subida por el navegador (archivo original o exportado por el editor).
 *
 * El servidor NO confía en nada que diga el cliente sobre el archivo:
 * descarga lo almacenado, calcula el SHA-256 y mide formato, duración, dimensiones y códecs.
 * La versión, el informe de calidad, los subtítulos y la auditoría se guardan en una sola transacción
 * mediante register_asset_version, que solo puede ejecutar el servidor.
 */
export async function registerAssetVersion(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ versionId: string; passed: boolean }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const { contentItemId, storagePath, parentVersionId, editRecipe, caption } = parsed.data;
  const { supabase, user } = await requireUser();

  if (!storagePath.startsWith(`${user.id}/${contentItemId}/`) || storagePath.includes("..")) {
    return { ok: false, error: "Ruta de archivo no válida." };
  }

  const cleanup = async () => {
    await supabase.storage.from(MEDIA_BUCKET).remove([storagePath]);
  };

  // Con la sesión del usuario: RLS garantiza que la pieza y el archivo son suyos.
  const [{ data: item }, { data: settings }] = await Promise.all([
    supabase.from("content_items").select("id").eq("id", contentItemId).maybeSingle(),
    supabase.from("settings").select("max_video_seconds").eq("owner_id", user.id).single(),
  ]);
  if (!item) {
    await cleanup();
    return { ok: false, error: "Pieza de contenido no encontrada." };
  }

  const { data: blob, error: dlError } = await supabase.storage.from(MEDIA_BUCKET).download(storagePath);
  if (dlError || !blob) return { ok: false, error: "No se encontró el archivo subido." };
  const bytes = new Uint8Array(await blob.arrayBuffer());

  const probe = await probeVideo(bytes);
  if (!probe.container) {
    await cleanup();
    return { ok: false, error: "El archivo no es un vídeo legible (MP4, WebM o MOV)." };
  }

  const qc = runQualityChecks({
    mimeType: probe.container,
    sizeBytes: bytes.byteLength,
    durationS: probe.durationS,
    width: probe.width,
    height: probe.height,
    videoCodec: probe.videoCodec,
    audioCodec: probe.audioCodec,
    maxVideoSeconds: settings?.max_video_seconds ?? 180,
  });

  const captionPayload = caption ? { ...caption, segments: normalizeSegments(caption.segments) } : null;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("register_asset_version", {
    p_actor: user.id,
    p_content_item_id: contentItemId,
    p_storage_path: storagePath,
    p_sha256: sha256Hex(bytes),
    p_mime_type: probe.container,
    p_size_bytes: bytes.byteLength,
    p_duration_s: probe.durationS as number,
    p_width: probe.width as number,
    p_height: probe.height as number,
    p_video_codec: probe.videoCodec as string,
    p_audio_codec: probe.audioCodec as string,
    p_source: !editRecipe ? "upload" : "kind" in editRecipe && (editRecipe.kind === "auto" || editRecipe.kind === "motion") ? "auto" : "editor",
    // null explícito: si se omite, PostgREST no encuentra la función (busca por nombre de parámetros).
    p_parent_version_id: (parentVersionId ?? null) as string,
    p_edit_recipe: (editRecipe ?? null) as Json,
    p_qc_checks: qc.checks as unknown as Json,
    p_qc_passed: qc.passed,
    p_qc_notes: "Medido por el servidor sobre el archivo almacenado.",
    p_caption: captionPayload as unknown as Json,
  });
  if (error || !data) {
    await cleanup();
    return error ? dbError(error) : { ok: false, error: "No se pudo registrar la versión." };
  }
  const versionId = (data as { id: string }).id;

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: qc.passed
      ? "Versión guardada y control de calidad superado."
      : "Versión guardada, pero no supera el control de calidad.",
    data: { versionId, passed: qc.passed },
  };
}
