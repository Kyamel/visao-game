// $lib/game/persistedBool.ts
// Persistencia simples com fallback para IndexedDB quando localStorage nao esta disponivel.

type PersistedBool = boolean;

type IdValue = string | null;

const DB_NAME = 'visao_game_prefs';
const STORE_NAME = 'kv';
const loggedStorageErrors = new Set<string>();
let loggedLocalStorageError = false;
let loggedIndexedDbError = false;

function logStorageError(context: string, err: unknown) {
  if (loggedStorageErrors.has(context)) return;
  loggedStorageErrors.add(context);
  console.warn(`[persistedBool] ${context}`, err);
}

function canUseLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch (err) {
    if (!loggedLocalStorageError) {
      loggedLocalStorageError = true;
      console.warn('[persistedBool] localStorage indisponivel.', err);
    }
    return false;
  }
}

function canUseIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined';
  } catch (err) {
    if (!loggedIndexedDbError) {
      loggedIndexedDbError = true;
      console.warn('[persistedBool] indexedDB indisponivel.', err);
    }
    return false;
  }
}

function readLocalBool(key: string): PersistedBool | null {
  if (!canUseLocalStorage()) return null;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    return raw === '1' || raw === 'true';
  } catch (err) {
    logStorageError(`readLocal:${key}`, err);
    return null;
  }
}

function openDb(): Promise<IDBDatabase> {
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

async function idbGet(key: string): Promise<IdValue> {
  if (!canUseIndexedDb()) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(key);
    request.onsuccess = () => resolve((request.result as string | undefined) ?? null);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(value, key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

function parseBool(raw: IdValue): PersistedBool | null {
  if (raw === null) return null;
  return raw === '1' || raw === 'true';
}

export function readPersistedBoolSync(key: string, fallback: boolean): PersistedBool {
  const local = readLocalBool(key);
  return local ?? fallback;
}

export async function readPersistedBoolAsync(
  key: string,
  fallback: boolean
): Promise<PersistedBool> {
  const local = readLocalBool(key);
  if (local !== null) return local;
  try {
    const raw = await idbGet(key);
    return parseBool(raw) ?? fallback;
  } catch (err) {
    logStorageError(`readIdb:${key}`, err);
    return fallback;
  }
}

export function writePersistedBool(key: string, value: boolean) {
  if (canUseLocalStorage()) {
    try {
      localStorage.setItem(key, value ? '1' : '0');
    } catch (err) {
      logStorageError(`writeLocal:${key}`, err);
    }
  }

  if (canUseIndexedDb()) {
    void idbSet(key, value ? '1' : '0').catch((err) => {
      logStorageError(`writeIdb:${key}`, err);
    });
  }
}
