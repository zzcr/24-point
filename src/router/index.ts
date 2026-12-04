import { createRouter, createWebHashHistory } from 'vue-router';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';

export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior() {
    return { top: 0 };
  },
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/portal/PortalHomeView.vue'),
    },
    {
      path: '/math24',
      name: 'math24',
      component: () => import('@/views/math24/Math24LobbyView.vue'),
    },
    {
      path: '/math24/play',
      name: 'game',
      component: () => import('@/views/math24/Math24PlayView.vue'),
    },
    {
      path: '/math24/summary',
      name: 'summary',
      component: () => import('@/views/math24/Math24SummaryView.vue'),
    },
    {
      path: '/science',
      name: 'science',
      component: () => import('@/views/science/ScienceView.vue'),
    },
    {
      path: '/world',
      name: 'world',
      component: () => import('@/views/world/WorldView.vue'),
    },
    {
      path: '/cosmos',
      name: 'cosmos',
      component: () => import('@/views/cosmos/CosmosView.vue'),
    },
    {
      path: '/puzzles',
      name: 'puzzles',
      component: () => import('@/views/puzzles/PuzzleLabView.vue'),
    },
    {
      path: '/archive',
      name: 'archive',
      component: () => import('@/views/archive/ArchiveView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
});

router.beforeEach((to, from) => {
  const math24 = useMath24Store();

  // 离开 24 点作答页时自动暂停对局计时并存档
  if (from.name === 'game' && to.name !== 'game' && to.name !== 'summary') {
    math24.pauseActiveSession();
  }

  // 未开始对局直接访问答题页或结算页时引导回 24 点大厅
  if (math24.ready) {
    if (to.name === 'game' && !math24.activeSession) {
      return { name: 'math24' };
    }
    if (to.name === 'summary' && !math24.lastCompletedSession) {
      return { name: 'math24' };
    }
  }

  return true;
});

router.afterEach((to) => {
  const science = useScienceStore();
  const world = useWorldStore();
  const cosmos = useCosmosStore();

  science.syncQuizTimer(to.name === 'science');
  world.syncQuizTimer(to.name === 'world');
  cosmos.syncQuizTimer(to.name === 'cosmos');
});
