import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sin conexión" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" className="mb-5 size-14 rounded-2xl" />
      <h1 className="text-xl font-semibold">Sin conexión</h1>
      <p className="mt-2 text-sm text-muted">
        Viral Factory necesita internet para revisar y aprobar publicaciones. Por seguridad no se guarda nada en
        caché. Vuelve a intentarlo cuando tengas conexión.
      </p>
    </main>
  );
}
