import type { ActivityCacheRepository, GameRepositoryPort } from '@/core/ports/gameRepository';
import type { ContentRepository } from '@/core/ports/contentRepository';
import { HttpActivityCacheRepository } from './http/HttpActivityCacheRepository';
import { HttpContentRepository } from './http/HttpContentRepository';
import { HttpGameRepository } from './http/HttpGameRepository';
import { IndexedDbGameRepository } from './indexeddb/IndexedDbGameRepository';
import { LocalActivityCacheRepository } from './local/LocalActivityCacheRepository';
import { MockContentRepository } from './mock/mockContentRepository';

export type ContentSource = 'mock' | 'http';
export type UserDataSource = 'local' | 'http';

export interface DataServices {
  content: ContentRepository;
  game: GameRepositoryPort;
  activity: ActivityCacheRepository;
}

export interface DataServicesOptions {
  contentSource?: ContentSource;
  userDataSource?: UserDataSource;
  apiBaseUrl?: string;
}

function readEnv(name: string, fallback: string): string {
  const value = import.meta.env?.[name];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * 数据装配入口：根据环境变量组合内容源与玩家数据源。
 * 后续接入后台时只需调整这里，不修改视图、store 与核心算法。
 */
export function createDataServices(options: DataServicesOptions = {}): DataServices {
  const contentSource = options.contentSource ?? (readEnv('VITE_CONTENT_SOURCE', 'mock') as ContentSource);
  const userDataSource = options.userDataSource ?? (readEnv('VITE_USER_DATA_SOURCE', 'local') as UserDataSource);
  const apiBaseUrl = options.apiBaseUrl ?? readEnv('VITE_API_BASE_URL', '/api');

  const content: ContentRepository =
    contentSource === 'http' ? new HttpContentRepository({ baseUrl: apiBaseUrl }) : new MockContentRepository();

  const game: GameRepositoryPort =
    userDataSource === 'http' ? new HttpGameRepository({ baseUrl: apiBaseUrl }) : new IndexedDbGameRepository();

  const activity: ActivityCacheRepository =
    userDataSource === 'http'
      ? new HttpActivityCacheRepository({ baseUrl: apiBaseUrl })
      : new LocalActivityCacheRepository();

  return { content, game, activity };
}
