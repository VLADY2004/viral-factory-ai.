"use client";

import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Check, ClipboardCopy, Sparkles } from "lucide-react";
import { Button, Hint, Label, Notice, Textarea } from "@/components/ui";
import type { ActionResult } from "@/server/actions-result";

/**
 * Campos comunes para pedir algo a la IA dentro de un <form>:
 * - "auto": la app llama a Gemini (si está configurado y elegido en Configuración).
 * - "manual": la app te da el texto para pegarlo en cualquier chat de IA (gratis) y tú pegas la respuesta.
 * En los dos casos la respuesta se valida en el servidor y solo se usa como borrador.
 */
export function AiRequestFields({
  autoAvailable,
  loadPrompt,
  submitLabel,
  idPrefix,
}: {
  autoAvailable: boolean;
  loadPrompt: () => Promise<ActionResult<string>>;
  submitLabel: string;
  idPrefix: string;
}) {
  const [mode, setMode] = useState<"auto" | "manual">(autoAvailable ? "auto" : "manual");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState("");
  const [loading, startLoading] = useTransition();
  const { pending } = useFormStatus();

  const getPrompt = () =>
    startLoading(async () => {
      setPromptError(null);
      const res = await loadPrompt();
      if (res.ok) setPrompt(res.data ?? "");
      else setPromptError(res.error);
    });

  const copy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setPromptError("No se pudo copiar: mantén pulsado el texto y elige «Copiar».");
    }
  };

  return (
    <div className="space-y-3">
      <input type="hidden" name="mode" value={mode} />
      <div role="radiogroup" aria-label="Cómo generar" className="grid grid-cols-2 gap-2">
        {(["auto", "manual"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            disabled={m === "auto" && !autoAvailable}
            onClick={() => setMode(m)}
            className={`min-h-11 rounded-xl border px-3 text-sm disabled:opacity-40 ${
              mode === m ? "border-accent bg-accent/10 text-fg" : "border-border text-muted"
            }`}
          >
            {m === "auto" ? "Con Gemini" : "Manual (copiar y pegar)"}
          </button>
        ))}
      </div>
      {!autoAvailable ? (
        <Hint>
          Gemini no está activo (falta la clave o en Configuración está elegido el modo manual). El modo manual
          funciona con cualquier chat de IA gratuito.
        </Hint>
      ) : null}

      {mode === "manual" ? (
        <div className="space-y-3 rounded-xl border border-border p-3">
          <p className="text-sm text-muted">
            1. Copia este texto en tu chat de IA favorito. 2. Pega aquí su respuesta completa.
          </p>
          {prompt === null ? (
            <Button type="button" variant="secondary" onClick={getPrompt} disabled={loading}>
              {loading ? "Preparando…" : "Obtener texto para copiar"}
            </Button>
          ) : (
            <div className="space-y-2">
              <Textarea readOnly rows={5} value={prompt} aria-label="Texto para copiar" className="font-mono text-xs" />
              <Button type="button" variant="secondary" onClick={copy}>
                {copied ? <Check className="size-4" aria-hidden /> : <ClipboardCopy className="size-4" aria-hidden />}
                {copied ? "Copiado" : "Copiar texto"}
              </Button>
            </div>
          )}
          {promptError ? <Notice tone="danger">{promptError}</Notice> : null}
          <div>
            <Label htmlFor={`${idPrefix}-pasted`}>Respuesta de la IA</Label>
            <Textarea
              id={`${idPrefix}-pasted`}
              name="pasted"
              rows={5}
              placeholder='{"…": "…"}'
              required
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
            />
          </div>
        </div>
      ) : null}

      <Button type="submit" disabled={pending}>
        <Sparkles className="size-4" aria-hidden />
        {pending ? "Generando…" : submitLabel}
      </Button>
    </div>
  );
}

/** Rellena un campo de un formulario sin guardarlo (el usuario revisa y pulsa Guardar). */
export function fillField(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el) return;
  // Asignación nativa para que React y el formulario vean el cambio.
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}
