import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, History, ListTodo, Settings } from "lucide-react";
import { Badge, Card, CardTitle, PageHeader } from "@/components/ui";
import { signOut } from "../actions/auth";

export const metadata: Metadata = { title: "Más" };

const LINKS = [
  { href: "/cola", label: "Cola de trabajos", icon: ListTodo },
  { href: "/actividad", label: "Actividad y auditoría", icon: History },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];

const UPCOMING = [
  { name: "Estudio de edición en el móvil (FFmpeg.wasm) y subtítulos (Whisper)", phase: 2 },
  { name: "Compartir clips desde la galería de Android", phase: 2 },
  { name: "Tendencias de YouTube e ideas", phase: 3 },
  { name: "Hooks y captions con IA gratuita", phase: 3 },
  { name: "Publicación real en YouTube Shorts (privado)", phase: 4 },
  { name: "Calendario y analíticas con aprendizaje", phase: 5 },
];

export default function MasPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Más" />
      <Card className="p-0 sm:p-0">
        <ul className="divide-y divide-border">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-14 items-center gap-3 px-4 hover:bg-surface-2">
                <Icon className="size-5 text-muted" aria-hidden />
                <span className="flex-1">{label}</span>
                <ChevronRight className="size-4 text-subtle" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardTitle>Próximamente</CardTitle>
        <ul className="mt-3 space-y-2 text-sm">
          {UPCOMING.map((u) => (
            <li key={u.name} className="flex items-center justify-between gap-3">
              <span className="text-muted">{u.name}</span>
              <Badge>Fase {u.phase}</Badge>
            </li>
          ))}
        </ul>
      </Card>
      <form action={signOut}>
        <button className="text-sm text-subtle hover:text-fg">Cerrar sesión</button>
      </form>
    </div>
  );
}
