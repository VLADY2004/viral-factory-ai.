// Vídeo animado: guion visual (escenas con plantilla), tonos, voces y alineación de la voz.
// Funciones puras y esquemas compartidos entre el navegador (que dibuja y monta) y el servidor (que valida).
import { z } from "zod";
import type { CaptionSegment } from "./captions";

export const MOTION_OUTPUT = { width: 1080, height: 1920, fps: 30 } as const;
export const MOTION_MAX_SCENES = 10;
/** Máximo de voz por vídeo: limita el tiempo del servidor (la voz tarda ~0,5 s por segundo) y el tamaño de la respuesta. */
export const MOTION_MAX_SECONDS = 75;

// ---------------------------------------------------------------------------
// Tonos: colores, música y efectos
// ---------------------------------------------------------------------------
export const TONES = {
  fun: { label: "Divertido", music: "pop", defaultVoice: "divertido_h" },
  mystery: { label: "Misterio / miedo", music: "dark", defaultVoice: "miedo_h" },
  serious: { label: "Serio / documental", music: "calm", defaultVoice: "narrador_h" },
  inspiring: { label: "Inspirador / épico", music: "epic", defaultVoice: "epico_h" },
  tech: { label: "Tecnología / tutorial", music: "pop", defaultVoice: "calida_m" },
} as const;
export type Tone = keyof typeof TONES;
export const toneSchema = z.enum(Object.keys(TONES) as [Tone, ...Tone[]]);

// ---------------------------------------------------------------------------
// Voces de Gemini (voces predefinidas de Google; el estilo se pide en el texto).
// El estilo no lleva «:»: con dos puntos, algunas voces leían la indicación en voz alta.
// ---------------------------------------------------------------------------
export const VOICE_PRESETS = {
  divertido_h: { label: "Divertido (hombre)", voice: "Puck", gender: "h", style: "un creador de TikTok latinoamericano, divertido, con mucha energía, sonriendo, con ritmo rápido y natural, como si se lo contaras a un amigo" },
  divertida_m: { label: "Divertida (mujer)", voice: "Leda", gender: "m", style: "una creadora de TikTok muy divertida y alegre, con energía y ritmo rápido" },
  energico_h: { label: "Muy emocionado (hombre)", voice: "Fenrir", gender: "h", style: "alguien muy emocionado y entusiasta que no puede creer lo que cuenta, ritmo rápido" },
  calida_m: { label: "Cercana (mujer)", voice: "Sulafat", gender: "m", style: "una amiga cálida y cercana que explica algo útil con una sonrisa, ritmo ágil" },
  narrador_h: { label: "Narrador serio (hombre)", voice: "Charon", gender: "h", style: "un narrador de documental, con voz grave, seria, clara y pausada" },
  narradora_m: { label: "Presentadora (mujer)", voice: "Kore", gender: "m", style: "una presentadora de noticias, firme, clara y segura" },
  miedo_h: { label: "Miedo, voz grave (hombre)", voice: "Algenib", gender: "h", style: "un cuento de miedo, con voz grave y tenebrosa, despacio y con mucho suspense" },
  misterio_m: { label: "Misterio, susurro (mujer)", voice: "Despina", gender: "m", style: "una historia de misterio, casi susurrando, intrigante, con pausas de suspense" },
  epico_h: { label: "Épico (hombre)", voice: "Orus", gender: "h", style: "el tráiler de una película épica, con voz potente, inspiradora y con emoción" },
} as const;
export type VoicePresetId = keyof typeof VOICE_PRESETS;
export const voicePresetSchema = z.enum(Object.keys(VOICE_PRESETS) as [VoicePresetId, ...VoicePresetId[]]);

// ---------------------------------------------------------------------------
// Plantillas de escena
// ---------------------------------------------------------------------------
const short = (max: number) => z.string().trim().min(1).max(max);
const emoji = z.string().trim().max(8).optional();

export const templateSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hook"), title: short(40), emoji }),
  z.object({ type: z.literal("impact"), line1: short(24), line2: z.string().trim().max(24).optional() }),
  z.object({
    type: z.literal("number"),
    value: z.number().finite().min(-1e9).max(1e9),
    prefix: z.string().trim().max(6).optional(),
    suffix: z.string().trim().max(10).optional(),
    label: short(40),
  }),
  z.object({ type: z.literal("checklist"), title: short(40), items: z.array(short(32)).min(2).max(5) }),
  z.object({ type: z.literal("chat"), header: short(30), message: short(90) }),
  z.object({ type: z.literal("progress"), label: short(40) }),
  z.object({ type: z.literal("choice"), question: short(50), no: short(16), yes: short(16) }),
  z.object({
    type: z.literal("timeline"),
    items: z.array(z.object({ time: short(10), label: short(30) })).min(2).max(4),
  }),
  z.object({ type: z.literal("quote"), text: short(120), author: z.string().trim().max(40).optional(), emoji }),
]);
export type SceneTemplate = z.infer<typeof templateSchema>;
export type TemplateType = SceneTemplate["type"];

export const TEMPLATE_LABEL: Record<TemplateType, string> = {
  hook: "Portada con icono",
  impact: "Texto de impacto",
  number: "Número grande",
  checklist: "Lista con ✓",
  chat: "Mensaje / chat",
  progress: "Teléfono con progreso",
  choice: "Pregunta con dos botones",
  timeline: "Línea de tiempo",
  quote: "Dato o cita",
};

export const motionSceneSchema = z.object({
  /** Lo que dice la voz en esta escena. */
  say: short(300),
  template: templateSchema,
  /** Palabras que se resaltan en color en los subtítulos. */
  highlight: z.array(z.string().trim().min(1).max(30)).max(5).default([]),
});
export type MotionScene = z.infer<typeof motionSceneSchema>;

export const storyboardSchema = z.object({
  tone: toneSchema,
  voice: voicePresetSchema,
  scenes: z.array(motionSceneSchema).min(2).max(MOTION_MAX_SCENES),
});
export type Storyboard = z.infer<typeof storyboardSchema>;

export const motionRecipeSchema = z.object({
  v: z.literal(1),
  kind: z.literal("motion"),
  storyboard: storyboardSchema,
  voice: z.object({
    engine: z.enum(["gemini", "piper", "mock"]),
    id: z.string().max(40),
    synthetic: z.literal(true),
  }),
  timeline: z.array(z.object({ start: z.number().nonnegative(), end: z.number().positive() })).max(MOTION_MAX_SCENES),
  output: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    container: z.enum(["mp4", "webm"]),
    videoCodec: z.string().max(20),
    audioCodec: z.string().max(20).nullable(),
  }),
});
export type MotionRecipe = z.infer<typeof motionRecipeSchema>;

/** Texto que se envía a la voz: una línea por escena (la voz hace una pausa entre líneas). */
export function narrationText(scenes: Pick<MotionScene, "say">[]): string {
  return scenes.map((s) => s.say.replace(/\s+/g, " ").trim()).join("\n");
}

// ---------------------------------------------------------------------------
// Alineación: dónde empieza cada escena dentro de la voz generada de una sola vez
// ---------------------------------------------------------------------------
export type Silence = { start: number; end: number };

/** Silencios de al menos `minDur` segundos (umbral relativo al pico) en una señal mono. */
export function findSilences(samples: Float32Array, sampleRate: number, minDur = 0.18, threshold = 0.02): Silence[] {
  const win = Math.max(1, Math.round(sampleRate * 0.02));
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const level = peak * threshold;
  const out: Silence[] = [];
  let silentFrom = -1;
  for (let i = 0; i < samples.length; i += win) {
    let sum = 0;
    const end = Math.min(samples.length, i + win);
    for (let k = i; k < end; k++) sum += samples[k] * samples[k];
    const rms = Math.sqrt(sum / (end - i));
    if (rms < level) {
      if (silentFrom < 0) silentFrom = i;
    } else if (silentFrom >= 0) {
      if ((i - silentFrom) / sampleRate >= minDur) out.push({ start: silentFrom / sampleRate, end: i / sampleRate });
      silentFrom = -1;
    }
  }
  if (silentFrom >= 0 && (samples.length - silentFrom) / sampleRate >= minDur)
    out.push({ start: silentFrom / sampleRate, end: samples.length / sampleRate });
  return out;
}

/**
 * Reparte la voz en escenas. Estima el inicio de cada escena por la longitud de su texto y lo encaja en la
 * pausa real más cercana (en orden, sin repetir), prefiriendo pausas largas. Si no hay pausas, se queda la estimación.
 */
export function alignScenes(texts: string[], silences: Silence[], totalS: number): { start: number; end: number }[] {
  const lens = texts.map((t) => Math.max(1, t.length));
  const sum = lens.reduce((a, b) => a + b, 0);
  // Voz real: desde el primer sonido hasta el último.
  const lead = silences[0]?.start === 0 ? silences[0].end : 0;
  const tail = silences.length && silences[silences.length - 1].end >= totalS - 0.01 ? silences[silences.length - 1].start : totalS;
  const inner = silences.filter((s) => s.start > lead + 0.05 && s.end < tail - 0.05);
  const span = Math.max(0.1, tail - lead);

  const cuts: number[] = [];
  let acc = 0;
  let from = 0;
  for (let i = 0; i < texts.length - 1; i++) {
    acc += lens[i];
    const expected = lead + (span * acc) / sum;
    let best = -1;
    let bestScore = Infinity;
    // Dejar pausas suficientes para las escenas que quedan.
    const remaining = texts.length - 2 - i;
    for (let k = from; k < inner.length - remaining; k++) {
      const mid = (inner[k].start + inner[k].end) / 2;
      const score = Math.abs(mid - expected) - Math.min(0.6, inner[k].end - inner[k].start);
      if (score < bestScore) {
        bestScore = score;
        best = k;
      }
    }
    if (best >= 0 && Math.abs((inner[best].start + inner[best].end) / 2 - expected) < span / texts.length) {
      cuts.push((inner[best].start + inner[best].end) / 2);
      from = best + 1;
    } else {
      cuts.push(Math.max(cuts[cuts.length - 1] ?? 0, expected));
    }
  }
  const bounds = [0, ...cuts, totalS];
  return texts.map((_, i) => ({ start: round3(bounds[i]), end: round3(bounds[i + 1]) }));
}

/** Momento (segundos) en que se dice cada palabra de la escena, repartido por longitud dentro de su tramo de voz. */
export function wordTimes(text: string, range: { start: number; end: number }, leadIn = 0.1, tailOut = 0.25): number[] {
  const words = text.split(/\s+/).filter(Boolean);
  const total = words.reduce((a, w) => a + w.length + 1, 0);
  const s = range.start + leadIn;
  const d = Math.max(0.2, range.end - range.start - leadIn - tailOut);
  let acc = 0;
  return words.map((w) => {
    const t = s + (d * acc) / total;
    acc += w.length + 1;
    return round3(t);
  });
}

/** Subtítulos (.srt) a partir de las escenas: grupos de 3 palabras con sus tiempos. */
export function motionCaptions(scenes: Pick<MotionScene, "say">[], timeline: { start: number; end: number }[]): CaptionSegment[] {
  const out: CaptionSegment[] = [];
  scenes.forEach((s, i) => {
    const words = s.say.split(/\s+/).filter(Boolean);
    const times = wordTimes(s.say, timeline[i]);
    for (let k = 0; k < words.length; k += 3) {
      const end = k + 3 < words.length ? times[k + 3] : timeline[i].end - 0.05;
      if (end > times[k]) out.push({ start: times[k], end: round3(end), text: words.slice(k, k + 3).join(" ") });
    }
  });
  return out;
}

/** Normaliza una palabra para compararla con las resaltadas (sin signos ni mayúsculas). */
export function normWord(w: string): string {
  return w
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}%€$]/gu, "");
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}

// ---------------------------------------------------------------------------
// Guion visual sin IA: reparte el guion en frases y elige plantillas sencillas
// ---------------------------------------------------------------------------
function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[,;:.]$/, "")}…`;
}

/** Plantilla por defecto de un tipo, rellenada a partir de lo que dice la escena. */
export function defaultTemplate(type: TemplateType, say: string): SceneTemplate {
  const words = say.replace(/[¿?¡!.,;:"«»]/g, "").split(/\s+/).filter(Boolean);
  const head = (n: number, max: number) => clip(words.slice(0, n).join(" ") || "Mira esto", max);
  switch (type) {
    case "hook":
      return { type, title: head(6, 40) };
    case "impact":
      return { type, line1: head(2, 24).toUpperCase(), line2: clip(words.slice(2, 4).join(" "), 24).toUpperCase() || undefined };
    case "number":
      return { type, value: Number(/\d+([.,]\d+)?/.exec(say)?.[0]?.replace(",", ".") ?? 3), label: head(5, 40) };
    case "checklist":
      return { type, title: head(4, 40), items: [head(3, 32), clip(words.slice(3, 6).join(" ") || "Paso 2", 32)] };
    case "chat":
      return { type, header: "Mensaje nuevo", message: clip(say, 90) };
    case "progress":
      return { type, label: head(5, 40) };
    case "choice":
      return { type, question: clip(say, 50), no: "No", yes: "¡Sí!" };
    case "timeline":
      return { type, items: [{ time: "Antes", label: head(3, 30) }, { time: "Ahora", label: clip(words.slice(3, 6).join(" ") || "Después", 30) }] };
    case "quote":
      return { type, text: clip(say, 120) };
  }
}

/** Reparte el guion en escenas (máx. 8): portada, frases con impacto o dato, y pregunta final. */
export function storyboardFromScript(title: string, script: string, tone: Tone): Storyboard {
  const sentences = script
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const merged: string[] = [];
  for (const s of sentences) {
    const last = merged[merged.length - 1];
    if (last && (last.length < 40 || merged.length >= 8) && last.length + s.length < 280) merged[merged.length - 1] = `${last} ${s}`;
    else merged.push(s);
  }
  const says = (merged.length ? merged : [title]).slice(0, 8).map((s) => clip(s, 300));
  const middle: TemplateType[] = ["impact", "quote", "checklist", "impact", "quote", "progress"];
  const scenes = says.map((say, i): MotionScene => {
    const type: TemplateType =
      i === 0 ? "hook" : i === says.length - 1 && /\?/.test(say) ? "choice" : middle[(i - 1) % middle.length];
    const template = i === 0 ? { type: "hook" as const, title: clip(title, 40) } : defaultTemplate(type, say);
    return { say, template, highlight: [] };
  });
  if (scenes.length === 1) scenes.push({ say: "¿Qué opinas? Cuéntamelo en comentarios.", template: defaultTemplate("choice", "¿Te gustó?"), highlight: ["comentarios"] });
  return { tone, voice: TONES[tone].defaultVoice, scenes };
}
