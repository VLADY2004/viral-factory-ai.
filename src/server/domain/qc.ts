// Control de calidad automático de una versión de vídeo (función pura, sin E/S).
// Desde la fase 2 los metadatos los mide el servidor sobre el archivo almacenado (src/server/media/probe.ts).

export const ALLOWED_VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime"] as const;
export const MAX_FILE_BYTES = 50 * 1024 * 1024; // Límite del plan gratuito de Supabase.

export type QcSeverity = "ok" | "warning" | "error";
export type QcCheck = { id: string; label: string; severity: QcSeverity; detail: string };
export type QcInput = {
  mimeType: string;
  sizeBytes: number;
  durationS: number | null;
  width: number | null;
  height: number | null;
  /** Códecs medidos por el servidor; undefined en datos antiguos sin esa información. */
  videoCodec?: string | null;
  audioCodec?: string | null;
  maxVideoSeconds: number;
};

/** Códecs de vídeo que aceptan YouTube, Instagram y TikTok sin problemas. */
const COMPATIBLE_VIDEO_CODECS = ["avc", "hevc", "vp9", "av1"];

const TARGET_RATIO = 9 / 16;

export function runQualityChecks(input: QcInput): { checks: QcCheck[]; passed: boolean } {
  const checks: QcCheck[] = [];

  checks.push(
    (ALLOWED_VIDEO_MIME as readonly string[]).includes(input.mimeType)
      ? { id: "format", label: "Formato", severity: "ok", detail: input.mimeType }
      : { id: "format", label: "Formato", severity: "error", detail: `Formato no admitido: ${input.mimeType}` },
  );

  checks.push(
    input.sizeBytes <= MAX_FILE_BYTES
      ? { id: "size", label: "Tamaño", severity: "ok", detail: formatBytes(input.sizeBytes) }
      : { id: "size", label: "Tamaño", severity: "error", detail: `${formatBytes(input.sizeBytes)} supera 50 MB` },
  );

  if (!input.width || !input.height) {
    checks.push({ id: "ratio", label: "Formato vertical", severity: "error", detail: "No se pudieron leer las dimensiones" });
  } else {
    const ratio = input.width / input.height;
    if (input.width >= input.height) {
      checks.push({
        id: "ratio",
        label: "Formato vertical",
        severity: "error",
        detail: `${input.width}×${input.height} no es vertical (se necesita 9:16)`,
      });
    } else if (Math.abs(ratio - TARGET_RATIO) / TARGET_RATIO > 0.02) {
      checks.push({
        id: "ratio",
        label: "Formato vertical",
        severity: "warning",
        detail: `${input.width}×${input.height} es vertical pero no exactamente 9:16`,
      });
    } else {
      checks.push({ id: "ratio", label: "Formato vertical", severity: "ok", detail: `${input.width}×${input.height} (9:16)` });
    }

    const shortSide = Math.min(input.width, input.height);
    checks.push(
      shortSide >= 720
        ? { id: "resolution", label: "Resolución", severity: "ok", detail: `${shortSide}p` }
        : shortSide >= 360
          ? { id: "resolution", label: "Resolución", severity: "warning", detail: `${shortSide}p: se recomienda 1080×1920` }
          : { id: "resolution", label: "Resolución", severity: "error", detail: `${shortSide}p es demasiado baja` },
    );
  }

  if (input.durationS == null || !Number.isFinite(input.durationS)) {
    checks.push({ id: "duration", label: "Duración", severity: "error", detail: "No se pudo leer la duración" });
  } else if (input.durationS < 1) {
    checks.push({ id: "duration", label: "Duración", severity: "error", detail: "Dura menos de 1 segundo" });
  } else if (input.durationS > input.maxVideoSeconds) {
    checks.push({
      id: "duration",
      label: "Duración",
      severity: "error",
      detail: `${input.durationS.toFixed(1)} s supera el máximo de ${input.maxVideoSeconds} s`,
    });
  } else if (input.durationS > 60) {
    checks.push({
      id: "duration",
      label: "Duración",
      severity: "warning",
      detail: `${input.durationS.toFixed(1)} s: los Shorts de más de 60 s retienen peor`,
    });
  } else {
    checks.push({ id: "duration", label: "Duración", severity: "ok", detail: `${input.durationS.toFixed(1)} s` });
  }

  if (input.videoCodec !== undefined) {
    checks.push(
      input.videoCodec && COMPATIBLE_VIDEO_CODECS.includes(input.videoCodec)
        ? { id: "codec", label: "Códec de vídeo", severity: "ok", detail: input.videoCodec.toUpperCase() }
        : {
            id: "codec",
            label: "Códec de vídeo",
            severity: input.videoCodec ? "warning" : "error",
            detail: input.videoCodec
              ? `${input.videoCodec} puede no ser compatible con todas las redes`
              : "El archivo no contiene pista de vídeo",
          },
    );
  }
  if (input.audioCodec !== undefined) {
    checks.push(
      input.audioCodec
        ? { id: "audio", label: "Audio", severity: "ok", detail: input.audioCodec.toUpperCase() }
        : { id: "audio", label: "Audio", severity: "warning", detail: "El vídeo no tiene sonido" },
    );
  }

  return { checks, passed: !checks.some((c) => c.severity === "error") };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
