// Utilidades puras del radar y del kit (sin dependencias de servidor: se prueban con Vitest).

/** Convierte «humor, terror; tecnología» en una lista limpia (máx. 10 temas de 60 caracteres). */
export function parseNiche(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[,;\n]/)
        .map((t) => t.trim().replace(/\s+/g, " ").slice(0, 60))
        .filter(Boolean),
    ),
  ].slice(0, 10);
}

/** Hashtags y temas de tendencia para el texto de publicación (pegados a mano + nicho). */
export function trendingHints(manual: string, niche: string[]): string[] {
  const tags = manual.match(/#[\p{L}\p{N}_]{2,40}/gu) ?? [];
  const lines = manual
    .split(/\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .slice(0, 10);
  return [...new Set([...tags, ...lines.map((l) => l.slice(0, 80)), ...niche])].slice(0, 20);
}

/** Fecha ISO de hace `hours` horas (para filtrar tendencias recientes). */
export function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}
