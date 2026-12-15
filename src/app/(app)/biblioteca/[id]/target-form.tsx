import { ActionForm, DateTimeField, SubmitButton } from "@/components/forms";
import { Hint, Input, Label, Notice, Select, Textarea } from "@/components/ui";
import { PLATFORM_LABEL, PRIVACY_LABEL } from "@/server/domain/workflow";
import { enableManualPublishing, saveTarget } from "../../actions/publishing";
import { AiCopy } from "./ai-copy";

export type TargetFormValues = {
  id?: string;
  asset_version_id?: string;
  social_account_id?: string;
  title?: string;
  caption?: string;
  tags?: string[];
  pinned_comment?: string;
  privacy?: string;
  scheduled_at?: string | null;
  status?: string;
};

export function TargetForm({
  contentItemId,
  versions,
  accounts,
  values = {},
  aiAutoAvailable = false,
}: {
  contentItemId: string;
  versions: { id: string; version: number }[];
  accounts: {
    id: string;
    platform: string;
    display_name: string;
    status: string;
  }[];
  values?: TargetFormValues;
  aiAutoAvailable?: boolean;
}) {
  const prefix = values.id ?? "nuevo";
  if (!accounts.length) {
    return (
      <div className="space-y-3">
        <Notice tone="info">
          Para preparar la publicación, activa «Publicar yo mismo»: la app te
          dará el vídeo aprobado y los textos, y tú lo subes desde YouTube,
          TikTok o Instagram. No se guarda ninguna contraseña.
        </Notice>
        <ActionForm action={enableManualPublishing}>
          <SubmitButton pendingText="Activando…">
            Publicar yo mismo en YouTube, TikTok e Instagram
          </SubmitButton>
        </ActionForm>
      </div>
    );
  }
  if (!versions.length) {
    return (
      <Notice tone="info">
        Sube una versión que supere el control de calidad para poder publicarla.
      </Notice>
    );
  }
  return (
    <div className="space-y-4">
      <AiCopy
        itemId={contentItemId}
        prefix={prefix}
        autoAvailable={aiAutoAvailable}
      />
      <ActionForm action={saveTarget} className="space-y-4">
        <input type="hidden" name="id" value={values.id ?? ""} />
        <input type="hidden" name="content_item_id" value={contentItemId} />
        {values.status === "approved" ? (
          <Notice tone="warn">
            Este destino está aprobado. Si cambias cualquier dato, la aprobación
            se invalidará y tendrás que volver a aprobarlo.
          </Notice>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor={`${prefix}-version`}>Versión del vídeo</Label>
            <Select
              id={`${prefix}-version`}
              name="asset_version_id"
              defaultValue={values.asset_version_id ?? versions[0].id}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  Versión {v.version}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`${prefix}-account`}>Cuenta</Label>
            <Select
              id={`${prefix}-account`}
              name="social_account_id"
              defaultValue={values.social_account_id ?? accounts[0].id}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {PLATFORM_LABEL[a.platform]} · {a.display_name}
                  {a.status === "manual" ? " (publicas tú)" : a.status === "mock" ? " (simulada)" : ""}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor={`${prefix}-title`}>Título</Label>
          <Input
            id={`${prefix}-title`}
            name="title"
            required
            maxLength={100}
            defaultValue={values.title ?? ""}
          />
        </div>
        <div>
          <Label htmlFor={`${prefix}-caption`}>Descripción / caption</Label>
          <Textarea
            id={`${prefix}-caption`}
            name="caption"
            rows={4}
            maxLength={5000}
            defaultValue={values.caption ?? ""}
          />
        </div>
        <div>
          <Label htmlFor={`${prefix}-tags`}>Etiquetas</Label>
          <Input
            id={`${prefix}-tags`}
            name="tags"
            defaultValue={(values.tags ?? []).join(", ")}
            placeholder="fitness, gimnasio, consejos"
          />
          <Hint>
            Separadas por comas. En TikTok e Instagram se añaden como hashtags
            al final de la descripción (máx. 2200 caracteres en total).
          </Hint>
        </div>
        <div>
          <Label htmlFor={`${prefix}-comment`}>
            Comentario para fijar (opcional)
          </Label>
          <Textarea
            id={`${prefix}-comment`}
            name="pinned_comment"
            rows={2}
            maxLength={500}
            defaultValue={values.pinned_comment ?? ""}
          />
          <Hint>
            Una pregunta que invite a comentar. También se aprueba: si lo
            cambias, hay que volver a aprobar.
          </Hint>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor={`${prefix}-privacy`}>Privacidad</Label>
            <Select
              id={`${prefix}-privacy`}
              name="privacy"
              defaultValue={values.privacy ?? "private"}
            >
              {Object.entries(PRIVACY_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Hint>
              Es la visibilidad que eliges al subirlo. Si publicas tú, elige la
              que vayas a usar de verdad.
            </Hint>
          </div>
          <div>
            <Label htmlFor={`${prefix}-date`}>
              Fecha programada (opcional)
            </Label>
            <DateTimeField
              id={`${prefix}-date`}
              name="scheduled_at"
              defaultValue={values.scheduled_at}
            />
            <Hint>
              Vacío = cuando quieras tras aprobarlo. Horas con más actividad
              habitual: 12–14 h y 19–22 h (orientativo; mira tus estadísticas).
            </Hint>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SubmitButton name="intent" value="review" pendingText="Enviando…">
            Enviar a aprobación
          </SubmitButton>
          <SubmitButton
            name="intent"
            value="draft"
            variant="secondary"
            pendingText="Guardando…"
          >
            Guardar borrador
          </SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
