import { buildSeedanceBridgeRequestUrl } from '../../../services/seedanceBridgeUrl.ts';

export type PersistedAppStateEntry<T> = {
  key: string;
  value: T | null;
  updatedAt: string | null;
};

export type ResetPersistedAppStateResult = {
  ok: boolean;
  resetAt: string;
};

// The hosted web edition has no desktop bridge. Keep user state origin-private.
export function usesHostedStorage(baseUrl?: string) {
  return !baseUrl && typeof window !== 'undefined' && !window.electronAPI?.isElectron
    && ['wanpisi.com', 'www.wanpisi.com'].includes(window.location.hostname)
    && !import.meta.env?.VITE_SEEDANCE_BRIDGE_URL;
}

let database: Promise<IDBDatabase> | undefined;
async function withStateStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('oneflow-app-state', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('entries');
    open.onerror = () => { database = undefined; reject(open.error); };
    open.onsuccess = () => resolve(open.result);
  });
  const db = await database;
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction('entries', mode);
    const request = run(transaction.objectStore('entries'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || new Error('数据库事务中止'));
  });
}

async function requestJson<T>(path: string, init?: RequestInit, explicitBaseUrl?: string): Promise<T> {
  const url = buildSeedanceBridgeRequestUrl(path, explicitBaseUrl);
  console.log(`[AppStateStore] ${init?.method || 'GET'} ${url}`);

  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const text = await response.text();
  let payload: any = {};

  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { error: text || `HTTP ${response.status}` };
  }

  if (!response.ok) {
    console.error(`[AppStateStore] Error: ${response.status} for ${url}`, payload);
    throw new Error(payload?.error || payload?.message || `HTTP ${response.status}`);
  }

  return payload as T;
}

export function loadPersistedAppState<T>(key: string, baseUrl?: string) {
  if (usesHostedStorage(baseUrl)) {
    return withStateStore('readonly', store => store.get(key)).then(
      (entry): PersistedAppStateEntry<T> => entry ?? { key, value: null, updatedAt: null },
    );
  }
  return requestJson<PersistedAppStateEntry<T>>(`/state/${encodeURIComponent(key)}`, {
    method: 'GET',
  }, baseUrl);
}

export function savePersistedAppState<T>(key: string, value: T, baseUrl?: string) {
  if (usesHostedStorage(baseUrl)) {
    const entry = { key, value, updatedAt: new Date().toISOString() };
    return withStateStore('readwrite', store => store.put(entry, key)).then(() => entry);
  }
  return requestJson<PersistedAppStateEntry<T>>(`/state/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: JSON.stringify({ value }),
  }, baseUrl);
}

export function resetPersistedAppStateStore(baseUrl?: string) {
  if (usesHostedStorage(baseUrl)) {
    return withStateStore('readwrite', store => store.clear()).then(() => ({ ok: true, resetAt: new Date().toISOString() }));
  }
  return requestJson<ResetPersistedAppStateResult>('/state/reset', {
    method: 'POST',
  }, baseUrl);
}
