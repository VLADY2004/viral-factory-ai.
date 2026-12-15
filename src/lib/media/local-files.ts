// Almacén temporal en el dispositivo (IndexedDB) para pasar un clip compartido desde la galería
// hasta el editor. El service worker escribe aquí y el editor lo lee y lo borra.
// El clip original NUNCA se sube a la nube: solo se sube el vídeo final exportado.

export const SHARE_DB = "vfa-local";
export const SHARE_STORE = "shared";
export const SHARE_KEY = "latest";
/** Los clips compartidos que nadie abre se descartan pasado este tiempo. */
export const SHARE_TTL_MS = 60 * 60 * 1000;

export type SharedClip = { file: Blob; name: string; type: string; savedAt: number };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(SHARE_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(SHARE_STORE, mode).objectStore(SHARE_STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function readSharedClip(): Promise<SharedClip | null> {
  const clip = (await tx("readonly", (s) => s.get(SHARE_KEY))) as SharedClip | undefined;
  if (!clip) return null;
  if (Date.now() - clip.savedAt > SHARE_TTL_MS) {
    await clearSharedClip();
    return null;
  }
  return clip;
}

export async function clearSharedClip(): Promise<void> {
  await tx("readwrite", (s) => s.delete(SHARE_KEY));
}

/** Solo para pruebas y para el selector de archivos del editor. */
export async function saveSharedClip(file: Blob, name: string): Promise<void> {
  const clip: SharedClip = { file, name, type: file.type, savedAt: Date.now() };
  await tx("readwrite", (s) => s.put(clip, SHARE_KEY));
}
