import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// /compartir/recibir solo redirige (el vídeo lo recibe el service worker, nunca el servidor).
const PUBLIC_PATHS = ["/login", "/auth", "/offline", "/compartir/recibir"];

/**
 * Refresca la sesión de Supabase en cada navegación y protege las rutas privadas.
 * La autorización real se vuelve a comprobar en cada página y acción (requireUser + RLS).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!isLoggedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  if (isLoggedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/inicio";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    // Todo salvo estáticos, PWA, motores WebAssembly públicos y el endpoint del cron (que usa su propio secreto).
    "/((?!_next/static|_next/image|api/cron|favicon.ico|manifest.webmanifest|sw.js|icons/|vendor/|piper-phonemize.worker.js|.*\\.(?:png|svg|jpg|webp|ico)$).*)",
  ],
};
