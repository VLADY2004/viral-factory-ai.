"use client";

import { useState } from "react";
import { Check, ClipboardCopy, Download, Share2 } from "lucide-react";
import { Button, buttonClass } from "@/components/ui";

export function CopyField({ label, value, hint, testId }: { label: string; value: string; hint?: string; testId?: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setError(false);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(true);
    }
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{label}</p>
        <Button type="button" variant="secondary" className="min-h-9 px-3" onClick={copy}>
          {copied ? <Check className="size-4" aria-hidden /> : <ClipboardCopy className="size-4" aria-hidden />}
          {copied ? "Copiado" : "Copiar"}
        </Button>
      </div>
      <p
        className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-sm select-all"
        data-testid={testId}
      >
        {value}
      </p>
      {hint ? <p className="text-xs text-subtle">{hint}</p> : null}
      {error ? <p className="text-xs text-danger">No se pudo copiar: mantén pulsado el texto y elige «Copiar».</p> : null}
    </div>
  );
}

/**
 * Comparte el archivo APROBADO con la app que elijas (TikTok, YouTube, Instagram…) usando el menú
 * «Compartir» de Android. Antes copia la descripción al portapapeles, porque muchas apps ignoran el texto.
 */
export function ShareVideo({
  url,
  filename,
  mime,
  text,
}: {
  url: string;
  filename: string;
  mime: string;
  text: string;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    setBusy(true);
    setStatus("Preparando el vídeo…");
    try {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        /* sin portapapeles: el texto sigue disponible abajo */
      }
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const file = new File([await res.blob()], filename, { type: mime });
      if (!navigator.canShare?.({ files: [file] })) {
        setStatus("Este navegador no puede compartir archivos: usa «Descargar vídeo».");
        return;
      }
      await navigator.share({ files: [file], text });
      setStatus("Descripción copiada: pégala en la app al publicar.");
    } catch (e) {
      setStatus(
        e instanceof DOMException && e.name === "AbortError"
          ? null
          : "No se pudo compartir. Usa «Descargar vídeo» y súbelo desde la app.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={share} disabled={busy}>
          <Share2 className="size-4" aria-hidden /> Compartir a…
        </Button>
        <a href={url} download={filename} className={buttonClass("secondary")}>
          <Download className="size-4" aria-hidden /> Descargar vídeo
        </a>
      </div>
      {status ? (
        <p className="text-xs text-muted" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
