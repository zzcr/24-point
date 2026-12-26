<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BackToTop from '@/components/common/BackToTop.vue';
const ImageViewerOverlay = defineAsyncComponent(() => import('@/components/common/ImageViewerOverlay.vue'));
import AppHeader from '@/components/layout/AppHeader.vue';
const AppModals = defineAsyncComponent(() => import('@/components/layout/AppModals.vue'));
import AppToast from '@/components/layout/AppToast.vue';
const AchievementCelebration = defineAsyncComponent(() => import('@/components/math24/AchievementCelebration.vue'));
import type { CosmicFxCanvas } from '@/infrastructure/canvas/cosmicFx';
import type { StarfieldCanvas } from '@/infrastructure/canvas/starfield';
import { isRouteLoading, pendingRouteName, pendingRoutePath, routeLoadErrorPath } from '@/router';
import { entryLabelForPath } from '@/router/entryRoute';
import { scheduleIdlePrefetch } from '@/router/prefetch';
import { useAppStore } from '@/stores/useAppStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { loadGuest } from '@/core/account/guest';
import {
  connectionState,
  dismissOfflineBanner,
  installConnectionListeners,
  isParentSyncMode,
  offlineBannerText,
  offlinePillText,
  setConnectionFocusMode,
  setConnectionToast,
} from '@/infrastructure/sync/connectionState';
import { installSyncEngine, setSyncFocusMode, setSyncReviewProvider, setSyncTotalsProvider } from '@/infrastructure/sync/syncEngine';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import { useCosmosStore } from '@/stores/useCosmosStore';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const math24 = useMath24Store();

const isFocusMode = computed(() => Boolean(route.meta.focusMode));

/** 全模块加载骨架：按下后等待期立刻有模块形占位，不再旧页静止像没反应。 */
const MODULE_SKELETONS: Record<string, string> = {
  home: '星芽探知馆',
  math24: '速算 24 点',
  game: '速算 24 点',
  summary: '速算 24 点',
  science: '地球课堂',
  'science-quiz': '地球课堂',
  world: '世界之最',
  'world-quiz': '世界之最',
  cosmos: '宇宙科普',
  'cosmos-quiz': '宇宙科普',
  puzzles: '思维动画馆',
  'puzzle-play': '思维动画馆',
  games: '益智游戏馆',
  'arcade-play': '益智游戏馆',
  subject: '学科精练',
  'history-map': '历史地图',
  'life-theatre': '生活小剧场',
  login: '星芽探知馆',
  privacy: '隐私说明',
  archive: '个人中心',
  me: '个人中心',
};
const swUpdated = ref(false);
const isOffline = computed(() => connectionState.status === 'offline');
const offlineBanner = computed(() => offlineBannerText(isParentSyncMode()));
const pillText = computed(() =>
  isOffline.value ? offlinePillText(connectionState.pendingCount) : `待同步 ${connectionState.pendingCount} 项`,
);
const showSyncPill = computed(
  () => isOffline.value || (connectionState.pendingCount > 0 && connectionState.status !== 'syncing'),
);
watch(isFocusMode, (v) => { setConnectionFocusMode(v); setSyncFocusMode(v); }, { immediate: true });
function onSwUpdated(): void { swUpdated.value = true; }
function reloadForUpdate(): void { window.location.reload(); }
const skeletonVisible = ref(false);
let skeletonTimer: number | undefined;
watch(isRouteLoading, (loading) => {
  window.clearTimeout(skeletonTimer);
  if (loading) {
    skeletonTimer = window.setTimeout(() => { skeletonVisible.value = true; }, 150);
  } else {
    skeletonVisible.value = false;
  }
});
const scienceSkeletonLabel = computed(() =>
  skeletonVisible.value && isRouteLoading.value
    ? (pendingRoutePath.value ? entryLabelForPath(pendingRoutePath.value) : (MODULE_SKELETONS[pendingRouteName.value] ?? ''))
    : '',
);

function retryRouteLoad(): void {
  const target = routeLoadErrorPath.value;
  if (!target) return;
  routeLoadErrorPath.value = '';
  // 目标与当前路径相同（首屏直达失败）时 push 会被同路径去重吞掉，刷新才能真重试。
  if (target === route.fullPath) {
    window.location.reload();
    return;
  }
  void router.push(target).catch(() => undefined);
}
function dismissRouteLoadError(): void {
  routeLoadErrorPath.value = '';
}
// 重试条不常现：10 秒自动过期（期间可点重试/关闭），不长期遮住底部操作区。
let routeLoadErrorTimer: number | undefined;
watch(routeLoadErrorPath, (path) => {
  window.clearTimeout(routeLoadErrorTimer);
  if (path) routeLoadErrorTimer = window.setTimeout(dismissRouteLoadError, 10000);
});

let starfield: StarfieldCanvas | null = null;
let fx: CosmicFxCanvas | null = null;

function handleGlobalKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === 'Escape' && math24.modal !== 'none') {
    math24.openModal('none');
  }
}

onMounted(async () => {
  const starCanvas = document.getElementById('starfield-canvas') as HTMLCanvasElement | null;
  const fxCanvas = document.getElementById('confetti-canvas') as HTMLCanvasElement | null;

  // 星空/庆祝画布非首屏必需：动态加载移出主包，骨架与首页先行。
  void Promise.all([
    import('@/infrastructure/canvas/starfield'),
    import('@/infrastructure/canvas/cosmicFx'),
  ]).then(([{ StarfieldCanvas }, { CosmicFxCanvas }]) => {
    starfield = starCanvas ? new StarfieldCanvas(starCanvas) : null;
    fx = fxCanvas ? new CosmicFxCanvas(fxCanvas) : null;
    appStore.attachCanvases(starfield, fx);
    starfield?.start();
  }).catch(() => undefined);

  window.addEventListener('keydown', handleGlobalKeyDown);
  window.addEventListener('starsprout:sw-updated', onSwUpdated);
  setConnectionToast((text) => math24.showToast(text, 'success'));
  installConnectionListeners();
  // 真实全模块聚合源：24 点 + 科普三模块累计（学科/小剧场/动画馆由引擎读本机聚合）。
  setSyncTotalsProvider(() => {
    const science = useScienceStore().quizStats;
    const world = useWorldStore().quizStats;
    const cosmos = useCosmosStore().quizStats;
    const totals: Record<string, { completed: number; mastered: number; minutes: number }> = {};
    if (math24.profile.totalSolved > 0) {
      totals.math24 = {
        completed: math24.profile.totalSolved,
        mastered: math24.reviewBank.filter((r) => r.mastered).length,
        minutes: 0,
      };
    }
    if (science.totalAnswered > 0) totals.science = { completed: science.totalAnswered, mastered: science.totalCorrect, minutes: 0 };
    if (world.totalAnswered > 0) totals.world = { completed: world.totalAnswered, mastered: world.totalCorrect, minutes: 0 };
    if (cosmos.totalAnswered > 0) totals.cosmos = { completed: cosmos.totalAnswered, mastered: cosmos.totalCorrect, minutes: 0 };
    return totals;
  });
  // 错题/收藏只同步 id 与状态：24 点收藏/错题 + 科普三模块错题。
  setSyncReviewProvider(() => {
    const now = Date.now();
    const items: { id: string; kind: 'wrong' | 'favorite'; status: 'active' | 'mastered'; updatedAt: number; removedAt: null }[] = [];
    for (const r of math24.reviewBank) {
      items.push({
        id: `math24:${r.key}`,
        kind: r.reason === 'bookmark' ? 'favorite' : 'wrong',
        status: r.mastered ? 'mastered' : 'active',
        updatedAt: r.updatedAt || now,
        removedAt: null,
      });
    }
    for (const [module, stats] of [
      ['science', useScienceStore().quizStats],
      ['world', useWorldStore().quizStats],
      ['cosmos', useCosmosStore().quizStats],
    ] as const) {
      for (const id of stats.wrongQuestionIds) {
        items.push({ id: `${module}:${id}`, kind: 'wrong', status: 'active', updatedAt: stats.updatedAt || now, removedAt: null });
      }
    }
    return items;
  });
  installSyncEngine();

  const { shouldResumeMath24 } = await appStore.bootstrapAll();
  // 身份单一源头：游客档案昵称为准，同步到学习档案，全站同名。
  const guestNickname = loadGuest()?.profile.nickname;
  if (guestNickname && guestNickname !== math24.profile.nickname) {
    await math24.updateProfile(guestNickname, math24.profile.avatarId);
  }
  scheduleIdlePrefetch();
  // 自动续玩只在入口就是对局页时才触发：刷新/新开首页（或其他页）时
  // 不要强行把用户拽进对局，否则只要有进行中的对局，首页就永远到不了，
  // 首页主推卡的“继续上次”入口也就永远看不到。入口已是对局页时路由
  // 本来就在对局页，这次 replace 只是保持原有恢复语义；想续玩的用户
  // 可以在首页点主推卡的“继续上次”明确恢复。
  if (shouldResumeMath24 && route.name === 'game') {
    void router.replace({ name: 'game' });
  }
});

watchEffect(() => {
  appStore.syncVisualSettings(math24.settings.reducedMotion, math24.settings.themeId, math24.settings.fontSize);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeyDown);
  window.removeEventListener('starsprout:sw-updated', onSwUpdated);
  math24.destroy();
  starfield?.destroy();
});
</script>

<template>
  <!-- 启动骨架：与 index.html 内的静态骨架同一套 .boot-* 样式（样式定义在 index.html 内联 <style>），
       Vue 挂载后到 store 就绪前继续展示同一骨架，避免闪回纯文字加载面板。 -->
  <div v-if="!appStore.ready" class="app-shell">
    <div class="boot-skeleton" aria-hidden="true" style="display: contents">
      <header class="boot-panel boot-header">
        <span class="boot-brand">
          <span class="boot-bar boot-brand-mark"></span>
          <span class="boot-bar" style="width: 132px; height: 18px"></span>
        </span>
        <span class="boot-nav">
          <span class="boot-bar boot-nav-pill"></span>
          <span class="boot-bar boot-nav-pill"></span>
          <span class="boot-bar boot-nav-pill"></span>
          <span class="boot-bar boot-nav-pill"></span>
          <span class="boot-bar boot-nav-pill"></span>
        </span>
      </header>
      <div class="boot-panel boot-welcome">
        <span class="boot-welcome-copy">
          <span class="boot-bar" style="width: min(280px, 72%); height: 20px"></span>
          <span class="boot-bar" style="width: min(360px, 90%); height: 14px"></span>
        </span>
        <span class="boot-stats">
          <span class="boot-bar boot-stat"></span>
          <span class="boot-bar boot-stat"></span>
          <span class="boot-bar boot-stat"></span>
        </span>
      </div>
      <section class="boot-hero">
        <span class="boot-hero-copy">
          <span class="boot-bar boot-badge"></span>
          <span class="boot-bar" style="width: min(300px, 82%); height: 22px"></span>
          <span class="boot-bar" style="width: min(420px, 96%); height: 14px"></span>
        </span>
        <span class="boot-bar boot-cta"></span>
      </section>
      <div class="boot-grid">
        <div v-for="tile in 6" :key="tile" class="boot-panel boot-tile">
          <span class="boot-bar boot-tile-icon"></span>
          <span class="boot-tile-copy">
            <span class="boot-bar" style="width: 62%; height: 16px"></span>
            <span class="boot-bar" style="width: 88%; height: 12px"></span>
          </span>
        </div>
      </div>
    </div>
    <p class="boot-loading-text" role="status">正在整理星际档案库...</p>
  </div>

  <div v-else class="app-shell" :class="{ 'focus-shell': isFocusMode }">
    <div class="route-progress-bar" :class="{ active: isRouteLoading }" aria-hidden="true"></div>
    <AppHeader v-if="!isFocusMode" />
    <main class="main-stage" :class="{ 'focus-stage': isFocusMode }">
      <div
        v-if="scienceSkeletonLabel"
        class="science-module-skeleton"
        role="status"
        :aria-label="`正在进入${scienceSkeletonLabel}`"
      >
        <div class="science-skeleton-bar science-skeleton-title"></div>
        <div class="science-skeleton-stage">
          <span class="science-skeleton-orb"></span>
        </div>
        <div class="science-skeleton-chips">
          <span v-for="chip in 5" :key="chip" class="science-skeleton-bar science-skeleton-chip"></span>
        </div>
        <p class="science-skeleton-text">正在进入{{ scienceSkeletonLabel }}…</p>
      </div>
      <RouterView v-slot="{ Component, route: viewRoute }">
        <!-- 出场缩短到 80ms：冷加载串行等待减少，且不留双页 DOM -->
        <Transition name="page-fade" mode="out-in">
          <!-- 单根过渡载体：不少视图是多根节点（fragment），过渡 class 挂不到它们身上；
               包一层 .page-view 后所有路由都能正常淡入淡出，内部沿用主舞台的排列与间距。 -->
          <div :key="viewRoute.path" class="page-view">
            <component :is="Component" />
          </div>
        </Transition>
      </RouterView>
    </main>
    <div v-if="routeLoadErrorPath" class="route-load-error" role="alert">
      <span>网络有点慢，刚才没打开。</span>
      <button type="button" class="route-load-retry" @click="retryRouteLoad">点这里重试</button>
      <button type="button" class="route-load-dismiss" aria-label="关闭提示" @click="dismissRouteLoadError">×</button>
    </div>
    <!-- 新版轻提示：对局/专注页不打扰，离开后再出现；可关闭不强制刷新 -->
    <div v-if="swUpdated && !routeLoadErrorPath && !isFocusMode" class="route-load-error" role="status">
      <span>有新版本啦。</span>
      <button type="button" class="route-load-retry" @click="reloadForUpdate">刷新看看</button>
      <button type="button" class="route-load-dismiss" aria-label="关闭提示" @click="swUpdated = false">×</button>
    </div>
    <!-- 断网横幅：只提醒一次，可关闭、5s 自动消失、点击穿透不遮操作区，专注页延后 -->
    <div v-if="connectionState.bannerVisible && !routeLoadErrorPath" class="offline-banner" role="status" data-testid="offline-banner">
      <span>{{ offlineBanner }}</span>
      <button type="button" class="offline-banner-close" aria-label="关闭离线提示" @click="dismissOfflineBanner">×</button>
    </div>
    <div v-if="showSyncPill" class="offline-pill" role="status" data-testid="offline-pill">{{ pillText }}</div>
    <BackToTop v-if="!isFocusMode" />
    <AppModals />
    <ImageViewerOverlay />
    <AppToast />
    <AchievementCelebration />
  </div>
</template>
