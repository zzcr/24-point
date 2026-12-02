const DB_NAME = 'star24_cosmos_db';
const DB_VERSION = 2;

export const STORES = {
  PROFILE: 'profile',
  SETTINGS: 'settings',
  ACTIVE_SESSION: 'active_session',
  SESSION_HISTORY: 'session_history',
  SOLVED_PUZZLES: 'solved_puzzles',
  REVIEW_BANK: 'review_bank',
  ACHIEVEMENTS: 'achievements',
  WORLD_QUIZ: 'world_quiz',
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

export class Star24Database {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private readonly dbName: string;

  constructor(dbName = DB_NAME) {
    this.dbName = dbName;
  }

  open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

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
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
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
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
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
