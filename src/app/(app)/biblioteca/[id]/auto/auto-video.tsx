"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Clapperboard, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { AiRequestFields } from "@/components/ai-assist";
import { ResultNotice } from "@/components/forms";
import { Button, Card, CardTitle, Hint, Input, Label, Notice, Select, Textarea } from "@/components/ui";
import { createBrowserSupabase } from "@/lib/supabase/client";
import {
  captionsFromScenes,
  DEFAULT_VOICE,
  MAX_AUTO_SECONDS,
  MAX_SCENES,
  VOICES,
  type Scene,
  type VoiceId,
} from "@/lib/media/auto-recipe";
import { SUBTITLE_POSITIONS, SUBTITLE_SIZES, type SubtitleStyle } from "@/lib/media/edit-recipe";
import type { ActionResult } from "@/server/actions-result";
import type { StockClip } from "@/server/adapters/stock/types";
import { registerAssetVersion } from "../../../actions/assets";
import { scenesManualPrompt, searchStock, suggestScenes } from "../../../actions/auto";

type Tone = "info" | "ok" | "warn" | "danger";
type EditableScene = Scene & { key: string; clip: StockClip | null; results: StockClip[] | null; error: string | null };
type Generated = { blob: Blob; url: string; extension: "mp4" | "webm"; mimeType: string; durationS: number } & {
  recipe: import("@/lib/media/auto-recipe").AutoRecipe;
  captions: import("@/lib/media/captions").CaptionSegment[];
  warnings: string[];
};

const POSITION_LABEL: Record<SubtitleStyle["position"], string> = { top: "Arriba", center: "Centro", bottom: "Abajo" };
const SIZE_LABEL: Record<SubtitleStyle["size"], string> = { s: "Pequeño", m: "Mediano", l: "Grande" };
const SPEEDS = [
  { value: "0.9", label: "Pausada" },
  { value: "1", label: "Normal" },
  { value: "1.12", label: "Rápida" },
];

const newKey = () => crypto.randomUUID();
const toEditable = (s: Scene): EditableScene => ({ ...s, key: newKey(), clip: null, results: null, error: null });

/** Voz simulada para pruebas automáticas: un tono suave de duración proporcional al texto. */
function fakeVoice(texts: string[]) {
  const rate = 24_000;
  return texts.map((t) => {
    const durationS = Math.min(8, Math.max(1, t.length * 0.05));
    const samples = new Float32Array(Math.round(durationS * rate));
    for (let i = 0; i < samples.length; i++) samples[i] = 0.1 * Math.sin((2 * Math.PI * 220 * i) / rate);
    return { samples, sampleRate: rate, durationS };
  });
}

async function downloadClip(url: string, signal: AbortSignal): Promise<Blob> {
  const target = new URL(url, window.location.origin);
  if (target.origin !== window.location.origin && target.origin !== "https://cdn.pixabay.com") {
    throw new Error("Origen de vídeo no permitido.");
  }
  // Sin cookies ni referer: a Pixabay solo le llega la petición del archivo.
  const res = await fetch(url, { signal, credentials: "same-origin", referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error(`No se pudo descargar un vídeo de archivo (${res.status}).`);
  return res.blob();
}

export function AutoVideo({
  userId,
  contentItemId,
  hasScript,
  aiAuto,
  stockReady,
  defaultStyle,
  fakeVoice: useFakeVoice,
}: {
  userId: string;
  contentItemId: string;
  hasScript: boolean;
  aiAuto: boolean;
  stockReady: boolean;
  defaultStyle: SubtitleStyle;
  fakeVoice: boolean;
}) {
  const router = useRouter();
  const abortRef = useRef<AbortController | null>(null);
  const [scenes, setScenes] = useState<EditableScene[]>([]);
  const [voice, setVoice] = useState<VoiceId>(DEFAULT_VOICE);
  const [speed, setSpeed] = useState("1");
  const [style, setStyle] = useState<SubtitleStyle>(defaultStyle);
  const [busy, setBusy] = useState<null | "generate" | "save" | "search">(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<{ tone: Tone; text: string } | null>(null);
  const [result, setResult] = useState<Generated | null>(null);
  const [disclosed, setDisclosed] = useState(false);
  const [searching, startSearch] = useTransition();

  // Propuesta de escenas (reparto simple, IA automática o IA manual).
  const proposeScenes = async (prev: ActionResult<Scene[]>, formData: FormData) => {
    const res = await suggestScenes(prev, formData);
    if (res.ok && res.data) {
      setScenes(res.data.map(toEditable));
      setResult(null);
    }
    return res;
  };
  const [sceneState, sceneAction] = useActionState<ActionResult<Scene[]>, FormData>(proposeScenes, { ok: true });
  const [simpleState, simpleAction] = useActionState<ActionResult<Scene[]>, FormData>(proposeScenes, { ok: true });

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const update = (key: string, patch: Partial<EditableScene>) => {
    setScenes((all) => all.map((s) => (s.key === key ? { ...s, ...patch } : s)));
    setResult(null);
  };
  const move = (index: number, delta: number) => {
    setScenes((all) => {
      const next = [...all];
      const [it] = next.splice(index, 1);
      next.splice(index + delta, 0, it);
      return next;
    });
    setResult(null);
  };

  const search = (scene: EditableScene) =>
    startSearch(async () => {
      update(scene.key, { error: null });
      const res = await searchStock(scene.query);
      if (res.ok) update(scene.key, { results: res.data ?? [], clip: scene.clip ?? res.data?.[0] ?? null });
      else update(scene.key, { error: res.error, results: null });
    });

  const searchAll = () =>
    startSearch(async () => {
      for (const s of scenes) {
        if (s.clip || s.query.trim().length < 2) continue;
        const res = await searchStock(s.query);
        setScenes((all) =>
          all.map((x) =>
            x.key === s.key
              ? res.ok
                ? { ...x, results: res.data ?? [], clip: res.data?.[0] ?? null, error: null }
                : { ...x, error: res.error }
              : x,
          ),
        );
      }
      setResult(null);
    });

  const ready = scenes.length > 0 && scenes.every((s) => s.text.trim() && s.clip);
  const disabled = !!busy;

  async function generate() {
    if (!ready) return;
    setBusy("generate");
    setResult(null);
    setDisclosed(false);
    setProgress(0);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      setStatus({ tone: "info", text: "Descargando los vídeos de archivo a este dispositivo…" });
      const files: Blob[] = [];
      for (let i = 0; i < scenes.length; i++) {
        files.push(await downloadClip(scenes[i].clip!.fileUrl, ctrl.signal));
        setProgress(((i + 1) / scenes.length) * 0.2);
      }

      setStatus({ tone: "info", text: "Generando la voz en este dispositivo…" });
      const texts = scenes.map((s) => s.text.trim());
      const { synthesizeScenes, mixVoiceTrack } = await import("@/lib/media/tts");
      const audios = useFakeVoice
        ? fakeVoice(texts)
        : await synthesizeScenes(texts, {
            voice,
            speed: Number(speed),
            signal: ctrl.signal,
            onProgress: (p) => {
              if (p.stage === "download") {
                setStatus({ tone: "info", text: `Descargando la voz (solo la primera vez): ${Math.round(p.fraction * 100)} %` });
                setProgress(0.2 + p.fraction * 0.2);
              } else if (p.stage === "scene") {
                setStatus({ tone: "info", text: `Generando la voz: escena ${p.index + 1} de ${p.total}…` });
                setProgress(0.4 + (p.index / p.total) * 0.1);
              } else {
                setStatus({ tone: "info", text: p.text });
              }
            },
          });
      const durations = audios.map((a) => a.durationS);

      const { buildTimeline } = await import("@/lib/media/auto-recipe");
      const timeline = buildTimeline(durations);
      const total = timeline[timeline.length - 1].end;
      if (total > MAX_AUTO_SECONDS) {
        throw new Error(`El vídeo duraría ${Math.round(total)} s; el máximo es ${MAX_AUTO_SECONDS} s. Acorta el texto.`);
      }
      const voiceTrack = await mixVoiceTrack(audios, timeline.map((t) => t.start), total);
      const captions = captionsFromScenes(scenes, durations);

      setStatus({ tone: "info", text: "Montando el vídeo en este dispositivo…" });
      const { composeAutoVideo } = await import("@/lib/media/auto-compose");
      const out = await composeAutoVideo({
        scenes: scenes.map((s, i) => ({
          text: s.text,
          clip: {
            provider: s.clip!.provider,
            id: s.clip!.id,
            pageUrl: s.clip!.pageUrl,
            author: s.clip!.author,
            width: s.clip!.width,
            height: s.clip!.height,
            durationS: s.clip!.durationS,
          },
          file: files[i],
          voiceDurationS: durations[i],
        })),
        voice: voiceTrack,
        voiceId: voice,
        captions,
        style,
        signal: ctrl.signal,
        onProgress: (f) => setProgress(0.5 + f * 0.5),
      });
      if (out.blob.size > 50 * 1024 * 1024) {
        throw new Error("El vídeo supera 50 MB (límite del plan gratuito). Usa menos escenas o textos más cortos.");
      }
      setResult({
        ...out,
        url: URL.createObjectURL(out.blob),
        durationS: total,
        captions,
      });
      setStatus({ tone: "ok", text: "Vídeo listo. Revísalo abajo antes de guardarlo." });
    } catch (e) {
      if ((e as Error).name === "AbortError" || ctrl.signal.aborted) {
        setStatus({ tone: "info", text: "Generación cancelada." });
      } else {
        setStatus({ tone: "danger", text: `No se pudo generar: ${e instanceof Error ? e.message : String(e)}` });
      }
    } finally {
      setBusy(null);
      setProgress(null);
      abortRef.current = null;
    }
  }

  async function save() {
    if (!result || !disclosed) return;
    setBusy("save");
    try {
      setStatus({ tone: "info", text: "Subiendo el vídeo…" });
      const path = `${userId}/${contentItemId}/${crypto.randomUUID()}.${result.extension}`;
      const supabase = createBrowserSupabase();
      const { error } = await supabase.storage
        .from("media")
        .upload(path, result.blob, { contentType: result.mimeType, upsert: false });
      if (error) throw new Error(error.message);

      setStatus({ tone: "info", text: "El servidor está midiendo el vídeo y pasando el control de calidad…" });
      const saved = await registerAssetVersion({
        contentItemId,
        storagePath: path,
        parentVersionId: null,
        editRecipe: result.recipe,
        caption: { language: voice.startsWith("es") ? "es" : "en", source: "tts", edited: false, segments: result.captions },
      });
      if (!saved.ok) throw new Error(saved.error);
      router.push(`/biblioteca/${contentItemId}?aviso=${saved.data?.passed ? "auto" : "editado_qc"}`);
    } catch (e) {
      setStatus({ tone: "danger", text: `No se pudo guardar: ${e instanceof Error ? e.message : String(e)}` });
      setBusy(null);
    }
  }

  const statusBox = status ? (
    <div role="status">
      <Notice tone={status.tone}>{status.text}</Notice>
    </div>
  ) : null;

  return (
    <div className="space-y-5">
      {!stockReady ? (
        <Notice tone="warn">
          Los vídeos de archivo están pendientes de configurar: falta la clave gratuita de Pixabay (PIXABAY_API_KEY).
          Mira cómo obtenerla en Configuración → Integraciones.
        </Notice>
      ) : null}

      <Card className="space-y-4">
        <CardTitle>1. Escenas</CardTitle>
        {!hasScript ? (
          <Notice tone="warn">Esta pieza no tiene guion. Escríbelo (o pídeselo a la IA) en la pieza y vuelve aquí.</Notice>
        ) : (
          <>
            <form action={simpleAction}>
              <input type="hidden" name="item_id" value={contentItemId} />
              <input type="hidden" name="mode" value="simple" />
              <Button type="submit" variant="secondary" disabled={disabled}>
                <Clapperboard className="size-4" aria-hidden /> Repartir el guion en escenas
              </Button>
              <div className="mt-2">
                <ResultNotice state={simpleState} />
              </div>
            </form>
            <details className="rounded-xl border border-border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                <Sparkles className="mr-1 inline size-4" aria-hidden />
                Que la IA proponga escenas y qué vídeo buscar
              </summary>
              <form action={sceneAction} className="mt-3 space-y-3">
                <input type="hidden" name="item_id" value={contentItemId} />
                <AiRequestFields
                  idPrefix="ai-scenes"
                  autoAvailable={aiAuto}
                  loadPrompt={() => scenesManualPrompt(contentItemId)}
                  submitLabel="Proponer escenas"
                />
                <ResultNotice state={sceneState} />
              </form>
            </details>
          </>
        )}

        {scenes.length ? (
          <ol className="space-y-4" data-testid="auto-scenes">
            {scenes.map((s, i) => (
              <li key={s.key} className="space-y-3 rounded-xl border border-border p-3" data-testid="auto-scene">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">Escena {i + 1}</span>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" className="min-h-9 px-2" aria-label="Subir escena" disabled={disabled || i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="size-4" aria-hidden />
                    </Button>
                    <Button type="button" variant="ghost" className="min-h-9 px-2" aria-label="Bajar escena" disabled={disabled || i === scenes.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-9 px-2"
                      aria-label="Quitar escena"
                      disabled={disabled}
                      onClick={() => {
                        setScenes((all) => all.filter((x) => x.key !== s.key));
                        setResult(null);
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor={`text-${s.key}`}>Lo que dice la voz</Label>
                  <Textarea
                    id={`text-${s.key}`}
                    rows={3}
                    maxLength={400}
                    value={s.text}
                    disabled={disabled}
                    onChange={(e) => update(s.key, { text: e.target.value })}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor={`query-${s.key}`}>Vídeo a buscar (mejor en inglés)</Label>
                    <Input
                      id={`query-${s.key}`}
                      value={s.query}
                      maxLength={80}
                      placeholder="p. ej. forest night"
                      disabled={disabled}
                      onChange={(e) => update(s.key, { query: e.target.value })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={disabled || searching || s.query.trim().length < 2 || !stockReady}
                    onClick={() => search(s)}
                  >
                    <Search className="size-4" aria-hidden /> Buscar
                  </Button>
                </div>
                {s.error ? <Notice tone="warn">{s.error}</Notice> : null}
                {s.results?.length ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="stock-results">
                    {s.results.map((c) => {
                      const selected = s.clip?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => update(s.key, { clip: c })}
                          aria-pressed={selected}
                          aria-label={`Vídeo de ${c.author}, ${Math.round(c.durationS)} s`}
                          className={`relative aspect-[9/16] overflow-hidden rounded-lg border-2 bg-surface-2 text-xs ${
                            selected ? "border-accent" : "border-transparent"
                          }`}
                        >
                          {c.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- miniatura externa de Pixabay
                            <img src={c.thumbnailUrl} alt="" className="size-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="grid size-full place-items-center p-1 text-muted">{c.width > c.height ? "Horizontal" : "Vertical"}</span>
                          )}
                          <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-white">{Math.round(c.durationS)} s</span>
                          {selected ? (
                            <span className="absolute top-1 left-1 rounded-full bg-accent p-0.5 text-white">
                              <Check className="size-3" aria-hidden />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {s.clip ? (
                  <p className="text-xs text-subtle">
                    Elegido: vídeo de {s.clip.author}
                    {s.clip.provider === "pixabay" ? (
                      <>
                        {" "}
                        en{" "}
                        <a href={s.clip.pageUrl} target="_blank" rel="noreferrer" className="underline">
                          Pixabay
                        </a>
                      </>
                    ) : null}
                    .
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        ) : null}

        {scenes.length ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={disabled || scenes.length >= MAX_SCENES}
              onClick={() => setScenes((all) => [...all, toEditable({ text: "", query: "" })])}
            >
              <Plus className="size-4" aria-hidden /> Añadir escena
            </Button>
            <Button type="button" variant="secondary" disabled={disabled || searching || !stockReady} onClick={searchAll}>
              <Search className="size-4" aria-hidden /> {searching ? "Buscando…" : "Buscar vídeo para las que falten"}
            </Button>
          </div>
        ) : null}
        <Hint>
          Vídeos de{" "}
          <a href="https://pixabay.com/" target="_blank" rel="noreferrer" className="underline">
            Pixabay
          </a>
          : gratis y con licencia libre, también para redes sociales. Se descargan a tu dispositivo para el montaje.
        </Hint>
      </Card>

      <Card className="space-y-4">
        <CardTitle>2. Voz y subtítulos</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="voice">Voz</Label>
            <Select id="voice" value={voice} disabled={disabled} onChange={(e) => (setVoice(e.target.value as VoiceId), setResult(null))}>
              {Object.entries(VOICES).map(([id, v]) => (
                <option key={id} value={id}>
                  {v.label} · {v.license}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="speed">Velocidad</Label>
            <Select id="speed" value={speed} disabled={disabled} onChange={(e) => (setSpeed(e.target.value), setResult(null))}>
              {SPEEDS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="sub-pos">Subtítulos: posición</Label>
            <Select
              id="sub-pos"
              value={style.position}
              disabled={disabled}
              onChange={(e) => (setStyle({ ...style, position: e.target.value as SubtitleStyle["position"] }), setResult(null))}
            >
              {SUBTITLE_POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {POSITION_LABEL[p]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="sub-size">Subtítulos: tamaño</Label>
            <Select
              id="sub-size"
              value={style.size}
              disabled={disabled}
              onChange={(e) => (setStyle({ ...style, size: e.target.value as SubtitleStyle["size"] }), setResult(null))}
            >
              {SUBTITLE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {SIZE_LABEL[s]}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <Hint>
          La voz se genera en tu móvil con Piper (código abierto). La primera vez descarga la voz elegida (unos{" "}
          {VOICES[voice].sizeMb} MB); después queda guardada. Suena algo robótica: es lo mejor disponible gratis.
        </Hint>
      </Card>

      <Card className="space-y-4">
        <CardTitle>3. Generar y revisar</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={!ready || disabled} onClick={() => void generate()} data-testid="auto-generate">
            <Clapperboard className="size-4" aria-hidden /> {busy === "generate" ? "Generando…" : "Generar vídeo"}
          </Button>
          {busy === "generate" ? (
            <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}>
              <X className="size-4" aria-hidden /> Cancelar
            </Button>
          ) : null}
        </div>
        {!ready && scenes.length ? <Hint>Cada escena necesita texto y un vídeo elegido.</Hint> : null}
        {progress !== null ? (
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-label="Progreso">
            <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        ) : null}
        {statusBox}

        {result ? (
          <div className="space-y-3" data-testid="auto-result">
            <video src={result.url} controls playsInline className="mx-auto aspect-[9/16] w-full max-w-[20rem] rounded-xl bg-black" />
            <p className="text-center text-sm text-muted">
              {Math.round(result.durationS)} s · {result.extension.toUpperCase()} · {(result.blob.size / 1024 / 1024).toFixed(1)} MB
            </p>
            {result.warnings.map((w) => (
              <Notice key={w} tone="warn">
                {w}
              </Notice>
            ))}
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={disclosed}
                onChange={(e) => setDisclosed(e.target.checked)}
                data-testid="auto-disclosure"
              />
              <span>
                Entiendo que este vídeo usa una <strong>voz sintética</strong>. Al publicarlo marcaré la casilla de
                «contenido alterado o sintético» que piden YouTube, TikTok e Instagram.
              </span>
            </label>
            <Button type="button" disabled={!disclosed || disabled} onClick={() => void save()} data-testid="auto-save">
              {busy === "save" ? "Guardando…" : "Guardar como nueva versión"}
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
