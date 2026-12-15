import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Cliente con la clave secreta (service_role): ignora RLS.
 * SOLO para el publicador y la cola de trabajos en el servidor. Nunca en el cliente.
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv.supabaseUrl(), serverEnv.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = ReturnType<typeof createAdminClient>;
