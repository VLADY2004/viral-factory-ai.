import { describe, expect, it, vi } from "vitest";
import {
  autoRecipeSchema,
  buildTimeline,
  captionsFromScenes,
  clipTimeAt,
  kenBurnsScale,
  splitScriptIntoScenes,
  voiceUrls,
} from "@/lib/media/auto-recipe";
import { DEFAULT_SUBTITLE_STYLE } from "@/lib/media/edit-recipe";
import { speakableText } from "@/lib/media/tts";
import { mapPixabayHit, pickRendition, PixabayProvider, safeCdnUrl } from "@/server/adapters/stock/pixabay";
import { StockError } from "@/server/adapters/stock/types";
import { parseAiOutput } from "@/server/ai/schemas";

describe("escenas y línea de tiempo", () => {
  it("reparte el guion en escenas sin IA y quita etiquetas como «Gancho:»", () => {
    const scenes = splitScriptIntoScenes("Gancho: ¿Sabías esto? El café no deshidrata. Bebe agua igualmente. ¡Síguenos!");
    expect(scenes.length).toBeGreaterThanOrEqual(1);
    expect(scenes.map((s) => s.text).join(" ")).not.toMatch(/Gancho:/);
    expect(scenes.every((s) => s.query === "")).toBe(true);
    expect(splitScriptIntoScenes("   ")).toEqual([]);
  });

  it("limita el número de escenas", () => {
    const long = Array.from({ length: 40 }, (_, i) => `Frase número ${i} con algo de texto para alargar.`).join(" ");
    expect(splitScriptIntoScenes(long).length).toBeLessThanOrEqual(8);
  });

  it("la línea de tiempo encadena escenas con pausa", () => {
    const t = buildTimeline([2, 3], 0.3);
    expect(t[0]).toEqual({ start: 0, end: 2.3 });
    expect(t[1].start).toBe(2.3);
    expect(t[1].end).toBeCloseTo(5.7);
  });

  it("los subtítulos caen dentro de la voz de cada escena", () => {
    const caps = captionsFromScenes([{ text: "Hola a todos" }, { text: "Segunda escena con más texto del que cabe en una línea corta" }], [1.5, 3]);
    expect(caps[0].start).toBe(0);
    expect(caps.every((c) => c.end > c.start)).toBe(true);
    expect(caps[caps.length - 1].end).toBeLessThanOrEqual(1.8 + 3 + 0.001);
  });

  it("el clip se repite si la voz dura más y el zoom va de 1 a 1.08", () => {
    expect(clipTimeAt(1, 4)).toBe(1);
    expect(clipTimeAt(5, 4)).toBeLessThan(4);
    expect(kenBurnsScale(0)).toBe(1);
    expect(kenBurnsScale(2)).toBeCloseTo(1.08);
  });

  it("las voces se descargan de Hugging Face (rhasspy/piper-voices)", () => {
    expect(voiceUrls("es_MX-claude-high").model).toBe(
      "https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_MX/claude/high/es_MX-claude-high.onnx",
    );
  });

  it("la voz no lee emojis, enlaces ni almohadillas", () => {
    expect(speakableText("Hola 👋 #shorts mira https://x.com/a ya")).toBe("Hola shorts mira ya");
  });
});

describe("receta del vídeo automático", () => {
  const clip = { provider: "pixabay", id: "1", pageUrl: "https://pixabay.com/videos/id-1/", author: "a", width: 720, height: 1280, durationS: 5 };
  const base = {
    v: 1,
    kind: "auto",
    voice: { engine: "piper", id: "es_MX-claude-high", synthetic: true },
    scenes: [{ text: "Hola", durationS: 2, clip }],
    output: { width: 720, height: 1280, container: "mp4", videoCodec: "avc", audioCodec: "aac" },
    subtitles: { burned: true, style: DEFAULT_SUBTITLE_STYLE },
  };
  it("acepta una receta válida", () => expect(autoRecipeSchema.safeParse(base).success).toBe(true));
  it("exige declarar la voz como sintética", () =>
    expect(autoRecipeSchema.safeParse({ ...base, voice: { ...base.voice, synthetic: false } }).success).toBe(false));
  it("rechaza voces no incluidas (licencias no revisadas)", () =>
    expect(autoRecipeSchema.safeParse({ ...base, voice: { ...base.voice, id: "en_US-otra" } }).success).toBe(false));
});

describe("escenas propuestas por la IA", () => {
  it("valida la respuesta y rechaza búsquedas con símbolos", () => {
    const ok = parseAiOutput("scenes", '{"scenes":[{"text":"Uno","query":"forest"},{"text":"Dos","query":"city night"}]}');
    expect(ok.scenes).toHaveLength(2);
    expect(() =>
      parseAiOutput("scenes", '{"scenes":[{"text":"Uno","query":"<script>"},{"text":"Dos","query":"city"}]}'),
    ).toThrow();
  });
});

describe("adaptador de Pixabay", () => {
  const hit = {
    id: 123,
    pageURL: "https://pixabay.com/videos/id-123/",
    tags: "forest, night",
    duration: 12,
    user: "autor",
    videos: {
      large: { url: "https://cdn.pixabay.com/video/2020/01/01/123-large.mp4", width: 3840, height: 2160, size: 80_000_000 },
      medium: { url: "https://cdn.pixabay.com/video/2020/01/01/123-medium.mp4", width: 2560, height: 1440, size: 20_000_000 },
      small: { url: "https://cdn.pixabay.com/video/2020/01/01/123-small.mp4", width: 1280, height: 720, size: 5_000_000, thumbnail: "https://cdn.pixabay.com/video/2020/01/01/123-small.jpg" },
      tiny: { url: "https://cdn.pixabay.com/video/2020/01/01/123-tiny.mp4", width: 960, height: 540, size: 2_000_000 },
    },
  };

  it("solo acepta archivos .mp4 de https://cdn.pixabay.com", () => {
    expect(safeCdnUrl("https://cdn.pixabay.com/video/a/b-1_tiny.mp4?x=1")).toBe("https://cdn.pixabay.com/video/a/b-1_tiny.mp4");
    expect(safeCdnUrl("https://evil.example/video/a.mp4")).toBeNull();
    expect(safeCdnUrl("http://cdn.pixabay.com/video/a.mp4")).toBeNull();
    expect(safeCdnUrl("https://cdn.pixabay.com:8443/video/a.mp4")).toBeNull();
    expect(safeCdnUrl("https://cdn.pixabay.com/video/a.html")).toBeNull();
  });

  it("elige la versión más ligera que sirve para 9:16 y descarta > 60 MB", () => {
    // 960×540 necesitaría ampliar ×2,37 (demasiado); 1280×720, ×1,78 (vale).
    expect(pickRendition(hit.videos)?.width).toBe(1280);
    expect(pickRendition({ large: hit.videos.large })).toBeNull();
  });

  it("convierte un resultado en un clip con miniatura y créditos", () => {
    const c = mapPixabayHit(hit)!;
    expect(c).toMatchObject({ provider: "pixabay", id: "123", author: "autor", durationS: 12, fileUrl: "https://cdn.pixabay.com/video/2020/01/01/123-small.mp4" });
    expect(c.thumbnailUrl).toMatch(/^https:\/\/cdn\.pixabay\.com\//);
  });

  it("primero los verticales y errores claros si la clave falla", async () => {
    const vertical = { ...hit, id: 9, videos: { small: { url: "https://cdn.pixabay.com/video/v.mp4", width: 720, height: 1280, size: 1 } } };
    const fetchOk = vi.fn(async () => new Response(JSON.stringify({ hits: [hit, vertical] }), { status: 200 }));
    const clips = await new PixabayProvider("k", fetchOk as unknown as typeof fetch).search("forest");
    expect(clips[0].id).toBe("9");
    const url = new URL((fetchOk.mock.calls[0] as unknown as [string])[0]);
    expect(url.searchParams.get("safesearch")).toBe("true");

    const fetchBad = vi.fn(async () => new Response("[ERROR 400] Invalid or missing API key", { status: 400 }));
    await expect(new PixabayProvider("k", fetchBad as unknown as typeof fetch).search("x")).rejects.toMatchObject({ kind: "invalid_key" });
    await expect(new PixabayProvider("", fetchOk as unknown as typeof fetch).search("x")).rejects.toBeInstanceOf(StockError);
  });
});
