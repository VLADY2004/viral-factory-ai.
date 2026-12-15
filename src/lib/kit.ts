// Kit para publicar a mano: compone EXACTAMENTE los textos aprobados en el formato de cada red.
// No cambia ni añade nada que no se haya aprobado (la huella cubre título, descripción, etiquetas,
// comentario fijado, privacidad y fecha).

export type KitPlatform = "youtube" | "tiktok" | "instagram";

export type KitInput = {
  platform: KitPlatform;
  title: string;
  caption: string;
  tags: string[];
  pinned_comment: string;
};

export type KitField = { key: string; label: string; value: string; limit?: number; hint?: string };

export const CAPTION_LIMIT: Record<KitPlatform, number> = { youtube: 5000, tiktok: 2200, instagram: 2200 };

/** Etiquetas como hashtags (#sin_espacios), sin duplicados, en el orden en que se escribieron. */
export function hashtags(tags: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags) {
    const t = raw.trim().replace(/^#+/, "").replace(/\s+/g, "");
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(`#${t}`);
  }
  return out;
}

/** Descripción + hashtags, sin repetir hashtags que ya estén escritos en la descripción. */
export function captionWithTags(caption: string, tags: string[]): string {
  const text = caption.trim();
  const present = new Set((text.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
  const extra = hashtags(tags).filter((t) => !present.has(t.toLowerCase()));
  return [text, extra.join(" ")].filter(Boolean).join("\n\n");
}

export function buildKit(input: KitInput): { fields: KitField[]; warnings: string[] } {
  const full = captionWithTags(input.caption, input.tags);
  const fields: KitField[] = [];
  if (input.platform === "youtube") {
    fields.push({ key: "title", label: "Título", value: input.title.trim(), limit: 100 });
    fields.push({ key: "caption", label: "Descripción", value: full, limit: CAPTION_LIMIT.youtube });
  } else {
    fields.push({
      key: "caption",
      label: input.platform === "tiktok" ? "Descripción (con hashtags)" : "Pie de foto (con hashtags)",
      value: full || input.title.trim(),
      limit: CAPTION_LIMIT[input.platform],
    });
  }
  if (input.pinned_comment.trim()) {
    fields.push({
      key: "comment",
      label: "Comentario para fijar",
      value: input.pinned_comment.trim(),
      hint: "Publícalo tú como primer comentario y fíjalo (mantén pulsado → Fijar).",
    });
  }
  const warnings: string[] = [];
  for (const f of fields) {
    if (f.limit && [...f.value].length > f.limit) warnings.push(`${f.label}: supera ${f.limit} caracteres.`);
  }
  if (input.platform === "instagram" && hashtags(input.tags).length > 5) {
    warnings.push("Instagram recomienda pocos hashtags (3 a 5) y puede limitar su número.");
  }
  return { fields, warnings };
}

/** Dónde marcar el contenido como generado con IA en cada app (los menús pueden cambiar). */
export const AI_LABEL_HELP: Record<KitPlatform, string> = {
  youtube:
    "Al subirlo, en los detalles, responde «Sí» a «Contenido alterado o sintético» (la voz es sintética).",
  tiktok: "Antes de publicar, en «Más opciones», activa «Contenido generado por IA».",
  instagram: "Antes de compartir, en «Configuración avanzada», activa la etiqueta «Información de IA».",
};

export const UPLOAD_STEPS: Record<KitPlatform, string[]> = {
  youtube: [
    "Toca «Compartir» y elige YouTube (o descarga el vídeo y en YouTube toca + → Short → galería).",
    "Pega el título y la descripción.",
    "Elige la visibilidad aprobada y publícalo.",
  ],
  tiktok: [
    "Toca «Compartir» y elige TikTok (o descarga el vídeo y en TikTok toca + → Subir).",
    "Pega la descripción con los hashtags.",
    "Elige quién puede verlo (visibilidad aprobada) y publícalo.",
  ],
  instagram: [
    "Toca «Compartir» y elige Instagram → Reels (o descarga el vídeo y en Instagram toca + → Reel).",
    "Pega el pie de foto con los hashtags.",
    "Compártelo.",
  ],
};

/** Nombre de archivo para descargar: título sin caracteres raros + versión. */
export function kitFilename(title: string, version: number, mime = "video/mp4"): string {
  const base = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .toLowerCase();
  return `${base || "video"}-v${version}.${mime.includes("webm") ? "webm" : "mp4"}`;
}
