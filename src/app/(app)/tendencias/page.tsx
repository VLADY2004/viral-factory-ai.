import type { Metadata } from "next";
import Link from "next/link";
import { Lightbulb, RefreshCw } from "lucide-react";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, Card, CardTitle, EmptyState, Hint, Label, Notice, PageHeader, Select } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { TREND_CATEGORIES, TREND_REGIONS, trendsConfigured } from "@/server/adapters/trends";
import { refreshTrends } from "../actions/ai";

export const metadata: Metadata = { title: "Tendencias" };

const REGION_NAME = Object.fromEntries(TREND_REGIONS) as Record<string, string>;
const CATEGORY_NAME = Object.fromEntries(TREND_CATEGORIES) as Record<string, string>;

function compact(n: number | null) {
  if (n === null) return "—";
  return new Intl.NumberFormat("es", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
function duration(s: number | null) {
  if (s === null) return "";
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m}:${String(s % 60).padStart(2, "0")}`;
}

export default async function TendenciasPage({ searchParams }: PageProps<"/tendencias">) {
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const configured = trendsConfigured();

  const { data: latest } = await supabase
    .from("trends")
    .select("region")
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const region = typeof sp.region === "string" && /^[A-Z]{2}$/.test(sp.region) ? sp.region : (latest?.region ?? "MX");
  const onlyShort = sp.cortos === "1";

  let query = supabase
    .from("trends")
    .select("id, title, channel_title, thumbnail_url, duration_s, views, likes, category, external_id, source, fetched_at")
    .eq("region", region)
    .order("views", { ascending: false, nullsFirst: false })
    .limit(50);
  if (onlyShort) query = query.lte("duration_s", 180);
  const [{ data: trends }, { data: regions }] = await Promise.all([
    query,
    supabase.from("trends").select("region").limit(1000),
  ]);
  const knownRegions = [...new Set((regions ?? []).map((r) => r.region))].sort();
  const updatedAt = trends?.reduce<string | null>((max, t) => (!max || t.fetched_at > max ? t.fetched_at : max), null);

  const href = (r: string, c: boolean) => `/tendencias?region=${r}${c ? "&cortos=1" : ""}`;

  return (
    <div className="space-y-5">
      <PageHeader title="Tendencias" description="Lo más visto en YouTube ahora mismo, para inspirar tus ideas." />

      {!configured ? (
        <Notice tone="warn">
          Pendiente de configurar: falta la clave <strong>YOUTUBE_API_KEY</strong>. Mira cómo obtenerla gratis en{" "}
          <Link href="/configuracion" className="underline">
            Configuración
          </Link>
          .
        </Notice>
      ) : null}

      <Card>
        <CardTitle className="mb-3">Actualizar desde YouTube</CardTitle>
        <ActionForm action={refreshTrends} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="region">País</Label>
              <Select id="region" name="region" defaultValue={region}>
                {TREND_REGIONS.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="category">Categoría</Label>
              <Select id="category" name="category" defaultValue="">
                {TREND_CATEGORIES.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <SubmitButton pendingText="Consultando YouTube…">
            <RefreshCw className="size-4" aria-hidden /> Actualizar tendencias
          </SubmitButton>
          <Hint>Gratis: cada consulta gasta 1 unidad de las 10 000 diarias de tu cuota de YouTube.</Hint>
        </ActionForm>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {(knownRegions.length ? knownRegions : [region]).map((r) => (
          <Link
            key={r}
            href={href(r, onlyShort)}
            className={cn("rounded-full border px-3 py-1 text-sm", r === region ? "border-accent text-fg" : "border-border text-muted")}
          >
            {REGION_NAME[r] ?? r}
          </Link>
        ))}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <Link href={href(region, !onlyShort)} className={cn("rounded-full border px-3 py-1 text-sm", onlyShort ? "border-accent text-fg" : "border-border text-muted")}>
          Solo cortos (≤ 3 min)
        </Link>
        {updatedAt ? (
          <span className="text-xs text-subtle">
            Actualizado: <LocalTime iso={updatedAt} />
          </span>
        ) : null}
      </div>

      {!trends?.length ? (
        <EmptyState title={onlyShort ? "No hay vídeos cortos en esta lista" : "Todavía no hay tendencias"}>
          {onlyShort ? "Quita el filtro «Solo cortos» o prueba otra categoría." : "Pulsa «Actualizar tendencias»."}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Vídeos en tendencia">
          {trends.map((t, i) => (
            <li key={t.id} className="flex gap-3 rounded-2xl border border-border bg-surface p-3">
              <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                {t.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.thumbnail_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
                ) : null}
                {t.duration_s !== null ? (
                  <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 text-[10px] text-white">
                    {duration(t.duration_s)}
                  </span>
                ) : null}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="line-clamp-2 text-sm font-medium">
                  <span className="text-subtle">{i + 1}. </span>
                  {t.source === "youtube" && t.external_id ? (
                    <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(t.external_id)}`} target="_blank" rel="noreferrer noopener" className="hover:underline">
                      {t.title}
                    </a>
                  ) : (
                    t.title
                  )}
                </p>
                <p className="truncate text-xs text-subtle">{t.channel_title}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge>{compact(t.views)} vistas</Badge>
                  {t.category && CATEGORY_NAME[t.category] ? <Badge>{CATEGORY_NAME[t.category]}</Badge> : null}
                  {t.source === "mock" ? <Badge tone="warn">Prueba</Badge> : null}
                </div>
                <Link href={`/ideas?tendencia=${t.id}`} className="inline-flex items-center gap-1 pt-1 text-xs text-accent hover:underline">
                  <Lightbulb className="size-3.5" aria-hidden /> Ideas a partir de esto
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
