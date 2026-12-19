import { describe, expect, it } from 'vitest';
import {
  clearRecentPuzzleKeys,
  loadRecentPuzzleKeys,
  rememberServedPuzzles,
  type PuzzleHistoryStorage,
} from '../infrastructure/storage/puzzleHistory';

function createMemoryStorage(): PuzzleHistoryStorage {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

describe('recent puzzle history', () => {
  it('keeps entries per difficulty ordered from oldest to newest', () => {
    const storage = createMemoryStorage();

    rememberServedPuzzles('starter', ['s1', 's2'], storage);
    rememberServedPuzzles('starter', ['s3'], storage);
    rememberServedPuzzles('medium', ['m1'], storage);

    const history = loadRecentPuzzleKeys(storage);
    expect(history.starter).toEqual(['s1', 's2', 's3']);
    expect(history.medium).toEqual(['m1']);
    expect(history.easy).toEqual([]);
  });

  it('moves a re-served key to the newest position', () => {
    const storage = createMemoryStorage();

    rememberServedPuzzles('hard', ['h1', 'h2', 'h3'], storage);
    rememberServedPuzzles('hard', ['h2'], storage);

    expect(loadRecentPuzzleKeys(storage).hard).toEqual(['h1', 'h3', 'h2']);
  });

  it('caps each difficulty at the 80 most recent keys', () => {
    const storage = createMemoryStorage();
    const keys = Array.from({ length: 100 }, (_, i) => `p${i}`);

    rememberServedPuzzles('pro', keys, storage);

    expect(loadRecentPuzzleKeys(storage).pro).toEqual(keys.slice(-80));
  });

  it('clears every difficulty list', () => {
    const storage = createMemoryStorage();
    rememberServedPuzzles('easy', ['e1'], storage);
    rememberServedPuzzles('pro', ['p1'], storage);

    clearRecentPuzzleKeys(storage);

    expect(loadRecentPuzzleKeys(storage)).toEqual({
      starter: [],
      easy: [],
      medium: [],
      hard: [],
      pro: [],
    });
  });

  it('ignores corrupted cache data', () => {
    const storage = createMemoryStorage();
    storage.setItem('star24.recentPuzzles.v1', '{not json');

    expect(loadRecentPuzzleKeys(storage).starter).toEqual([]);
  });
});
