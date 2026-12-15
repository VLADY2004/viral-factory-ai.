"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { buttonClass, Notice } from "@/components/ui";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { registerAssetVersion } from "../../actions/assets";

const MAX_BYTES = 50 * 1024 * 1024;
const EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

type Meta = { durationS: number | null; width: number | null; height: number | null };

/** Lee duración y dimensiones del vídeo en el propio dispositivo (sin subirlo todavía). */
function readVideoMeta(file: File): Promise<Meta> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    const done = (m: Meta) => {
      URL.revokeObjectURL(url);
      resolve(m);
    };
    video.onloadedmetadata = () =>
      done({
        durationS: Number.isFinite(video.duration) ? Math.round(video.duration * 100) / 100 : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
      });
    video.onerror = () => done({ durationS: null, width: null, height: null });
    video.src = url;
  });
}

export function VideoUpload({ userId, contentItemId }: { userId: string; contentItemId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ tone: "info" | "ok" | "danger" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File) {
    if (!EXT[file.type]) {
      setStatus({ tone: "danger", text: `Formato no admitido (${file.type || "desconocido"}). Usa MP4, WebM o MOV.` });
      return;
    }
    if (file.size > MAX_BYTES) {
      setStatus({ tone: "danger", text: "El archivo supera 50 MB (límite del plan gratuito)." });
      return;
    }
    setBusy(true);
    try {
      setStatus({ tone: "info", text: "Leyendo el vídeo…" });
      const meta = await readVideoMeta(file);

      setStatus({ tone: "info", text: "Subiendo…" });
      const path = `${userId}/${contentItemId}/${crypto.randomUUID()}.${EXT[file.type]}`;
      const supabase = createBrowserSupabase();
      const { error } = await supabase.storage
        .from("media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(error.message);

      setStatus({ tone: "info", text: "Verificando el archivo y pasando el control de calidad…" });
      const result = await registerAssetVersion({ contentItemId, storagePath: path, ...meta });
      if (!result.ok) throw new Error(result.error);
      setStatus({ tone: result.data?.passed ? "ok" : "warn", text: result.message ?? "Listo." });
      router.refresh();
    } catch (e) {
      setStatus({ tone: "danger", text: `No se pudo subir: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <label className={buttonClass("secondary", busy ? "pointer-events-none opacity-50" : "cursor-pointer")}>
        <Upload className="size-4" aria-hidden />
        {busy ? "Procesando…" : "Subir nueva versión"}
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
          }}
        />
      </label>
      {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}
    </div>
  );
}
