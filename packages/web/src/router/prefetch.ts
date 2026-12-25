/**
 * 路由组件懒加载与预加载表。
 * 策略（2026-12-16 真机反馈点击卡后调整）：首页 idle 后串行预热六栏目大厅
 * + 对应题库，二级页在父页面 idle 预取；触摸端 pointerdown 意图预取补提前量；
 * 弱网/saveData 收敛，不抢首屏带宽。
 */
import { ensureContentModule } from '@/application/contentCatalog';
import type { ContentModuleKey } from '@/core/ports/contentRepository';
import { matchEntryRoute } from '@/router/entryRoute';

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
  subject: () => import('@/views/subjects/SubjectHubView.vue'),
  'history-map': () => import('@/views/subjects/HistoryMapView.vue'),
  'life-theatre': () => import('@/views/subjects/LifeTheatreView.vue'),
} as const;

export type PrefetchRouteKey = keyof typeof routeLoaders;

/** 首页 idle 预取顺序：六栏目大厅（小→大）后接对局/档案。 */
export const IDLE_PREFETCH_KEYS: readonly PrefetchRouteKey[] = [
  'subject',
  'math24',
  'games',
  'puzzles',
  'life-theatre',
  'science',
  'world',
  'cosmos',
  'history-map',
  'me',
  'game',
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


/** 入口同域优先的 idle 预取顺序：直达哪域，先热哪域的相邻页。 */
const ENTRY_PREFETCH_ORDERS: Record<string, readonly PrefetchRouteKey[]> = {
  subject: ['subject', 'life-theatre', 'history-map'],
  'history-map': ['history-map', 'subject', 'life-theatre'],
  'life-theatre': ['life-theatre', 'subject', 'history-map'],
  games: ['arcade-play', 'games'],
  'arcade-play': ['games', 'arcade-play'],
  puzzles: ['puzzle-play', 'puzzles'],
  'puzzle-play': ['puzzles', 'puzzle-play'],
  science: ['science', 'world', 'cosmos'],
  'science-quiz': ['science', 'world', 'cosmos'],
  world: ['world', 'science', 'cosmos'],
  'world-quiz': ['world', 'science', 'cosmos'],
  cosmos: ['cosmos', 'science', 'world'],
  'cosmos-quiz': ['cosmos', 'science', 'world'],
  math24: ['math24', 'game', 'games'],
  game: ['math24', 'games'],
  summary: ['math24', 'games'],
  me: ['me', 'subject'],
  archive: ['me', 'subject'],
};

/** 按入口路由旋转预取顺序：同域在前，其余按默认顺序补齐不重复。 */
export function idlePrefetchOrderForEntry(entryName: string): PrefetchRouteKey[] {
  const head = ENTRY_PREFETCH_ORDERS[entryName] ?? [];
  const rest = IDLE_PREFETCH_KEYS.filter((key) => !head.includes(key));
  return [...head, ...rest];
}

/** 专注页（对局/答题）直达时后台预取延后，避免与对局资源抢带宽。 */
export const FOCUS_ENTRY_PREFETCH_DELAY_MS = 30_000;
const FOCUS_ENTRY_NAMES = new Set(['game', 'arcade-play', 'puzzle-play', 'science-quiz', 'world-quiz', 'cosmos-quiz']);
export function idlePrefetchDelayForEntry(entryName: string): number {
  return FOCUS_ENTRY_NAMES.has(entryName) ? FOCUS_ENTRY_PREFETCH_DELAY_MS : 900;
}

const prefetched = new Set<PrefetchRouteKey>();

/** 路由 chunk/题库加载时限：弱网挂起超过此时限就停在原页给重试，不再骨架无限覆盖。 */
export const ROUTE_LOAD_TIMEOUT_MS = 8000;

/**
 * 给路由加载 Promise 加超时兜底：弱网下 import() 可能既不成功也不失败地挂起，
 * 守卫若无限 await，地球形骨架会一直盖住页面、重试条永不出现（2026-12-20 真机反馈）。
 * 超时只拒绝等待方，后台下载继续；重试时多半已落缓存可直接进入。
 */
export function withRouteLoadTimeout<T>(promise: Promise<T>, timeoutMs: number = ROUTE_LOAD_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`路由加载超时（${timeoutMs}ms）`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** 清除预取标记：超时/失败后重试要能重新发起 import，而不是命中挂起中的旧标记直接放行。 */
export function forgetPrefetchedRoute(key: PrefetchRouteKey): void {
  prefetched.delete(key);
  prefetching.delete(key);
}

/**
 * 进行中的预取 Promise：必须存下来给守卫 await。旧实现只记标记就 resolve，
 * idle 预取在弱网挂起时守卫误以为已加载直接放行，导航卡在懒组件 import 内部，
 * 骨架无限覆盖且超时兜底也罩不住（2026-12-20 真机反馈根因）。
 */
const prefetching = new Map<PrefetchRouteKey, Promise<void>>();

export function prefetchRoute(key: PrefetchRouteKey): Promise<void> {
  if (prefetched.has(key)) return Promise.resolve();
  const inFlight = prefetching.get(key);
  if (inFlight) return inFlight;
  const modules = routeContent[key] ?? [];
  const loading = Promise.all([
    routeLoaders[key](),
    ...modules.map((m) => ensureContentModule(m).catch(() => undefined)),
  ])
    .then(() => {
      prefetched.add(key);
    })
    .catch(() => {
      prefetched.delete(key);
    })
    .finally(() => {
      if (prefetching.get(key) === loading) prefetching.delete(key);
    });
  prefetching.set(key, loading);
  return loading;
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

/** 入口可交互后 idle 预热：顺序按入口同域旋转，专注页延后；只调度一次。 */
export function scheduleIdlePrefetch(): void {
  if (idleScheduled || typeof window === 'undefined') return;
  idleScheduled = true;
  const entryName = matchEntryRoute(window.location.hash).name;
  window.setTimeout(
    () => scheduleIdlePrefetchFor(idlePrefetchOrderForEntry(entryName)),
    idlePrefetchDelayForEntry(entryName),
  );
}
