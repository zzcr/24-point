import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API_ACCOUNT_KEY,
  saveGuest,
  GUEST_KEY,
  ensureApiSession,
  isSignedIn,
  loadGuest,
  resetApiSessionCache,
  signInGuest,
  signOutGuest,
} from '@/core/account/guest';

function installMemoryStorage() {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
  };
  vi.stubGlobal('localStorage', storage);
  return storage;
}

describe('account auth isolation & api session gate', () => {
  beforeEach(() => {
    installMemoryStorage();
    resetApiSessionCache();
  });

  it('isolates mock guest state from api mode storage', async () => {
    signInGuest('模拟小芽', 4, 'mock');
    expect(isSignedIn('mock')).toBe(true);
    expect(localStorage.getItem(GUEST_KEY)).toBeTruthy();
    expect(localStorage.getItem(API_ACCOUNT_KEY)).toBeNull();

    const fetchMock = vi.fn(async () => new Response(null, { status: 401 }));
    const authed = await ensureApiSession(fetchMock as unknown as typeof fetch, 'api');
    expect(authed).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/me', expect.anything());
  });

  it('hydrates parent session when /api/auth/me returns 200', async () => {
    const now = new Date().toISOString();
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            kind: 'parent',
            accountId: 'acc-1',
            email: 'parent@example.com',
            activeProfileId: 'stu-1',
            profiles: [
              {
                id: 'stu-1',
                accountId: 'acc-1',
                nickname: '豆豆',
                avatarId: 'sprout',
                grade: 2,
                createdAt: now,
                updatedAt: now,
                version: 1,
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );

    const authed = await ensureApiSession(fetchMock as unknown as typeof fetch, 'api');
    expect(authed).toBe(true);
    const saved = loadGuest('api');
    expect(saved?.authMode).toBe('parent');
    expect(saved?.email).toBe('parent@example.com');
    expect(saved?.profile.nickname).toBe('豆豆');
    expect(saved?.profile.grade).toBe(2);

    // 同一会话期内缓存命中，不再重复请求 /api/auth/me
    const second = await ensureApiSession(fetchMock as unknown as typeof fetch, 'api');
    expect(second).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('已登录家长断网/服务端不可达时凭本地会话离线直进，401 才拦截', async () => {
    const now = new Date().toISOString();
    saveGuest({
      signedIn: true, authMode: 'parent', accountId: 'acc-1', email: 'p@example.com',
      profile: { id: 'stu-1', nickname: '豆豆', grade: 2, createdAt: now, updatedAt: now, version: 1 },
    }, 'api');
    const offlineFetch = vi.fn(async () => { throw new Error('offline'); });
    expect(await ensureApiSession(offlineFetch as unknown as typeof fetch, 'api')).toBe(true);
    expect(loadGuest('api')?.signedIn).toBe(true);
    const fivexx = vi.fn(async () => new Response(null, { status: 503 }));
    expect(await ensureApiSession(fivexx as unknown as typeof fetch, 'api')).toBe(true);
    const unauthorized = vi.fn(async () => new Response(null, { status: 401 }));
    expect(await ensureApiSession(unauthorized as unknown as typeof fetch, 'api')).toBe(false);
    expect(loadGuest('api')?.signedIn).toBe(false);
  });

  it('allows explicit guest trial in api mode and blocks again after sign out', async () => {
    signInGuest('试用小芽', 3, 'api');
    const fetchMock = vi.fn(async () => new Response(null, { status: 401 }));
    expect(await ensureApiSession(fetchMock as unknown as typeof fetch, 'api')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();

    signOutGuest('api');
    expect(await ensureApiSession(fetchMock as unknown as typeof fetch, 'api')).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
