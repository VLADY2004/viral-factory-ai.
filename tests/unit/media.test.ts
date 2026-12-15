import { describe, expect, it } from "vitest";
import {
  activeSegment,
  captionSchema,
  normalizeSegments,
  shiftSegmentsToTrim,
  splitLongSegments,
  toSrt,
  toVtt,
  wrapCaption,
} from "@/lib/media/captions";
import { chooseOutputSize, clampTrim, computeVerticalCrop, editRecipeSchema, TARGET_RATIO } from "@/lib/media/edit-recipe";

describe("computeVerticalCrop", () => {
  it("recorta los laterales de un vídeo horizontal y respeta 9:16", () => {
    const c = computeVerticalCrop(1920, 1080, 0.5);
    expect(c.height).toBe(1080);
    expect(c.width).toBe(606);
    expect(Math.abs(c.width / c.height - TARGET_RATIO)).toBeLessThan(0.01);
    expect(c.x).toBe(656);
    expect(c.y).toBe(0);
  });

  it("el encuadre se desplaza de izquierda (0) a derecha (1) sin salirse", () => {
    expect(computeVerticalCrop(1920, 1080, 0).x).toBe(0);
    const right = computeVerticalCrop(1920, 1080, 1);
    expect(right.x + right.width).toBeLessThanOrEqual(1920);
    expect(computeVerticalCrop(1920, 1080, 5).x).toBe(right.x); // se limita a 1
  });

  it("un vídeo más alto que 9:16 se recorta arriba y abajo", () => {
    const c = computeVerticalCrop(1080, 2400, 0.5);
    expect(c).toMatchObject({ x: 0, width: 1080, height: 1920 });
    expect(c.y).toBe(240);
  });

  it("un vídeo ya 9:16 no se recorta", () => {
    expect(computeVerticalCrop(720, 1280)).toEqual({ x: 0, y: 0, width: 720, height: 1280 });
  });

  it("las coordenadas son pares (lo exigen los codificadores)", () => {
    const c = computeVerticalCrop(1279, 721, 0.37);
    for (const n of [c.x, c.y, c.width, c.height]) expect(n % 2).toBe(0);
  });

  it("rechaza dimensiones no válidas", () => {
    expect(() => computeVerticalCrop(0, 100)).toThrow();
  });
});

describe("chooseOutputSize y clampTrim", () => {
  it("usa 1080×1920 solo si hay detalle suficiente", () => {
    expect(chooseOutputSize({ x: 0, y: 0, width: 1080, height: 1920 })).toEqual({ width: 1080, height: 1920 });
    expect(chooseOutputSize({ x: 0, y: 0, width: 606, height: 1080 })).toEqual({ width: 720, height: 1280 });
  });

  it("limita el recorte a la duración del clip y al máximo permitido", () => {
    expect(clampTrim(-3, 500, 400, 180)).toEqual({ start: 0, end: 180 });
    expect(clampTrim(10, 5, 60, 180)).toEqual({ start: 10, end: 10.5 });
    expect(clampTrim(100, 120, 30, 180)).toEqual({ start: 29.5, end: 30 });
  });
});

describe("subtítulos", () => {
  const segs = [
    { start: 2, end: 4, text: "segundo" },
    { start: 0, end: 2.5, text: "  primero   con  espacios " },
    { start: 5, end: 5, text: "vacío por duración" },
    { start: 6, end: 7, text: "   " },
  ];

  it("normaliza: ordena, limpia espacios, quita vacíos y corrige solapes", () => {
    expect(normalizeSegments(segs)).toEqual([
      { start: 0, end: 2, text: "primero con espacios" },
      { start: 2, end: 4, text: "segundo" },
    ]);
  });

  it("encuentra el subtítulo activo en cada instante", () => {
    const n = normalizeSegments(segs);
    expect(activeSegment(n, 0)?.text).toBe("primero con espacios");
    expect(activeSegment(n, 2)?.text).toBe("segundo");
    expect(activeSegment(n, 4)).toBeNull();
  });

  it("ajusta los tiempos al recorte", () => {
    const n = normalizeSegments(segs);
    expect(shiftSegmentsToTrim(n, 1, 3)).toEqual([
      { start: 0, end: 1, text: "primero con espacios" },
      { start: 1, end: 2, text: "segundo" },
    ]);
  });

  it("divide frases largas en trozos cortos repartiendo el tiempo", () => {
    const out = splitLongSegments([{ start: 0, end: 10, text: "una frase bastante larga que no cabe en una sola línea de vídeo vertical" }], 30);
    expect(out.length).toBeGreaterThan(1);
    expect(out[0].start).toBe(0);
    expect(out.at(-1)!.end).toBe(10);
    for (const s of out) expect(s.text.length).toBeLessThanOrEqual(30);
  });

  it("parte texto en líneas", () => {
    expect(wrapCaption("hola que tal estás hoy", 10)).toEqual(["hola que", "tal estás", "hoy"]);
  });

  it("exporta SRT y VTT con el formato correcto", () => {
    const n = [{ start: 0, end: 1.5, text: "Hola" }, { start: 61.25, end: 3725.007, text: "Adiós" }];
    expect(toSrt(n)).toBe("1\n00:00:00,000 --> 00:00:01,500\nHola\n\n2\n00:01:01,250 --> 01:02:05,007\nAdiós\n");
    expect(toVtt(n)).toMatch(/^WEBVTT\n\n00:00:00\.000 --> 00:00:01\.500\nHola\n/);
  });

  it("valida la pista de subtítulos", () => {
    expect(captionSchema.safeParse({ language: "es", source: "whisper", edited: false, segments: [] }).success).toBe(false);
    expect(
      captionSchema.safeParse({ language: "es", source: "otro", edited: false, segments: [{ start: 0, end: 1, text: "x" }] })
        .success,
    ).toBe(false);
    expect(
      captionSchema.safeParse({ language: "es", source: "manual", edited: true, segments: [{ start: 1, end: 0.5, text: "x" }] })
        .success,
    ).toBe(false);
  });
});

describe("receta de edición", () => {
  it("rechaza recortes al revés y colores no válidos", () => {
    const base = {
      v: 1,
      source: { name: "a.mp4", width: 1920, height: 1080, durationS: 10 },
      trim: { start: 0, end: 5 },
      crop: { x: 0, y: 0, width: 606, height: 1080 },
      pan: 0.5,
      output: { width: 720, height: 1280, container: "mp4", videoCodec: "avc", audioCodec: null },
      subtitles: null,
    };
    expect(editRecipeSchema.safeParse(base).success).toBe(true);
    expect(editRecipeSchema.safeParse({ ...base, trim: { start: 5, end: 1 } }).success).toBe(false);
    expect(
      editRecipeSchema.safeParse({
        ...base,
        subtitles: { burned: true, style: { position: "bottom", size: "m", color: "red", outline: "#000000", box: false, uppercase: false } },
      }).success,
    ).toBe(false);
  });
});
