import type { Metadata } from "next";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, CardTitle, Hint, Input, Label, Notice, PageHeader, Select } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { providerCatalog } from "@/server/adapters/catalog";
import { llmConfigured } from "@/server/adapters/llm";
import { FREE_MODE_CONFIRMATION } from "@/server/domain/free-mode";
import { PLATFORM_LABEL } from "@/server/domain/workflow";
import { updateAiSettings } from "../actions/ai";
import { enableManualPublishing } from "../actions/publishing";
import { connectMockAccount, disconnectAccount, setFreeMode, updateProfile } from "../actions/settings";

export const metadata: Metadata = { title: "Configuración" };

const STATUS_BADGE = {
  active: <Badge tone="ok">Activo</Badge>,
  pending: <Badge tone="warn">Pendiente</Badge>,
  planned: <Badge>Pendiente de configuración</Badge>,
};

export default async function ConfiguracionPage() {
  const { supabase, user } = await requireUser();
  const [{ data: settings }, { data: profile }, { data: accounts }] = await Promise.all([
    supabase.from("settings").select("*").eq("owner_id", user.id).single(),
    supabase.from("profiles").select("display_name, role").eq("id", user.id).single(),
    supabase.from("social_accounts").select("id, platform, display_name, status").order("created_at"),
  ]);
  const free = settings?.free_mode ?? true;
  const providers = providerCatalog();

  return (
    <div className="space-y-5">
      <PageHeader title="Configuración" />

      <Card>
        <div className="flex items-center gap-2">
          {free ? <ShieldCheck className="size-5 text-ok" aria-hidden /> : <ShieldAlert className="size-5 text-warn" aria-hidden />}
          <CardTitle>Modo gratuito</CardTitle>
          <Badge tone={free ? "ok" : "warn"}>{free ? "Activado" : "Desactivado"}</Badge>
        </div>
        <p className="mt-2 text-sm text-muted">
          Con el modo gratuito activado, la base de datos rechaza cualquier proveedor o trabajo de pago, aunque la app
          tuviera un error. Ahora mismo ningún proveedor integrado es de pago.
        </p>
        {free ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-muted">Permitir proveedores de pago…</summary>
            <ActionForm action={setFreeMode} className="mt-3 space-y-3">
              <input type="hidden" name="enable" value="false" />
              <Notice tone="warn">
                Desactivarlo no gasta nada por sí solo, pero permite activar proveedores de pago en el futuro. Queda
                registrado en la auditoría.
              </Notice>
              <div>
                <Label htmlFor="confirmation">Escribe {FREE_MODE_CONFIRMATION} para confirmar</Label>
                <Input id="confirmation" name="confirmation" autoComplete="off" />
              </div>
              <SubmitButton variant="danger" pendingText="…">
                Desactivar modo gratuito
              </SubmitButton>
            </ActionForm>
          </details>
        ) : (
          <ActionForm action={setFreeMode} className="mt-4">
            <input type="hidden" name="enable" value="true" />
            <SubmitButton pendingText="…">Volver a activar el modo gratuito</SubmitButton>
          </ActionForm>
        )}
      </Card>

      <Card>
        <CardTitle>Cuentas de publicación</CardTitle>
        <p className="mt-1 text-sm text-muted">
          Nunca se guardan contraseñas de redes sociales. Con «Publicar yo mismo», la app te prepara el vídeo aprobado y
          sus textos, y tú lo subes desde la app oficial de cada red.
        </p>
        <ul className="mt-3 divide-y divide-border">
          {(accounts ?? []).map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span>
                {PLATFORM_LABEL[a.platform]} · {a.display_name}{" "}
                {a.status === "mock" ? (
                  <Badge tone="info">Simulada</Badge>
                ) : a.status === "manual" ? (
                  <Badge tone="accent">Publicas tú</Badge>
                ) : (
                  <Badge tone="ok">{a.status}</Badge>
                )}
              </span>
              <ActionForm action={disconnectAccount}>
                <input type="hidden" name="account_id" value={a.id} />
                <SubmitButton variant="ghost" className="min-h-9 px-2" pendingText="…">
                  Quitar
                </SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
        {/* El formulario se queda montado para que se vea el aviso tras activarlo. */}
        <ActionForm action={enableManualPublishing} className="mt-3">
          {(accounts ?? []).filter((a) => a.status === "manual").length < 3 ? (
            <SubmitButton pendingText="Activando…">Publicar yo mismo en YouTube, TikTok e Instagram</SubmitButton>
          ) : null}
        </ActionForm>
        <ActionForm action={connectMockAccount} className="mt-3 flex flex-wrap items-end gap-2">
          <input type="hidden" name="platform" value="youtube" />
          <SubmitButton variant="secondary" pendingText="Conectando…">
            Conectar cuenta de prueba de YouTube
          </SubmitButton>
        </ActionForm>
        <Hint>La cuenta de prueba no contacta con YouTube: sirve para probar todo el flujo sin riesgo.</Hint>
      </Card>

      <Card>
        <CardTitle>Asistente de IA</CardTitle>
        <p className="mt-1 text-sm text-muted">
          La IA solo propone borradores (ideas, guiones, títulos). Nunca aprueba ni publica nada.
        </p>
        {!llmConfigured() ? (
          <div className="mt-3">
            <Notice tone="info">
              Gemini está pendiente de configurar (falta GEMINI_API_KEY). Mientras tanto, el modo manual funciona con
              cualquier chat de IA gratuito.
            </Notice>
          </div>
        ) : null}
        <ActionForm action={updateAiSettings} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ai_provider">Proveedor</Label>
            <Select id="ai_provider" name="ai_provider" defaultValue={settings?.ai_provider === "gemini" ? "gemini" : "manual"}>
              <option value="manual">Manual (copiar y pegar)</option>
              <option value="gemini">Google Gemini (gratuito)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="daily_ai_limit">Límite diario de usos</Label>
            <Input id="daily_ai_limit" name="daily_ai_limit" type="number" min={0} max={500} defaultValue={Math.min(settings?.daily_ai_limit ?? 50, 500)} />
            <Hint>Protege la cuota gratuita. 0 = IA automática desactivada.</Hint>
          </div>
          <div className="sm:col-span-2">
            <SubmitButton variant="secondary" pendingText="Guardando…">
              Guardar ajustes de IA
            </SubmitButton>
          </div>
        </ActionForm>
      </Card>

      <Card>
        <CardTitle>Proveedores e integraciones</CardTitle>
        <p className="mt-1 text-sm text-muted">
          Todos son gratuitos. Los que no tienen clave aparecen como pendientes, con los pasos para obtenerla.
        </p>
        <ul className="mt-3 space-y-3">
          {providers.map((p) => (
            <li key={p.id} className="rounded-xl border border-border p-3">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{p.name}</span>
                  <span className="flex items-center gap-2">
                    <Badge>Fase {p.phase}</Badge>
                    {STATUS_BADGE[p.status]}
                  </span>
                </summary>
                <div className="mt-3 space-y-2 text-sm">
                  {p.missing.length ? <p className="text-warn">Falta: {p.missing.join(", ")}</p> : null}
                  <ol className="list-decimal space-y-1 pl-5 text-muted">
                    {p.howTo.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardTitle>Perfil</CardTitle>
        <p className="mt-1 text-sm text-muted">
          {user.email} · rol <Badge>{profile?.role}</Badge>
        </p>
        <ActionForm action={updateProfile} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1">
            <Label htmlFor="display_name">Nombre visible</Label>
            <Input id="display_name" name="display_name" defaultValue={profile?.display_name ?? ""} maxLength={80} />
          </div>
          <SubmitButton variant="secondary" pendingText="…">
            Guardar
          </SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
