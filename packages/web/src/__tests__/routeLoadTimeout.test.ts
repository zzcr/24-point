import { describe, expect, it, vi } from 'vitest';
import { forgetPrefetchedRoute, prefetchRoute, withRouteLoadTimeout } from '@/router/prefetch';

describe('弱网路由加载超时兜底', () => {
  it('当加载在时限内完成时应该正常放行', async () => {
    await expect(withRouteLoadTimeout(Promise.resolve('ok'), 1000)).resolves.toBe('ok');
  });

  it('当弱网加载挂起超过时限时应该超时拒绝而不是无限等待', async () => {
    vi.useFakeTimers();
    try {
      const hanging = new Promise<string>(() => undefined);
      const guarded = withRouteLoadTimeout(hanging, 8000);
      const assertion = expect(guarded).rejects.toThrow(/超时/);
      await vi.advanceTimersByTimeAsync(8000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it('当加载本身失败时应该透传失败而不是等到超时', async () => {
    await expect(withRouteLoadTimeout(Promise.reject(new Error('chunk 404')), 8000)).rejects.toThrow('chunk 404');
  });

  it('当超时后重试时应该能重新发起预取而不是命中挂起标记', async () => {
    // home chunk 在单测环境可正常 import；先预取成功，再清除标记后应可再次预取且不抛错。
    await prefetchRoute('home');
    forgetPrefetchedRoute('home');
    await expect(prefetchRoute('home')).resolves.toBeUndefined();
  });
});
