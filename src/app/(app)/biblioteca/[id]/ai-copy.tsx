"use client";

import { useActionState } from "react";
import { AiRequestFields, fillField } from "@/components/ai-assist";
import { ResultNotice } from "@/components/forms";
import { Button, Label, Select } from "@/components/ui";
import type { ActionResult } from "@/server/actions-result";
import type { AiOutput } from "@/server/ai/schemas";
import { copyManualPrompt, suggestCopy } from "../../actions/ai";

type Result = ActionResult<AiOutput<"copy">>;

/**
 * Propone título, descripción y hashtags para un destino. Solo rellena los campos: hay que guardar,
 * y si el destino estaba aprobado, cualquier cambio invalida la aprobación (regla de la base de datos).
 */
export function AiCopy({ itemId, prefix, autoAvailable }: { itemId: string; prefix: string; autoAvailable: boolean }) {
  const [state, action] = useActionState<Result, FormData>(suggestCopy, { ok: true });
  const proposal = state.ok ? state.data : undefined;
  const platformId = `${prefix}-ai-platform`;

  const use = () => {
    if (!proposal) return;
    fillField(`${prefix}-title`, proposal.title);
    // Los hashtags van en «Etiquetas»: el kit los añade al final de la descripción en cada red.
    fillField(`${prefix}-caption`, proposal.description);
    fillField(`${prefix}-tags`, proposal.hashtags.map((h) => h.replace(/^#/, "")).join(", "));
    if (proposal.pinned_comment) fillField(`${prefix}-comment`, proposal.pinned_comment);
    document.getElementById(`${prefix}-title`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">Sugerir título y descripción con IA</summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="item_id" value={itemId} />
        <div className="max-w-56">
          <Label htmlFor={platformId}>Red social</Label>
          <Select id={platformId} name="platform" defaultValue="youtube">
            <option value="youtube">YouTube Shorts</option>
            <option value="instagram">Instagram Reels</option>
            <option value="tiktok">TikTok</option>
          </Select>
        </div>
        <AiRequestFields
          idPrefix={`${prefix}-ai`}
          autoAvailable={autoAvailable}
          loadPrompt={() =>
            copyManualPrompt(itemId, (document.getElementById(platformId) as HTMLSelectElement)?.value ?? "youtube")
          }
          submitLabel="Sugerir texto"
        />
        <ResultNotice state={state} />
      </form>
      {proposal ? (
        <div className="mt-3 space-y-2 rounded-xl bg-surface-2 p-3 text-sm" data-testid="ai-copy-proposal">
          <p className="font-medium">{proposal.title}</p>
          <p className="whitespace-pre-wrap text-muted">{proposal.description}</p>
          <p className="text-accent">{proposal.hashtags.join(" ")}</p>
          {proposal.pinned_comment ? <p className="text-muted">💬 {proposal.pinned_comment}</p> : null}
          <Button type="button" onClick={use}>
            Usar en el formulario
          </Button>
          <p className="text-xs text-subtle">Revisa el texto y guarda el destino. Nada se publica sin tu aprobación.</p>
        </div>
      ) : null}
    </details>
  );
}
