import type { ActivityCacheRepository, RecentPuzzleMap } from '@/core/ports/gameRepository';
import type { DifficultyId } from '@/core/math/difficulty';
import { request, type RequestFn } from './request';

export interface HttpAdapterOptions {
  baseUrl: string;
  requestFn?: RequestFn;
}

/** 远端活动缓存仓库，用于未来跨设备同步最近题目与已听题目。 */
export class HttpActivityCacheRepository implements ActivityCacheRepository {
  private readonly baseUrl: string;
  private readonly requestFn: RequestFn;

  constructor(options: HttpAdapterOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.requestFn = options.requestFn ?? request;
  }

  loadRecentPuzzleKeys(): Promise<RecentPuzzleMap> {
    return this.requestFn<RecentPuzzleMap>(`${this.baseUrl}/activity/recent-puzzles`);
  }

  rememberServedPuzzles(difficulty: DifficultyId, keys: readonly string[]): Promise<void> {
    return this.requestFn(`${this.baseUrl}/activity/recent-puzzles`, {
      method: 'POST',
      body: { difficulty, keys },
    });
  }

  clearRecentPuzzleKeys(): Promise<void> {
    return this.requestFn(`${this.baseUrl}/activity/recent-puzzles`, { method: 'DELETE' });
  }

  loadSeenPuzzleIds(): Promise<string[]> {
    return this.requestFn<string[]>(`${this.baseUrl}/activity/seen-puzzles`);
  }

  saveSeenPuzzleIds(ids: readonly string[]): Promise<void> {
    return this.requestFn(`${this.baseUrl}/activity/seen-puzzles`, {
      method: 'PUT',
      body: { ids },
    });
  }
}
