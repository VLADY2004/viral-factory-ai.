import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clapperboard, Download, Send, Sparkles, Wand2 } from "lucide-react";
import { FlashNotice } from "@/components/flash";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { QcList } from "@/components/qc-list";
import { Badge, ButtonLink, Card, CardTitle, EmptyState, Hint, Input, Label, Notice, Textarea } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { shortHash } from "@/lib/utils";
import { formatBytes, type QcCheck } from "@/server/domain/qc";
import { signedUrls } from "@/server/queries";
import {
  CONTENT_STATUS_LABEL,
  nextStatusesForUser,
  PLATFORM_LABEL,
  TARGET_STATUS_LABEL,
  type ContentStatus,
} from "@/server/domain/workflow";
import { changeContentStatus, updateContentDetails } from "../../actions/content";
import { cancelTarget, resetFailedTarget } from "../../actions/publishing";
import { aiAutoAvailable } from "@/server/ai/mode";
import { AiScript } from "./ai-script";
import { TargetForm } from "./target-form";
import { VideoUpload } from "./video-upload";

export const metadata: Metadata = { title: "Contenido" };

const EDITABLE_TARGET = new Set(["draft", "awaiting_approval", "approved"]);

export default async function ContenidoPage({ params, searchParams }: PageProps<"/biblioteca/[id]">) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const aiAuto = await aiAutoAvailable(supabase, user.id);

  const { data: item } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle();
  if (!item) notFound();

  const [{ data: versions }, { data: targets }, { data: accounts }] = await Promise.all([
    supabase
      .from("asset_versions")
      .select("*, qc_reports(checks, passed, created_at), captions(id, source, edited)")
      .eq("content_item_id", id)
      .order("version", { ascending: false })
      .order("created_at", { referencedTable: "qc_reports", ascending: false }),
    supabase
      .from("publication_targets")
      .select("*, social_accounts(display_name, platform, status)")
      .eq("content_item_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("social_accounts").select("id, platform, display_name, status").order("created_at"),
  ]);

  const urls = await signedUrls(
    supabase,
    (versions ?? []).filter((v) => !v.storage_deleted_at).map((v) => v.storage_path),
  );
  const qcPassed = (versions ?? []).filter((v) => v.qc_reports[0]?.passed);
  const status = item.status as ContentStatus;
  const hooks = Array.isArray(item.hooks) ? (item.hooks as string[]) : [];

  return (
    <div className="space-y-5">
      <FlashNotice searchParams={searchParams} />
      <Link href="/biblioteca" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> Biblioteca
      </Link>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{item.title}</h1>
          <Badge tone={status === "published" ? "ok" : status === "ready" ? "accent" : "neutral"}>
            {CONTENT_STATUS_LABEL[status]}
          </Badge>
        </div>
        {nextStatusesForUser(status).length ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">Mover a:</span>
            {nextStatusesForUser(status).map((to) => (
              <ActionForm key={to} action={changeContentStatus}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="to" value={to} />
                <SubmitButton variant="secondary" className="min-h-9 px-3" pendingText="…">
                  {CONTENT_STATUS_LABEL[to]}
                </SubmitButton>
              </ActionForm>
            ))}
          </div>
        ) : null}
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Versiones del vídeo</CardTitle>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/biblioteca/${item.id}/editor`} variant="secondary">
              <Wand2 className="size-4" aria-hidden /> Abrir editor
            </ButtonLink>
            <ButtonLink href={`/biblioteca/${item.id}/animado`}>
              <Sparkles className="size-4" aria-hidden /> Vídeo animado
            </ButtonLink>
            <ButtonLink href={`/biblioteca/${item.id}/auto`} variant="secondary">
              <Clapperboard className="size-4" aria-hidden /> Vídeo automático
            </ButtonLink>
            <VideoUpload userId={user.id} contentItemId={item.id} />
          </div>
          <Hint>
            «Vídeo animado» crea un vídeo con animaciones, voz natural, música y efectos a partir del tema o del guion.
            «Vídeo automático» monta el guion con vídeos de archivo libres y voz sintética, sin grabar. El editor
            recorta, encuadra a 9:16 y añade subtítulos a un clip tuyo. También puedes subir un vídeo
            vertical ya terminado (máximo 50 MB). Cada versión es nueva e inmutable; las aprobaciones se asocian a una
            versión concreta.
          </Hint>
          {!versions?.length ? (
            <div className="mt-4">
              <EmptyState title="Todavía no hay versiones" />
            </div>
          ) : (
            <ul className="mt-4 space-y-4">
              {versions.map((v) => {
                const qc = v.qc_reports[0];
                const url = urls[v.storage_path];
                return (
                  <li key={v.id} className="grid grid-cols-[7rem_1fr] gap-3 rounded-xl border border-border p-3">
                    <div className="aspect-[9/16] overflow-hidden rounded-lg bg-surface-2">
                      {url ? (
                        <video src={url} controls playsInline preload="metadata" className="size-full object-cover" />
                      ) : (
                        <div className="flex size-full items-center justify-center p-2 text-center text-xs text-subtle">
                          Archivo eliminado
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">Versión {v.version}</span>
                        {v.source === "editor" ? <Badge tone="accent">Editada</Badge> : null}
                        {v.source === "auto" ? (
                          <Badge tone="accent">
                            {(v.edit_recipe as { kind?: string } | null)?.kind === "motion" ? "Animado" : "Automático"} · voz sintética
                          </Badge>
                        ) : null}
                        {v.captions ? <Badge>Subtítulos</Badge> : null}
                        {qc ? (
                          <Badge tone={qc.passed ? "ok" : "danger"}>{qc.passed ? "QC superado" : "QC no superado"}</Badge>
                        ) : (
                          <Badge>Sin QC</Badge>
                        )}
                      </div>
                      <p className="text-xs text-subtle">
                        {v.width}×{v.height} · {v.duration_s ?? "?"} s · {formatBytes(v.size_bytes)} ·{" "}
                        <LocalTime iso={v.created_at} />
                      </p>
                      <p className="truncate font-mono text-xs text-subtle" title={v.sha256}>
                        SHA-256 {shortHash(v.sha256, 16)}
                      </p>
                      {qc ? <QcList checks={qc.checks as unknown as QcCheck[]} /> : null}
                      {v.captions ? (
                        <a
                          href={`/api/subtitulos/${v.id}`}
                          className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                        >
                          <Download className="size-3" aria-hidden /> Subtítulos .srt
                          {v.captions.source === "whisper"
                            ? v.captions.edited
                              ? " (Whisper, corregidos)"
                              : " (Whisper)"
                            : v.captions.source === "tts"
                              ? " (del guion)"
                              : " (manuales)"}
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle className="mb-4">Guion y hooks</CardTitle>
          <div className="mb-4">
            <AiScript itemId={item.id} autoAvailable={aiAuto} />
          </div>
          <ActionForm action={updateContentDetails} className="space-y-4">
            <input type="hidden" name="id" value={item.id} />
            <div>
              <Label htmlFor="title">Título interno</Label>
              <Input id="title" name="title" defaultValue={item.title} required maxLength={200} />
            </div>
            <div>
              <Label htmlFor="script">Guion</Label>
              <Textarea id="script" name="script" rows={6} defaultValue={item.script ?? ""} maxLength={20000} />
            </div>
            <div>
              <Label htmlFor="hooks">Hooks candidatos</Label>
              <Textarea id="hooks" name="hooks" rows={4} defaultValue={hooks.join("\n")} />
              <Hint>Uno por línea. Los primeros 3 segundos son lo que más pesa.</Hint>
            </div>
            <div>
              <Label htmlFor="selected_hook">Hook elegido</Label>
              <Input id="selected_hook" name="selected_hook" defaultValue={item.selected_hook ?? ""} maxLength={500} />
            </div>
            <SubmitButton variant="secondary" pendingText="Guardando…">
              Guardar
            </SubmitButton>
          </ActionForm>
        </Card>
      </div>

      <Card>
        <CardTitle className="mb-1">Destinos de publicación</CardTitle>
        <p className="mb-4 text-sm text-muted">
          Un destino es «esta versión, en esta cuenta, con este texto y en esta fecha». Es exactamente lo que se aprueba.
        </p>

        {targets?.some((t) => ["approved", "published"].includes(t.status) && t.social_accounts?.status === "manual") ? (
          <div className="mb-4">
            <ButtonLink href={`/biblioteca/${item.id}/kit`}>
              <Send className="size-4" aria-hidden /> Abrir kit para publicar
            </ButtonLink>
          </div>
        ) : null}
        {targets?.length ? (
          <ul className="mb-6 space-y-3">
            {targets.map((t) => (
              <li key={t.id} className="rounded-xl border border-border p-3">
                <details>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{t.title}</span>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge>{PLATFORM_LABEL[t.platform]}</Badge>
                      <Badge
                        tone={
                          t.status === "published"
                            ? "ok"
                            : t.status === "approved"
                              ? "accent"
                              : t.status === "failed"
                                ? "danger"
                                : t.status === "awaiting_approval"
                                  ? "warn"
                                  : "neutral"
                        }
                      >
                        {TARGET_STATUS_LABEL[t.status]}
                      </Badge>
                    </span>
                  </summary>
                  <div className="mt-4 space-y-4">
                    {t.last_error ? <Notice tone="danger">{t.last_error}</Notice> : null}
                    {EDITABLE_TARGET.has(t.status) ? (
                      <TargetForm
                        aiAutoAvailable={aiAuto}
                        contentItemId={item.id}
                        versions={qcPassed}
                        accounts={accounts ?? []}
                        values={{ ...t }}
                      />
                    ) : (
                      <p className="text-sm text-muted">Este destino ya no se puede editar.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {["draft", "awaiting_approval", "approved"].includes(t.status) ? (
                        <ActionForm action={cancelTarget}>
                          <input type="hidden" name="target_id" value={t.id} />
                          <SubmitButton variant="danger" pendingText="Cancelando…">
                            Cancelar destino
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                      {t.status === "failed" ? (
                        <ActionForm action={resetFailedTarget}>
                          <input type="hidden" name="target_id" value={t.id} />
                          <SubmitButton variant="secondary" pendingText="…">
                            Volver a borrador
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : null}

        <h3 className="mb-3 text-sm font-semibold text-muted">Nuevo destino</h3>
        <TargetForm aiAutoAvailable={aiAuto} contentItemId={item.id} versions={qcPassed} accounts={accounts ?? []} />
      </Card>
    </div>
  );
}
