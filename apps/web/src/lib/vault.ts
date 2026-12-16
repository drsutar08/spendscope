import { isSealed, seal, unseal, type Aead } from '@bsa/core';

/**
 * Encrypted saved data in the browser. On first use the browser generates an AES-256-GCM key marked
 * non-extractable: scripts can ask the browser to encrypt and decrypt with it, but can never read the key itself.
 * The key and the sealed values are kept in IndexedDB for this site.
 *
 * Everything is opened once at start-up (openVault, before the app renders) and held in memory, so the app reads
 * synchronously as before; each change is sealed and written in the background.
 *
 * If IndexedDB or Web Crypto is unavailable (some private modes, or a page not served over HTTPS), the app still
 * works for the visit but nothing is saved: financial data is never written in the clear.
 */

// Named after the app's first name, Spendscope. Do not rename: a new name would lose every saved analysis.
const DB = 'spendscope';
const STORE = 'kv';
const KEY_ID = 'storage-key.v1';
/** Values that used to sit in localStorage as plain JSON; moved into the vault on first start. */
const LEGACY = ['bsa:v1', 'bsa:budgets', 'bsa:goal'];

const cache = new Map<string, unknown>();
let backend: { db: IDBDatabase; aead: Aead } | null = null;

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  return request(r);
}

const tx = (db: IDBDatabase, mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
const idbGet = <T>(db: IDBDatabase, k: string) => request<T | undefined>(tx(db, 'readonly').get(k));
const idbPut = (db: IDBDatabase, k: string, v: unknown) => request(tx(db, 'readwrite').put(v, k));
const idbDel = (db: IDBDatabase, k: string) => request(tx(db, 'readwrite').delete(k));

async function getKey(db: IDBDatabase): Promise<CryptoKey> {
  const existing = await idbGet<CryptoKey>(db, KEY_ID);
  if (existing) return existing;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await idbPut(db, KEY_ID, key);
  return key;
}

// Web Crypto's types want ArrayBuffer-backed views; ours always are.
const buf = (b: Uint8Array) => b as Uint8Array<ArrayBuffer>;

function webAead(key: CryptoKey): Aead {
  return {
    encrypt: async (iv, plain, aad) =>
      new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: buf(iv), additionalData: buf(aad) }, key, buf(plain))),
    decrypt: async (iv, ct, aad) =>
      new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf(iv), additionalData: buf(aad) }, key, buf(ct))),
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
  };
}

let opening: Promise<void> | undefined;

/** Opens the vault and loads every saved value into memory. Call once before rendering; never rejects. */
export function openVault(): Promise<void> {
  opening ??= (async () => {
    // Older versions kept these in localStorage in the clear: take them now, and remove them below.
    const legacy = new Map<string, unknown>();
    for (const name of LEGACY) {
      try {
        const raw = localStorage.getItem(name);
        if (raw != null && !isSealed(raw)) legacy.set(name, JSON.parse(raw));
      } catch {
        /* unreadable or blocked */
      }
    }
    try {
      const db = await openDb();
      const aead = webAead(await getKey(db));
      backend = { db, aead };
      for (const name of LEGACY) {
        const text = await idbGet<string>(db, name);
        if (text == null) continue;
        try {
          cache.set(name, await unseal(aead, name, text));
        } catch {
          await idbDel(db, name); // sealed under a key this browser no longer has
        }
      }
      for (const [name, value] of legacy) {
        if (!cache.has(name)) {
          cache.set(name, value);
          await idbPut(db, name, await seal(aead, name, value));
        }
      }
    } catch {
      backend = null;
      for (const [name, value] of legacy) if (!cache.has(name)) cache.set(name, value); // this visit only
    }
    // Whether the vault opened or not, plain copies are not kept.
    for (const name of LEGACY) {
      try {
        localStorage.removeItem(name);
      } catch {
        /* ignore */
      }
    }
  })();
  return opening;
}

// Writes to one name run in order, so a slow encrypt can never let an older value overwrite a newer one.
const queues = new Map<string, Promise<void>>();
function enqueue(name: string, job: (b: NonNullable<typeof backend>) => Promise<unknown>) {
  const next = (queues.get(name) ?? Promise.resolve())
    .then(() => (backend ? job(backend) : undefined))
    .then(
      () => {},
      () => {},
    );
  queues.set(name, next);
}

export function readValue<T>(name: string): T | undefined {
  return cache.get(name) as T | undefined;
}

export function writeValue(name: string, value: unknown): void {
  cache.set(name, value);
  enqueue(name, async ({ db, aead }) => idbPut(db, name, await seal(aead, name, value)));
}

export function removeValue(name: string): void {
  cache.delete(name);
  enqueue(name, ({ db }) => idbDel(db, name));
}

/** Resolves once every pending write has reached IndexedDB (used by tests and before leaving the page). */
export function flushVault(): Promise<void> {
  return Promise.all(queues.values()).then(() => {});
}

/** True when saved data will survive a reload (the vault opened). */
export const vaultPersistent = () => backend !== null;
