"use client";

export interface OfflineQueuedAction {
  id: string;
  type: "apply_job" | "portfolio_upload" | "profile_update";
  endpoint: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

const DB_NAME = "kaam_setu_offline_v2";
const DB_VERSION = 1;
const STORE_QUEUE = "sync_queue";
const STORE_CACHE = "profile_cache";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheOfflineData(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_CACHE, "readwrite");
    tx.objectStore(STORE_CACHE).put({
      key,
      value,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Graceful no-op in SSR or restricted environments
  }
}

export async function readOfflineData<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_CACHE, "readonly");
      const req = tx.objectStore(STORE_CACHE).get(key);
      req.onsuccess = () => resolve((req.result?.value as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function enqueueOfflineAction(
  action: Omit<OfflineQueuedAction, "id" | "createdAt">
): Promise<OfflineQueuedAction> {
  const item: OfflineQueuedAction = {
    ...action,
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).put(item);
    if ("serviceWorker" in navigator && "SyncManager" in window) {
      const reg = await navigator.serviceWorker.ready;
      await (reg as ServiceWorkerRegistration & { sync?: { register: (t: string) => Promise<void> } }).sync?.register("kaam-setu-offline-sync");
    }
  } catch {
    // Fallback to localStorage if IndexedDB blocked
    try {
      const existing = JSON.parse(localStorage.getItem("ks_offline_queue") || "[]") as OfflineQueuedAction[];
      existing.push(item);
      localStorage.setItem("ks_offline_queue", JSON.stringify(existing));
    } catch {
      // ignore
    }
  }
  return item;
}

export async function listOfflineQueue(): Promise<OfflineQueuedAction[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineQueuedAction[]) || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const items = await listOfflineQueue();
    return { synced: 0, remaining: items.length };
  }
  const items = await listOfflineQueue();
  let synced = 0;
  for (const item of items) {
    try {
      const res = await fetch(item.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) {
        const db = await openDb();
        const tx = db.transaction(STORE_QUEUE, "readwrite");
        tx.objectStore(STORE_QUEUE).delete(item.id);
        synced += 1;
      }
    } catch {
      // keep in queue
    }
  }
  const remaining = (await listOfflineQueue()).length;
  return { synced, remaining };
}
