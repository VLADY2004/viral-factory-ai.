// Crea .env.local a partir del Supabase LOCAL en marcha (npx supabase status).
// Uso: npm run env:local   (no sobrescribe un .env.local existente salvo con --force)
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const force = process.argv.includes("--force");
if (existsSync(".env.local") && !force) {
  console.log("· .env.local ya existe; no se toca (usa --force para regenerarlo).");
  process.exit(0);
}

let status;
try {
  status = JSON.parse(execSync("npx supabase status -o json", { stdio: ["ignore", "pipe", "ignore"] }).toString());
} catch {
  console.error("✗ Supabase local no está en marcha. Ejecuta antes: npm run db:start");
  process.exit(1);
}

const env = [
  `NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}`,
  `SUPABASE_SECRET_KEY=${status.SECRET_KEY}`,
  "NEXT_PUBLIC_APP_URL=http://localhost:3000",
  `CRON_SECRET=${randomBytes(32).toString("hex")}`,
  "",
].join("\n");

writeFileSync(".env.local", env, { mode: 0o600 });
console.log("✓ .env.local creado con las claves del Supabase local.");
