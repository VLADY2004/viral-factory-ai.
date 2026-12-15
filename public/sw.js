/* Viral Factory · Service worker mínimo.
 * - Precarga la página "sin conexión" y los iconos.
 * - Navegación: red primero; si no hay red, muestra /offline.
 * - Estáticos versionados de Next (/_next/static): caché primero.
 * - «Compartir» de Android (Web Share Target): recibe el vídeo y lo guarda SOLO en el dispositivo
 *   (IndexedDB, se descarta a la hora) para abrirlo en el editor. No lo sube a ningún sitio.
 * - NUNCA guarda en caché datos de la app, la sesión, la API ni Supabase.
 */
const VERSION = "vf-v2";
const SHARE_DB = "vfa-local";
const SHARE_STORE = "shared";
const SHARE_KEY = "latest";
const MAX_SHARE_BYTES = 1024 * 1024 * 1024; // 1 GB: el editor recorta antes de subir.

function saveSharedClip(file) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(SHARE_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(SHARE_STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(SHARE_STORE, "readwrite");
      tx.objectStore(SHARE_STORE).put(
        { file, name: String(file.name || "clip").slice(0, 200), type: file.type, savedAt: Date.now() },
        SHARE_KEY,
      );
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

async function receiveShare(request) {
  try {
    const form = await request.formData();
    const file = form.getAll("video").find((f) => f instanceof File);
    if (!file || !file.type.startsWith("video/")) return Response.redirect("/compartir?error=formato", 303);
    if (file.size > MAX_SHARE_BYTES) return Response.redirect("/compartir?error=grande", 303);
    await saveSharedClip(file);
    return Response.redirect("/compartir", 303);
  } catch {
    return Response.redirect("/compartir?error=lectura", 303);
  }
}
const PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname === "/compartir/recibir") {
    event.respondWith(receiveShare(req));
    return;
  }
  if (req.method !== "GET") return;
  if (url.origin !== self.location.origin) return; // Supabase y terceros: sin caché.

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline")));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((cache) => cache.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
