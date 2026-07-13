// packages/visao-game/src/stores/gameStore.ts
// Persistência simples com fallback para IndexedDB quando localStorage não está disponível.

type PersistedBool = boolean;
type PersistedNumber = number;

type IdValue = string | null;

const DB_NAME = 'visao_game_prefs';
const STORE_NAME = 'kv';
const loggedStorageErrors = new Set<string>();
let loggedLocalStorageError = false;
let loggedIndexedDbError = false;

function logStorageError(context: string, err: unknown) {
	if (loggedStorageErrors.has(context)) return;
	loggedStorageErrors.add(context);
	console.warn(`[gameStore] ${context}`, err);
}

function canUseLocalStorage(): boolean {
	try {
		return typeof localStorage !== 'undefined';
	} catch (err) {
		if (!loggedLocalStorageError) {
			loggedLocalStorageError = true;
			console.warn('[gameStore] localStorage indisponivel.', err);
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
			console.warn('[gameStore] indexedDB indisponivel.', err);
		}
		return false;
	}
}

function readLocalValue(key: string): IdValue {
	if (!canUseLocalStorage()) return null;
	try {
		return localStorage.getItem(key);
	} catch (err) {
		logStorageError(`readLocal:${key}`, err);
		return null;
	}
}

function writeLocalValue(key: string, value: string) {
	if (!canUseLocalStorage()) return;
	try {
		localStorage.setItem(key, value);
	} catch (err) {
		logStorageError(`writeLocal:${key}`, err);
	}
}

function removeLocalValue(key: string) {
	if (!canUseLocalStorage()) return;
	try {
		localStorage.removeItem(key);
	} catch (err) {
		logStorageError(`removeLocal:${key}`, err);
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

async function idbDelete(key: string): Promise<void> {
	if (!canUseIndexedDb()) return;
	const db = await openDb();
	await new Promise<void>((resolve, reject) => {
		const tx = db.transaction(STORE_NAME, 'readwrite');
		const store = tx.objectStore(STORE_NAME);
		const request = store.delete(key);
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

function parseNumber(raw: IdValue): PersistedNumber | null {
	if (raw === null) return null;
	const parsed = Number.parseFloat(raw);
	if (Number.isNaN(parsed)) return null;
	return parsed;
}

export function readPersistedBoolSync(key: string, fallback: boolean): PersistedBool {
	const local = parseBool(readLocalValue(key));
	return local ?? fallback;
}

export async function readPersistedBoolAsync(
	key: string,
	fallback: boolean
): Promise<PersistedBool> {
	const local = parseBool(readLocalValue(key));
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
	writeLocalValue(key, value ? '1' : '0');
	if (canUseIndexedDb()) {
		void idbSet(key, value ? '1' : '0').catch((err) => {
			logStorageError(`writeIdb:${key}`, err);
		});
	}
}

export function readPersistedNumberSync(key: string, fallback: number): PersistedNumber {
	const local = parseNumber(readLocalValue(key));
	return local ?? fallback;
}

export async function readPersistedNumberAsync(
	key: string,
	fallback: number
): Promise<PersistedNumber> {
	const local = parseNumber(readLocalValue(key));
	if (local !== null) return local;
	try {
		const raw = await idbGet(key);
		return parseNumber(raw) ?? fallback;
	} catch (err) {
		logStorageError(`readIdb:${key}`, err);
		return fallback;
	}
}

export function writePersistedNumber(key: string, value: number) {
	writeLocalValue(key, String(value));
	if (canUseIndexedDb()) {
		void idbSet(key, String(value)).catch((err) => {
			logStorageError(`writeIdb:${key}`, err);
		});
	}
}

export function readPersistedStringSync(key: string, fallback: string): string {
	return readLocalValue(key) ?? fallback;
}

export async function readPersistedStringAsync(key: string, fallback: string): Promise<string> {
	const local = readLocalValue(key);
	if (local !== null) return local;
	try {
		const raw = await idbGet(key);
		return raw ?? fallback;
	} catch (err) {
		logStorageError(`readIdb:${key}`, err);
		return fallback;
	}
}

export function writePersistedString(key: string, value: string) {
	writeLocalValue(key, value);
	if (canUseIndexedDb()) {
		void idbSet(key, value).catch((err) => {
			logStorageError(`writeIdb:${key}`, err);
		});
	}
}

export function removePersistedValue(key: string) {
	removeLocalValue(key);
	if (canUseIndexedDb()) {
		void idbDelete(key).catch((err) => {
			logStorageError(`deleteIdb:${key}`, err);
		});
	}
}
