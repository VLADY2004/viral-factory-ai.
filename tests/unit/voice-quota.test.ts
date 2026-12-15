import { describe, expect, it, vi } from "vitest";
import { GeminiTtsProvider } from "@/server/adapters/tts/gemini";
import { googleQuotaDay, tzOffsetMinutes } from "@/lib/voice-quota";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const audio = (pcm: Int16Array) =>
  json(200, {
    candidates: [
      { content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: Buffer.from(pcm.buffer).toString("base64") } }] } },
    ],
    modelVersion: "m",
  });
const perDay = {
  error: { status: "RESOURCE_EXHAUSTED", details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }] },
};
const req = { voice: "Puck", style: "alguien divertido", text: "Hola" };

describe("voz de reserva", () => {
  it("si la voz principal agotó su límite diario, usa la de reserva con el mismo texto y estilo", async () => {
    const f = vi.fn().mockResolvedValueOnce(json(429, perDay)).mockResolvedValueOnce(audio(new Int16Array([1, 2])));
    const out = await new GeminiTtsProvider("k", ["principal-tts", "reserva-tts"], f).synthesize(req);
    expect(out.fallback).toBe(true);
    const urls = f.mock.calls.map((c) => String(c[0]));
    expect(urls[0]).toContain("/models/principal-tts:");
    expect(urls[1]).toContain("/models/reserva-tts:");
    expect(JSON.parse(String(f.mock.calls[1][1].body)).contents[0].parts[0].text).toBe(
      "Lee el siguiente texto como alguien divertido.\n\nHola",
    );
  });

  it("con la principal disponible no toca la reserva", async () => {
    const f = vi.fn().mockResolvedValue(audio(new Int16Array([1])));
    const out = await new GeminiTtsProvider("k", ["principal-tts", "reserva-tts"], f).synthesize(req);
    expect(out.fallback).toBe(false);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("si las dos agotaron el límite, lo dice claramente", async () => {
    const f = vi.fn(async () => json(429, perDay));
    await expect(new GeminiTtsProvider("k", ["a-tts", "b-tts"], f).synthesize(req)).rejects.toMatchObject({
      code: "quota",
      message: expect.stringMatching(/principal y de la de reserva/),
    });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("un error que no es de límite (clave no válida) no salta a la reserva", async () => {
    const f = vi.fn(async () => json(403, { error: { status: "PERMISSION_DENIED", message: "no" } }));
    await expect(new GeminiTtsProvider("k", ["a-tts", "b-tts"], f).synthesize(req)).rejects.toMatchObject({ code: "invalid_key" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("rechaza nombres de modelo raros", () => {
    expect(() => new GeminiTtsProvider("k", ["ok-tts", "../hack"], vi.fn())).toThrow();
  });
});

describe("día del límite de Google (medianoche del Pacífico)", () => {
  it("en invierno (UTC−8) el día empieza a las 08:00 UTC", () => {
    const { start, reset } = googleQuotaDay(new Date("2026-12-15T23:26:00Z"));
    expect(start.toISOString()).toBe("2026-12-15T08:00:00.000Z");
    expect(reset.toISOString()).toBe("2026-12-16T08:00:00.000Z");
  });

  it("antes de las 08:00 UTC todavía cuenta el día anterior del Pacífico", () => {
    expect(googleQuotaDay(new Date("2026-12-16T03:00:00Z")).start.toISOString()).toBe("2026-12-15T08:00:00.000Z");
  });

  it("en verano (UTC−7) el día empieza a las 07:00 UTC y cruza bien el fin de mes", () => {
    const { start, reset } = googleQuotaDay(new Date("2026-07-31T20:00:00Z"));
    expect(start.toISOString()).toBe("2026-07-31T07:00:00.000Z");
    expect(reset.toISOString()).toBe("2026-08-01T07:00:00.000Z");
    expect(tzOffsetMinutes(new Date("2026-07-31T20:00:00Z"))).toBe(-420);
  });
});
