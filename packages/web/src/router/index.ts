import { ref } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import {
  forgetPrefetchedRoute,
  prefetchRoute,
  routeLoaders,
  withRouteLoadTimeout,
  type PrefetchRouteKey,
} from '@/router/prefetch';
import { ensureContentModule } from '@/application/contentCatalog';
import type { ContentModuleKey } from '@/core/ports/contentRepository';
import { useAppStore } from '@/stores/useAppStore';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import { isArcadeGameId } from '@/core/games/types';
import { currentDataMode, ensureApiSession, isSignedIn } from '@/core/account/guest';

/** 全局路由加载状态（驱动顶部细线进度条，消除懒加载等待焦虑） */
export const isRouteLoading = ref(false);

/** 正在进入的路由名（驱动模块形加载骨架，科普三模块各有舞台形骨架） */
export const pendingRouteName = ref('');

/** 正在进入的路由路径（骨架标签按学科等参数对位，如化学学科） */
export const pendingRoutePath = ref('');

/** 路由 chunk/题库加载失败的目标路径（驱动可重试提示，不再停在原页像卡死） */
export const routeLoadErrorPath = ref('');

export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior() {
    return { top: 0 };
  },
  routes: [
    {
      path: '/',
      name: 'home',
      component: routeLoaders.home,
    },
    {
      path: '/subjects/history/map',
      name: 'history-map',
      component: routeLoaders['history-map'],
    },
    {
      path: '/subjects/:subject/life',
      name: 'life-theatre',
      component: routeLoaders['life-theatre'],
    },
    {
      path: '/subjects/:subject',
      name: 'subject',
      component: routeLoaders.subject,
    },
    {
      path: '/math24',
      name: 'math24',
      component: routeLoaders.math24,
    },
    {
      path: '/math24/play',
      name: 'game',
      meta: { focusMode: true },
      component: routeLoaders.game,
    },
    {
      path: '/math24/summary',
      name: 'summary',
      component: routeLoaders.summary,
    },
    {
      path: '/science',
      name: 'science',
      component: routeLoaders.science,
    },
    {
      path: '/science/quiz',
      name: 'science-quiz',
      meta: { focusMode: true },
      props: { module: 'science' },
      component: routeLoaders.quiz,
    },
    {
      path: '/world',
      name: 'world',
      component: routeLoaders.world,
    },
    {
      path: '/world/quiz',
      name: 'world-quiz',
      meta: { focusMode: true },
      props: { module: 'world' },
      component: routeLoaders.quiz,
    },
    {
      path: '/cosmos',
      name: 'cosmos',
      component: routeLoaders.cosmos,
    },
    {
      path: '/cosmos/quiz',
      name: 'cosmos-quiz',
      meta: { focusMode: true },
      props: { module: 'cosmos' },
      component: routeLoaders.quiz,
    },
    {
      path: '/puzzles',
      name: 'puzzles',
      component: routeLoaders.puzzles,
    },
    {
      path: '/puzzles/:id',
      name: 'puzzle-play',
      meta: { focusMode: true },
      props: true,
      component: routeLoaders['puzzle-play'],
    },
    {
      path: '/games',
      name: 'games',
      component: routeLoaders.games,
    },
    {
      path: '/games/:gameId',
      name: 'arcade-play',
      meta: { focusMode: true },
      component: routeLoaders['arcade-play'],
    },
    {
      path: '/login',
      name: 'login',
      component: routeLoaders.login,
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: routeLoaders.privacy,
    },
    {
      path: '/me',
      name: 'me',
      component: routeLoaders.me,
    },
    {
      path: '/archive',
      name: 'archive',
      redirect: (to) => {
        const tab = typeof to.query.tab === 'string' ? to.query.tab : 'overview';
        const section = tab === 'report' ? 'parent' : tab === 'history' || tab === 'badges' ? 'records' : tab;
        return { name: 'me', query: { ...to.query, section } };
      },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
});

/** 路由对应的内容模块：进入前先把该模块题库动态加载进来（首屏减负）。 */
const routeContentModules: Record<string, ContentModuleKey[]> = {
  science: ['science'],
  'science-quiz': ['science'],
  world: ['world'],
  'world-quiz': ['world'],
  cosmos: ['cosmos'],
  'cosmos-quiz': ['cosmos'],
  puzzles: ['puzzles'],
  'puzzle-play': ['puzzles'],
  archive: ['science', 'world', 'cosmos'],
  me: ['science', 'world', 'cosmos'],
};

router.beforeEach(async (to, from) => {
  // 登录门：mock 走本地游客态；api 校验服务端会话（或本模式主动选择的游客试用），未登录先到登录门。
  if (to.name !== 'login' && to.name !== 'privacy') {
    // api 会话校验同样加超时：弱网挂起时不能让守卫无限等待（点击像没反应）。
    const authed =
      currentDataMode() === 'api'
        ? await withRouteLoadTimeout(ensureApiSession(), 5000).catch(() => false)
        : isSignedIn();
    if (!authed) {
      return { name: 'login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} };
    }
  }
  if (to.fullPath !== from.fullPath) {
    isRouteLoading.value = true;
    pendingRouteName.value = String(to.name ?? '');
    pendingRoutePath.value = to.path;
    routeLoadErrorPath.value = '';
  }
  // 先加载目标路由的内容模块，再放行：视图 setup 同步读题库，
  // 必须在组件挂载前补齐；顶部细线进度条会覆盖这段等待。
  const modules = routeContentModules[String(to.name ?? '')] ?? [];
  // 题库与视图 chunk 并行下载，不再串行等题库才开始下视图。
  const loaderKey = String(to.name ?? '') as PrefetchRouteKey;
  try {
    // 弱网挂起兜底：chunk/题库既不成功也不失败时，超时停在原页出重试条，
    // 不让地球形骨架无限覆盖（2026-12-20 真机反馈）。已缓存路由立即 resolve，不受影响。
    await withRouteLoadTimeout(
      Promise.all([
        ...(loaderKey in routeLoaders ? [prefetchRoute(loaderKey)] : []),
        ...modules.map((key) => ensureContentModule(key)),
      ]),
    );
  } catch {
    isRouteLoading.value = false;
    pendingRouteName.value = '';
    pendingRoutePath.value = '';
    if (loaderKey in routeLoaders) forgetPrefetchedRoute(loaderKey);
    routeLoadErrorPath.value = to.fullPath;
    return false;
  }
  const app = useAppStore();
  const math24 = useMath24Store();
  const science = useScienceStore();
  const world = useWorldStore();
  const cosmos = useCosmosStore();

  if (to.name === 'arcade-play' && !isArcadeGameId(String(to.params.gameId))) {
    return { name: 'games' };
  }

  // 离开 24 点作答页时自动暂停对局计时并存档
  if (from.name === 'game' && to.name !== 'game' && to.name !== 'summary') {
    math24.pauseActiveSession();
  }

  // 直链进入守卫路由时 store 可能还在异步初始化：先等初始化完成再判断，
  // 否则 ready 为 false 会直接放行，之后再无人重定向，对局页永久空白。
  // 初始化失败时不阻塞导航，按原有逻辑走（与修复前行为一致）。
  if (to.name === 'game' || to.name === 'summary') {
    if (!math24.ready) {
      await app.bootstrapAll().catch(() => undefined);
    }
  } else if (to.name === 'science-quiz' || to.name === 'world-quiz' || to.name === 'cosmos-quiz') {
    if (!app.ready) {
      await app.bootstrapAll().catch(() => undefined);
    }
  }

  // 未开始对局直接访问答题页或结算页时引导回对应模块大厅
  if (math24.ready) {
    if (to.name === 'game' && !math24.activeSession) {
      return { name: 'math24' };
    }
    if (to.name === 'summary' && !math24.lastCompletedSession) {
      return { name: 'math24' };
    }
  }

  if (app.ready) {
    if (to.name === 'science-quiz' && !science.quizStats.activeSession) {
      science.setSubTab('arena');
      return { name: 'science' };
    }
    if (to.name === 'world-quiz' && !world.quizStats.activeSession) {
      world.setSubTab('arena');
      return { name: 'world' };
    }
    if (to.name === 'cosmos-quiz' && !cosmos.quizStats.activeSession) {
      cosmos.setSubTab('arena');
      return { name: 'cosmos' };
    }
  }

  return true;
});

router.afterEach((to) => {
  isRouteLoading.value = false;
  pendingRouteName.value = '';
  const science = useScienceStore();
  const world = useWorldStore();
  const cosmos = useCosmosStore();

  science.syncQuizTimer(to.name === 'science-quiz');
  world.syncQuizTimer(to.name === 'world-quiz');
  cosmos.syncQuizTimer(to.name === 'cosmos-quiz');
});

router.onError((_err, to) => {
  isRouteLoading.value = false;
  const target = to?.fullPath ?? '';
  pendingRouteName.value = '';
  // 失败目标记下来供重试条重新导航；同路径失败也给重试入口。
  routeLoadErrorPath.value = target || '/';
});
