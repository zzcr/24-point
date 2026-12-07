import { describe, expect, it, vi } from 'vitest';
import { createDefaultProfile } from '@/core/game/defaults';
import type { AppContent } from '@/core/ports/contentRepository';
import { HttpActivityCacheRepository } from '@/infrastructure/data/http/HttpActivityCacheRepository';
import { HttpContentRepository } from '@/infrastructure/data/http/HttpContentRepository';
import { HttpGameRepository } from '@/infrastructure/data/http/HttpGameRepository';
import type { RequestFn } from '@/infrastructure/data/http/request';
import { MockContentRepository } from '@/infrastructure/data/mock/mockContentRepository';

function createRequestMock() {
  const fn = vi.fn();
  return { fn, request: fn as unknown as RequestFn };
}

describe('HTTP data adapters', () => {
  it('loads content through the injected request function', async () => {
    const content: AppContent = await new MockContentRepository().load();
    const { fn, request } = createRequestMock();
    fn.mockResolvedValueOnce(content);

    const repo = new HttpContentRepository({ baseUrl: 'https://example.com/api/', requestFn: request });
    const loaded = await repo.load();

    expect(loaded).toBe(content);
    expect(fn).toHaveBeenCalledWith('https://example.com/api/content');
  });

  it('maps game repository methods to REST verbs and paths', async () => {
    const { fn, request } = createRequestMock();
    fn.mockResolvedValue(undefined);
    const repo = new HttpGameRepository({ baseUrl: 'https://example.com/api', requestFn: request });
    const profile = createDefaultProfile();

    await repo.saveProfile(profile);
    expect(fn).toHaveBeenLastCalledWith('https://example.com/api/game/profile', {
      method: 'PUT',
      body: profile,
    });

    await repo.clearActiveSession();
    expect(fn).toHaveBeenLastCalledWith('https://example.com/api/game/session', { method: 'DELETE' });

    await repo.resetAllData();
    expect(fn).toHaveBeenLastCalledWith('https://example.com/api/game/reset', { method: 'POST' });
  });

  it('maps activity cache methods to the agreed endpoints', async () => {
    const { fn, request } = createRequestMock();
    fn.mockResolvedValue(undefined);
    const repo = new HttpActivityCacheRepository({
      baseUrl: 'https://example.com/api',
      requestFn: request,
    });

    await repo.rememberServedPuzzles('starter', ['1-2-3-4']);
    expect(fn).toHaveBeenLastCalledWith('https://example.com/api/activity/recent-puzzles', {
      method: 'POST',
      body: { difficulty: 'starter', keys: ['1-2-3-4'] },
    });

    await repo.saveSeenPuzzleIds(['p1', 'p2']);
    expect(fn).toHaveBeenLastCalledWith('https://example.com/api/activity/seen-puzzles', {
      method: 'PUT',
      body: { ids: ['p1', 'p2'] },
    });
  });
});
