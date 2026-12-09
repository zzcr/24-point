import { toRaw } from 'vue';

const DB_NAME = 'star24_cosmos_db';
const DB_VERSION = 4;

export const STORES = {
  PROFILE: 'profile',
  SETTINGS: 'settings',
  ACTIVE_SESSION: 'active_session',
  SESSION_HISTORY: 'session_history',
  SOLVED_PUZZLES: 'solved_puzzles',
  REVIEW_BANK: 'review_bank',
  ACHIEVEMENTS: 'achievements',
  WORLD_QUIZ: 'world_quiz',
  ARCADE_STATS: 'arcade_stats',
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

const ALL_STORE_NAMES: readonly StoreName[] = Object.values(STORES);

// IndexedDB cannot clone Vue reactive proxies. Persisted records are JSON-like
// data, so unwrap them recursively before crossing the storage boundary.
function toCloneable<T>(value: T): T {
  const rawValue = toRaw(value) as unknown;
  if (Array.isArray(rawValue)) {
    return rawValue.map((item) => toCloneable(item)) as T;
  }
  if (rawValue && typeof rawValue === 'object') {
    if (rawValue instanceof Date) return new Date(rawValue.getTime()) as T;

    const plainRecord: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(rawValue)) {
      plainRecord[key] = toCloneable(nestedValue);
    }
    return plainRecord as T;
  }
  return rawValue as T;
}

function ensureStores(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(STORES.PROFILE)) {
    db.createObjectStore(STORES.PROFILE, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
    db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.ACTIVE_SESSION)) {
    db.createObjectStore(STORES.ACTIVE_SESSION, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.SESSION_HISTORY)) {
    const store = db.createObjectStore(STORES.SESSION_HISTORY, {
      keyPath: 'sessionId',
    });
    store.createIndex('completedAt', 'completedAt', { unique: false });
    store.createIndex('mode', 'mode', { unique: false });
    store.createIndex('difficulty', 'difficulty', { unique: false });
  }
  if (!db.objectStoreNames.contains(STORES.SOLVED_PUZZLES)) {
    const store = db.createObjectStore(STORES.SOLVED_PUZZLES, {
      keyPath: 'key',
    });
    store.createIndex('difficulty', 'difficulty', { unique: false });
  }
  if (!db.objectStoreNames.contains(STORES.REVIEW_BANK)) {
    const store = db.createObjectStore(STORES.REVIEW_BANK, {
      keyPath: 'key',
    });
    store.createIndex('difficulty', 'difficulty', { unique: false });
  }
  if (!db.objectStoreNames.contains(STORES.ACHIEVEMENTS)) {
    db.createObjectStore(STORES.ACHIEVEMENTS, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.WORLD_QUIZ)) {
    db.createObjectStore(STORES.WORLD_QUIZ, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.ARCADE_STATS)) {
    db.createObjectStore(STORES.ARCADE_STATS, { keyPath: 'id' });
  }
}

function hasMissingStores(db: IDBDatabase): boolean {
  return ALL_STORE_NAMES.some((name) => !db.objectStoreNames.contains(name));
}

export class Star24Database {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private readonly dbName: string;

  constructor(dbName = DB_NAME) {
    this.dbName = dbName;
  }

  private openRaw(version?: number): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
      const request = version !== undefined ? indexedDB.open(this.dbName, version) : indexedDB.open(this.dbName);

      request.onupgradeneeded = () => {
        ensureStores(request.result);
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });
  }

  open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = (async () => {
      let db: IDBDatabase;
      try {
        db = await this.openRaw(DB_VERSION);
      } catch (err) {
        // 如果浏览器里已有更高版本的库，降级为按当前版本打开，再检查并自愈缺失表
        if (err instanceof DOMException && err.name === 'VersionError') {
          db = await this.openRaw();
        } else {
          this.dbPromise = null;
          throw err;
        }
      }

      if (hasMissingStores(db)) {
        const nextVersion = db.version + 1;
        db.close();
        db = await this.openRaw(nextVersion);
      }

      db.onversionchange = () => {
        db.close();
        this.dbPromise = null;
      };

      return db;
    })().catch((err) => {
      this.dbPromise = null;
      throw err;
    });

    return this.dbPromise;
  }

  async get<T>(storeName: StoreName, key: IDBValidKey): Promise<T | undefined> {
    const db = await this.open();
    return new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  async getAll<T>(storeName: StoreName): Promise<T[]> {
    const db = await this.open();
    return new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  }

  async put<T>(storeName: StoreName, value: T): Promise<void> {
    const db = await this.open();
    const cloneableValue = toCloneable(value);
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(cloneableValue);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async delete(storeName: StoreName, key: IDBValidKey): Promise<void> {
    const db = await this.open();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clear(storeName: StoreName): Promise<void> {
    const db = await this.open();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async close(): Promise<void> {
    if (!this.dbPromise) return;
    const db = await this.dbPromise;
    db.close();
    this.dbPromise = null;
  }
}
