import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canTransition, CONTENT_TRANSITIONS, nextStatusesForUser } from "@/server/domain/workflow";

/** Extrae los pares (desde, hacia) de public.content_transition_allowed() en la migración SQL. */
function sqlTransitions(): string[] {
  const dir = join(process.cwd(), "supabase/migrations");
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .map((f) => readFileSync(join(dir, f), "utf8"))
    .join("\n");
  const start = sql.indexOf("create function public.content_transition_allowed");
  const body = sql.slice(start, sql.indexOf("$$;", start));
  return [...body.matchAll(/\('(\w+)'(?:::public\.content_status)?,\s*'(\w+)'(?:::public\.content_status)?\)/g)].map(
    (m) => `${m[1]}->${m[2]}`,
  );
}

describe("máquina de estados del contenido", () => {
  it("coincide exactamente con la de la base de datos", () => {
    const ts = CONTENT_TRANSITIONS.map(([a, b]) => `${a}->${b}`).sort();
    expect(sqlTransitions().sort()).toEqual(ts);
  });

  it("no permite saltarse fases", () => {
    expect(canTransition("idea", "ready")).toBe(false);
    expect(canTransition("editing", "published")).toBe(false);
    expect(canTransition("qc", "ready")).toBe(true);
  });

  it("la interfaz nunca ofrece marcar como publicada", () => {
    expect(nextStatusesForUser("ready")).not.toContain("published");
    expect(nextStatusesForUser("ready")).toContain("editing");
  });
});
