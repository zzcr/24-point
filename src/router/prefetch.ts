/**
 * 路由组件懒加载与空闲预加载表
 * 在首页空闲时（requestIdleCallback）按优先级预热所有核心路由分包，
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

const prefetched = new Set<PrefetchRouteKey>();
let idleScheduled = false;

export function prefetchRoute(key: PrefetchRouteKey): void {
  if (prefetched.has(key)) return;
  prefetched.add(key);
  void routeLoaders[key]().catch(() => {
    prefetched.delete(key);
  });
}

/** 浏览器空闲时逐个预加载核心模块分包，不抢占首屏主线程 */
export function scheduleIdlePrefetch(): void {
  if (idleScheduled || typeof window === 'undefined') return;
  idleScheduled = true;

  const queue: PrefetchRouteKey[] = [
    'math24',
    'puzzles',
    'science',
    'world',
    'cosmos',
    'game',
    'quiz',
    'puzzle-play',
    'archive',
    'summary',
    'games',
    'arcade-play',
  ];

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
