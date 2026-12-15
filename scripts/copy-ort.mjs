// Copia el motor ONNX (WebAssembly) que usa Whisper a /public/vendor/ort, para servirlo desde la propia app
// en lugar de descargarlo de un CDN de terceros. Se ejecuta antes de `dev` y `build`.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const src = join(import.meta.dirname, "..", "node_modules", "onnxruntime-web", "dist");
const dest = join(import.meta.dirname, "..", "public", "vendor", "ort");
const files = ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"];

if (!existsSync(src)) {
  console.error("No se encontró onnxruntime-web. Ejecuta `npm install`.");
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
for (const f of files) copyFileSync(join(src, f), join(dest, f));
console.log(`Motor ONNX copiado a public/vendor/ort (${files.length} archivos).`);
