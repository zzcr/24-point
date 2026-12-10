<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watchEffect } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BackToTop from '@/components/common/BackToTop.vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import ImageViewerOverlay from '@/components/common/ImageViewerOverlay.vue';
import AppHeader from '@/components/layout/AppHeader.vue';
import AppModals from '@/components/layout/AppModals.vue';
import AppToast from '@/components/layout/AppToast.vue';
import AchievementCelebration from '@/components/math24/AchievementCelebration.vue';
import { CosmicFxCanvas } from '@/infrastructure/canvas/cosmicFx';
import { StarfieldCanvas } from '@/infrastructure/canvas/starfield';
import { isRouteLoading } from '@/router';
import { scheduleIdlePrefetch } from '@/router/prefetch';
import { useAppStore } from '@/stores/useAppStore';
import { useMath24Store } from '@/stores/useMath24Store';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const math24 = useMath24Store();

const isFocusMode = computed(() => Boolean(route.meta.focusMode));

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

  starfield = starCanvas ? new StarfieldCanvas(starCanvas) : null;
  fx = fxCanvas ? new CosmicFxCanvas(fxCanvas) : null;
  appStore.attachCanvases(starfield, fx);
  starfield?.start();

  window.addEventListener('keydown', handleGlobalKeyDown);

  const { shouldResumeMath24 } = await appStore.bootstrapAll();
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
  math24.destroy();
  starfield?.stop();
});
</script>

<template>
  <div
    v-if="!appStore.ready"
    class="app-shell"
    style="align-items: center; justify-content: center; text-align: center"
  >
    <div class="glass-panel" style="padding: 28px 36px">
      <ControlIconSvg name="rocket" :size="32" style="margin-bottom: 8px" />
      <div style="font-weight: 900; font-size: 1.1rem">正在整理星际档案库...</div>
    </div>
  </div>

  <div v-else class="app-shell" :class="{ 'focus-shell': isFocusMode }">
    <div class="route-progress-bar" :class="{ active: isRouteLoading }" aria-hidden="true"></div>
    <AppHeader v-if="!isFocusMode" />
    <main class="main-stage" :class="{ 'focus-stage': isFocusMode }">
      <RouterView v-slot="{ Component, route: viewRoute }">
        <Transition name="page-fade" mode="out-in">
          <!-- 单根过渡载体：不少视图是多根节点（fragment），过渡 class 挂不到它们身上；
               包一层 .page-view 后所有路由都能正常淡入淡出，内部沿用主舞台的排列与间距。 -->
          <div :key="viewRoute.path" class="page-view">
            <component :is="Component" />
          </div>
        </Transition>
      </RouterView>
    </main>
    <BackToTop v-if="!isFocusMode" />
    <AppModals />
    <ImageViewerOverlay />
    <AppToast />
    <AchievementCelebration />
  </div>
</template>
