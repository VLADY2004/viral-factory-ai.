"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Captions, Download, Film, Pause, Play, Plus, Scissors, Trash2, Upload, X } from "lucide-react";
import { Button, buttonClass, Card, CardTitle, Hint, Input, Label, Notice, Select } from "@/components/ui";
import { createBrowserSupabase } from "@/lib/supabase/client";
import {
  activeSegment,
  normalizeSegments,
  shiftSegmentsToTrim,
  toSrt,
  type CaptionSegment,
} from "@/lib/media/captions";
import {
  clampTrim,
  computeVerticalCrop,
  SUBTITLE_POSITIONS,
  SUBTITLE_SIZES,
  type SubtitleStyle,
} from "@/lib/media/edit-recipe";
import { clearSharedClip, readSharedClip } from "@/lib/media/local-files";
import { drawSubtitle } from "@/lib/media/subtitle-render";
import { WHISPER_LANGUAGES, WHISPER_MODELS, type CaptionLanguage, type WhisperModelKey } from "@/lib/media/transcribe";
import type { SourceInfo } from "@/lib/media/export-video";
import { registerAssetVersion } from "../../../actions/assets";

type Tone = "info" | "ok" | "warn" | "danger";
type Clip = { file: Blob; name: string; url: string };

const POSITION_LABEL: Record<SubtitleStyle["position"], string> = { top: "Arriba", center: "Centro", bottom: "Abajo" };
const SIZE_LABEL: Record<SubtitleStyle["size"], string> = { s: "Pequeño", m: "Mediano", l: "Grande" };
const PREVIEW_W = 720;
const PREVIEW_H = 1280;

const loadExport = () => import("@/lib/media/export-video");
const loadTranscribe = () => import("@/lib/media/transcribe");

function fmt(t: number) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function Editor({
  userId,
  contentItemId,
  maxSeconds,
  defaultStyle,
  fromShare,
}: {
  userId: string;
  contentItemId: string;
  maxSeconds: number;
  defaultStyle: SubtitleStyle;
  fromShare: boolean;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [clip, setClip] = useState<Clip | null>(null);
  const [info, setInfo] = useState<SourceInfo | null>(null);
  const [trim, setTrim] = useState({ start: 0, end: 0 });
  const [pan, setPan] = useState(0.5);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [segments, setSegments] = useState<CaptionSegment[]>([]);
  const [captionSource, setCaptionSource] = useState<"whisper" | "manual" | null>(null);
  const [edited, setEdited] = useState(false);
  const [burn, setBurn] = useState(true);
  const [style, setStyle] = useState<SubtitleStyle>(defaultStyle);
  const [model, setModel] = useState<WhisperModelKey>("base");
  const [language, setLanguage] = useState<CaptionLanguage>("es");
  const [busy, setBusy] = useState<null | "load" | "transcribe" | "export">(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<{ tone: Tone; text: string } | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);

  const crop = useMemo(() => (info ? computeVerticalCrop(info.width, info.height, pan) : null), [info, pan]);
  const canPan = !!info && !!crop && (crop.width < info.width || crop.height < info.height);
  const panAxis = info && crop && crop.width < info.width ? "x" : "y";

  // ---------------------------------------------------------------------------
  // Carga del clip
  // ---------------------------------------------------------------------------
  const openClip = useCallback(
    async (picked: { file: Blob; name: string }) => {
      if (!picked.file.type.startsWith("video/")) {
        setStatus({ tone: "danger", text: "Ese archivo no es un vídeo." });
        return;
      }
      setBusy("load");
      setStatus({ tone: "info", text: "Leyendo el clip…" });
      try {
        const { readSourceInfo, chooseEncoder } = await loadExport();
        const src = await readSourceInfo(picked.file);
        setSupported((await chooseEncoder(720, 1280)) !== null);
        setClip({ ...picked, url: URL.createObjectURL(picked.file) });
        setInfo(src);
        setTrim(clampTrim(0, src.durationS, src.durationS, maxSeconds));
        setPan(0.5);
        setSegments([]);
        setCaptionSource(null);
        setEdited(false);
        setStatus(
          src.durationS > maxSeconds
            ? { tone: "warn", text: `El clip dura ${fmt(src.durationS)}. Se ha limitado el recorte a ${maxSeconds} s.` }
            : null,
        );
      } catch (e) {
        setStatus({ tone: "danger", text: `No se pudo abrir el clip: ${e instanceof Error ? e.message : String(e)}` });
      } finally {
        setBusy(null);
      }
    },
    [maxSeconds],
  );

  useEffect(() => {
    if (!fromShare) return;
    let cancelled = false;
    readSharedClip()
      .then((shared) => {
        if (cancelled) return;
        if (shared) void openClip({ file: shared.file, name: shared.name });
        else setStatus({ tone: "warn", text: "No se encontró el clip compartido. Elígelo de nuevo." });
      })
      .catch(() => setStatus({ tone: "warn", text: "No se pudo leer el clip compartido." }));
    return () => {
      cancelled = true;
    };
  }, [fromShare, openClip]);

  // Libera la URL local del clip anterior al cambiar de clip o salir del editor.
  useEffect(() => {
    if (!clip) return;
    return () => URL.revokeObjectURL(clip.url);
  }, [clip]);

  // ---------------------------------------------------------------------------
  // Vista previa: bucle dentro del recorte y subtítulos dibujados con el mismo código que la exportación
  // ---------------------------------------------------------------------------
  const drawOverlay = useCallback(
    (t: number) => {
      const ctx = overlayRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H);
      if (!burn) return;
      const seg = activeSegment(segments, t);
      if (seg) drawSubtitle(ctx, PREVIEW_W, PREVIEW_H, seg.text, style);
    },
    [segments, style, burn],
  );

  useEffect(() => {
    drawOverlay(time);
  }, [drawOverlay, time]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !playing) return;
    let raf = 0;
    const tick = () => {
      if (v.currentTime >= trim.end || v.currentTime < trim.start - 0.25) v.currentTime = trim.start;
      setTime(v.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, trim]);

  function seek(t: number) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    setTime(t);
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < trim.start || v.currentTime >= trim.end) v.currentTime = trim.start;
      void v.play();
    } else v.pause();
  }

  function updateTrim(start: number, end: number) {
    if (!info) return;
    const t = clampTrim(start, end, info.durationS, maxSeconds);
    setTrim(t);
    if (time < t.start || time > t.end) seek(t.start);
  }

  // Arrastrar sobre la vista previa mueve el encuadre.
  const drag = useRef<{ x: number; y: number; pan: number } | null>(null);
  function onPointerDown(e: React.PointerEvent) {
    if (!canPan) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, pan };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current || !info || !crop) return;
    const box = e.currentTarget.getBoundingClientRect();
    const delta =
      panAxis === "x"
        ? -((e.clientX - drag.current.x) / box.width) * (crop.width / (info.width - crop.width))
        : -((e.clientY - drag.current.y) / box.height) * (crop.height / (info.height - crop.height));
    setPan(Math.min(1, Math.max(0, drag.current.pan + delta)));
  }

  // ---------------------------------------------------------------------------
  // Subtítulos
  // ---------------------------------------------------------------------------
  async function generateCaptions() {
    if (!clip) return;
    if (!info?.hasAudio) {
      setStatus({ tone: "warn", text: "Este clip no tiene audio que transcribir." });
      return;
    }
    if (segments.length && !confirm("Se sustituirán los subtítulos actuales. ¿Continuar?")) return;
    setBusy("transcribe");
    setProgress(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const { transcribe } = await loadTranscribe();
      const result = await transcribe(clip.file, trim, {
        model,
        language,
        signal: ctrl.signal,
        onProgress: (p) => {
          if (p.stage === "download") {
            setProgress(p.fraction);
            setStatus({ tone: "info", text: "Descargando el modelo de voz (solo la primera vez)…" });
          } else {
            setProgress(null);
            setStatus({ tone: "info", text: p.text });
          }
        },
      });
      setSegments(normalizeSegments(result));
      setCaptionSource("whisper");
      setEdited(false);
      setStatus(
        result.length
          ? { tone: "ok", text: `${result.length} subtítulos generados. Revísalos antes de exportar.` }
          : { tone: "warn", text: "No se detectó voz en el tramo elegido." },
      );
    } catch (e) {
      if ((e as Error).name === "AbortError") setStatus({ tone: "info", text: "Transcripción cancelada." });
      else
        setStatus({
          tone: "danger",
          text: `No se pudieron generar los subtítulos: ${e instanceof Error ? e.message : String(e)}. Puedes escribirlos a mano.`,
        });
    } finally {
      setBusy(null);
      setProgress(null);
      abortRef.current = null;
    }
  }

  function changeSegments(next: CaptionSegment[]) {
    setSegments(next);
    if (!captionSource) setCaptionSource("manual");
    setEdited(true);
  }

  function addSegment() {
    const start = Math.min(Math.max(time, trim.start), Math.max(trim.start, trim.end - 0.5));
    const end = Math.min(start + 2, trim.end);
    changeSegments(normalizeSegments([...segments, { start, end, text: "Nuevo subtítulo" }]));
  }

  function downloadSrt() {
    const srt = toSrt(shiftSegmentsToTrim(normalizeSegments(segments), trim.start, trim.end));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([srt], { type: "application/x-subrip" }));
    a.download = "subtitulos.srt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------------------------------------------------------------------------
  // Exportar, subir y registrar
  // ---------------------------------------------------------------------------
  async function exportAndSave() {
    if (!clip || !info || !crop) return;
    const clean = normalizeSegments(segments).filter((s) => s.start < trim.end && s.end > trim.start);
    const useCaptions = burn && clean.length > 0;
    setBusy("export");
    setProgress(0);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    videoRef.current?.pause();
    try {
      setStatus({ tone: "info", text: "Exportando el vídeo en este dispositivo…" });
      const { exportEditedVideo } = await loadExport();
      const result = await exportEditedVideo({
        file: clip.file,
        fileName: clip.name,
        source: info,
        trim,
        crop,
        pan,
        segments: useCaptions ? clean : null,
        style: useCaptions ? style : null,
        onProgress: (f) => setProgress(f),
        signal: ctrl.signal,
      });
      if (result.blob.size > 50 * 1024 * 1024) {
        throw new Error("El vídeo exportado supera 50 MB (límite del plan gratuito). Acorta el recorte.");
      }

      setProgress(null);
      setStatus({ tone: "info", text: "Subiendo el vídeo final…" });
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
        caption: useCaptions
          ? {
              language,
              source: captionSource ?? "manual",
              edited,
              segments: shiftSegmentsToTrim(clean, trim.start, trim.end),
            }
          : null,
      });
      if (!saved.ok) throw new Error(saved.error);

      if (fromShare) await clearSharedClip().catch(() => undefined);
      router.push(`/biblioteca/${contentItemId}?aviso=${saved.data?.passed ? "editado" : "editado_qc"}`);
    } catch (e) {
      if ((e as Error).name === "AbortError" || ctrl.signal.aborted) {
        setStatus({ tone: "info", text: "Exportación cancelada." });
      } else {
        setStatus({ tone: "danger", text: `No se pudo exportar: ${e instanceof Error ? e.message : String(e)}` });
      }
    } finally {
      setBusy(null);
      setProgress(null);
      abortRef.current = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Interfaz
  // ---------------------------------------------------------------------------
  const statusBox = status ? (
    <div role="status">
      <Notice tone={status.tone}>{status.text}</Notice>
    </div>
  ) : null;
  const progressBar =
    progress !== null ? (
      <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-label="Progreso">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    ) : null;

  if (!clip || !info || !crop) {
    return (
      <Card className="space-y-4">
        <CardTitle>1. Elige un clip</CardTitle>
        <label className={buttonClass("primary", busy ? "pointer-events-none opacity-50" : "cursor-pointer")}>
          <Film className="size-4" aria-hidden />
          {busy === "load" ? "Abriendo…" : "Elegir vídeo del dispositivo"}
          <input
            type="file"
            accept="video/*"
            className="sr-only"
            disabled={!!busy}
            data-testid="editor-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void openClip({ file: f, name: f.name });
            }}
          />
        </label>
        <Hint>
          También puedes compartir un vídeo desde la galería de Android con «Compartir → Viral Factory» (con la app
          instalada).
        </Hint>
        {statusBox}
      </Card>
    );
  }

  const length = trim.end - trim.start;
  const disabled = !!busy;

  return (
    <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
      <div className="space-y-3">
        <div
          className="relative mx-auto aspect-[9/16] w-full max-w-[20rem] touch-none overflow-hidden rounded-xl bg-black select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          style={{ cursor: canPan ? "grab" : undefined }}
          data-testid="editor-preview"
        >
          {clip.url ? (
            <video
              ref={videoRef}
              src={clip.url}
              playsInline
              preload="auto"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedData={() => seek(trim.start)}
              className="pointer-events-none absolute max-w-none"
              style={{
                width: `${(info.width / crop.width) * 100}%`,
                height: `${(info.height / crop.height) * 100}%`,
                left: `${-(crop.x / crop.width) * 100}%`,
                top: `${-(crop.y / crop.height) * 100}%`,
              }}
            />
          ) : null}
          <canvas
            ref={overlayRef}
            width={PREVIEW_W}
            height={PREVIEW_H}
            className="pointer-events-none absolute inset-0 size-full"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="secondary" onClick={togglePlay} disabled={disabled} className="min-h-10 px-3">
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            {playing ? "Pausa" : "Reproducir"}
          </Button>
          <span className="font-mono text-sm text-muted" aria-live="off">
            {fmt(time)} / {fmt(info.durationS)}
          </span>
        </div>
        {canPan ? (
          <div className="space-y-1">
            <Label htmlFor="pan">Encuadre (o arrastra sobre el vídeo)</Label>
            <input
              id="pan"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={pan}
              disabled={disabled}
              onChange={(e) => setPan(Number(e.target.value))}
              className="w-full accent-[var(--color-accent)]"
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-5">
        <Card className="space-y-4">
          <CardTitle className="flex items-center gap-2">
            <Scissors className="size-4" aria-hidden /> Recorte
          </CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="trim-start">Inicio: {fmt(trim.start)}</Label>
              <input
                id="trim-start"
                type="range"
                min={0}
                max={info.durationS}
                step={0.1}
                value={trim.start}
                disabled={disabled}
                onChange={(e) => updateTrim(Number(e.target.value), trim.end)}
                className="w-full accent-[var(--color-accent)]"
              />
              <Button type="button" variant="ghost" className="min-h-9 px-2 text-sm" disabled={disabled}
                onClick={() => updateTrim(time, trim.end)}>
                Empezar aquí
              </Button>
            </div>
            <div className="space-y-1">
              <Label htmlFor="trim-end">Final: {fmt(trim.end)}</Label>
              <input
                id="trim-end"
                type="range"
                min={0}
                max={info.durationS}
                step={0.1}
                value={trim.end}
                disabled={disabled}
                onChange={(e) => updateTrim(trim.start, Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
              <Button type="button" variant="ghost" className="min-h-9 px-2 text-sm" disabled={disabled}
                onClick={() => updateTrim(trim.start, time)}>
                Terminar aquí
              </Button>
            </div>
          </div>
          <Hint>
            Duración final: {length.toFixed(1)} s (máximo {maxSeconds} s). Salida vertical 9:16
            {crop.width >= 1080 ? " a 1080×1920." : " a 720×1280."}
          </Hint>
        </Card>

        <Card className="space-y-4">
          <CardTitle className="flex items-center gap-2">
            <Captions className="size-4" aria-hidden /> Subtítulos
          </CardTitle>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="model">Modelo de voz</Label>
              <Select id="model" value={model} disabled={disabled} onChange={(e) => setModel(e.target.value as WhisperModelKey)}>
                {Object.entries(WHISPER_MODELS).map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lang">Idioma</Label>
              <Select id="lang" value={language} disabled={disabled} onChange={(e) => setLanguage(e.target.value as CaptionLanguage)}>
                {Object.entries(WHISPER_LANGUAGES).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l.label}
                  </option>
                ))}
              </Select>
            </div>
            {busy === "transcribe" ? (
              <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}>
                <X className="size-4" aria-hidden /> Cancelar
              </Button>
            ) : (
              <Button type="button" onClick={generateCaptions} disabled={disabled || !info.hasAudio}>
                <Captions className="size-4" aria-hidden /> Generar subtítulos
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={addSegment} disabled={disabled}>
              <Plus className="size-4" aria-hidden /> Añadir a mano
            </Button>
          </div>
          {!info.hasAudio ? <Hint>Este clip no tiene audio: puedes escribir los subtítulos a mano.</Hint> : null}
          <Hint>
            La transcripción se hace en este dispositivo con Whisper. La primera vez se descarga el modelo desde
            Hugging Face y queda guardado.
          </Hint>
          {busy === "transcribe" ? progressBar : null}

          {segments.length ? (
            <>
              <ol className="max-h-[26rem] space-y-2 overflow-y-auto pr-1" data-testid="segments">
                {segments.map((s, i) => (
                  <li
                    key={i}
                    className={`grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-2 ${
                      time >= s.start && time < s.end ? "border-accent" : "border-border"
                    }`}
                  >
                    <Input
                      aria-label={`Texto del subtítulo ${i + 1}`}
                      value={s.text}
                      maxLength={200}
                      disabled={disabled}
                      onChange={(e) =>
                        changeSegments(segments.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))
                      }
                      onFocus={() => seek(s.start)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-10 px-2"
                      aria-label={`Borrar subtítulo ${i + 1}`}
                      disabled={disabled}
                      onClick={() => changeSegments(segments.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                    <div className="col-span-2 flex items-center gap-2 text-xs text-muted">
                      <label className="flex items-center gap-1">
                        De
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={s.start}
                          disabled={disabled}
                          aria-label={`Inicio del subtítulo ${i + 1}`}
                          className="w-20 rounded border border-border bg-surface-2 px-1 py-0.5"
                          onChange={(e) =>
                            changeSegments(segments.map((x, j) => (j === i ? { ...x, start: Number(e.target.value) } : x)))
                          }
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        a
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={s.end}
                          disabled={disabled}
                          aria-label={`Final del subtítulo ${i + 1}`}
                          className="w-20 rounded border border-border bg-surface-2 px-1 py-0.5"
                          onChange={(e) =>
                            changeSegments(segments.map((x, j) => (j === i ? { ...x, end: Number(e.target.value) } : x)))
                          }
                        />
                      </label>
                      <span>s</span>
                    </div>
                  </li>
                ))}
              </ol>

              <fieldset className="grid gap-3 sm:grid-cols-2" disabled={disabled}>
                <legend className="mb-2 text-sm font-medium">Estilo</legend>
                <div className="space-y-1">
                  <Label htmlFor="pos">Posición</Label>
                  <Select id="pos" value={style.position}
                    onChange={(e) => setStyle({ ...style, position: e.target.value as SubtitleStyle["position"] })}>
                    {SUBTITLE_POSITIONS.map((p) => (
                      <option key={p} value={p}>{POSITION_LABEL[p]}</option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="size">Tamaño</Label>
                  <Select id="size" value={style.size}
                    onChange={(e) => setStyle({ ...style, size: e.target.value as SubtitleStyle["size"] })}>
                    {SUBTITLE_SIZES.map((p) => (
                      <option key={p} value={p}>{SIZE_LABEL[p]}</option>
                    ))}
                  </Select>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="color" value={style.color} onChange={(e) => setStyle({ ...style, color: e.target.value.toUpperCase() })} />
                  Color del texto
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="color" value={style.outline} onChange={(e) => setStyle({ ...style, outline: e.target.value.toUpperCase() })} />
                  Color del borde
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={style.box} onChange={(e) => setStyle({ ...style, box: e.target.checked })} />
                  Fondo oscuro
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={style.uppercase} onChange={(e) => setStyle({ ...style, uppercase: e.target.checked })} />
                  Mayúsculas
                </label>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" checked={burn} onChange={(e) => setBurn(e.target.checked)} />
                  Incrustar los subtítulos en el vídeo
                </label>
              </fieldset>
              <Button type="button" variant="ghost" onClick={downloadSrt} disabled={disabled} className="px-2">
                <Download className="size-4" aria-hidden /> Descargar .srt
              </Button>
            </>
          ) : null}
        </Card>

        <Card className="space-y-3">
          <CardTitle className="flex items-center gap-2">
            <Upload className="size-4" aria-hidden /> Exportar
          </CardTitle>
          {supported === false ? (
            <Notice tone="warn">
              Este navegador no puede codificar vídeo. Usa Chrome actualizado en Android, o vuelve a la pieza y sube el
              clip sin editar.
            </Notice>
          ) : null}
          <Hint>
            Se creará una versión nueva. Pasará el control de calidad y tendrás que aprobarla antes de publicarla:
            cambiar el vídeo o los subtítulos invalida cualquier aprobación anterior.
          </Hint>
          {busy === "export" ? progressBar : null}
          <div className="flex flex-wrap gap-2">
            {busy === "export" ? (
              <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}>
                <X className="size-4" aria-hidden /> Cancelar
              </Button>
            ) : (
              <Button type="button" onClick={exportAndSave} disabled={disabled || supported === false}>
                <Upload className="size-4" aria-hidden /> Exportar y guardar versión
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              onClick={() => {
                if (fromShare) void clearSharedClip().catch(() => undefined);
                setClip(null);
                setInfo(null);
                setStatus(null);
              }}
            >
              Elegir otro clip
            </Button>
          </div>
          {statusBox}
        </Card>
      </div>
    </div>
  );
}
