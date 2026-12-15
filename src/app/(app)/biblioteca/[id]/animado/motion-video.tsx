"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Clapperboard, Play, Plus, Sparkles, Trash2, Volume2, X } from "lucide-react";
import { AiRequestFields } from "@/components/ai-assist";
import { LocalTime, ResultNotice } from "@/components/forms";
import { Button, Card, CardTitle, Hint, Input, Label, Notice, Select, Textarea } from "@/components/ui";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { APPROX_FREE_VOICES_PER_MODEL } from "@/lib/voice-quota";
import { DEFAULT_VOICE, VOICES, type VoiceId } from "@/lib/media/auto-recipe";
import type { Fonts } from "@/lib/media/motion-draw";
import {
  MOTION_MAX_SCENES,
  MOTION_MAX_SECONDS,
  TEMPLATE_LABEL,
  TONES,
  VOICE_PRESETS,
  defaultTemplate,
  storyboardSchema,
  type MotionRecipe,
  type SceneTemplate,
  type Storyboard,
  type TemplateType,
  type Tone,
  type VoicePresetId,
} from "@/lib/media/motion-recipe";
import type { CaptionSegment } from "@/lib/media/captions";
import type { ActionResult } from "@/server/actions-result";
import { registerAssetVersion } from "../../../actions/assets";
import { storyboardManualPrompt, suggestStoryboard } from "../../../actions/motion";

type StatusTone = "info" | "ok" | "warn" | "danger";
type EditableScene = { key: string; say: string; template: SceneTemplate; highlight: string };
type Engine = "gemini" | "piper";
type Generated = {
  blob: Blob;
  url: string;
  extension: "mp4" | "webm";
  mimeType: string;
  durationS: number;
  recipe: MotionRecipe;
  captions: CaptionSegment[];
  warnings: string[];
};

const DURATIONS = [
  { value: "20", label: "Muy corto (~20 s)" },
  { value: "35", label: "Corto (~35 s)" },
  { value: "50", label: "Medio (~50 s)" },
  { value: "65", label: "Largo (~65 s)" },
];
const PREVIEW_LINE = "¡Hola! Así sonaría la voz de tu vídeo. ¿Te gusta?";
const newKey = () => crypto.randomUUID();
const toEditable = (sb: Storyboard): EditableScene[] =>
  sb.scenes.map((s) => ({ key: newKey(), say: s.say, template: s.template, highlight: s.highlight.join(", ") }));

/** Voz simulada para pruebas automáticas: un tono por escena. */
function fakeVoiceScenes(texts: string[]) {
  const rate = 24_000;
  return texts.map((t) => {
    const durationS = Math.min(6, Math.max(1, t.length * 0.05));
    const samples = new Float32Array(Math.round(durationS * rate));
    for (let i = 0; i < samples.length; i++) samples[i] = 0.2 * Math.sin((2 * Math.PI * 220 * i) / rate);
    return { samples, sampleRate: rate, durationS };
  });
}

type GeminiVoice = { samples: Float32Array<ArrayBuffer>; rate: number; cached: boolean; fallback: boolean };

/**
 * Pide la voz a /api/voz, salvo que ya esté guardada en este móvil (misma voz y mismo texto):
 * así repetir el montaje o volver a «Escuchar» no gasta el límite diario de Google.
 */
async function fetchGeminiVoice(preset: VoicePresetId, lines: string[], signal?: AbortSignal): Promise<GeminiVoice> {
  const { getCachedVoice, putCachedVoice, voiceCacheKey } = await import("@/lib/media/voice-cache");
  const key = await voiceCacheKey(preset, lines).catch(() => null);
  const hit = key ? await getCachedVoice(key) : null;
  let pcmBuf: ArrayBuffer;
  let rate: number;
  let fallback = false;
  if (hit) {
    pcmBuf = hit.pcm;
    rate = hit.rate;
  } else {
    const res = await fetch("/api/voz", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ preset, lines }),
      signal,
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? `La voz no está disponible (${res.status}).`);
    }
    rate = Number(res.headers.get("x-sample-rate") ?? 24_000);
    fallback = res.headers.get("x-voice-fallback") === "1";
    pcmBuf = await res.arrayBuffer();
    if (key) await putCachedVoice(key, { pcm: pcmBuf, rate });
  }
  const pcm = new Int16Array(pcmBuf);
  const samples = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
  return { samples, rate, cached: Boolean(hit), fallback };
}

/** Campos editables de cada plantilla (texto, número o lista de líneas). */
function TemplateFields({
  value,
  onChange,
  disabled,
  idPrefix,
}: {
  value: SceneTemplate;
  onChange: (t: SceneTemplate) => void;
  disabled: boolean;
  idPrefix: string;
}) {
  const field = (key: string, label: string, max: number, opts: { area?: boolean } = {}) => {
    const v = (value as Record<string, unknown>)[key];
    const str = typeof v === "string" ? v : "";
    const id = `${idPrefix}-${key}`;
    const set = (text: string) => onChange({ ...value, [key]: text } as SceneTemplate);
    return (
      <div key={key}>
        <Label htmlFor={id}>{label}</Label>
        {opts.area ? (
          <Textarea id={id} rows={2} maxLength={max} value={str} disabled={disabled} onChange={(e) => set(e.target.value)} />
        ) : (
          <Input id={id} maxLength={max} value={str} disabled={disabled} onChange={(e) => set(e.target.value)} />
        )}
      </div>
    );
  };
  switch (value.type) {
    case "hook":
      return <div className="grid gap-2 sm:grid-cols-[1fr_6rem]">{[field("title", "Título", 40), field("emoji", "Emoji", 8)]}</div>;
    case "impact":
      return <div className="grid gap-2 sm:grid-cols-2">{[field("line1", "Línea 1", 24), field("line2", "Línea 2 (golpe)", 24)]}</div>;
    case "number":
      return (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <Label htmlFor={`${idPrefix}-value`}>Número</Label>
            <Input
              id={`${idPrefix}-value`}
              type="number"
              value={String(value.value)}
              disabled={disabled}
              onChange={(e) => onChange({ ...value, value: Number(e.target.value) || 0 })}
            />
          </div>
          {field("prefix", "Antes", 6)}
          {field("suffix", "Después", 10)}
          <div className="col-span-3">{field("label", "Qué significa", 40)}</div>
        </div>
      );
    case "checklist":
      return (
        <div className="space-y-2">
          {field("title", "Título", 40)}
          <div>
            <Label htmlFor={`${idPrefix}-items`}>Puntos (uno por línea, de 2 a 5)</Label>
            <Textarea
              id={`${idPrefix}-items`}
              rows={4}
              value={value.items.join("\n")}
              disabled={disabled}
              onChange={(e) => onChange({ ...value, items: e.target.value.split("\n").map((l) => l.slice(0, 32)).slice(0, 5) })}
            />
          </div>
        </div>
      );
    case "chat":
      return <div className="space-y-2">{[field("header", "Remitente", 30), field("message", "Mensaje", 90, { area: true })]}</div>;
    case "progress":
      return field("label", "Texto bajo el progreso", 40);
    case "choice":
      return (
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="sm:col-span-3">{field("question", "Pregunta", 50)}</div>
          {field("no", "Botón «no»", 16)}
          {field("yes", "Botón «sí»", 16)}
        </div>
      );
    case "timeline":
      return (
        <div>
          <Label htmlFor={`${idPrefix}-items`}>Momentos (uno por línea: «hora | texto», de 2 a 4)</Label>
          <Textarea
            id={`${idPrefix}-items`}
            rows={4}
            value={value.items.map((i) => `${i.time} | ${i.label}`).join("\n")}
            disabled={disabled}
            onChange={(e) =>
              onChange({
                ...value,
                items: e.target.value
                  .split("\n")
                  .slice(0, 4)
                  .map((l) => {
                    const [time, ...rest] = l.split("|");
                    return { time: (time ?? "").trim().slice(0, 10), label: rest.join("|").trim().slice(0, 30) };
                  }),
              })
            }
          />
        </div>
      );
    case "quote":
      return (
        <div className="space-y-2">
          {field("text", "Dato o cita", 120, { area: true })}
          <div className="grid grid-cols-[1fr_6rem] gap-2">
            {field("author", "Autor o fuente (opcional)", 40)}
            {field("emoji", "Emoji", 8)}
          </div>
        </div>
      );
  }
}

export function MotionVideo({
  userId,
  contentItemId,
  title,
  hasScript,
  aiAuto,
  geminiVoice,
  fonts,
  fakePiper,
  voicesToday: voicesTodayInitial,
  voiceResetAt,
}: {
  userId: string;
  contentItemId: string;
  title: string;
  hasScript: boolean;
  aiAuto: boolean;
  geminiVoice: boolean;
  fonts: Fonts;
  fakePiper: boolean;
  /** Voces de Gemini generadas hoy (día de Google: se reinicia a medianoche del Pacífico). */
  voicesToday: number;
  voiceResetAt: string;
}) {
  const router = useRouter();
  const abortRef = useRef<AbortController | null>(null);
  const [scenes, setScenes] = useState<EditableScene[]>([]);
  const [requestTone, setRequestTone] = useState<Tone | "auto">("auto");
  const [seconds, setSeconds] = useState("35");
  const [tone, setTone] = useState<Tone>("fun");
  const [preset, setPreset] = useState<VoicePresetId>("divertido_h");
  const [engine, setEngine] = useState<Engine>(geminiVoice ? "gemini" : "piper");
  const [piperVoice, setPiperVoice] = useState<VoiceId>(DEFAULT_VOICE);
  const [busy, setBusy] = useState<null | "generate" | "save" | "preview">(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<{ tone: StatusTone; text: string } | null>(null);
  const [result, setResult] = useState<Generated | null>(null);
  const [disclosed, setDisclosed] = useState(false);
  const [voicesToday, setVoicesToday] = useState(voicesTodayInitial);
  /** Cuenta la voz y devuelve un aviso si no gastó límite o si se usó la de reserva. */
  const noteVoice = (v: GeminiVoice): string => {
    if (v.cached) return "Voz reutilizada de este móvil: no gasta tu límite.";
    setVoicesToday((n) => n + 1);
    return v.fallback ? "Se usó la voz de reserva (la principal ya agotó su límite gratuito de hoy)." : "";
  };

  const propose = async (prev: ActionResult<Storyboard>, formData: FormData) => {
    const res = await suggestStoryboard(prev, formData);
    if (res.ok && res.data) {
      setScenes(toEditable(res.data));
      setTone(res.data.tone);
      setPreset(res.data.voice);
      setResult(null);
    }
    return res;
  };
  const [aiState, aiAction] = useActionState<ActionResult<Storyboard>, FormData>(propose, { ok: true });
  const [simpleState, simpleAction] = useActionState<ActionResult<Storyboard>, FormData>(propose, { ok: true });

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const disabled = !!busy;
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

  const storyboard = (): Storyboard | string => {
    const parsed = storyboardSchema.safeParse({
      tone,
      voice: preset,
      scenes: scenes.map((s) => ({
        say: s.say.trim(),
        template: s.template,
        highlight: s.highlight
          .split(",")
          .map((h) => h.trim())
          .filter(Boolean)
          .slice(0, 5),
      })),
    });
    if (parsed.success) return parsed.data;
    const issue = parsed.error.issues[0];
    const i = typeof issue?.path[1] === "number" ? issue.path[1] + 1 : null;
    return `${i ? `Escena ${i}: ` : ""}revisa los textos (${issue?.message ?? "formato no válido"}).`;
  };

  async function preview() {
    setBusy("preview");
    setStatus(null);
    try {
      const v = await fetchGeminiVoice(preset, [PREVIEW_LINE]);
      const { samples, rate } = v;
      const note = noteVoice(v);
      if (note) setStatus({ tone: "info", text: note });
      const ctx = new AudioContext();
      const buf = ctx.createBuffer(1, samples.length, rate);
      buf.copyToChannel(samples, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.onended = () => void ctx.close();
      src.start();
    } catch (e) {
      setStatus({ tone: "warn", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  async function generate() {
    const sb = storyboard();
    if (typeof sb === "string") {
      setStatus({ tone: "warn", text: sb });
      return;
    }
    setBusy("generate");
    setResult(null);
    setDisclosed(false);
    setProgress(0);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const texts = sb.scenes.map((s) => s.say);
      const { alignScenes, findSilences, motionCaptions } = await import("@/lib/media/motion-recipe");
      let voice: Float32Array;
      let voiceRate: number;
      let timeline: { start: number; end: number }[];
      let voiceId: string;
      let voiceNote = "";

      if (engine === "gemini") {
        setStatus({ tone: "info", text: `Generando la voz «${VOICE_PRESETS[preset].label}» (unos segundos)…` });
        const v = await fetchGeminiVoice(preset, texts, ctrl.signal);
        voiceNote = noteVoice(v);
        voice = v.samples;
        voiceRate = v.rate;
        const dur = voice.length / voiceRate;
        timeline = alignScenes(texts, findSilences(voice, voiceRate), dur);
        voiceId = `${preset}:${VOICE_PRESETS[preset].voice}`;
      } else {
        setStatus({ tone: "info", text: "Generando la voz en este dispositivo…" });
        const audios = fakePiper
          ? fakeVoiceScenes(texts)
          : await (await import("@/lib/media/tts")).synthesizeScenes(texts, {
              voice: piperVoice,
              speed: 1.05,
              signal: ctrl.signal,
              onProgress: (p) => {
                if (p.stage === "download")
                  setStatus({ tone: "info", text: `Descargando la voz (solo la primera vez): ${Math.round(p.fraction * 100)} %` });
                else if (p.stage === "scene") setStatus({ tone: "info", text: `Generando la voz: escena ${p.index + 1} de ${p.total}…` });
              },
            });
        voiceRate = audios[0].sampleRate;
        const gap = Math.round(0.35 * voiceRate);
        voice = new Float32Array(audios.reduce((a, x) => a + x.samples.length + gap, 0));
        timeline = [];
        let at = 0;
        for (const a of audios) {
          voice.set(a.samples, at);
          timeline.push({ start: at / voiceRate, end: (at + a.samples.length + gap) / voiceRate });
          at += a.samples.length + gap;
        }
        voiceId = fakePiper ? "mock" : piperVoice;
      }
      setProgress(0.1);

      const total = Math.round((timeline[timeline.length - 1].end + 0.6) * 1000) / 1000;
      if (total > MOTION_MAX_SECONDS + 15) {
        throw new Error(`El vídeo duraría ${Math.round(total)} s. Acorta los textos (máximo ~${MOTION_MAX_SECONDS} s).`);
      }
      timeline[timeline.length - 1] = { ...timeline[timeline.length - 1], end: total };

      setStatus({ tone: "info", text: "Animando, poniendo música y efectos y montando el vídeo…" });
      const { planMotion } = await import("@/lib/media/motion-plan");
      const { composeMotionVideo } = await import("@/lib/media/motion-compose");
      await document.fonts.ready;
      await Promise.all(
        ["700", "800", "900"].map((w) => document.fonts.load(`${w} 40px ${fonts.display}`)).concat(
          ["500", "600", "700"].map((w) => document.fonts.load(`${w} 40px ${fonts.body}`)),
        ),
      ).catch(() => {});
      const plan = planMotion(sb, timeline, total);
      const out = await composeMotionVideo({
        storyboard: sb,
        plan,
        timeline,
        voice,
        voiceRate,
        voiceEngine: engine === "gemini" ? "gemini" : fakePiper ? "mock" : "piper",
        voiceId,
        fonts,
        signal: ctrl.signal,
        onProgress: (f, stage) => {
          setProgress(stage === "audio" ? 0.12 : 0.15 + f * 0.85);
          if (stage === "video") setStatus({ tone: "info", text: `Montando el vídeo: ${Math.round(f * 100)} %` });
        },
      });
      if (out.blob.size > 50 * 1024 * 1024) {
        throw new Error("El vídeo supera 50 MB (límite del plan gratuito). Usa menos escenas o textos más cortos.");
      }
      setResult({ ...out, url: URL.createObjectURL(out.blob), durationS: total, captions: motionCaptions(sb.scenes, timeline) });
      setStatus({ tone: "ok", text: `Vídeo listo. Revísalo abajo antes de guardarlo.${voiceNote ? ` ${voiceNote}` : ""}` });
    } catch (e) {
      if ((e as Error).name === "AbortError" || ctrl.signal.aborted) setStatus({ tone: "info", text: "Generación cancelada." });
      else
        setStatus({
          tone: "danger",
          text: `No se pudo generar: ${e instanceof Error ? e.message : String(e)}${
            engine === "gemini" ? " Puedes probar con la voz del móvil (sin límite)." : ""
          }`,
        });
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
      const { error } = await supabase.storage.from("media").upload(path, result.blob, { contentType: result.mimeType, upsert: false });
      if (error) throw new Error(error.message);
      setStatus({ tone: "info", text: "El servidor está midiendo el vídeo y pasando el control de calidad…" });
      const saved = await registerAssetVersion({
        contentItemId,
        storagePath: path,
        parentVersionId: null,
        editRecipe: result.recipe,
        caption: { language: "es", source: "tts", edited: false, segments: result.captions },
      });
      if (!saved.ok) throw new Error(saved.error);
      router.push(`/biblioteca/${contentItemId}?aviso=${saved.data?.passed ? "animado" : "editado_qc"}`);
    } catch (e) {
      setStatus({ tone: "danger", text: `No se pudo guardar: ${e instanceof Error ? e.message : String(e)}` });
      setBusy(null);
    }
  }

  const presetsByGender = (g: "h" | "m") =>
    (Object.entries(VOICE_PRESETS) as [VoicePresetId, (typeof VOICE_PRESETS)[VoicePresetId]][]).filter(([, p]) => p.gender === g);

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <CardTitle>1. Guion visual</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="req-tone">Tono</Label>
            <Select id="req-tone" value={requestTone} disabled={disabled} onChange={(e) => setRequestTone(e.target.value as Tone | "auto")}>
              <option value="auto">Que lo elija la IA según el tema</option>
              {(Object.entries(TONES) as [Tone, (typeof TONES)[Tone]][]).map(([id, t]) => (
                <option key={id} value={id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="req-seconds">Duración</Label>
            <Select id="req-seconds" value={seconds} disabled={disabled} onChange={(e) => setSeconds(e.target.value)}>
              {DURATIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <form action={aiAction} className="space-y-3">
          <input type="hidden" name="item_id" value={contentItemId} />
          <input type="hidden" name="seconds" value={seconds} />
          <input type="hidden" name="tone" value={requestTone} />
          <AiRequestFields
            idPrefix="ai-storyboard"
            autoAvailable={aiAuto}
            loadPrompt={() => storyboardManualPrompt({ item_id: contentItemId, seconds: Number(seconds), tone: requestTone })}
            submitLabel="Crear guion visual"
          />
          <ResultNotice state={aiState} />
        </form>
        <Hint>
          La IA usa el título «{title}»{hasScript ? " y tu guion" : ""} para escribir lo que dice la voz y elegir una
          animación para cada escena. Después puedes cambiarlo todo.
        </Hint>
        {hasScript ? (
          <form action={simpleAction} className="space-y-2">
            <input type="hidden" name="item_id" value={contentItemId} />
            <input type="hidden" name="mode" value="simple" />
            <input type="hidden" name="tone" value={requestTone} />
            <Button type="submit" variant="ghost" disabled={disabled}>
              <Clapperboard className="size-4" aria-hidden /> O repartir mi guion en escenas, sin IA
            </Button>
            <ResultNotice state={simpleState} />
          </form>
        ) : null}

        {scenes.length ? (
          <ol className="space-y-4" data-testid="motion-scenes">
            {scenes.map((s, i) => (
              <li key={s.key} className="space-y-3 rounded-xl border border-border p-3" data-testid="motion-scene">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">Escena {i + 1}</span>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" className="min-h-9 px-2" aria-label="Subir escena" disabled={disabled || i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-9 px-2"
                      aria-label="Bajar escena"
                      disabled={disabled || i === scenes.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-9 px-2"
                      aria-label="Quitar escena"
                      disabled={disabled || scenes.length <= 2}
                      onClick={() => (setScenes((all) => all.filter((x) => x.key !== s.key)), setResult(null))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor={`say-${s.key}`}>Lo que dice la voz</Label>
                  <Textarea id={`say-${s.key}`} rows={3} maxLength={300} value={s.say} disabled={disabled} onChange={(e) => update(s.key, { say: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor={`tpl-${s.key}`}>Animación</Label>
                  <Select
                    id={`tpl-${s.key}`}
                    value={s.template.type}
                    disabled={disabled}
                    onChange={(e) => update(s.key, { template: defaultTemplate(e.target.value as TemplateType, s.say) })}
                  >
                    {(Object.entries(TEMPLATE_LABEL) as [TemplateType, string][]).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <TemplateFields idPrefix={`f-${s.key}`} value={s.template} disabled={disabled} onChange={(t) => update(s.key, { template: t })} />
                <div>
                  <Label htmlFor={`hl-${s.key}`}>Palabras resaltadas en los subtítulos (separadas por comas)</Label>
                  <Input id={`hl-${s.key}`} maxLength={120} value={s.highlight} disabled={disabled} onChange={(e) => update(s.key, { highlight: e.target.value })} />
                </div>
              </li>
            ))}
          </ol>
        ) : null}
        {scenes.length ? (
          <Button
            type="button"
            variant="secondary"
            disabled={disabled || scenes.length >= MOTION_MAX_SCENES}
            onClick={() => setScenes((all) => [...all, { key: newKey(), say: "", template: defaultTemplate("impact", "¡Mira esto!"), highlight: "" }])}
          >
            <Plus className="size-4" aria-hidden /> Añadir escena
          </Button>
        ) : null}
      </Card>

      <Card className="space-y-4">
        <CardTitle>2. Estilo y voz</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="tone">Colores y música</Label>
            <Select id="tone" value={tone} disabled={disabled} onChange={(e) => (setTone(e.target.value as Tone), setResult(null))}>
              {(Object.entries(TONES) as [Tone, (typeof TONES)[Tone]][]).map(([id, t]) => (
                <option key={id} value={id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="engine">Motor de voz</Label>
            <Select id="engine" value={engine} disabled={disabled} onChange={(e) => (setEngine(e.target.value as Engine), setResult(null))}>
              <option value="gemini" disabled={!geminiVoice}>
                Voz natural de Gemini{geminiVoice ? "" : " (falta GEMINI_API_KEY)"}
              </option>
              <option value="piper">Voz del móvil (Piper, sin límite, más robótica)</option>
            </Select>
          </div>
        </div>
        {engine === "gemini" ? (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Label htmlFor="preset">Voz</Label>
              <Select id="preset" value={preset} disabled={disabled} onChange={(e) => (setPreset(e.target.value as VoicePresetId), setResult(null))}>
                <optgroup label="Hombre">
                  {presetsByGender("h").map(([id, p]) => (
                    <option key={id} value={id}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Mujer">
                  {presetsByGender("m").map(([id, p]) => (
                    <option key={id} value={id}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
              </Select>
            </div>
            <Button type="button" variant="secondary" disabled={disabled} onClick={() => void preview()}>
              <Volume2 className="size-4" aria-hidden /> {busy === "preview" ? "Generando…" : "Escuchar"}
            </Button>
          </div>
        ) : (
          <div>
            <Label htmlFor="piper">Voz del móvil</Label>
            <Select id="piper" value={piperVoice} disabled={disabled} onChange={(e) => (setPiperVoice(e.target.value as VoiceId), setResult(null))}>
              {Object.entries(VOICES).map(([id, v]) => (
                <option key={id} value={id}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        <Hint>
          {engine === "gemini"
            ? "La voz de Gemini es gratis con un límite diario de Google. Si repites el mismo texto con la misma voz, se reutiliza la guardada en tu móvil y no gasta. Solo se envía el texto, nunca tus vídeos."
            : "La voz Piper se genera en tu móvil, sin límite. La primera vez descarga unos 60 MB."}{" "}
          La música y los efectos se crean en tu móvil y no tienen derechos de autor.
        </Hint>
        {engine === "gemini" ? (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm" data-testid="voice-counter">
            🎙️ Voces de Gemini usadas hoy: <strong>{voicesToday}</strong>
            <span className="block text-xs text-subtle">
              Google da unas {APPROX_FREE_VOICES_PER_MODEL} al día con la voz principal y, cuando se acaban, la app usa
              una voz de reserva con su propio límite (cifras aproximadas). Se reinicia el <LocalTime iso={voiceResetAt} />.
            </span>
          </p>
        ) : null}
      </Card>

      <Card className="space-y-4">
        <CardTitle>3. Generar y revisar</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={scenes.length < 2 || disabled} onClick={() => void generate()} data-testid="motion-generate">
            <Sparkles className="size-4" aria-hidden /> {busy === "generate" ? "Generando…" : "Generar vídeo animado"}
          </Button>
          {busy === "generate" ? (
            <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}>
              <X className="size-4" aria-hidden /> Cancelar
            </Button>
          ) : null}
        </div>
        {scenes.length < 2 ? <Hint>Primero crea el guion visual (paso 1).</Hint> : null}
        {progress !== null ? (
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-label="Progreso">
            <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        ) : null}
        {status ? (
          <div role="status">
            <Notice tone={status.tone}>{status.text}</Notice>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-3" data-testid="motion-result">
            <video src={result.url} controls playsInline className="mx-auto aspect-[9/16] w-full max-w-[20rem] rounded-xl bg-black" />
            <p className="text-center text-sm text-muted">
              {Math.round(result.durationS)} s · {result.extension.toUpperCase()} · {(result.blob.size / 1024 / 1024).toFixed(1)} MB
            </p>
            {result.warnings.map((w) => (
              <Notice key={w} tone="warn">
                {w}
              </Notice>
            ))}
            <Button type="button" variant="ghost" disabled={disabled} onClick={() => void generate()}>
              <Play className="size-4" aria-hidden /> Volver a generar (otra toma de voz)
            </Button>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={disclosed} onChange={(e) => setDisclosed(e.target.checked)} data-testid="motion-disclosure" />
              <span>
                Entiendo que este vídeo usa una <strong>voz sintética</strong> y animaciones generadas. Al publicarlo
                marcaré la casilla de «contenido alterado o sintético» que piden YouTube, TikTok e Instagram.
              </span>
            </label>
            <Button type="button" disabled={!disclosed || disabled} onClick={() => void save()} data-testid="motion-save">
              {busy === "save" ? "Guardando…" : "Guardar como nueva versión"}
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
