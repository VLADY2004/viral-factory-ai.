import Link from "next/link";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

/** Indicador permanente del modo gratuito (visible en todas las pantallas). */
export async function FreeModeBadge() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("settings").select("free_mode").eq("owner_id", user.id).single();
  const free = data?.free_mode ?? true;
  return (
    <Link href="/configuracion" aria-label="Estado del modo gratuito">
      {free ? (
        <Badge tone="ok">
          <ShieldCheck className="size-3.5" aria-hidden /> Modo gratuito
        </Badge>
      ) : (
        <Badge tone="warn">
          <ShieldAlert className="size-3.5" aria-hidden /> Gasto permitido
        </Badge>
      )}
    </Link>
  );
}
