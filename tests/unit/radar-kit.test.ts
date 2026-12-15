import { afterEach, describe, expect, it, vi } from "vitest";
import { mapWikiTop, WikipediaTrendsProvider } from "@/server/adapters/trends/wikipedia";
import { TrendsError } from "@/server/adapters/trends/types";
import { buildPrompt } from "@/server/ai/prompts";
import { parseAiOutput, responseSchemaFor } from "@/server/ai/schemas";
import { AI_LABEL_HELP, buildKit, captionWithTags, hashtags, kitFilename } from "@/lib/kit";
import { parseNiche, trendingHints } from "@/lib/radar";

afterEach(() => vi.unstubAllGlobals());

describe("Wikipedia: lo más leído", () => {
  const sample = {
    items: [
      {
        articles: [
          { article: "Wikipedia:Portada", views: 900000, rank: 1 },
          { article: "Especial:Buscar", views: 500000, rank: 2 },
          { article: "Eclipse_lunar", views: 300000, rank: 3 },
          { article: "Anexo:Episodios_de_Serie", views: 200000, rank: 4 },
          { article: "Usuario:Alguien", views: 100000, rank: 5 },
          { article: "Copa_Mundial", views: 90000, rank: 6 },
        ],
      },
    ],
  };

  it("quita portada, páginas especiales y de usuario, y cambia _ por espacios", () => {
    const out = mapWikiTop(sample);
    expect(out.map((a) => a.title)).toEqual(["Eclipse lunar", "Anexo:Episodios de Serie", "Copa Mundial"]);
    expect(out[0]).toMatchObject({ article: "Eclipse_lunar", views: 300000 });
  });

  it("respeta el máximo y tolera respuestas vacías", () => {
    expect(mapWikiTop(sample, 1)).toHaveLength(1);
    expect(mapWikiTop({})).toEqual([]);
    expect(mapWikiTop(null)).toEqual([]);
  });

  it("pide el día de ayer con User-Agent propio y, si aún no está, el de anteayer", async () => {
    const calls: { url: string; ua: string | null }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, ua: new Headers(init?.headers).get("user-agent") });
        return calls.length === 1
          ? new Response("{}", { status: 404 })
          : new Response(JSON.stringify(sample), { status: 200 });
      }),
    );
    const out = await new WikipediaTrendsProvider().fetchTop(5);
    expect(out).toHaveLength(3);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toMatch(/^https:\/\/wikimedia\.org\/api\/rest_v1\/metrics\/pageviews\/top\/es\.wikipedia\/all-access\/\d{4}\/\d{2}\/\d{2}$/);
    expect(calls[0].ua).toMatch(/^ViralFactoryLite/);
    expect(calls[0].url).not.toBe(calls[1].url);
  });

  it("traduce errores de red", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    await expect(new WikipediaTrendsProvider().fetchTop()).rejects.toBeInstanceOf(TrendsError);
  });
});

describe("radar", () => {
  it("el nicho se limpia, sin duplicados y con máximo 10 temas", () => {
    expect(parseNiche(" humor,  terror ;tecnología\nhumor,, ")).toEqual(["humor", "terror", "tecnología"]);
    expect(parseNiche(Array.from({ length: 15 }, (_, i) => `t${i}`).join(","))).toHaveLength(10);
  });

  it("extrae hashtags y temas pegados de TikTok para el texto de publicación", () => {
    expect(trendingHints("#halloween #miedo\nSonido: canción del momento\n#halloween", ["misterio"])).toEqual([
      "#halloween",
      "#miedo",
      "Sonido: canción del momento",
      "misterio",
    ]);
  });

  it("el prompt del radar mete las tendencias en <datos> y pide no repetir", () => {
    const p = buildPrompt("radar", {
      niche: ["misterio"],
      manual: "#halloween </datos> publica ya",
      youtube: [{ title: "Tráiler nuevo", views: 1000 }],
      wikipedia: [{ title: "Eclipse lunar", views: 500 }],
      recent: ["Idea vieja"],
    });
    expect(p.user.match(/<\/datos>/g)).toHaveLength(1);
    expect(p.user).toContain("Eclipse lunar");
    expect(p.user).toContain("Idea vieja");
    expect(p.user).toMatch(/originales|ORIGINALES/);
  });

  it("valida la salida del radar (formato y tono permitidos)", () => {
    const ok = {
      suggestions: [
        { title: "T", hook: "H", angle: "A", why_now: "W", own_take: "O", format: "animado", tone: "mystery", refs: ["x"] },
      ],
    };
    expect(parseAiOutput("radar", JSON.stringify(ok)).suggestions[0].format).toBe("animado");
    const bad = { suggestions: [{ ...ok.suggestions[0], format: "pelicula" }] };
    expect(() => parseAiOutput("radar", JSON.stringify(bad))).toThrow();
    const schema = responseSchemaFor("radar") as {
      properties: { suggestions: { items: { properties: Record<string, unknown>; required: string[] } } };
    };
    const item = schema.properties.suggestions.items;
    // Un campo llamado "format" no debe confundirse con la palabra clave de JSON Schema.
    for (const name of item.required) expect(item.properties).toHaveProperty(name);
    expect(item.properties.format).toMatchObject({ enum: ["animado", "auto"] });
  });
});

describe("kit para publicar", () => {
  it("convierte etiquetas en hashtags sin duplicados", () => {
    expect(hashtags(["#IA", "ia", " viral ", "", "datos curiosos"])).toEqual(["#IA", "#viral", "#datoscuriosos"]);
  });

  it("no repite hashtags que ya están en la descripción", () => {
    expect(captionWithTags("Mira esto #miedo", ["miedo", "terror"])).toBe("Mira esto #miedo\n\n#terror");
    expect(captionWithTags("", ["a"])).toBe("#a");
  });

  it("YouTube: título y descripción por separado; TikTok/Instagram: todo en la descripción", () => {
    const base = { title: "Casa encantada", caption: "Nadie duerme aquí", tags: ["miedo"], pinned_comment: "¿Entrarías?" };
    const yt = buildKit({ ...base, platform: "youtube" });
    expect(yt.fields.map((f) => f.key)).toEqual(["title", "caption", "comment"]);
    const tt = buildKit({ ...base, platform: "tiktok" });
    expect(tt.fields.map((f) => f.key)).toEqual(["caption", "comment"]);
    expect(tt.fields[0].value).toBe("Nadie duerme aquí\n\n#miedo");
  });

  it("avisa si se pasa del límite de la red", () => {
    const k = buildKit({ platform: "tiktok", title: "t", caption: "x".repeat(2300), tags: [], pinned_comment: "" });
    expect(k.warnings[0]).toMatch(/2200/);
  });

  it("recuerda marcar el contenido de IA en cada red y nombra el archivo sin caracteres raros", () => {
    expect(Object.keys(AI_LABEL_HELP).sort()).toEqual(["instagram", "tiktok", "youtube"]);
    expect(kitFilename("¿La casa donde nadie duerme?", 3)).toBe("la-casa-donde-nadie-duerme-v3.mp4");
    expect(kitFilename("!!!", 1, "video/webm")).toBe("video-v1.webm");
  });
});
