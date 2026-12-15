"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/supabase/server";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { FREE_MODE_CONFIRMATION } from "@/server/domain/free-mode";

const freeModeSchema = z.object({
  enable: z.enum(["true", "false"]),
  confirmation: z.string().optional(),
});

/** Desactivar el modo gratuito exige escribir una confirmación explícita y queda auditado. */
export async function setFreeMode(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = freeModeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const enable = parsed.data.enable === "true";
  if (!enable && parsed.data.confirmation?.trim() !== FREE_MODE_CONFIRMATION) {
    return { ok: false, error: `Para permitir gastos escribe ${FREE_MODE_CONFIRMATION} en mayúsculas.` };
  }
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("settings").update({ free_mode: enable }).eq("owner_id", user.id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: enable
      ? "Modo gratuito activado. Los proveedores de pago quedan desactivados."
      : "Modo gratuito desactivado. Ningún gasto ocurrirá sin tu autorización explícita en cada caso.",
  };
}

const profileSchema = z.object({ display_name: z.string().trim().min(1, "Escribe un nombre.").max(80) });

export async function updateProfile(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data.display_name }).eq("id", user.id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil actualizado." };
}

const platformSchema = z.object({ platform: z.enum(["youtube", "instagram", "tiktok"]) });

/**
 * Conecta una cuenta DE PRUEBA. No contacta con ninguna red social: sirve para probar el
 * flujo completo de aprobación y publicación simulada. Las cuentas reales usarán OAuth (fase 4).
 */
export async function connectMockAccount(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = platformSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { user } = await requireUser();
  // Alta de cuentas solo desde el servidor (los clientes no pueden insertar cuentas).
  const admin = createAdminClient();
  const { error } = await admin.from("social_accounts").insert({
    owner_id: user.id,
    platform: parsed.data.platform,
    external_account_id: `mock-${parsed.data.platform}-${user.id.slice(0, 8)}`,
    display_name: "Cuenta de prueba (simulada)",
    status: "mock",
  });
  if (error?.code === "23505") return { ok: false, error: "Ya tienes una cuenta de prueba para esa plataforma." };
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Cuenta de prueba conectada." };
}

const accountSchema = z.object({ account_id: z.uuid() });

export async function disconnectAccount(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("social_accounts").delete().eq("id", parsed.data.account_id);
  if (error?.code === "23503") {
    return { ok: false, error: "No se puede quitar: hay destinos o publicaciones que usan esta cuenta." };
  }
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Cuenta desconectada." };
}
