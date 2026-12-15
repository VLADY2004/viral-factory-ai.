import type { Metadata } from "next";
import Link from "next/link";
import { Send } from "lucide-react";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, ButtonLink, Card, CardTitle, EmptyState, Notice, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { FlashNotice } from "@/components/flash";
import { PLATFORM_LABEL, PRIVACY_LABEL } from "@/server/domain/workflow";
import { enqueueMetricsSync, requestPublish } from "../actions/publishing";

export const metadata: Metadata = { title: "Publicar" };

export default async function PublicacionesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireUser();

  const [{ data: ready }, { data: history }, { data: queuedJobs }] = await Promise.all([
    supabase
      .from("publication_targets")
      .select("id, title, platform, privacy, scheduled_at, content_item_id, social_accounts(display_name, status)")
      .eq("status", "approved")
      .order("updated_at", { ascending: false }),
    supabase
      .from("publications")
      .select(
        "id, status, platform, external_id, external_url, worker, error, started_at, published_at, publication_targets(title, content_item_id), social_accounts(status), post_metrics(views, likes, comments, captured_at, is_mock)",
      )
      .order("started_at", { ascending: false })
      .order("captured_at", { referencedTable: "post_metrics", ascending: false })
      .limit(30),
    supabase.from("jobs").select("payload").eq("type", "publish").eq("status", "queued"),
  ]);

  const queuedTargets = new Set((queuedJobs ?? []).map((j) => String((j.payload as { target_id?: string })?.target_id)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Publicar"
        description="Solo aparecen destinos con una aprobación vigente. Cada aprobación sirve para una única publicación."
      />
      <FlashNotice searchParams={searchParams} />

      <Notice tone="info">
        La app no publica en tu nombre: con las cuentas «Publicas tú» abres el <strong>kit</strong>, subes el vídeo
        aprobado desde la app oficial y registras el enlace. Las cuentas simuladas solo sirven para probar el flujo.
      </Notice>

      <Card>
        <CardTitle>Listas para publicar</CardTitle>
        {!ready?.length ? (
          <p className="mt-2 text-sm text-muted">
            No hay destinos aprobados. Revisa la <Link href="/aprobaciones" className="text-accent">sala de aprobación</Link>.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {ready.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-subtle">
                    {PLATFORM_LABEL[t.platform]} · {t.social_accounts?.display_name} · {PRIVACY_LABEL[t.privacy]} ·{" "}
                    {t.scheduled_at ? (
                      <>
                        programada <LocalTime iso={t.scheduled_at} />
                      </>
                    ) : (
                      "inmediata"
                    )}
                  </p>
                </div>
                {t.social_accounts?.status === "manual" ? (
                  <ButtonLink href={`/biblioteca/${t.content_item_id}/kit`}>
                    <Send className="size-4" aria-hidden /> Abrir kit
                  </ButtonLink>
                ) : queuedTargets.has(t.id) ? (
                  <Badge tone="info">En cola</Badge>
                ) : (
                  <ActionForm action={requestPublish}>
                    <input type="hidden" name="target_id" value={t.id} />
                    <SubmitButton pendingText="Publicando…">
                      <Send className="size-4" aria-hidden /> {t.scheduled_at ? "Programar" : "Publicar"}
                    </SubmitButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Historial</CardTitle>
          <ActionForm action={enqueueMetricsSync}>
            <SubmitButton variant="secondary" pendingText="…">
              Actualizar métricas
            </SubmitButton>
          </ActionForm>
        </div>
        {!history?.length ? (
          <div className="mt-3">
            <EmptyState title="Aún no hay publicaciones" />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {history.map((p) => {
              const m = p.post_metrics[0];
              return (
                <li key={p.id} className="space-y-1 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/biblioteca/${p.publication_targets?.content_item_id}`} className="font-medium hover:text-accent">
                      {p.publication_targets?.title}
                    </Link>
                    <span className="flex gap-2">
                      {p.social_accounts?.status === "mock" ? <Badge tone="info">Simulada</Badge> : null}
                      {p.worker === "manual" ? <Badge tone="accent">Publicada por ti</Badge> : null}
                      <Badge tone={p.status === "published" ? "ok" : p.status === "failed" ? "danger" : "accent"}>
                        {p.status === "published" ? "Publicada" : p.status === "failed" ? "Fallida" : "Publicando"}
                      </Badge>
                    </span>
                  </div>
                  <p className="text-xs text-subtle">
                    {PLATFORM_LABEL[p.platform]} · <LocalTime iso={p.published_at ?? p.started_at} />
                    {p.external_id ? <> · id {p.external_id}</> : null}
                    {p.external_url ? (
                      <>
                        {" "}
                        ·{" "}
                        <a href={p.external_url} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                          ver
                        </a>
                      </>
                    ) : null}
                  </p>
                  {p.error ? <p className="text-xs text-danger">{p.error}</p> : null}
                  {m ? (
                    <p className="text-xs text-muted">
                      {m.views} visualizaciones · {m.likes} me gusta · {m.comments} comentarios
                      {m.is_mock ? " (simuladas)" : ""}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
