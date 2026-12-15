// El límite diario gratuito de Gemini se reinicia a medianoche, hora del Pacífico (Google AI Studio).
// Estas funciones calculan ese «día de Google» para contar las voces usadas y avisar de cuándo se reinicia.

const TZ = "America/Los_Angeles";

/** Minutos que la zona horaria va por delante (+) o por detrás (−) de UTC en ese instante. */
export function tzOffsetMinutes(date: Date, timeZone = TZ): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

/** Inicio (UTC) del día actual en el Pacífico y del siguiente, que es cuando se reinicia el límite. */
export function googleQuotaDay(now = new Date()): { start: Date; reset: Date } {
  const off = tzOffsetMinutes(now);
  const local = new Date(now.getTime() + off * 60_000);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const d = local.getUTCDate();
  // El desfase se toma a mediodía de cada día para no depender del cambio de hora (a las 2:00).
  const startOf = (dd: number) => {
    const noon = new Date(Date.UTC(y, m, dd, 12));
    return new Date(Date.UTC(y, m, dd) - tzOffsetMinutes(noon) * 60_000);
  };
  return { start: startOf(d), reset: startOf(d + 1) };
}

/** Voces que se observó que da Google gratis al día con la voz principal (orientativo). */
export const APPROX_FREE_VOICES_PER_MODEL = 10;
