"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Film } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { buttonClass, Card, CardTitle, EmptyState, Input, Label, Notice } from "@/components/ui";
import { clearSharedClip, readSharedClip } from "@/lib/media/local-files";
import { CONTENT_STATUS_LABEL, type ContentStatus } from "@/server/domain/workflow";
import { createContentItem } from "../actions/content";

type Item = { id: string; title: string; status: string };
type Shared = { name: string; size: number; url: string };

export function ShareInbox({ items, error }: { items: Item[]; error: string | null }) {
  const [shared, setShared] = useState<Shared | null | undefined>(undefined);

  useEffect(() => {
    let url: string | null = null;
    readSharedClip()
      .then((clip) => {
        if (!clip) return setShared(null);
        url = URL.createObjectURL(clip.file);
        setShared({ name: clip.name, size: clip.file.size, url });
      })
      .catch(() => setShared(null));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  if (shared === undefined) return null;

  if (!shared) {
    return (
      <div className="space-y-4">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <EmptyState title="No hay ningún clip compartido">
          Desde la galería de Android toca «Compartir» y elige Viral Factory (con la app instalada). También puedes abrir
          el editor desde cualquier pieza de la Biblioteca.
        </EmptyState>
        <Link href="/biblioteca" className={buttonClass("secondary")}>
          Ir a la Biblioteca
        </Link>
      </div>
    );
  }

  const defaultTitle = shared.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 120) || "Clip compartido";

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
      <div className="space-y-2">
        <video src={shared.url} controls playsInline muted className="mx-auto max-h-96 rounded-xl bg-black" data-testid="shared-preview" />
        <p className="flex items-center gap-1 truncate text-xs text-subtle">
          <Film className="size-3" aria-hidden /> {shared.name} · {(shared.size / (1024 * 1024)).toFixed(1)} MB
        </p>
        <button
          type="button"
          className="text-xs text-muted underline"
          onClick={() => void clearSharedClip().then(() => setShared(null))}
        >
          Descartar este clip
        </button>
      </div>

      <div className="space-y-5">
        <Card className="space-y-3">
          <CardTitle>Crear una pieza nueva</CardTitle>
          <ActionForm action={createContentItem} className="space-y-3">
            <input type="hidden" name="origen" value="compartido" />
            <div className="space-y-1">
              <Label htmlFor="title">Título</Label>
              <Input id="title" name="title" required maxLength={200} defaultValue={defaultTitle} />
            </div>
            <SubmitButton pendingText="Creando…">Crear y abrir el editor</SubmitButton>
          </ActionForm>
        </Card>

        <Card className="space-y-3">
          <CardTitle>O añadirlo a una pieza existente</CardTitle>
          {items.length ? (
            <ul className="divide-y divide-border">
              {items.map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/biblioteca/${i.id}/editor?compartido=1`}
                    className="flex items-center justify-between gap-3 py-3 hover:text-accent"
                  >
                    <span className="min-w-0 truncate">{i.title}</span>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
                      {CONTENT_STATUS_LABEL[i.status as ContentStatus]}
                      <ChevronRight className="size-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No tienes piezas en curso.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
