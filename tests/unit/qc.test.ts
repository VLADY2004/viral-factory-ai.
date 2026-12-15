import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, runQualityChecks, type QcInput } from "@/server/domain/qc";

const base: QcInput = {
  mimeType: "video/mp4",
  sizeBytes: 5_000_000,
  durationS: 30,
  width: 1080,
  height: 1920,
  maxVideoSeconds: 180,
};

const severity = (input: Partial<QcInput>, id: string) =>
  runQualityChecks({ ...base, ...input }).checks.find((c) => c.id === id)?.severity;

describe("control de calidad", () => {
  it("un vertical 1080×1920 de 30 s pasa sin avisos", () => {
    const r = runQualityChecks(base);
    expect(r.passed).toBe(true);
    expect(r.checks.every((c) => c.severity === "ok")).toBe(true);
  });

  it("rechaza vídeo horizontal", () => {
    expect(severity({ width: 1920, height: 1080 }, "ratio")).toBe("error");
    expect(runQualityChecks({ ...base, width: 1920, height: 1080 }).passed).toBe(false);
  });

  it("avisa (sin rechazar) si es vertical pero no exactamente 9:16", () => {
    expect(severity({ width: 1080, height: 1350 }, "ratio")).toBe("warning");
  });

  it("rechaza archivos de más de 50 MB y formatos no admitidos", () => {
    expect(severity({ sizeBytes: MAX_FILE_BYTES + 1 }, "size")).toBe("error");
    expect(severity({ mimeType: "video/x-msvideo" }, "format")).toBe("error");
  });

  it("aplica la duración máxima configurada", () => {
    expect(severity({ durationS: 200 }, "duration")).toBe("error");
    expect(severity({ durationS: 90 }, "duration")).toBe("warning");
    expect(severity({ durationS: 0.5 }, "duration")).toBe("error");
    expect(severity({ durationS: null }, "duration")).toBe("error");
  });

  it("avisa de resolución baja y rechaza la muy baja", () => {
    expect(severity({ width: 540, height: 960 }, "resolution")).toBe("warning");
    expect(severity({ width: 180, height: 320 }, "resolution")).toBe("error");
  });
});

describe("control de calidad: códecs medidos por el servidor", () => {
  it("acepta H.264 con audio", () => {
    const r = runQualityChecks({ ...base, videoCodec: "avc", audioCodec: "aac" });
    expect(r.passed).toBe(true);
  });
  it("avisa si no hay audio y si el códec es poco compatible", () => {
    expect(severity({ videoCodec: "avc", audioCodec: null }, "audio")).toBe("warning");
    expect(severity({ videoCodec: "prores", audioCodec: "aac" }, "codec")).toBe("warning");
  });
  it("rechaza archivos sin pista de vídeo", () => {
    expect(severity({ videoCodec: null, audioCodec: "aac" }, "codec")).toBe("error");
  });
  it("los datos antiguos sin códec no añaden comprobaciones", () => {
    expect(runQualityChecks(base).checks.some((c) => c.id === "codec" || c.id === "audio")).toBe(false);
  });
});
