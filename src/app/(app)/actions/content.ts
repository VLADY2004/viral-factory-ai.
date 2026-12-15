"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { dbError, validationError, type ActionResult } from "@/server/actions-result";
import { CONTENT_STATUSES } from "@/server/domain/workflow";

const createSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio.").max(200, "Máximo 200 caracteres."),
  script: z.string().max(20000).optional(),
  /** "compartido": viene de «Compartir» en Android; la pieza empieza en edición y se abre el editor. */
  origen: z.enum(["compartido"]).optional(),
});

export async function createContentItem(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("content_items")
    .insert({
      title: parsed.data.title,
      script: parsed.data.script || null,
      ...(parsed.data.origen === "compartido" ? { status: "editing" as const } : {}),
    })
    .select("id")
    .single();
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  redirect(parsed.data.origen === "compartido" ? `/biblioteca/${data.id}/editor?compartido=1` : `/biblioteca/${data.id}`);
}

const detailsSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "El título es obligatorio.").max(200),
  script: z.string().max(20000),
  hooks: z.string().max(5000),
  selected_hook: z.string().trim().max(500),
});

export async function updateContentDetails(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = detailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const hooks = parsed.data.hooks
    .split("\n")
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, 20);
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("content_items")
    .update({
      title: parsed.data.title,
      script: parsed.data.script || null,
      hooks,
      selected_hook: parsed.data.selected_hook || null,
    })
    .eq("id", parsed.data.id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Cambios guardados." };
}

const statusSchema = z.object({ id: z.uuid(), to: z.enum(CONTENT_STATUSES) });

export async function changeContentStatus(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { supabase } = await requireUser();
  // La base de datos valida la transición; aquí solo traducimos el error.
  const { error } = await supabase.from("content_items").update({ status: parsed.data.to }).eq("id", parsed.data.id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Estado actualizado." };
}
