import { createRouter, createWebHashHistory } from 'vue-router';
import { useAppStore } from '@/stores/useAppStore';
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
      meta: { focusMode: true },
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
      path: '/science/quiz',
      name: 'science-quiz',
      meta: { focusMode: true },
      props: { module: 'science' },
      component: () => import('@/views/quiz/QuizFocusView.vue'),
    },
    {
      path: '/world',
      name: 'world',
      component: () => import('@/views/world/WorldView.vue'),
    },
    {
      path: '/world/quiz',
      name: 'world-quiz',
      meta: { focusMode: true },
      props: { module: 'world' },
      component: () => import('@/views/quiz/QuizFocusView.vue'),
    },
    {
      path: '/cosmos',
      name: 'cosmos',
      component: () => import('@/views/cosmos/CosmosView.vue'),
    },
    {
      path: '/cosmos/quiz',
      name: 'cosmos-quiz',
      meta: { focusMode: true },
      props: { module: 'cosmos' },
      component: () => import('@/views/quiz/QuizFocusView.vue'),
    },
    {
      path: '/puzzles',
      name: 'puzzles',
      component: () => import('@/views/puzzles/PuzzleLabView.vue'),
    },
    {
      path: '/puzzles/:id',
      name: 'puzzle-play',
      meta: { focusMode: true },
      props: true,
      component: () => import('@/views/puzzles/PuzzleFocusView.vue'),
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
  const app = useAppStore();
  const math24 = useMath24Store();
  const science = useScienceStore();
  const world = useWorldStore();
  const cosmos = useCosmosStore();

  // 离开 24 点作答页时自动暂停对局计时并存档
  if (from.name === 'game' && to.name !== 'game' && to.name !== 'summary') {
    math24.pauseActiveSession();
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
  const science = useScienceStore();
  const world = useWorldStore();
  const cosmos = useCosmosStore();

  science.syncQuizTimer(to.name === 'science-quiz');
  world.syncQuizTimer(to.name === 'world-quiz');
  cosmos.syncQuizTimer(to.name === 'cosmos-quiz');
});
