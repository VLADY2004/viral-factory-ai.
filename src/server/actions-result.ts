import type { PostgrestError } from "@supabase/supabase-js";
import type { ZodError } from "zod";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string };

export const initialResult: ActionResult = { ok: true };

/** Traduce errores de la base de datos a mensajes en español para la interfaz. */
export function dbError(error: Pick<PostgrestError, "code" | "message">): ActionResult<never> {
  switch (error.code) {
    case "42501":
      // Nuestros triggers ya lanzan mensajes en español; los de RLS vienen en inglés.
      return {
        ok: false,
        error: /row-level security|permission denied/i.test(error.message)
          ? "No tienes permiso para realizar esta acción."
          : error.message,
      };
    case "23505":
      return { ok: false, error: "Ya existe un registro igual." };
    case "PGRST116":
      return { ok: false, error: "No se encontró el elemento." };
    default:
      return { ok: false, error: error.message || "Error inesperado en la base de datos." };
  }
}

export function validationError(error: ZodError): ActionResult<never> {
  const first = error.issues[0];
  return { ok: false, error: first?.message ?? "Datos no válidos." };
}
