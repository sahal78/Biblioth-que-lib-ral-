import { useEffect, useMemo, useState } from 'react';

const DB_NAME = 'kinetik_media_db';
const STORE_NAME = 'blobs';
const DB_VERSION = 1;

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB indisponible'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Impossible d’ouvrir le stockage média'));
  });
}

export function createMediaKey(kind: 'cover' | 'pdf', bookId: string): string {
  const safeId = bookId.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'livre';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${kind}_${safeId}_${Date.now().toString(36)}_${rand}`;
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Échec de l’enregistrement du média'));
    };
  });
}

export async function getMediaBlob(key: string): Promise<Blob | undefined> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => {
      db.close();
      const result = request.result;
      resolve(result instanceof Blob ? result : undefined);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Échec de la lecture du média'));
    };
  });
}

export async function deleteMediaBlob(key: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore cleanup errors when IndexedDB is unavailable
  }
}

export async function clearAllMediaBlobs(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore cleanup errors when IndexedDB is unavailable
  }
}

export function useMediaUrls(keys: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});

  const signature = useMemo(
    () => Array.from(new Set(keys.filter(Boolean))).sort().join('|'),
    [keys]
  );

  useEffect(() => {
    const uniqueKeys = signature ? signature.split('|') : [];
    if (uniqueKeys.length === 0) {
      setUrls({});
      return;
    }

    let cancelled = false;
    const createdUrls: string[] = [];

    (async () => {
      const nextMap: Record<string, string> = {};
      await Promise.all(
        uniqueKeys.map(async (key) => {
          try {
            const blob = await getMediaBlob(key);
            if (blob && !cancelled) {
              const objectUrl = URL.createObjectURL(blob);
              createdUrls.push(objectUrl);
              nextMap[key] = objectUrl;
            }
          } catch {
            // Skip unreadable blob entries
          }
        })
      );

      if (!cancelled) {
        setUrls(nextMap);
      } else {
        createdUrls.forEach((url) => URL.revokeObjectURL(url));
      }
    })();

    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [signature]);

  return urls;
}
