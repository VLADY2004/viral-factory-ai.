import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, Card, CardTitle, EmptyState, Hint, Input, Label, Notice, PageHeader } from "@/components/ui";
import { AI_LABEL_HELP, buildKit, captionWithTags, kitFilename, UPLOAD_STEPS, type KitPlatform } from "@/lib/kit";
import { requireUser } from "@/lib/supabase/server";
import { PLATFORM_LABEL, PRIVACY_LABEL } from "@/server/domain/workflow";
import { MEDIA_BUCKET } from "@/server/jobs/constants";
import { registerManualPublication } from "../../../actions/publishing";
import { CopyField, ShareVideo } from "./kit-actions";

export const metadata: Metadata = { title: "Kit para publicar" };

/**
 * Kit para publicar a mano. Solo muestra destinos APROBADOS (o ya publicados) de cuentas «Publicas tú»,
 * con el archivo y los textos exactos que se aprobaron.
 */
export default async function KitPage({ params }: PageProps<"/biblioteca/[id]/kit">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: item } = await supabase.from("content_items").select("id, title").eq("id", id).maybeSingle();
  if (!item) notFound();

  const { data: targets } = await supabase
    .from("publication_targets")
    .select(
      "id, platform, title, caption, tags, pinned_comment, privacy, scheduled_at, status, social_accounts!inner(display_name, status), asset_versions(version, storage_path, mime_type, source, sha256, storage_deleted_at), approvals(status, expires_at), publications(external_url, published_at, status)",
    )
    .eq("content_item_id", id)
    .eq("social_accounts.status", "manual")
    .in("status", ["approved", "published"])
    .order("platform");

  const cards = await Promise.all(
    (targets ?? []).map(async (t) => {
      const v = t.asset_versions;
      let url: string | null = null;
      const filename = kitFilename(t.title, v?.version ?? 1, v?.mime_type);
      if (v && !v.storage_deleted_at && t.status === "approved") {
        const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(v.storage_path, 3600, {
          download: filename,
        });
        url = data?.signedUrl ?? null;
      }
      return { t, v, url, filename };
    }),
  );

  return (
    <div className="space-y-5">
      <Link href={`/biblioteca/${item.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> {item.title}
      </Link>
      <PageHeader
        title="Kit para publicar"
        description="El vídeo y los textos exactos que aprobaste. Súbelo tú desde la app de cada red y luego registra el enlace."
      />

      {!cards.length ? (
        <EmptyState title="No hay nada aprobado para publicar a mano">
          Crea un destino con una cuenta «Publicas tú», envíalo a aprobación y apruébalo en la sala de aprobación.
        </EmptyState>
      ) : null}

      {cards.map(({ t, v, url, filename }) => {
        const platform = t.platform as KitPlatform;
        const kit = buildKit({
          platform,
          title: t.title,
          caption: t.caption,
          tags: t.tags,
          pinned_comment: t.pinned_comment,
        });
        const approval = t.approvals.find((a) => a.status === "granted");
        const publication = t.publications.find((p) => p.status === "published");
        const synthetic = v?.source === "auto";
        return (
          <Card key={t.id} className="space-y-4" data-testid={`kit-${platform}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{PLATFORM_LABEL[platform]}</CardTitle>
              <span className="flex gap-2">
                <Badge>Versión {v?.version}</Badge>
                <Badge tone={t.status === "published" ? "ok" : "accent"}>
                  {t.status === "published" ? "Publicado" : "Aprobado"}
                </Badge>
              </span>
            </div>

            {t.status === "published" && publication ? (
              <Notice tone="ok">
                Publicado <LocalTime iso={publication.published_at} />.{" "}
                {publication.external_url ? (
                  <a href={publication.external_url} target="_blank" rel="noopener noreferrer" className="underline">
                    Ver publicación <ExternalLink className="inline size-3" aria-hidden />
                  </a>
                ) : null}
              </Notice>
            ) : (
              <>
                <ul className="space-y-1 text-sm">
                  <li>
                    <span className="text-muted">Visibilidad aprobada:</span> <strong>{PRIVACY_LABEL[t.privacy]}</strong>
                  </li>
                  <li>
                    <span className="text-muted">Cuándo:</span>{" "}
                    {t.scheduled_at ? (
                      <strong>
                        a partir del <LocalTime iso={t.scheduled_at} />
                      </strong>
                    ) : (
                      <strong>cuando quieras</strong>
                    )}
                    {approval ? (
                      <span className="text-subtle">
                        {" "}
                        (la aprobación caduca el <LocalTime iso={approval.expires_at} />)
                      </span>
                    ) : null}
                  </li>
                </ul>

                {url ? (
                  <>
                    <video src={url} controls playsInline preload="metadata" className="max-h-[60vh] w-full rounded-xl bg-black" />
                    <ShareVideo
                      url={url}
                      filename={filename}
                      mime={v?.mime_type ?? "video/mp4"}
                      text={captionWithTags(t.caption, t.tags) || t.title}
                    />
                  </>
                ) : (
                  <Notice tone="danger">El archivo de esta versión ya no está disponible.</Notice>
                )}

                {kit.warnings.map((w) => (
                  <Notice key={w} tone="warn">
                    {w}
                  </Notice>
                ))}
                <div className="space-y-4">
                  {kit.fields.map((f) => (
                    <CopyField key={f.key} label={f.label} value={f.value} hint={f.hint} testId={`kit-${platform}-${f.key}`} />
                  ))}
                </div>

                {synthetic ? (
                  <Notice tone="warn">
                    <strong>Marca el contenido como generado con IA.</strong> {AI_LABEL_HELP[platform]}
                  </Notice>
                ) : null}

                <details className="rounded-xl border border-border p-3 text-sm">
                  <summary className="cursor-pointer font-medium">Cómo subirlo</summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
                    {UPLOAD_STEPS[platform].map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                    <li>Copia el enlace de la publicación (Compartir → Copiar enlace) y regístralo abajo.</li>
                  </ol>
                  <p className="mt-2 text-xs text-subtle">Los menús de cada app pueden cambiar con sus actualizaciones.</p>
                </details>

                <ActionForm action={registerManualPublication} className="space-y-2">
                  <input type="hidden" name="target_id" value={t.id} />
                  <Label htmlFor={`url-${t.id}`}>Ya lo publiqué: enlace de la publicación</Label>
                  <Input
                    id={`url-${t.id}`}
                    name="url"
                    type="url"
                    inputMode="url"
                    required
                    maxLength={500}
                    placeholder={
                      platform === "youtube"
                        ? "https://youtube.com/shorts/…"
                        : platform === "tiktok"
                          ? "https://www.tiktok.com/@tu_usuario/video/…"
                          : "https://www.instagram.com/reel/…"
                    }
                  />
                  <Hint>Usa la aprobación (una sola vez) y evita publicar el mismo vídeo dos veces en esta red.</Hint>
                  <SubmitButton pendingText="Registrando…">Registrar publicación</SubmitButton>
                </ActionForm>
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}
