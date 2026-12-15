// Worker clásico (no módulo) que convierte texto en fonemas para la voz Piper.
// Usa piper-phonemize + espeak-ng compilados a WebAssembly (GPL-3.0), servidos desde /vendor/piper.
// Recibe { id, voice, texts } y responde { id, ids: number[][] } o { id, error }.
/* global importScripts, createPiperPhonemize */
importScripts("/vendor/piper/piper_phonemize.js");

let modulePromise = null;
let lines = [];

function load() {
  if (!modulePromise) {
    modulePromise = createPiperPhonemize({
      print: (line) => lines.push(line),
      printErr: () => {},
      locateFile: (file) => "/vendor/piper/" + file,
    });
    modulePromise.catch(() => {
      modulePromise = null;
    });
  }
  return modulePromise;
}

self.onmessage = async (event) => {
  const { id, voice, texts } = event.data;
  try {
    const m = await load();
    lines = [];
    m.callMain([
      "-l",
      String(voice),
      "--input",
      JSON.stringify(texts.map((text) => ({ text: String(text) }))),
      "--espeak_data",
      "/espeak-ng-data",
    ]);
    const ids = lines.map((l) => JSON.parse(l).phoneme_ids);
    if (ids.length !== texts.length) throw new Error("El fonetizador no devolvió todas las frases.");
    self.postMessage({ id, ids });
  } catch (e) {
    self.postMessage({ id, error: e && e.message ? e.message : String(e) });
  }
};
