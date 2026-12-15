import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET } from "@/server/jobs/constants";

type Client = Awaited<ReturnType<typeof createClient>>;

/** URLs firmadas de corta duración (1 h) para ver vídeos privados. */
export async function signedUrls(supabase: Client, paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return {};
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  }
  return out;
}
