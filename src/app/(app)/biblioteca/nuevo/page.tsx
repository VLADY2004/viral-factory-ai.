import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Hint, Input, Label, PageHeader, Textarea } from "@/components/ui";
import { createContentItem } from "../../actions/content";

export const metadata: Metadata = { title: "Nuevo contenido" };

export default function NuevoContenidoPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Nuevo contenido" description="Empieza con un título; el vídeo lo subes en el siguiente paso." />
      <Card>
        <ActionForm action={createContentItem} className="space-y-4">
          <div>
            <Label htmlFor="title">Título interno</Label>
            <Input id="title" name="title" required maxLength={200} placeholder="Ej.: 3 errores al empezar en el gimnasio" />
          </div>
          <div>
            <Label htmlFor="script">Guion (opcional)</Label>
            <Textarea id="script" name="script" rows={6} maxLength={20000} />
            <Hint>En la fase 3 la IA gratuita podrá proponerte hooks y captions.</Hint>
          </div>
          <SubmitButton pendingText="Creando…">Crear</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
