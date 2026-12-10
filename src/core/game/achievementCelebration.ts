/**
 * 成就解锁庆祝排队（UX 升级第一批第 3 项）。
 *
 * 解锁只是一条 store 状态（newlyUnlockedAchievementIds），庆祝层一次只展示一枚：
 * 这里用纯函数算出“这次新出现、且还没庆祝过、也没在展示/排队中”的 id，
 * 展示时序与定时器留在 AchievementCelebration.vue 里。
 */
export function collectUncelebratedIds(
  newlyUnlockedIds: readonly string[],
  celebratedIds: ReadonlySet<string>,
  currentId: string | null,
  queuedIds: readonly string[],
): string[] {
  const queued = new Set(queuedIds);
  const picked: string[] = [];
  for (const id of newlyUnlockedIds) {
    if (celebratedIds.has(id) || id === currentId || queued.has(id) || picked.includes(id)) {
      continue;
    }
    picked.push(id);
  }
  return picked;
}
