import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/inicio",
    name: "Viral Factory",
    short_name: "Viral Factory",
    description: "Edita, revisa, aprueba y publica vídeos verticales con control humano.",
    lang: "es",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090b",
    theme_color: "#09090b",
    categories: ["productivity", "photo", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Aparece en «Compartir» de Android al instalar la app. El service worker recibe el vídeo
    // y lo guarda SOLO en el dispositivo (IndexedDB) para abrirlo en el editor.
    share_target: {
      action: "/compartir/recibir",
      method: "POST",
      enctype: "multipart/form-data",
      params: { title: "title", text: "text", files: [{ name: "video", accept: ["video/*"] }] },
    },
    shortcuts: [
      { name: "Aprobaciones", url: "/aprobaciones", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Biblioteca", url: "/biblioteca", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
