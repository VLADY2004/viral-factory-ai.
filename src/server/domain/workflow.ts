// Máquina de estados de las piezas de contenido.
// DEBE coincidir con public.content_transition_allowed() en supabase/migrations/…_content.sql
// (tests/unit/workflow.test.ts comprueba que ambas listas son idénticas).

export const CONTENT_STATUSES = ["idea", "script", "editing", "qc", "ready", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const CONTENT_TRANSITIONS: ReadonlyArray<readonly [ContentStatus, ContentStatus]> = [
  ["idea", "script"],
  ["idea", "archived"],
  ["script", "editing"],
  ["script", "idea"],
  ["script", "archived"],
  ["editing", "qc"],
  ["editing", "script"],
  ["editing", "archived"],
  ["qc", "ready"],
  ["qc", "editing"],
  ["qc", "archived"],
  ["ready", "editing"],
  ["ready", "published"],
  ["ready", "archived"],
  ["published", "archived"],
  ["archived", "idea"],
];

/** Transiciones que solo hace el sistema, nunca un botón de la interfaz. */
const SYSTEM_ONLY: ReadonlySet<ContentStatus> = new Set(["published"]);

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return from === to || CONTENT_TRANSITIONS.some(([a, b]) => a === from && b === to);
}

export function nextStatusesForUser(from: ContentStatus): ContentStatus[] {
  return CONTENT_TRANSITIONS.filter(([a, b]) => a === from && !SYSTEM_ONLY.has(b)).map(([, b]) => b);
}

export const CONTENT_STATUS_LABEL: Record<ContentStatus, string> = {
  idea: "Idea",
  script: "Guion",
  editing: "Edición",
  qc: "Control de calidad",
  ready: "Lista",
  published: "Publicada",
  archived: "Archivada",
};

export const TARGET_STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  awaiting_approval: "Pendiente de aprobación",
  approved: "Aprobada",
  publishing: "Publicando",
  published: "Publicada",
  failed: "Fallida",
  cancelled: "Cancelada",
};

export const JOB_STATUS_LABEL: Record<string, string> = {
  queued: "En cola",
  running: "En curso",
  succeeded: "Completado",
  failed: "Fallido",
  cancelled: "Cancelado",
};

export const PLATFORM_LABEL: Record<string, string> = {
  youtube: "YouTube Shorts",
  instagram: "Instagram Reels",
  tiktok: "TikTok",
};

export const PRIVACY_LABEL: Record<string, string> = {
  private: "Privado",
  unlisted: "No listado",
  public: "Público",
};
