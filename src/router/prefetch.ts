/**
 * 路由组件懒加载与空闲预加载表
 * 在首页空闲时（requestIdleCallback）预热最可能去的 1–2 个分包，
 * 同时支持卡片悬停/触摸时即时预取，消除路由切换卡顿感。
 */
export const routeLoaders = {
  home: () => import('@/views/portal/PortalHomeView.vue'),
  math24: () => import('@/views/math24/Math24LobbyView.vue'),
  game: () => import('@/views/math24/Math24PlayView.vue'),
  summary: () => import('@/views/math24/Math24SummaryView.vue'),
  puzzles: () => import('@/views/puzzles/PuzzleLabView.vue'),
  'puzzle-play': () => import('@/views/puzzles/PuzzleFocusView.vue'),
  science: () => import('@/views/science/ScienceView.vue'),
  world: () => import('@/views/world/WorldView.vue'),
  cosmos: () => import('@/views/cosmos/CosmosView.vue'),
  quiz: () => import('@/views/quiz/QuizFocusView.vue'),
  archive: () => import('@/views/archive/ArchiveView.vue'),
  games: () => import('@/views/games/GameLobbyView.vue'),
  'arcade-play': () => import('@/views/games/GamePlayView.vue'),
} as const;

export type PrefetchRouteKey = keyof typeof routeLoaders;

/** 空闲预取只覆盖最可能去的 1–2 个分包（24 点对局页 + 成长档案）。 */
export const IDLE_PREFETCH_KEYS: readonly PrefetchRouteKey[] = ['game', 'archive'];

const prefetched = new Set<PrefetchRouteKey>();
let idleScheduled = false;

export function prefetchRoute(key: PrefetchRouteKey): void {
  if (prefetched.has(key)) return;
  prefetched.add(key);
  void routeLoaders[key]().catch(() => {
    prefetched.delete(key);
  });
}

/** 浏览器空闲时预加载最可能去的分包：24 点对局页与成长档案（首屏减负后不再全量预取） */
export function scheduleIdlePrefetch(): void {
  if (idleScheduled || typeof window === 'undefined') return;
  idleScheduled = true;

  // 只预取最可能的 1–2 个分包：首页主推卡直达的 24 点对局页，
  // 以及顶部统计常去的成长档案；其余模块靠卡片悬停预取与进模块时加载。
  const queue: PrefetchRouteKey[] = [...IDLE_PREFETCH_KEYS];

  const runNext = () => {
    const next = queue.shift();
    if (!next) return;
    prefetchRoute(next);
    if (queue.length > 0) {
      scheduleStep(runNext);
    }
  };

  const scheduleStep = (fn: () => void) => {
    const ric = window.requestIdleCallback;
    if (typeof ric === 'function') {
      ric(() => fn(), { timeout: 2500 });
    } else {
      globalThis.setTimeout(fn, 260);
    }
  };

  window.setTimeout(() => scheduleStep(runNext), 900);
}
