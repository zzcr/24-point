import { describe, expect, it } from 'vitest';
import { mergeReviewItems, mergeSyncPayloads } from '@/infrastructure/sync/mergeSync';
import type { SyncPayloadLocal } from '@/infrastructure/sync/syncEngine';

function payload(over: Partial<SyncPayloadLocal> = {}): SyncPayloadLocal {
  return {
    profile: {
      id: 'stu-1', accountId: 'acc-1', nickname: '豆豆', avatarId: 'sprout', grade: 2,
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-12-26T10:00:00.000Z', version: 2,
    },
    plan: {
      id: 'plan-local', studentId: 'stu-1', termLabel: '秋季', startDate: '2026-09-01', endDate: '2027-01-31',
      goals: [], weekly: { sessionsPerWeek: 3, minutesPerSession: 20, focusModules: [] },
      createdAt: '2026-09-01T00:00:00.000Z', updatedAt: '2026-12-26T10:00:00.000Z', version: 2,
    },
    aggregates: [], deviceId: 'dev-a', payloadHash: 'h', baseVersion: 2, reviewItems: [],
    ...over,
  };
}

describe('mergeSync 冲突合并', () => {
  it('档案/计划新者胜，无真歧义不产生冲突', () => {
    const local = payload();
    const cloud = payload({
      profile: { ...local.profile, nickname: '旧名', updatedAt: '2026-12-20T10:00:00.000Z', version: 3 },
    });
    const { merged, conflicts } = mergeSyncPayloads(local, cloud);
    expect(merged.profile.nickname).toBe('豆豆');
    expect(merged.profile.version).toBe(3);
    expect(conflicts).toHaveLength(0);
  });

  it('同字段双改时间差小于 1 分钟保留双份请家长选', () => {
    const local = payload();
    const cloud = payload({
      profile: { ...local.profile, nickname: '云端名', updatedAt: '2026-12-26T10:00:30.000Z', version: 3 },
      plan: { ...(local.plan as object), termLabel: '云端计划', updatedAt: '2026-12-26T10:00:30.000Z', version: 3 },
    });
    const { merged, conflicts } = mergeSyncPayloads(local, cloud);
    expect(conflicts.map((c) => c.kind).sort()).toEqual(['plan', 'profile']);
    expect(conflicts[0]!.expiresAt).toBeGreaterThan(Date.now());
    expect((merged.plan as { version: number }).version).toBe(4);
  });

  it('错题收藏并集加墓碑，旧 active 不复活', () => {
    const merged = mergeReviewItems(
      [{ id: 'chemistry:c1', kind: 'wrong', status: 'removed', updatedAt: 200, removedAt: 200 }],
      [
        { id: 'chemistry:c1', kind: 'wrong', status: 'active', updatedAt: 100, removedAt: null },
        { id: 'math24:k1', kind: 'favorite', status: 'active', updatedAt: 100, removedAt: null },
      ],
    );
    expect(merged.find((i) => i.id === 'chemistry:c1')?.status).toBe('removed');
    expect(merged).toHaveLength(2);
  });
});
