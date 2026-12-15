import type { Metadata } from "next";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge, Card, CardTitle, EmptyState, Hint, Input, Label, Notice, PageHeader, Select, Textarea } from "@/components/ui";
import { hoursAgoIso } from "@/lib/radar";
import { requireUser } from "@/lib/supabase/server";
import { trendsConfigured, TREND_REGIONS } from "@/server/adapters/trends";
import { aiAutoAvailable } from "@/server/ai/mode";
import { saveRadarSettings } from "../actions/radar";
import { RunRadar } from "./run-radar";
import { SuggestionCard } from "./suggestion-card";

export const metadata: Metadata = { title: "Radar" };

export default async function RadarPage() {
  const { supabase, user } = await requireUser();
  const since = hoursAgoIso(48);
  const [autoAvailable, { data: settings }, { data: suggestions }, { data: wiki }, { data: yt }] = await Promise.all([
    aiAutoAvailable(supabase, user.id),
    supabase
      .from("settings")
      .select("niche_topics, manual_trends, radar_region, radar_auto, ai_provider")
      .eq("owner_id", user.id)
      .single(),
    supabase
      .from("suggestions")
      .select("id, title, hook, angle, why_now, own_take, format, tone, refs, origin, created_at")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("trends")
      .select("id, title, views, fetched_at")
      .eq("source", "wikipedia")
      .gte("fetched_at", since)
      .order("views", { ascending: false })
      .limit(8),
    supabase
      .from("trends")
      .select("id, title, views")
      .in("source", ["youtube", "mock"])
      .gte("fetched_at", since)
      .order("views", { ascending: false })
      .limit(8),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Radar de tendencias"
        description="Mira lo que se está viendo hoy y te propone vídeos originales para tu nicho. Tú eliges cuál hacer."
      />

      <Card>
        <CardTitle className="mb-1">Buscar vídeos para hoy</CardTitle>
        <p className="mb-3 text-sm text-muted">
          Junta lo más visto en YouTube{trendsConfigured() ? "" : " (falta la clave)"}, lo más leído en Wikipedia y lo
          que pegues de TikTok, y propone de 3 a 5 vídeos con su hook y por qué funcionan hoy.
        </p>
        <RunRadar autoAvailable={autoAvailable} />
      </Card>

      <section aria-labelledby="sug" className="space-y-3">
        <h2 id="sug" className="text-base font-semibold">
          Sugerencias
        </h2>
        {!suggestions?.length ? (
          <EmptyState title="Aún no hay sugerencias">Pulsa «Buscar vídeos para hoy» arriba.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {suggestions.map((s) => (
              <SuggestionCard key={s.id} s={s} />
            ))}
          </ul>
        )}
      </section>

      {wiki?.length || yt?.length ? (
        <Card>
          <CardTitle className="mb-3">Lo que se mira ahora</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            {yt?.length ? (
              <div>
                <p className="mb-2 text-sm font-medium">YouTube</p>
                <ol className="space-y-1 text-sm text-muted">
                  {yt.map((t) => (
                    <li key={t.id} className="truncate">
                      {t.title}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
            {wiki?.length ? (
              <div>
                <p className="mb-2 text-sm font-medium">
                  Wikipedia <span className="text-xs text-subtle">(<LocalTime iso={wiki[0].fetched_at} />)</span>
                </p>
                <ol className="space-y-1 text-sm text-muted">
                  {wiki.map((t) => (
                    <li key={t.id} className="truncate">
                      {t.title}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      <Card>
        <CardTitle className="mb-3">Tu nicho y tendencias de TikTok</CardTitle>
        <ActionForm action={saveRadarSettings} className="space-y-4">
          <div>
            <Label htmlFor="niche">Temas de tu canal</Label>
            <Input
              id="niche"
              name="niche_topics"
              maxLength={800}
              defaultValue={(settings?.niche_topics ?? []).join(", ")}
              placeholder="misterio, curiosidades, tecnología"
            />
            <Hint>Separados por comas (hasta 10). El radar prioriza lo que encaje con ellos.</Hint>
          </div>
          <div>
            <Label htmlFor="manual-trends">Tendencias de TikTok o Instagram (opcional)</Label>
            <Textarea
              id="manual-trends"
              name="manual_trends"
              rows={4}
              maxLength={2000}
              defaultValue={settings?.manual_trends ?? ""}
              placeholder={"#halloween\n#datoscuriosos\nSonido: canción del momento"}
            />
            <Hint>
              TikTok no ofrece estas listas gratis por API. Ábrelas en «TikTok Creative Center» → Tendencias (hashtags y
              canciones), copia las que te interesen y pégalas aquí. También se usan para sugerir hashtags.
            </Hint>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="radar-region">País para YouTube</Label>
              <Select id="radar-region" name="radar_region" defaultValue={settings?.radar_region ?? "MX"}>
                {TREND_REGIONS.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-start gap-3 pt-6">
              <input
                id="radar-auto"
                type="checkbox"
                name="radar_auto"
                defaultChecked={settings?.radar_auto ?? false}
                className="mt-1 size-5 accent-[var(--color-accent)]"
              />
              <label htmlFor="radar-auto" className="text-sm">
                <span className="font-medium">Radar automático cada día</span>
                <span className="block text-subtle">
                  Genera sugerencias una vez al día con Gemini (1 uso de tu límite diario).
                </span>
              </label>
            </div>
          </div>
          {settings?.radar_auto && settings.ai_provider !== "gemini" ? (
            <Notice tone="warn">
              El radar automático necesita la IA automática: elige <strong>Gemini</strong> en Configuración.
            </Notice>
          ) : null}
          <SubmitButton variant="secondary" pendingText="Guardando…">
            Guardar
          </SubmitButton>
        </ActionForm>
        <p className="mt-3 text-xs text-subtle">
          <Badge>Nota</Badge> El radar propone ideas inspiradas en tendencias; no copia vídeos ajenos. Comprueba los datos
          antes de publicarlos.
        </p>
      </Card>
    </div>
  );
}
