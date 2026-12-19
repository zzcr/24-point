import type { ActivityCacheRepository, RecentPuzzleMap } from '@/core/ports/gameRepository';
import type { DifficultyId } from '@/core/math/difficulty';
import {
  clearRecentPuzzleKeys,
  loadRecentPuzzleKeys,
  rememberServedPuzzles,
} from '@/infrastructure/storage/puzzleHistory';

const SEEN_KEY = 'starsprout.puzzle.seen.v1';

/** 最近题目与已听题目属于可丢失缓存，默认落在 localStorage。 */
export class LocalActivityCacheRepository implements ActivityCacheRepository {
  loadRecentPuzzleKeys(): Promise<RecentPuzzleMap> {
    return Promise.resolve(loadRecentPuzzleKeys());
  }

  async rememberServedPuzzles(difficulty: DifficultyId, keys: readonly string[]): Promise<void> {
    rememberServedPuzzles(difficulty, keys);
  }

  async clearRecentPuzzleKeys(): Promise<void> {
    clearRecentPuzzleKeys();
  }

  async loadSeenPuzzleIds(): Promise<string[]> {
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  async saveSeenPuzzleIds(ids: readonly string[]): Promise<void> {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    } catch {
      // 推荐缓存写失败不应影响答题流程。
    }
  }
}
