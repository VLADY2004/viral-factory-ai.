import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/** Cliente de Supabase con la sesión del usuario (respeta RLS). Uno por petición. */
export async function createClient() {
  const cookieStore = await cookies();
  // El cliente de Supabase lee la hora (Date.now) al cargar la sesión: con Cache Components
  // hay que indicar que lo que sigue es E/S de petición para que no entre en el prerender.
  await io();
  return createServerClient<Database>(publicEnv.supabaseUrl(), publicEnv.supabasePublishableKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: el proxy ya refresca la sesión.
        }
      },
    },
  });
}

export type SessionUser = { id: string; email: string };

/**
 * Usuario autenticado verificado (getClaims valida la firma del JWT).
 * Redirige a /login si no hay sesión. Úsalo en cada página, acción y ruta protegida.
 */
export async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) {
    redirect("/login");
  }
  const user: SessionUser = { id: claims.sub, email: String(claims.email ?? "") };
  return { supabase, user };
}
