const ACTION: Record<string, string> = {
  "approval.granted": "Aprobación concedida",
  "approval.revoked": "Aprobación revocada",
  "approval.auto_revoked": "Aprobación invalidada automáticamente por un cambio",
  "approval.expired": "Aprobación caducada",
  "publication.started": "Publicación iniciada",
  "publication.published": "Publicado",
  "publication.manual_registered": "Publicado por ti (enlace registrado)",
  "publication.failed": "Publicación fallida",
  "publication.blocked_duplicate": "Publicación duplicada bloqueada",
  "publication.blocked_fingerprint": "Publicación bloqueada: la huella no coincide",
};

const ENTITY: Record<string, string> = {
  publication_targets: "destino de publicación",
  approvals: "aprobación",
  publications: "publicación",
  settings: "ajustes",
  profiles: "perfil",
  social_accounts: "cuenta social",
  provider_configs: "proveedor",
};

const VERB: Record<string, string> = { insert: "Creado", update: "Modificado", delete: "Eliminado" };

export function auditLabel(action: string, entity: string): string {
  if (ACTION[action]) return ACTION[action];
  const verb = VERB[action] ?? action;
  return `${verb}: ${ENTITY[entity] ?? entity}`;
}

export function auditTone(action: string): "ok" | "warn" | "danger" | "neutral" | "accent" {
  if (action === "approval.granted" || action === "publication.published" || action === "publication.manual_registered")
    return "ok";
  if (action.startsWith("publication.blocked") || action === "publication.failed") return "danger";
  if (action.includes("revoked") || action === "approval.expired") return "warn";
  if (action.startsWith("publication")) return "accent";
  return "neutral";
}
