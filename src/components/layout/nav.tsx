"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Home, LayoutGrid, Lightbulb, ListTodo, Send, Settings, Library, History, Radar, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/inicio", label: "Inicio", icon: Home, mobile: true },
  { href: "/biblioteca", label: "Biblioteca", icon: Library, mobile: true },
  { href: "/radar", label: "Radar", icon: Radar, mobile: false },
  { href: "/tendencias", label: "Tendencias", icon: TrendingUp, mobile: false },
  { href: "/ideas", label: "Ideas", icon: Lightbulb, mobile: false },
  { href: "/aprobaciones", label: "Aprobar", icon: CheckCircle2, mobile: true },
  { href: "/publicaciones", label: "Publicar", icon: Send, mobile: true },
  { href: "/cola", label: "Cola", icon: ListTodo, mobile: false },
  { href: "/actividad", label: "Actividad", icon: History, mobile: false },
  { href: "/configuracion", label: "Configuración", icon: Settings, mobile: false },
  { href: "/mas", label: "Más", icon: LayoutGrid, mobile: true, mobileOnly: true },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/mas") {
    return ["/mas", "/radar", "/tendencias", "/ideas", "/cola", "/actividad", "/configuracion"].some((p) => pathname.startsWith(p));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegación principal" className="flex flex-col gap-1">
      {NAV_ITEMS.filter((i) => !("mobileOnly" in i)).map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(pathname, href) ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-surface-2 hover:text-fg",
            isActive(pathname, href) && "bg-surface-2 text-fg",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navegación inferior"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.filter((i) => i.mobile).map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-subtle",
                  active && "text-accent",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
