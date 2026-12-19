/**
 * 路由组件懒加载与预加载表。
 * 策略（2026-12-16 真机反馈点击卡后调整）：首页 idle 后串行预热六栏目大厅
 * + 对应题库，二级页在父页面 idle 预取；触摸端 pointerdown 意图预取补提前量；
 * 弱网/saveData 收敛，不抢首屏带宽。
 */
import { ensureContentModule } from '@/application/contentCatalog';
import type { ContentModuleKey } from '@/core/ports/contentRepository';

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
  me: () => import('@/views/me/MeView.vue'),
  login: () => import('@/views/account/LoginGateView.vue'),
  privacy: () => import('@/views/account/PrivacyView.vue'),
  games: () => import('@/views/games/GameLobbyView.vue'),
  'arcade-play': () => import('@/views/games/GamePlayView.vue'),
} as const;

export type PrefetchRouteKey = keyof typeof routeLoaders;

/** 首页 idle 预取顺序：六栏目大厅（小→大）后接对局/档案。 */
export const IDLE_PREFETCH_KEYS: readonly PrefetchRouteKey[] = [
  'math24',
  'games',
  'puzzles',
  'science',
  'world',
  'cosmos',
  'game',
  'me',
];

/** 路由对应的题库模块，预取视图时一并预热，守卫不再串行等。 */
const routeContent: Partial<Record<PrefetchRouteKey, ContentModuleKey[]>> = {
  puzzles: ['puzzles'],
  'puzzle-play': ['puzzles'],
  science: ['science'],
  world: ['world'],
  cosmos: ['cosmos'],
  archive: ['science', 'world', 'cosmos'],
  me: ['science', 'world', 'cosmos'],
};

const prefetched = new Set<PrefetchRouteKey>();

export function prefetchRoute(key: PrefetchRouteKey): Promise<void> {
  if (prefetched.has(key)) return Promise.resolve();
  prefetched.add(key);
  const modules = routeContent[key] ?? [];
  return Promise.all([
    routeLoaders[key](),
    ...modules.map((m) => ensureContentModule(m).catch(() => undefined)),
  ])
    .then(() => undefined)
    .catch(() => {
      prefetched.delete(key);
    });
}

interface ConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

/** 弱网节制：saveData/2g 不做 idle 预取，3g 只预取前两项。 */
export function idlePrefetchBudget(): number {
  if (typeof navigator === 'undefined') return IDLE_PREFETCH_KEYS.length;
  const conn = (navigator as Navigator & { connection?: ConnectionLike }).connection;
  if (!conn) return IDLE_PREFETCH_KEYS.length;
  if (conn.saveData) return 0;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return 0;
  if (conn.effectiveType === '3g') return 2;
  return IDLE_PREFETCH_KEYS.length;
}

let idleScheduled = false;

function scheduleStep(fn: () => void): void {
  const ric = window.requestIdleCallback;
  if (typeof ric === 'function') {
    ric(() => fn(), { timeout: 2500 });
  } else {
    globalThis.setTimeout(fn, 260);
  }
}

/** 串行 idle 预取一组路由：每个间隔一个 idle 切片，不并发抢带宽。 */
export function scheduleIdlePrefetchFor(keys: readonly PrefetchRouteKey[]): void {
  if (typeof window === 'undefined') return;
  const budget = idlePrefetchBudget();
  if (budget === 0) return;
  const queue = keys.slice(0, Math.max(budget, keys.length === 1 ? 1 : budget));
  const runNext = () => {
    const next = queue.shift();
    if (!next) return;
    if (document.hidden) {
      queue.unshift(next);
      window.setTimeout(() => scheduleStep(runNext), 1000);
      return;
    }
    void prefetchRoute(next).then(() => {
      if (queue.length > 0) scheduleStep(runNext);
    });
  };
  window.setTimeout(() => scheduleStep(runNext), 600);
}

/** 首页可交互后 idle 预热六栏目；只调度一次。 */
export function scheduleIdlePrefetch(): void {
  if (idleScheduled || typeof window === 'undefined') return;
  idleScheduled = true;
  window.setTimeout(() => scheduleIdlePrefetchFor(IDLE_PREFETCH_KEYS), 900);
}
