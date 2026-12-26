import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveGuest } from '@/core/account/guest';
import {
  connectionState,
  resetConnectionStateForTest,
  setParentSyncModeOverrideForTest,
} from '@/infrastructure/sync/connectionState';
import {
  SYNC_OUTBOX_KEY,
  backoffMs,
  enqueueSync,
  loadOutbox,
  loadSyncState,
  observeTotals,
  saveSyncState,
  setSyncFetchForTest,
  syncNow,
} from '@/infrastructure/sync/syncEngine';

function installStorage() {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  });
  return map;
}
function parentGuest() {
  const now = new Date().toISOString();
  saveGuest(
    {
      signedIn: true,
      authMode: 'parent',
      accountId: 'acc-1',
      email: 'p@example.com',
      profile: { id: 'stu-1', nickname: '豆豆', grade: 2, createdAt: now, updatedAt: now, version: 1 },
      plan: {
        id: 'plan-local', studentId: 'stu-1', termLabel: '2026 秋季学期',
        startDate: '2026-09-01', endDate: '2027-01-31', goals: [],
        weekly: { sessionsPerWeek: 3, minutesPerSession: 20, focusModules: [] },
        createdAt: now, updatedAt: now, version: 1,
      },
    },
    'api',
  );
}

describe('syncEngine outbox', () => {
  beforeEach(() => {
    installStorage();
    vi.stubGlobal('navigator', { onLine: true });
    resetConnectionStateForTest();
  });

  it('mock 永不建队列', () => {
    setParentSyncModeOverrideForTest(false);
    parentGuest();
    expect(enqueueSync()).toBe(0);
    expect(localStorage.getItem(SYNC_OUTBOX_KEY)).toBeNull();
  });

  it('家长模式入队待同步，成功后清队列并回写版本', async () => {
    setParentSyncModeOverrideForTest(true);
    parentGuest();
    expect(enqueueSync()).toBeGreaterThan(0);
    expect(loadOutbox()?.dirtyKinds).toContain('profile');
    expect(connectionState.pendingCount).toBeGreaterThan(0);
    setSyncFetchForTest(
      vi.fn(async () => new Response(JSON.stringify({ ok: true, version: 2 }), { status: 200 })) as unknown as typeof fetch,
    );
    expect(await syncNow(true)).toBe(true);
    expect(loadOutbox()).toBeNull();
    expect(connectionState.pendingCount).toBe(0);
    expect(connectionState.status).toBe('online-synced');
    expect(enqueueSync()).toBe(0);
  });

  it('401 保留队列并进入登录过期，断网失败退避保留', async () => {
    setParentSyncModeOverrideForTest(true);
    parentGuest();
    enqueueSync();
    setSyncFetchForTest(vi.fn(async () => new Response(null, { status: 401 })) as unknown as typeof fetch);
    expect(await syncNow(true)).toBe(false);
    expect(loadOutbox()).not.toBeNull();
    expect(connectionState.status).toBe('auth-expired');
    setSyncFetchForTest(
      vi.fn(async () => {
        throw new Error('offline');
      }) as unknown as typeof fetch,
    );
    expect(await syncNow(true)).toBe(false);
    expect(loadOutbox()?.attempts).toBe(1);
    expect(backoffMs(0)).toBeGreaterThanOrEqual(5000);
    expect(backoffMs(99)).toBeLessThanOrEqual(301000);
  });

  it('聚合按日增量不重复计', () => {
    const state = loadSyncState();
    const day1 = observeTotals(state, { chemistry: { completed: 8, mastered: 6, minutes: 0 } }, '2026-12-26');
    expect(day1[0]?.completedCount).toBe(8);
    const day2 = observeTotals(state, { chemistry: { completed: 11, mastered: 9, minutes: 0 } }, '2026-12-27');
    expect(day2.find((a) => a.date === '2026-12-27')?.completedCount).toBe(3);
    saveSyncState(state);
    expect(loadSyncState().seeded).toBe(true);
  });
});
