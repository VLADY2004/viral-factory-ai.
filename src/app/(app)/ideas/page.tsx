import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, Card, CardTitle, EmptyState, Input, Label, Notice, PageHeader, Textarea } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { aiAutoAvailable } from "@/server/ai/mode";
import { convertIdea, createIdea, discardIdea } from "../actions/ai";
import { GenerateIdeas } from "./generate-ideas";

export const metadata: Metadata = { title: "Ideas" };

export default async function IdeasPage({ searchParams }: PageProps<"/ideas">) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  const trendId = typeof sp.tendencia === "string" ? sp.tendencia : null;

  const [autoAvailable, { data: ideas }, { data: trend }, { data: used }] = await Promise.all([
    aiAutoAvailable(supabase, user.id),
    supabase
      .from("ideas")
      .select("id, title, angle, hook, source, status, created_at, content_item_id, trends:trend_id (title)")
      .in("status", ["new", "in_progress"])
      .order("created_at", { ascending: false })
      .limit(60),
    trendId && /^[0-9a-f-]{36}$/i.test(trendId)
      ? supabase.from("trends").select("id, title").eq("id", trendId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.rpc("ai_calls_today"),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Ideas" description="Genera ideas con IA o escríbelas tú, y conviértelas en piezas." />

      <Card>
        <CardTitle className="mb-3">Generar ideas</CardTitle>
        {trend ? (
          <div className="mb-3">
            <Notice tone="info">
              Tendencia: <strong>{trend.title}</strong>
            </Notice>
          </div>
        ) : null}
        <GenerateIdeas autoAvailable={autoAvailable} trend={trend} />
        <p className="mt-3 text-xs text-subtle">
          Usos de IA hoy: {typeof used === "number" ? used : 0}. Las ideas son borradores: revisa que sean originales y
          ciertas antes de producirlas.
        </p>
      </Card>

      <section aria-labelledby="ideas-list" className="space-y-3">
        <h2 id="ideas-list" className="text-base font-semibold">
          Ideas pendientes
        </h2>
        {!ideas?.length ? (
          <EmptyState title="No hay ideas pendientes">
            Genera algunas arriba o busca inspiración en{" "}
            <Link href="/tendencias" className="underline">
              Tendencias
            </Link>
            .
          </EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ideas.map((idea) => {
              const fromTrend = idea.trends as { title: string } | null;
              return (
                <li key={idea.id} className="space-y-2 rounded-2xl border border-border bg-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{idea.title}</p>
                    <Badge tone={idea.source === "ai" ? "accent" : "neutral"}>{idea.source === "ai" ? "IA" : "Manual"}</Badge>
                  </div>
                  {idea.hook ? <p className="text-sm">🎣 {idea.hook}</p> : null}
                  {idea.angle ? <p className="text-sm text-muted">{idea.angle}</p> : null}
                  {fromTrend ? <p className="truncate text-xs text-subtle">Inspirada en: {fromTrend.title}</p> : null}
                  <p className="text-xs text-subtle">
                    <LocalTime iso={idea.created_at} />
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <ActionForm action={convertIdea}>
                      <input type="hidden" name="id" value={idea.id} />
                      <SubmitButton className="min-h-9 px-3" pendingText="Creando…">
                        Crear pieza
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={discardIdea}>
                      <input type="hidden" name="id" value={idea.id} />
                      <SubmitButton variant="ghost" className="min-h-9 px-3" pendingText="…">
                        Descartar
                      </SubmitButton>
                    </ActionForm>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Card>
        <CardTitle className="mb-3">Añadir una idea a mano</CardTitle>
        <ActionForm action={createIdea} className="space-y-3" resetOnSuccess>
          <div>
            <Label htmlFor="idea-title">Título</Label>
            <Input id="idea-title" name="title" required maxLength={200} />
          </div>
          <div>
            <Label htmlFor="idea-hook">Hook (primera frase)</Label>
            <Input id="idea-hook" name="hook" maxLength={300} />
          </div>
          <div>
            <Label htmlFor="idea-angle">Enfoque</Label>
            <Textarea id="idea-angle" name="angle" rows={3} maxLength={2000} />
          </div>
          <SubmitButton variant="secondary" pendingText="Guardando…">
            Guardar idea
          </SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
