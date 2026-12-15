import { Clapperboard, Film } from "lucide-react";
import { ActionForm, LocalTime, SubmitButton } from "@/components/forms";
import { Badge } from "@/components/ui";
import { TONES, type Tone } from "@/lib/media/motion-recipe";
import { dismissSuggestion, startFromSuggestion } from "../actions/radar";

export type SuggestionRow = {
  id: string;
  title: string;
  hook: string;
  angle: string;
  why_now: string;
  own_take: string;
  format: string;
  tone: string | null;
  refs: unknown;
  origin: string;
  created_at: string;
};

export function SuggestionCard({ s, compact = false }: { s: SuggestionRow; compact?: boolean }) {
  const refs = Array.isArray(s.refs) ? (s.refs as string[]) : [];
  const tone = s.tone && s.tone in TONES ? TONES[s.tone as Tone].label : null;
  return (
    <li className="space-y-2 rounded-2xl border border-border bg-surface p-4" data-testid="suggestion">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{s.title}</p>
        <span className="flex shrink-0 gap-1">
          <Badge tone="accent">{s.format === "auto" ? "Vídeo automático" : "Vídeo animado"}</Badge>
        </span>
      </div>
      <p className="text-sm">🎣 {s.hook}</p>
      {!compact && s.angle ? <p className="text-sm text-muted">{s.angle}</p> : null}
      {s.why_now ? (
        <p className="text-sm">
          <span className="font-medium">🔥 Por qué ahora:</span> <span className="text-muted">{s.why_now}</span>
        </p>
      ) : null}
      {!compact && s.own_take ? (
        <p className="text-sm">
          <span className="font-medium">✋ Tu aporte:</span> <span className="text-muted">{s.own_take}</span>
        </p>
      ) : null}
      {!compact && refs.length ? <p className="truncate text-xs text-subtle">Basado en: {refs.join(" · ")}</p> : null}
      <p className="text-xs text-subtle">
        {tone ? `${tone} · ` : ""}
        {s.origin === "cron" ? "Radar diario · " : ""}
        <LocalTime iso={s.created_at} />
      </p>
      <div className="flex flex-wrap gap-2">
        <ActionForm action={startFromSuggestion}>
          <input type="hidden" name="id" value={s.id} />
          <SubmitButton className="min-h-9 px-3" pendingText="Creando…">
            {s.format === "auto" ? <Film className="size-4" aria-hidden /> : <Clapperboard className="size-4" aria-hidden />}
            Crear vídeo
          </SubmitButton>
        </ActionForm>
        <ActionForm action={dismissSuggestion}>
          <input type="hidden" name="id" value={s.id} />
          <SubmitButton variant="ghost" className="min-h-9 px-3" pendingText="…">
            Descartar
          </SubmitButton>
        </ActionForm>
      </div>
    </li>
  );
}
