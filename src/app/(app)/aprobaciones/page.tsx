import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, Card, CardTitle, EmptyState, Input, Label, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { FlashNotice } from "@/components/flash";
import { shortHash } from "@/lib/utils";
import { formatBytes } from "@/server/domain/qc";
import { signedUrls } from "@/server/queries";
import { PLATFORM_LABEL, PRIVACY_LABEL } from "@/server/domain/workflow";
import { approveTarget, rejectTarget, revokeApproval } from "../actions/publishing";

export const metadata: Metadata = { title: "Aprobaciones" };

export default async function AprobacionesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireUser();

  const [{ data: pending }, { data: granted }] = await Promise.all([
    supabase
      .from("publication_targets")
      .select(
        "*, content_items(title), social_accounts(display_name, status), asset_versions(version, sha256, storage_path, width, height, duration_s, size_bytes)",
      )
      .eq("status", "awaiting_approval")
      .order("updated_at", { ascending: true }),
    supabase
      .from("approvals")
      .select("id, approved_at, expires_at, fingerprint, publication_targets(id, title, platform)")
      .eq("status", "granted")
      .order("approved_at", { ascending: false }),
  ]);

  const urls = await signedUrls(
    supabase,
    (pending ?? []).map((t) => t.asset_versions?.storage_path ?? ""),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sala de aprobación"
        description="Revisa el vídeo y cada dato. Tu aprobación queda ligada a esta versión exacta del archivo, el texto, la plataforma, la cuenta, la privacidad y la fecha. Si algo cambia después, se invalida sola."
      />
      <FlashNotice searchParams={searchParams} />

      {!pending?.length ? (
        <EmptyState title="No hay nada pendiente de aprobar">
          Cuando envíes un destino a aprobación desde la Biblioteca, aparecerá aquí.
        </EmptyState>
      ) : (
        <ul className="space-y-5">
          {pending.map((t) => {
            const v = t.asset_versions;
            const url = v ? urls[v.storage_path] : undefined;
            return (
              <li key={t.id}>
                <Card className="grid gap-5 md:grid-cols-[minmax(0,16rem)_1fr]">
                  <div className="mx-auto w-full max-w-64">
                    <div className="aspect-[9/16] overflow-hidden rounded-xl bg-surface-2">
                      {url ? (
                        <video src={url} controls playsInline preload="metadata" className="size-full object-contain" />
                      ) : (
                        <div className="flex size-full items-center justify-center text-sm text-subtle">
                          Archivo no disponible
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-4">
                    <div>
                      <p className="text-xs text-subtle">
                        <Link href={`/biblioteca/${t.content_item_id}`} className="hover:text-fg">
                          {t.content_items?.title}
                        </Link>
                      </p>
                      <h2 className="text-lg font-semibold">{t.title}</h2>
                    </div>

                    <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2 text-sm">
                      <dt className="text-muted">Plataforma</dt>
                      <dd>
                        {PLATFORM_LABEL[t.platform]}{" "}
                        {t.social_accounts?.status === "mock" ? <Badge tone="info">Simulada</Badge> : null}
                        {t.social_accounts?.status === "manual" ? <Badge tone="accent">Publicas tú</Badge> : null}
                      </dd>
                      <dt className="text-muted">Cuenta</dt>
                      <dd>{t.social_accounts?.display_name}</dd>
                      <dt className="text-muted">Privacidad</dt>
                      <dd>{PRIVACY_LABEL[t.privacy]}</dd>
                      <dt className="text-muted">Fecha</dt>
                      <dd>
                        {t.scheduled_at ? (
                          <LocalTime iso={t.scheduled_at} />
                        ) : t.social_accounts?.status === "manual" ? (
                          "Cuando la subas tú"
                        ) : (
                          "Al pulsar «Publicar»"
                        )}
                      </dd>
                      <dt className="text-muted">Archivo</dt>
                      <dd>
                        Versión {v?.version} · {v?.width}×{v?.height} · {v?.duration_s} s ·{" "}
                        {v ? formatBytes(v.size_bytes) : ""}
                        <br />
                        <span className="font-mono text-xs text-subtle">SHA-256 {shortHash(v?.sha256 ?? "", 16)}</span>
                      </dd>
                      <dt className="text-muted">Etiquetas</dt>
                      <dd className="flex flex-wrap gap-1">
                        {t.tags.length ? t.tags.map((tag) => <Badge key={tag}>#{tag.replace(/^#/, "")}</Badge>) : "—"}
                      </dd>
                    </dl>

                    <div>
                      <p className="mb-1 text-sm text-muted">Descripción</p>
                      <p className="max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-bg p-3 text-sm">
                        {t.caption || <span className="text-subtle">(vacía)</span>}
                      </p>
                    </div>
                    {t.pinned_comment ? (
                      <div>
                        <p className="mb-1 text-sm text-muted">Comentario para fijar</p>
                        <p className="whitespace-pre-wrap rounded-xl bg-bg p-3 text-sm">{t.pinned_comment}</p>
                      </div>
                    ) : null}

                    <ActionForm action={approveTarget} className="space-y-3 rounded-xl border border-accent/30 bg-accent/5 p-3">
                      <input type="hidden" name="target_id" value={t.id} />
                      <input type="hidden" name="fingerprint" value={t.fingerprint} />
                      <label className="flex items-start gap-3 text-sm">
                        <input type="checkbox" name="confirm" required className="mt-0.5 size-5 accent-[#d946ef]" />
                        <span>
                          He visto el vídeo y revisado el título, la descripción, las etiquetas, el comentario, la cuenta, la privacidad
                          y la fecha. Autorizo publicar <strong>exactamente esto</strong>.
                        </span>
                      </label>
                      <p className="font-mono text-xs text-subtle">Huella {shortHash(t.fingerprint, 16)}</p>
                      <SubmitButton pendingText="Aprobando…" className="w-full sm:w-auto">
                        <ShieldCheck className="size-4" aria-hidden /> Aprobar
                      </SubmitButton>
                    </ActionForm>

                    <details>
                      <summary className="cursor-pointer text-sm text-muted">Rechazar y devolver a borrador</summary>
                      <ActionForm action={rejectTarget} className="mt-3 space-y-3">
                        <input type="hidden" name="target_id" value={t.id} />
                        <div>
                          <Label htmlFor={`reason-${t.id}`}>Motivo (opcional)</Label>
                          <Input id={`reason-${t.id}`} name="reason" maxLength={500} />
                        </div>
                        <SubmitButton variant="danger" pendingText="…">
                          Rechazar
                        </SubmitButton>
                      </ActionForm>
                    </details>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Card>
        <CardTitle>Aprobaciones vigentes</CardTitle>
        {!granted?.length ? (
          <p className="mt-2 text-sm text-muted">No hay aprobaciones vigentes.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {granted.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">{a.publication_targets?.title}</p>
                  <p className="text-xs text-subtle">
                    {PLATFORM_LABEL[a.publication_targets?.platform ?? ""]} · aprobada <LocalTime iso={a.approved_at} /> ·
                    caduca <LocalTime iso={a.expires_at} />
                  </p>
                </div>
                <ActionForm action={revokeApproval}>
                  <input type="hidden" name="approval_id" value={a.id} />
                  <SubmitButton variant="ghost" pendingText="…">
                    Revocar
                  </SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
