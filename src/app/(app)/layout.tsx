import Link from "next/link";
import { Suspense } from "react";
import { BottomNav, SideNav } from "@/components/layout/nav";
import { PageSkeleton } from "@/components/ui";
import { FreeModeBadge } from "./free-mode-badge";
import { signOut } from "./actions/auth";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border p-4 lg:flex">
        <Link href="/inicio" className="mb-6 flex items-center gap-2 px-2 font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="size-7 rounded-lg" />
          Viral Factory
        </Link>
        <Suspense fallback={null}>
          <SideNav />
        </Suspense>
        <div className="mt-auto space-y-3 px-2">
          <Suspense fallback={null}>
            <FreeModeBadge />
          </Suspense>
          <form action={signOut}>
            <button className="text-sm text-subtle hover:text-fg">Cerrar sesión</button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-bg/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/inicio" className="flex items-center gap-2 font-semibold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" className="size-7 rounded-lg" />
            Viral Factory
          </Link>
          <Suspense fallback={null}>
            <FreeModeBadge />
          </Suspense>
        </header>
        <main className="flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pb-10">
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </main>
      </div>

      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
