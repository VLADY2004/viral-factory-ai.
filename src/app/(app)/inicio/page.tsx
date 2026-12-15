import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ListTodo, Plus, Send, Sparkles } from "lucide-react";
import { SuggestionCard } from "../radar/suggestion-card";
import { Badge, ButtonLink, Card, CardTitle, EmptyState, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/forms";
import { requireUser } from "@/lib/supabase/server";
import { auditLabel, auditTone } from "@/server/domain/audit-labels";
import { CONTENT_STATUSES, CONTENT_STATUS_LABEL } from "@/server/domain/workflow";

export const metadata: Metadata = { title: "Inicio" };

export default async function InicioPage() {
  const { supabase, user } = await requireUser();

  const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const [profile, awaiting, approved, queued, published, items, activity, suggestions] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    count(supabase.from("publication_targets").select("*", { count: "exact", head: true }).eq("status", "awaiting_approval")),
    count(supabase.from("publication_targets").select("*", { count: "exact", head: true }).eq("status", "approved")),
    count(supabase.from("jobs").select("*", { count: "exact", head: true }).in("status", ["queued", "running"])),
    count(supabase.from("publications").select("*", { count: "exact", head: true }).eq("status", "published")),
    supabase.from("content_items").select("status"),
    supabase
      .from("audit_log")
      .select("id, action, entity, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("suggestions")
      .select("id, title, hook, angle, why_now, own_take, format, tone, refs, origin, created_at")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  const byStatus = new Map<string, number>();
  for (const row of items.data ?? []) byStatus.set(row.status, (byStatus.get(row.status) ?? 0) + 1);
  const total = items.data?.length ?? 0;

  const tiles = [
    { label: "Pendientes de aprobar", value: awaiting, href: "/aprobaciones", icon: CheckCircle2, tone: "text-warn" },
    { label: "Listas para publicar", value: approved, href: "/publicaciones", icon: Send, tone: "text-accent" },
    { label: "Trabajos en cola", value: queued, href: "/cola", icon: ListTodo, tone: "text-info" },
    { label: "Publicadas", value: published, href: "/publicaciones", icon: Sparkles, tone: "text-ok" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Hola${profile.data?.display_name ? `, ${profile.data.display_name}` : ""}`}
        description="Resumen de tu estudio. Nada se publica sin tu aprobación explícita."
        actions={
          <ButtonLink href="/biblioteca/nuevo">
            <Plus className="size-4" aria-hidden /> Nuevo contenido
          </ButtonLink>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, href, icon: Icon, tone }) => (
          <Link key={label} href={href} className="rounded-2xl border border-border bg-surface p-4 hover:border-accent/50">
            <Icon className={`size-5 ${tone}`} aria-hidden />
            <p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p>
            <p className="text-sm text-muted">{label}</p>
          </Link>
        ))}
      </div>

      {awaiting > 0 ? (
        <Link
          href="/aprobaciones"
          className="flex items-center justify-between rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm"
        >
          <span>
            Tienes <strong>{awaiting}</strong> publicación(es) esperando tu revisión.
          </span>
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : null}

      <section aria-labelledby="radar-home" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="radar-home" className="text-base font-semibold">
            Vídeos sugeridos para hoy
          </h2>
          <Link href="/radar" className="text-sm text-accent">
            Abrir radar
          </Link>
        </div>
        {suggestions.data?.length ? (
          <ul className="grid gap-3 lg:grid-cols-3">
            {suggestions.data.map((s) => (
              <SuggestionCard key={s.id} s={s} compact />
            ))}
          </ul>
        ) : (
          <EmptyState title="Sin sugerencias nuevas">
            Abre el{" "}
            <Link href="/radar" className="underline">
              radar
            </Link>{" "}
            para ver qué vídeos te conviene hacer hoy según las tendencias.
          </EmptyState>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Contenido por fase</CardTitle>
          {total === 0 ? (
            <p className="mt-3 text-sm text-muted">Aún no hay contenido. Crea tu primera pieza.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {CONTENT_STATUSES.map((s) => {
                const n = byStatus.get(s) ?? 0;
                return (
                  <li key={s} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 text-sm">
                    <span className="text-muted">{CONTENT_STATUS_LABEL[s]}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${(n / total) * 100}%` }} />
                    </span>
                    <span className="text-right tabular-nums">{n}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <CardTitle>Actividad reciente</CardTitle>
            <Link href="/actividad" className="text-sm text-accent">
              Ver todo
            </Link>
          </div>
          {activity.data?.length ? (
            <ul className="mt-3 divide-y divide-border">
              {activity.data.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Badge tone={auditTone(a.action)}>{auditLabel(a.action, a.entity)}</Badge>
                  <span className="shrink-0 text-xs text-subtle">
                    <LocalTime iso={a.created_at} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3">
              <EmptyState title="Sin actividad todavía" />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
