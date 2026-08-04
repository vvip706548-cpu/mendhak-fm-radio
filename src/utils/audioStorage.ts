// Lightweight IndexedDB helper for persistent offline MP3 audio storage
const DB_NAME = 'MendhakFMAudioDB';
const STORE_NAME = 'audio_files';

export async function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioBlob(id: string, blob: Blob): Promise<string> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(blob, id);
      tx.oncomplete = () => {
        resolve(`indexeddb://${id}`);
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('IndexedDB save error, falling back to data URL:', e);
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  }
}

export async function getAudioBlobUrl(urlOrKey: string): Promise<string> {
  if (!urlOrKey) return '';
  if (urlOrKey.startsWith('indexeddb://')) {
    const id = urlOrKey.replace('indexeddb://', '');
    try {
      const db = await openAudioDB();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result instanceof Blob) {
            resolve(URL.createObjectURL(req.result));
          } else {
            resolve('');
          }
        };
        req.onerror = () => resolve('');
      });
    } catch {
      return '';
    }
  }
  return urlOrKey;
}
