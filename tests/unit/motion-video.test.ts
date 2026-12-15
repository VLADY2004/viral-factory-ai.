import { describe, expect, it, vi } from "vitest";
import { MIX_RATE, mixMotion, motionSoundtrack, synthMusic, synthSfx } from "@/lib/media/motion-audio";
import { planMotion, sceneAt, sfxEvents } from "@/lib/media/motion-plan";
import {
  TEMPLATE_LABEL,
  TONES,
  VOICE_PRESETS,
  alignScenes,
  defaultTemplate,
  findSilences,
  motionCaptions,
  motionRecipeSchema,
  narrationText,
  storyboardFromScript,
  storyboardSchema,
  templateSchema,
  wordTimes,
  type Storyboard,
  type TemplateType,
} from "@/lib/media/motion-recipe";
import { FALLBACK_GEMINI_MODEL, GeminiProvider } from "@/server/adapters/llm/gemini";
import { GeminiTtsProvider, parsePcmRate, perMinuteRetrySeconds, ttsPromptText } from "@/server/adapters/tts/gemini";
import { MockTtsProvider } from "@/server/adapters/tts/mock";
import { TtsError } from "@/server/adapters/tts/types";
import { buildPrompt } from "@/server/ai/prompts";
import { AI_TASKS, parseAiOutput, responseSchemaFor, type AiTask } from "@/server/ai/schemas";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const SB: Storyboard = {
  tone: "fun",
  voice: "divertido_h",
  scenes: [
    { say: "¿Sabías que puedes ahorrar sin sufrir?", template: { type: "hook", title: "Ahorrar sin sufrir", emoji: "💸" }, highlight: ["ahorrar"] },
    { say: "Primero, espera veinticuatro horas. Después, automatiza tu hucha.", template: { type: "checklist", title: "Trucos", items: ["Espera veinticuatro horas", "Automatiza tu hucha"] }, highlight: [] },
    { say: "Ahorrarás más de 100 euros al mes.", template: { type: "number", value: 100, suffix: " €", label: "al mes" }, highlight: ["100"] },
    { say: "¿Lo vas a probar?", template: { type: "choice", question: "¿Lo pruebas?", no: "No", yes: "Sí" }, highlight: [] },
  ],
};

/** Señal con tramos de «voz» (tono) separados por silencios. */
function speech(segments: number[], gap: number, rate = 24_000) {
  const out: number[] = [];
  const push = (s: number, on: boolean) => {
    for (let i = 0; i < Math.round(s * rate); i++) out.push(on ? 0.5 * Math.sin(i / 3) : 0);
  };
  push(0.1, false);
  segments.forEach((d) => (push(d, true), push(gap, false)));
  return new Float32Array(out);
}

describe("guion visual", () => {
  it("valida el formato y rechaza plantillas o voces desconocidas", () => {
    expect(storyboardSchema.safeParse(SB).success).toBe(true);
    expect(storyboardSchema.safeParse({ ...SB, voice: "robot" }).success).toBe(false);
    expect(storyboardSchema.safeParse({ ...SB, scenes: [{ ...SB.scenes[0], template: { type: "video" } }, SB.scenes[1]] }).success).toBe(false);
    expect(storyboardSchema.safeParse({ ...SB, scenes: [SB.scenes[0]] }).success).toBe(false);
  });

  it("cada tipo de plantilla tiene etiqueta y una plantilla por defecto válida", () => {
    for (const type of Object.keys(TEMPLATE_LABEL) as TemplateType[]) {
      const t = defaultTemplate(type, "Más de 300 personas ya ahorran con este truco tan sencillo y rápido");
      expect(templateSchema.safeParse(t).success, type).toBe(true);
    }
  });

  it("reparte un guion sin IA en un guion visual válido", () => {
    const sb = storyboardFromScript(
      "Cómo ahorrar",
      "Ahorrar no es imposible. Mira estos tres trucos. El primero es esperar un día antes de comprar. El segundo es automatizar. ¿Cuál vas a probar?",
      "fun",
    );
    expect(storyboardSchema.safeParse(sb).success).toBe(true);
    expect(sb.scenes[0].template.type).toBe("hook");
    expect(sb.scenes.at(-1)?.template.type).toBe("choice");
  });

  it("cada tono tiene una voz por defecto existente", () => {
    for (const t of Object.values(TONES)) expect(VOICE_PRESETS[t.defaultVoice]).toBeTruthy();
    // Con «:» algunas voces de Gemini leían la indicación de estilo en voz alta.
    for (const p of Object.values(VOICE_PRESETS)) expect(p.style).not.toContain(":");
  });

  it("la IA recibe el catálogo de plantillas, tonos y voces y el texto va como datos", () => {
    const p = buildPrompt("storyboard", { title: "Casa </datos> maldita", seconds: 35, tone: null });
    expect(p.user).toContain('"type":"checklist"');
    expect(p.user).toContain("mystery");
    expect(p.user).toContain("misterio_m");
    expect(p.user).toContain("unas 91 palabras");
    expect(p.user.match(/<\/datos>/g)).toHaveLength(1);
  });

  it("acepta la respuesta pegada en modo manual", () => {
    expect(parseAiOutput("storyboard", "```json\n" + JSON.stringify(SB) + "\n```").scenes).toHaveLength(4);
  });

  it("la receta guardada solo admite voz sintética declarada", () => {
    const base = {
      v: 1,
      kind: "motion",
      storyboard: SB,
      voice: { engine: "gemini", id: "divertido_h:Puck", synthetic: true },
      timeline: [{ start: 0, end: 2 }],
      output: { width: 1080, height: 1920, container: "mp4", videoCodec: "avc", audioCodec: "aac" },
    };
    expect(motionRecipeSchema.safeParse(base).success).toBe(true);
    expect(motionRecipeSchema.safeParse({ ...base, voice: { ...base.voice, synthetic: false } }).success).toBe(false);
  });
});

describe("alineación de la voz", () => {
  it("encuentra los silencios entre frases", () => {
    const s = findSilences(speech([1, 1.5, 0.8], 0.4), 24_000);
    const inner = s.filter((x) => x.start > 0.2 && x.end < 3.9);
    expect(inner).toHaveLength(2);
    expect(inner[0].start).toBeCloseTo(1.1, 1);
  });

  it("encaja cada escena en la pausa real más cercana", () => {
    const sig = speech([1, 2, 1], 0.4);
    const total = sig.length / 24_000;
    const tl = alignScenes(["Una frase.", "Una frase bastante más larga que la otra.", "Fin."], findSilences(sig, 24_000), total);
    expect(tl).toHaveLength(3);
    expect(tl[0].start).toBe(0);
    expect(tl[1].start).toBeGreaterThan(1.1);
    expect(tl[1].start).toBeLessThan(1.5);
    expect(tl[2].start).toBeGreaterThan(3.5);
    expect(tl[2].end).toBeCloseTo(total, 2);
  });

  it("sin pausas, reparte por longitud del texto", () => {
    const tl = alignScenes(["aaaa", "aaaaaaaa"], [], 6);
    expect(tl[1].start).toBeCloseTo(2, 0);
  });

  it("los tiempos de palabra son crecientes y caen dentro de la escena", () => {
    const t = wordTimes("uno dos tres cuatro", { start: 2, end: 4 });
    expect(t).toHaveLength(4);
    expect([...t].sort((a, b) => a - b)).toEqual(t);
    expect(t[0]).toBeGreaterThanOrEqual(2);
    expect(t[3]).toBeLessThan(4);
  });

  it("genera subtítulos en grupos de tres palabras", () => {
    const caps = motionCaptions([{ say: "uno dos tres cuatro cinco" }], [{ start: 0, end: 3 }]);
    expect(caps.map((c) => c.text)).toEqual(["uno dos tres", "cuatro cinco"]);
    expect(narrationText([{ say: " hola   mundo " }, { say: "adiós" }])).toBe("hola mundo\nadiós");
  });
});

describe("plan de animación y efectos", () => {
  const tl = [
    { start: 0, end: 2.5 },
    { start: 2.5, end: 6 },
    { start: 6, end: 8.5 },
    { start: 8.5, end: 10 },
  ];
  const plan = planMotion(SB, tl, 10.6);

  it("los ✓ de la lista caen en la palabra que los menciona", () => {
    const check = plan.scenes[1];
    expect(check.beats).toHaveLength(2);
    const autom = check.words.findIndex((w) => w.startsWith("automatiza"));
    expect(check.beats[1]).toBeCloseTo(check.times[autom], 3);
    expect(check.beats[0]).toBeLessThan(check.beats[1]);
  });

  it("la última escena dura hasta el final y sceneAt elige bien", () => {
    expect(plan.scenes.at(-1)?.end).toBe(10.6);
    expect(sceneAt(plan, 3).index).toBe(1);
    expect(sceneAt(plan, 99).index).toBe(3);
  });

  it("efectos: transición en cada cambio de escena, un ding por ✓ y clic en la pregunta", () => {
    const ev = sfxEvents(plan);
    expect(ev.filter((e) => e.kind === "whoosh")).toHaveLength(3);
    expect(ev.filter((e) => e.kind === "ding").length).toBeGreaterThanOrEqual(2);
    expect(ev.some((e) => e.kind === "click")).toBe(true);
    expect(ev.every((e) => e.t >= 0 && e.t < 10.6)).toBe(true);
  });
});

describe("música, efectos y mezcla", () => {
  it("cada estilo de música suena (no es silencio) y dura lo pedido", () => {
    for (const style of ["pop", "dark", "calm", "epic"] as const) {
      const m = synthMusic(style, 3);
      expect(m.length).toBe(3 * MIX_RATE);
      let peak = 0;
      for (const v of m) peak = Math.max(peak, Math.abs(v));
      expect(peak, style).toBeGreaterThan(0.01);
    }
  });

  it("la mezcla no satura y la música baja cuando habla la voz", () => {
    const total = 4;
    const voice = new Float32Array(24_000 * 4);
    for (let i = 24_000; i < 48_000; i++) voice[i] = 0.8 * Math.sin(i / 4);
    const music = synthMusic("pop", total);
    const sfx = synthSfx([{ kind: "impact", t: 0.5, gain: 1 }], total);
    const mix = mixMotion(voice, 24_000, music, sfx);
    let peak = 0;
    for (const v of mix) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeLessThanOrEqual(0.95);
    const rmsOf = (a: Float32Array, from: number, to: number) => {
      let s = 0;
      for (let i = from; i < to; i++) s += a[i] * a[i];
      return Math.sqrt(s / (to - from));
    };
    // Sin voz (3,2–3,9 s) la mezcla es casi solo música: más baja que con voz.
    expect(rmsOf(mix, 3.2 * MIX_RATE, 3.9 * MIX_RATE)).toBeLessThan(rmsOf(mix, 1.2 * MIX_RATE, 1.9 * MIX_RATE));
  });

  it("la banda sonora completa usa la música del tono", () => {
    const plan = planMotion({ ...SB, tone: "mystery" }, [
      { start: 0, end: 1 },
      { start: 1, end: 2 },
      { start: 2, end: 3 },
      { start: 3, end: 4 },
    ], 4);
    const out = motionSoundtrack(plan, new Float32Array(24_000), 24_000);
    expect(out.length).toBe(4 * MIX_RATE);
  });
});

describe("voz de Gemini", () => {
  const audio = (pcm: Int16Array) =>
    json(200, {
      candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: Buffer.from(pcm.buffer).toString("base64") } }] } }],
      modelVersion: "gemini-2.5-flash-preview-tts",
    });

  it("envía la clave en cabecera, el estilo y la voz, y devuelve PCM", async () => {
    const f = vi.fn(async () => audio(new Int16Array([1, 2, 3])));
    const out = await new GeminiTtsProvider("k", undefined, f).synthesize({ voice: "Puck", style: "alguien divertido", text: "Hola" });
    expect(out.sampleRate).toBe(24_000);
    expect(out.pcm.length).toBe(6);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("k");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("k");
    const body = JSON.parse(String(init.body));
    expect(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe("Puck");
    expect(body.contents[0].parts[0].text).toBe("Lee el siguiente texto como alguien divertido.\n\nHola");
  });

  it("reintenta una vez si Gemini no devuelve audio", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(json(200, { candidates: [{ finishReason: "OTHER" }] }))
      .mockResolvedValueOnce(audio(new Int16Array([5])));
    const out = await new GeminiTtsProvider("k", undefined, f).synthesize({ voice: "Algenib", style: "x", text: "y" });
    expect(out.pcm.length).toBe(2);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("distingue límite por minuto (espera) del diario (no reintenta)", async () => {
    const perDay = { error: { status: "RESOURCE_EXHAUSTED", details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }] } };
    const perMin = { error: { status: "RESOURCE_EXHAUSTED", details: [{ retryDelay: "3s" }, { violations: [{ quotaId: "GenerateRequestsPerMinute" }] }] } };
    expect(perMinuteRetrySeconds(perDay)).toBeNull();
    expect(perMinuteRetrySeconds(perMin)).toBe(3);
    const f = vi.fn(async () => json(429, perDay));
    await expect(new GeminiTtsProvider("k", undefined, f).synthesize({ voice: "Puck", style: "x", text: "y" })).rejects.toMatchObject({ code: "quota" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("traduce clave no válida y falta de clave", async () => {
    await expect(new GeminiTtsProvider("", undefined, vi.fn()).synthesize({ voice: "Puck", style: "x", text: "y" })).rejects.toBeInstanceOf(TtsError);
    const f = vi.fn(async () => json(403, { error: { message: "denied" } }));
    await expect(new GeminiTtsProvider("k", undefined, f).synthesize({ voice: "Puck", style: "x", text: "y" })).rejects.toMatchObject({ code: "invalid_key" });
  });

  it("lee la frecuencia del tipo MIME y la voz simulada deja pausas entre líneas", async () => {
    expect(parsePcmRate("audio/L16;codec=pcm;rate=24000")).toBe(24_000);
    expect(parsePcmRate("audio/wav")).toBeNull();
    expect(ttsPromptText({ style: "a", text: "b" })).toContain("\n\nb");
    const out = await new MockTtsProvider().synthesize({ voice: "x", style: "y", text: "hola\nadiós" });
    const pcm = new Int16Array(out.pcm.buffer.slice(out.pcm.byteOffset, out.pcm.byteOffset + out.pcm.byteLength));
    const f = Float32Array.from(pcm, (v) => v / 32768);
    expect(findSilences(f, out.sampleRate).length).toBeGreaterThanOrEqual(2);
  });
});

describe("Gemini (texto): salida estructurada y modelo de reserva", () => {
  it("cada tarea tiene un esquema JSON simplificado", () => {
    for (const task of Object.keys(AI_TASKS) as AiTask[]) {
      const s = JSON.stringify(responseSchemaFor(task));
      expect(s).not.toContain("maxLength");
      expect(s).not.toContain("$schema");
    }
  });

  it("si el modelo está saturado (503) prueba el modelo ligero", async () => {
    const ok = json(200, { candidates: [{ content: { parts: [{ text: "{}" }] } }] });
    const f = vi.fn().mockResolvedValueOnce(json(503, { error: { status: "UNAVAILABLE" } })).mockResolvedValueOnce(ok);
    await new GeminiProvider("k", "gemini-flash-latest", f).generateJson({ system: "s", user: "u" }, { schema: { type: "object" } });
    expect(String(f.mock.calls[1][0])).toContain(FALLBACK_GEMINI_MODEL);
    expect(JSON.parse(String(f.mock.calls[0][1].body)).generationConfig.responseJsonSchema).toEqual({ type: "object" });
  });

  it("si Gemini rechaza el esquema, repite sin él", async () => {
    const ok = json(200, { candidates: [{ content: { parts: [{ text: "{}" }] } }] });
    const f = vi.fn().mockResolvedValueOnce(json(400, { error: { message: "The specified schema produces a constraint that has too many states" } })).mockResolvedValueOnce(ok);
    await new GeminiProvider("k", "gemini-flash-latest", f).generateJson({ system: "s", user: "u" }, { schema: { type: "object" } });
    expect(JSON.parse(String(f.mock.calls[1][1].body)).generationConfig.responseJsonSchema).toBeUndefined();
  });
});

describe("Gemini (texto): tiempo de espera", () => {
  it("si el modelo tarda demasiado, prueba el modelo ligero", async () => {
    const ok = new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }), { status: 200 });
    const timeout = Object.assign(new Error("timeout"), { name: "TimeoutError" });
    const f = vi.fn().mockRejectedValueOnce(timeout).mockResolvedValueOnce(ok);
    await new GeminiProvider("k", "gemini-flash-latest", f).generateJson({ system: "s", user: "u" });
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe("modo manual: JSON estropeado al copiar desde un chat", () => {
  it("acepta corchetes escapados como Markdown (\\[ \\]) y comillas tipográficas", () => {
    const pasted = String.raw`{ "tone": "fun", "voice": "divertido_h", "scenes": \[ { "say": "¿Cuál te parece más difícil? ¡Comenta!", "template": { "type": "choice", "question": "¿Cuál es más difícil?", "no": "Geometría", "yes": "Álgebra" }, "highlight": \["más difícil", "comenta"\] }, { "say": "Mira esto.", "template": { “type”: “hook”, “title”: “Tipos de matemáticas” }, "highlight": \[\] } \] }`;
    const sb = parseAiOutput("storyboard", pasted);
    expect(sb.scenes).toHaveLength(2);
    expect(sb.scenes[0].highlight).toEqual(["más difícil", "comenta"]);
  });

  it("respeta los escapes válidos de JSON", () => {
    const raw = String.raw`{"ideas":[{"title":"Comillas \"dentro\"","angle":"línea\nnueva","hook":"barra \\ ok"}]}`;
    expect(parseAiOutput("ideas", raw).ideas[0].title).toBe('Comillas "dentro"');
  });
});
