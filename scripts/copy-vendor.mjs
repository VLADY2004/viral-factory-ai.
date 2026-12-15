// Copia a /public/vendor los motores WebAssembly que se ejecutan en el navegador, para servirlos desde la
// propia app en lugar de un CDN de terceros. Se ejecuta antes de `dev` y `build`.
// - onnxruntime-web: motor ONNX de Whisper (subtítulos) y de Piper (voz).
// - @diffusionstudio/piper-wasm: fonetizador de Piper (piper-phonemize + espeak-ng, licencia GPL-3.0;
//   código fuente en https://github.com/rhasspy/piper-phonemize y https://github.com/espeak-ng/espeak-ng).
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const groups = [
  {
    from: join(root, "node_modules", "onnxruntime-web", "dist"),
    to: join(root, "public", "vendor", "ort"),
    files: ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"],
  },
  {
    from: join(root, "node_modules", "@diffusionstudio", "piper-wasm", "build"),
    to: join(root, "public", "vendor", "piper"),
    files: ["piper_phonemize.js", "piper_phonemize.wasm", "piper_phonemize.data"],
  },
];

for (const g of groups) {
  if (!existsSync(g.from)) {
    console.error(`No se encontró ${g.from}. Ejecuta \`npm install\`.`);
    process.exit(1);
  }
  mkdirSync(g.to, { recursive: true });
  for (const f of g.files) copyFileSync(join(g.from, f), join(g.to, f));
}
console.log("Motores WebAssembly copiados a public/vendor (ONNX y Piper).");
