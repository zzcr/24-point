import type { DifficultyId } from '../../core/math/difficulty';

const STORAGE_KEY = 'star24.recentPuzzles.v1';
const MAX_RECENT_PER_DIFFICULTY = 80;
const DIFFICULTIES: readonly DifficultyId[] = [
  'starter',
  'easy',
  'medium',
  'hard',
  'pro',
];

export type RecentPuzzleMap = Record<DifficultyId, string[]>;

export interface PuzzleHistoryStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function emptyMap(): RecentPuzzleMap {
  return { starter: [], easy: [], medium: [], hard: [], pro: [] };
}

function getBrowserStorage(): PuzzleHistoryStorage | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Reads the recently served puzzle keys, oldest first.
 * Kept in localStorage because this is a best-effort recommendation cache,
 * not authoritative player progress (which lives in IndexedDB).
 */
export function loadRecentPuzzleKeys(
  storage: PuzzleHistoryStorage | null = getBrowserStorage(),
): RecentPuzzleMap {
  if (!storage) return emptyMap();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return emptyMap();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyMap();

    const result = emptyMap();
    const record = parsed as Record<string, unknown>;
    for (const id of DIFFICULTIES) {
      const list = record[id];
      if (Array.isArray(list)) {
        result[id] = list.filter((key): key is string => typeof key === 'string');
      }
    }
    return result;
  } catch {
    return emptyMap();
  }
}

/**
 * Appends newly served keys and keeps only the most recent entries per difficulty.
 * Re-serving a key moves it to the newest position.
 */
export function rememberServedPuzzles(
  difficulty: DifficultyId,
  keys: readonly string[],
  storage: PuzzleHistoryStorage | null = getBrowserStorage(),
): void {
  if (keys.length === 0 || !storage) return;

  const current = loadRecentPuzzleKeys(storage);
  const incoming = new Set(keys);
  const merged = [
    ...current[difficulty].filter((key) => !incoming.has(key)),
    ...keys,
  ].slice(-MAX_RECENT_PER_DIFFICULTY);

  try {
    const next: RecentPuzzleMap = { ...current, [difficulty]: merged };
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable in private mode; avoidance is best-effort.
  }
}

export function clearRecentPuzzleKeys(
  storage: PuzzleHistoryStorage | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(emptyMap()));
  } catch {
    // Ignore storage failures for this optional cache.
  }
}
