"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/server/actions-result";

const credentials = z.object({
  email: z.email("Escribe un correo válido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .regex(/[a-zA-Z]/, "La contraseña debe incluir letras.")
    .regex(/\d/, "La contraseña debe incluir números."),
  next: z.string().optional(),
});

/** Solo redirige a rutas internas (evita redirecciones abiertas). */
function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/inicio";
}

export async function signIn(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { ok: false, error: "Correo o contraseña incorrectos." };
  redirect(safeNext(parsed.data.next));
}

export async function signUp(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/auth/callback` },
  });
  if (error) return { ok: false, error: `No se pudo crear la cuenta: ${error.message}` };
  if (!data.session) {
    return { ok: true, message: "Cuenta creada. Revisa tu correo para confirmarla y después inicia sesión." };
  }
  redirect("/inicio");
}
