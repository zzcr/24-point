import type { SyncPayloadLocal } from './syncEngine';

/** 冲突合并（离线同步 C）：按数据分级自动合并，真歧义保留双份请家长选。 */
export interface SyncReviewItem {
  id: string;
  kind: 'wrong' | 'favorite';
  status: 'active' | 'mastered' | 'removed';
  updatedAt: number;
  removedAt: number | null;
}

export interface SyncConflict {
  id: string;
  kind: 'profile' | 'plan';
  local: unknown;
  cloud: unknown;
  at: number;
  expiresAt: number;
}

const AMBIGUITY_MS = 60_000;

export function mergeReviewItems(
  local: readonly SyncReviewItem[],
  cloud: readonly SyncReviewItem[],
): SyncReviewItem[] {
  const map = new Map<string, SyncReviewItem>();
  for (const item of [...cloud, ...local]) {
    const key = `${item.kind}:${item.id}`;
    const prev = map.get(key);
    if (!prev || item.updatedAt >= prev.updatedAt) map.set(key, item);
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id) || a.kind.localeCompare(b.kind));
}

export function mergeSyncPayloads(
  local: SyncPayloadLocal,
  cloud: SyncPayloadLocal,
  now = Date.now(),
): { merged: SyncPayloadLocal; conflicts: SyncConflict[] } {
  const conflicts: SyncConflict[] = [];
  // 档案字段级：新者胜；同字段双改且时间差 <1 分钟为真歧义，保留双份。
  const localAt = Date.parse(local.profile.updatedAt) || 0;
  const cloudAt = Date.parse(cloud.profile.updatedAt) || 0;
  const profileDiff =
    local.profile.nickname !== cloud.profile.nickname ||
    local.profile.grade !== cloud.profile.grade ||
    local.profile.avatarId !== cloud.profile.avatarId;
  let profile = { ...cloud.profile };
  if (profileDiff) {
    if (Math.abs(localAt - cloudAt) < AMBIGUITY_MS && localAt !== cloudAt) {
      conflicts.push({
        id: `profile-${now}`,
        kind: 'profile',
        local: local.profile,
        cloud: cloud.profile,
        at: now,
        expiresAt: now + 30 * 864e5,
      });
      profile = { ...local.profile, version: cloud.profile.version };
    } else if (localAt > cloudAt) {
      profile = { ...local.profile, version: cloud.profile.version };
    }
  }
  // 计划整份：新者胜，旧份进冲突副本；真歧义请家长选。
  let plan = cloud.plan as SyncPayloadLocal['plan'];
  const localPlan = local.plan as { updatedAt?: string; version?: number } | null;
  const cloudPlan = cloud.plan as { updatedAt?: string; version?: number } | null;
  if (localPlan && !cloudPlan) {
    plan = local.plan;
  } else if (localPlan && cloudPlan && JSON.stringify(localPlan) !== JSON.stringify(cloudPlan)) {
    const lAt = Date.parse(localPlan.updatedAt ?? '') || 0;
    const cAt = Date.parse(cloudPlan.updatedAt ?? '') || 0;
    if (Math.abs(lAt - cAt) < AMBIGUITY_MS && lAt !== cAt) {
      conflicts.push({
        id: `plan-${now}`,
        kind: 'plan',
        local: local.plan,
        cloud: cloud.plan,
        at: now,
        expiresAt: now + 30 * 864e5,
      });
      plan = { ...(local.plan as object), version: (cloudPlan.version ?? 0) + 1 };
    } else if (lAt > cAt) {
      plan = { ...(local.plan as object), version: Math.max(localPlan.version ?? 0, (cloudPlan.version ?? 0) + 1) };
    }
  }
  // 聚合只推本机分片（服务端跨设备求和），不把云端分片认领为本机。
  const reviewItems = mergeReviewItems(
    (local.reviewItems ?? []) as SyncReviewItem[],
    (cloud.reviewItems ?? []) as SyncReviewItem[],
  );
  return {
    merged: {
      ...local,
      profile,
      plan,
      aggregates: local.aggregates,
      reviewItems,
      baseVersion: cloud.profile.version,
      payloadHash: '',
    },
    conflicts,
  };
}
