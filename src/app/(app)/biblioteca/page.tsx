import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/forms";
import { requireUser } from "@/lib/supabase/server";
import { signedUrls } from "@/server/queries";
import { CONTENT_STATUS_LABEL, type ContentStatus } from "@/server/domain/workflow";

export const metadata: Metadata = { title: "Biblioteca" };

export default async function BibliotecaPage() {
  const { supabase } = await requireUser();
  const { data: items } = await supabase
    .from("content_items")
    .select("id, title, status, updated_at, asset_versions(version, storage_path, storage_deleted_at)")
    .order("updated_at", { ascending: false })
    .order("version", { referencedTable: "asset_versions", ascending: false })
    .limit(60);

  const latest = (items ?? []).map((i) => i.asset_versions.find((v) => !v.storage_deleted_at) ?? null);
  const urls = await signedUrls(
    supabase,
    latest.flatMap((v) => (v ? [v.storage_path] : [])),
  );

  return (
    <div>
      <PageHeader
        title="Biblioteca"
        description="Tus piezas de contenido y todas sus versiones."
        actions={
          <ButtonLink href="/biblioteca/nuevo">
            <Plus className="size-4" aria-hidden /> Nuevo
          </ButtonLink>
        }
      />
      {!items?.length ? (
        <EmptyState title="Tu biblioteca está vacía">
          Crea una pieza y sube tu primer vídeo vertical.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, idx) => {
            const v = latest[idx];
            const url = v ? urls[v.storage_path] : undefined;
            return (
              <li key={item.id}>
                <Link
                  href={`/biblioteca/${item.id}`}
                  className="block overflow-hidden rounded-2xl border border-border bg-surface hover:border-accent/50"
                >
                  <div className="aspect-[9/16] bg-surface-2">
                    {url ? (
                      <video src={url} muted playsInline preload="metadata" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center text-xs text-subtle">Sin vídeo</div>
                    )}
                  </div>
                  <div className="space-y-1.5 p-3">
                    <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={item.status === "published" ? "ok" : item.status === "ready" ? "accent" : "neutral"}>
                        {CONTENT_STATUS_LABEL[item.status as ContentStatus]}
                      </Badge>
                      {v ? <span className="text-xs text-subtle">v{v.version}</span> : null}
                    </div>
                    <p className="text-xs text-subtle">
                      <LocalTime iso={item.updated_at} withTime={false} />
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
