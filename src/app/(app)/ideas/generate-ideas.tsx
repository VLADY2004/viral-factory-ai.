"use client";

import { useActionState, useState } from "react";
import { AiRequestFields } from "@/components/ai-assist";
import { ResultNotice } from "@/components/forms";
import { Hint, Input, Label } from "@/components/ui";
import type { ActionResult } from "@/server/actions-result";
import { generateIdeas, ideasManualPrompt } from "../actions/ai";

export function GenerateIdeas({
  autoAvailable,
  trend,
}: {
  autoAvailable: boolean;
  trend: { id: string; title: string } | null;
}) {
  // Tras guardar ideas se reinicia el bloque de IA (vacía la respuesta pegada) para no duplicarlas al reenviar.
  const [round, setRound] = useState(0);
  const [state, action] = useActionState<ActionResult, FormData>(async (prev, formData) => {
    const result = await generateIdeas(prev, formData);
    if (result.ok) setRound((n) => n + 1);
    return result;
  }, { ok: true });
  // Controlado: React vacía los formularios tras cada envío y no queremos perder el tema si algo falla.
  const [topic, setTopic] = useState(trend ? trend.title.slice(0, 300) : "");
  return (
    <form action={action} className="space-y-3">
      {trend ? <input type="hidden" name="trend_id" value={trend.id} /> : null}
      <div>
        <Label htmlFor="topic">Tema o nicho</Label>
        <Input
          id="topic"
          name="topic"
          required
          minLength={2}
          maxLength={300}
          placeholder="Ej.: recetas rápidas, trucos de Android, finanzas para estudiantes"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Hint>
          {trend
            ? "Partimos de la tendencia elegida, sin copiarla. Cambia el tema si quieres otro enfoque."
            : "Se usan como inspiración las tendencias más vistas que tengas guardadas."}
        </Hint>
      </div>
      <AiRequestFields
        key={round}
        idPrefix="ideas"
        autoAvailable={autoAvailable}
        loadPrompt={() => ideasManualPrompt(topic, trend?.id)}
        submitLabel="Generar ideas"
      />
      <ResultNotice state={state} />
    </form>
  );
}
