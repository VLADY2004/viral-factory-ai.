// Los proveedores simulados solo existen para las pruebas automáticas (E2E en local y en CI).
// Nunca se activan en Vercel (donde vive la app real), aunque alguien defina la variable.
export function fakeProvidersEnabled(): boolean {
  return process.env.VFA_FAKE_PROVIDERS === "1" && !process.env.VERCEL && !process.env.VERCEL_ENV;
}
