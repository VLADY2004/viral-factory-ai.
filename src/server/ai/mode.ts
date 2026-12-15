import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { llmConfigured } from "@/server/adapters/llm";
import { fakeProvidersEnabled } from "@/server/adapters/fake";

/** ¿Se puede usar la IA automática? Requiere elegir Gemini en Configuración y tener la clave. */
export async function aiAutoAvailable(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  if (!llmConfigured()) return false;
  if (fakeProvidersEnabled()) return true;
  const { data } = await supabase.from("settings").select("ai_provider").eq("owner_id", userId).single();
  return data?.ai_provider === "gemini";
}
