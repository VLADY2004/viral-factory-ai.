import { NextResponse, type NextRequest } from "next/server";

/**
 * Respaldo de «Compartir» de Android. Normalmente el service worker intercepta este POST y guarda el vídeo en
 * el dispositivo. Si llega aquí es porque el service worker aún no estaba activo: el servidor NO lee ni guarda
 * el archivo, solo redirige para que el usuario lo elija a mano.
 */
export async function POST(request: NextRequest) {
  return NextResponse.redirect(new URL("/compartir?error=sin-sw", request.url), 303);
}
