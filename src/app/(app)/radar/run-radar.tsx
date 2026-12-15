"use client";

import { useActionState, useState } from "react";
import { AiRequestFields } from "@/components/ai-assist";
import { ResultNotice } from "@/components/forms";
import type { ActionResult } from "@/server/actions-result";
import { radarManualPrompt, runRadar } from "../actions/radar";

export function RunRadar({ autoAvailable }: { autoAvailable: boolean }) {
  const [round, setRound] = useState(0);
  const [state, action] = useActionState<ActionResult, FormData>(async (prev, formData) => {
    const result = await runRadar(prev, formData);
    if (result.ok) setRound((n) => n + 1);
    return result;
  }, { ok: true });
  return (
    <form action={action} className="space-y-3">
      <AiRequestFields
        key={round}
        idPrefix="radar"
        autoAvailable={autoAvailable}
        loadPrompt={radarManualPrompt}
        submitLabel="Buscar vídeos para hoy"
      />
      <ResultNotice state={state} />
    </form>
  );
}
