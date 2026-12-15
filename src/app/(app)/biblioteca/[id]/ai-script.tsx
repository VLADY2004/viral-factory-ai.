"use client";

import { useActionState } from "react";
import { AiRequestFields, fillField } from "@/components/ai-assist";
import { ResultNotice } from "@/components/forms";
import { Button, Input, Label } from "@/components/ui";
import type { ActionResult } from "@/server/actions-result";
import type { AiOutput } from "@/server/ai/schemas";
import { scriptManualPrompt, suggestScript } from "../../actions/ai";

type Result = ActionResult<AiOutput<"script">>;

/** Propone guion y 5 hooks. Al pulsar «Usar» rellena el formulario de abajo; no guarda nada por sí solo. */
export function AiScript({ itemId, autoAvailable }: { itemId: string; autoAvailable: boolean }) {
  const [state, action] = useActionState<Result, FormData>(suggestScript, { ok: true });
  const proposal = state.ok ? state.data : undefined;

  const use = () => {
    if (!proposal) return;
    fillField("script", proposal.script);
    fillField("hooks", proposal.hooks.join("\n"));
    document.getElementById("script")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">Proponer guion y hooks con IA</summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="item_id" value={itemId} />
        <div className="max-w-40">
          <Label htmlFor="ai-seconds">Duración (segundos)</Label>
          <Input id="ai-seconds" name="seconds" type="number" min={10} max={180} defaultValue={45} />
        </div>
        <AiRequestFields
          idPrefix="ai-script"
          autoAvailable={autoAvailable}
          loadPrompt={() => scriptManualPrompt(itemId, Number((document.getElementById("ai-seconds") as HTMLInputElement)?.value) || 45)}
          submitLabel="Proponer guion"
        />
        <ResultNotice state={state} />
      </form>
      {proposal ? (
        <div className="mt-3 space-y-2 rounded-xl bg-surface-2 p-3 text-sm" data-testid="ai-script-proposal">
          <p className="whitespace-pre-wrap">{proposal.script}</p>
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            {proposal.hooks.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
          <Button type="button" onClick={use}>
            Usar en el formulario
          </Button>
          <p className="text-xs text-subtle">Se copia al guion y a los hooks; revisa y pulsa «Guardar».</p>
        </div>
      ) : null}
    </details>
  );
}
