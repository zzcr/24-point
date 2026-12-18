<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import StageFullscreenButton from '@/components/common/StageFullscreenButton.vue';
import StageLandscapeHint from '@/components/common/StageLandscapeHint.vue';
import { useStageNativeFullscreen } from '@/composables/useStageNativeFullscreen';
import { contentCatalog } from '@/application/contentCatalog';
import type { WorldQuizMode } from '@/core/world/worldQuizBank';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { WorldGlobeController } from '@/infrastructure/canvas/worldGlobeCanvas';
import { useMath24Store } from '@/stores/useMath24Store';
import { useWorldStore } from '@/stores/useWorldStore';
import { formatGps } from '@/utils/format';
import { imageSrcSet, preferredImageSrc } from '@/utils/responsiveImage';
import WorldMobileExploreSheet from '@/views/world/WorldMobileExploreSheet.vue';
import type { WorldGuideChapter } from '@/views/world/worldMobileGuide';

const world = useWorldStore();
const math24 = useMath24Store();

const wrapEl = ref<HTMLElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
let ctrl: WorldGlobeController | null = null;
let mobileMediaQuery: MediaQueryList | null = null;

const isMobileViewport = ref(false);
const isMobileGuideExpanded = ref(true);
const mobileGuideChapter = ref<WorldGuideChapter>('spot');
const mobileGuideStep = ref(0);
const { isLandscape } = useStageNativeFullscreen({
  fullscreen: () => world.isFullscreen,
  setFullscreen: world.setFullscreen,
  getTarget: () => wrapEl.value,
  onFullscreenSettled: () => {
    window.requestAnimationFrame(() => ctrl?.forceResize());
  },
});

const activeItem = computed(() => world.activeItem);
const extremes = computed(() => contentCatalog.world.extremes);
const prevNextItems = computed(() => {
  const list = extremes.value;
  const idx = list.findIndex((w) => w.id === activeItem.value.id);
  const prevItem = list[(idx - 1 + list.length) % list.length]!;
  const nextItem = list[(idx + 1) % list.length]!;
  return { prevItem, nextItem };
});

function flyTo(id: string): void {
  soundEngine.playOperator('+');
  world.selectLandmark(id);
  ctrl?.flyToLandmark(id);
  openMobileExplore();
}

function openMobileExplore(): void {
  if (!isMobileViewport.value) return;
  // 保留当前页签上下文（图鉴/纵深里选地标不被拽回地点页），只重置步骤。
  mobileGuideStep.value = 0;
  isMobileGuideExpanded.value = true;
}

function handleMobileMediaQuery(e: MediaQueryListEvent): void {
  isMobileViewport.value = e.matches;
  isMobileGuideExpanded.value = e.matches;
}

function handleEscKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && world.isFullscreen) {
    world.setFullscreen(false);
  }
}

watch(
  () => world.autoRotate,
  (next) => {
    ctrl?.setAutoRotate(next);
  },
);

watch(
  () => world.selectedCardId,
  (nextId) => {
    ctrl?.flyToLandmark(nextId);
    openMobileExplore();
  },
);

watch(
  () => [math24.settings.reducedMotion, math24.settings.eyeCareMode] as const,
  ([reduced, eyeCare]) => {
    ctrl?.setReducedMotion(reduced);
    ctrl?.setEyeCareMode(eyeCare);
  },
);

watch(
  () => world.isFullscreen,
  (next) => {
    if (next) isMobileGuideExpanded.value = false;
  },
);

defineExpose({
  scrollIntoView: () => {
    wrapEl.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
});

const emit = defineEmits<{
  'go-arena': [];
  'start-quiz': [mode: WorldQuizMode];
}>();

onMounted(() => {
  mobileMediaQuery = window.matchMedia('(max-width: 640px)');
  isMobileViewport.value = mobileMediaQuery.matches;
  mobileMediaQuery.addEventListener('change', handleMobileMediaQuery);

  if (canvasEl.value) {
    ctrl = new WorldGlobeController(
      canvasEl.value,
      world.selectedCardId,
      (landmarkId) => {
        soundEngine.playSelect();
        world.selectLandmark(landmarkId);
        openMobileExplore();
      },
      contentCatalog.world.extremes,
    );
    ctrl.setReducedMotion(math24.settings.reducedMotion);
    ctrl.setEyeCareMode(math24.settings.eyeCareMode);
    ctrl.setAutoRotate(world.autoRotate);
  }
  window.addEventListener('keydown', handleEscKey);
});

onBeforeUnmount(() => {
  mobileMediaQuery?.removeEventListener('change', handleMobileMediaQuery);
  mobileMediaQuery = null;
  window.removeEventListener('keydown', handleEscKey);
  ctrl?.destroy();
  ctrl = null;
});
</script>

<template>
  <section class="glass-panel world-stage-shell" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
    <div class="world-3d-hero-grid">
      <!-- 全屏占位提示 -->
      <div
        v-if="world.isFullscreen"
        class="world-globe-box"
        style="display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-weight: 800"
      >
        <ControlIconSvg name="globe" :size="18" /> 3D 世界之最地球仪正在全屏探索中...
      </div>

      <!-- 3D 地球仪（Teleport 无销毁切换全屏） -->
      <Teleport to="body" :disabled="!world.isFullscreen">
        <div ref="wrapEl" :class="world.isFullscreen ? 'earth-canvas-wrap is-fullscreen' : 'world-globe-box'">
          <canvas
            ref="canvasEl"
            id="world-globe-canvas"
            role="img"
            aria-label="3D 世界之最地球仪：左右拖动旋转，点发光地标查看，或用下方图鉴选择地标"
          ></canvas>

          <template v-if="!world.isFullscreen">
            <div class="world-globe-controls">
              <button
                class="globe-mini-btn"
                :class="{ active: world.autoRotate }"
                title="自动缓慢自转"
                @click="world.toggleAutoRotate()"
              >
                <ControlIconSvg :name="world.autoRotate ? 'pause' : 'refresh'" :size="14" />
                {{ world.autoRotate ? '停转' : '自转' }}
              </button>
              <button
                class="globe-mini-btn"
                title="放大地球"
                aria-label="放大地球"
                @click="(soundEngine.playSelect(), ctrl?.adjustZoom(0.14))"
              >
                <ControlIconSvg name="plus" :size="14" />
              </button>
              <button
                class="globe-mini-btn"
                title="缩小地球"
                aria-label="缩小地球"
                @click="(soundEngine.playSelect(), ctrl?.adjustZoom(-0.14))"
              >
                <ControlIconSvg name="minus" :size="14" />
              </button>
              <button
                class="globe-mini-btn"
                title="一键飞回中国上空"
                @click="(soundEngine.playSelect(), ctrl?.flyToView('china'))"
              >
                <ControlIconSvg name="flag" :size="14" />
                回中国
              </button>
              <button
                class="globe-mini-btn"
                title="拉远看地球全景"
                @click="(soundEngine.playSelect(), ctrl?.flyToView('panorama'))"
              >
                <ControlIconSvg name="globe" :size="14" />
                看全景
              </button>
            </div>
            <StageFullscreenButton :fullscreen="false" subject="3D 地球" @toggle="world.setFullscreen" />
          </template>

          <template v-else>
            <div class="fs-top-hud">
              <div class="fs-top-left">
                <span style="font-weight: 900; font-size: var(--ss-font-size-base); color: var(--accent-gold-bright); padding: 0 var(--ss-space-2)"
                  ><ControlIconSvg name="globe" :size="14" /> 3D 世界之最</span
                >
                <div class="fs-city-strip">
                  <button
                    v-for="w in extremes"
                    :key="w.id"
                    class="city-pill"
                    :class="{ active: w.id === activeItem.id }"
                    @click="flyTo(w.id)"
                  >
                    <ControlIconSvg :name="w.icon" :size="12" />
                    {{ w.title.replace(/（.*）/, '') }}
                  </button>
                </div>
              </div>
              <StageFullscreenButton :fullscreen="true" @toggle="world.setFullscreen" />
            </div>

            <StageLandscapeHint :visible="!isLandscape" />

            <div class="world-fs-photo-card">
              <span class="world-fs-thumb-frame">
                <img
                  v-img-fade
                  v-image-viewer="{ title: activeItem.title, caption: activeItem.imageCaption }"
                  :src="preferredImageSrc(activeItem.image)"
                  :srcset="imageSrcSet(activeItem.image)"
                  sizes="400px"
                  :alt="activeItem.title"
                  class="world-fs-thumb"
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <div class="world-fs-card-info">
                <div style="display: flex; align-items: center; gap: var(--ss-space-2); flex-wrap: wrap">
                  <span class="world-badge" :style="{ background: activeItem.accent }">
                    <ControlIconSvg :name="activeItem.icon" :size="12" />
                    {{ activeItem.badge }}
                  </span>
                  <strong style="font-size: var(--ss-font-size-base)"
                    ><ControlIconSvg :name="activeItem.icon" :size="14" /> {{ activeItem.title }}</strong
                  >
                  <span style="color: var(--accent-gold-bright); font-weight: 900; font-size: var(--ss-font-size-base)">{{
                    activeItem.metric
                  }}</span>
                </div>
                <div style="font-size: var(--ss-font-size-xs); color: var(--text-secondary); margin-top: var(--ss-space-1); line-height: var(--ss-leading-snug)">
                  {{ activeItem.kidMetaphor }}
                </div>
              </div>
            </div>
          </template>
        </div>
      </Teleport>

      <!-- 右侧实景聚光灯卡片 -->
      <div class="world-spotlight-card">
        <div class="world-photo-frame">
          <img
            v-img-fade
            v-image-viewer="{ title: activeItem.title, caption: activeItem.imageCaption }"
            class="world-spotlight-img"
            :src="preferredImageSrc(activeItem.image)"
            :srcset="imageSrcSet(activeItem.image)"
            sizes="(max-width: 640px) 100vw, 700px"
            :alt="`${activeItem.title} 实景照片`"
            loading="eager"
            decoding="async"
          />
          <div class="world-photo-overlay-top">
            <span class="world-badge" :style="{ background: activeItem.accent }">
              <ControlIconSvg :name="activeItem.icon" :size="12" />
              {{ activeItem.badge }}
            </span>
            <span v-if="activeItem.isChinaRelated" class="world-china-tag solid">
              <ControlIconSvg name="flag" :size="12" /> 中国骄傲
            </span>
          </div>
          <div class="world-photo-caption">{{ activeItem.imageCaption }}</div>
        </div>

        <div class="world-spotlight-body">
          <div style="display: flex; align-items: baseline; justify-content: space-between; gap: var(--ss-space-2); flex-wrap: wrap">
            <h3 style="font-size: var(--ss-font-size-2xl); font-weight: 900">
              <ControlIconSvg :name="activeItem.icon" :size="15" />
              {{ activeItem.title }}
            </h3>
            <span class="world-spotlight-metric">{{ activeItem.metric }}</span>
          </div>

          <div style="font-size: var(--ss-font-size-xs); color: var(--text-muted); font-weight: 700">
            <ControlIconSvg name="map-pin" :size="12" /> {{ activeItem.location }} ｜
            <ControlIconSvg name="satellite" :size="12" />
            {{ formatGps(activeItem.lat, activeItem.lon) }}
          </div>

          <p style="font-size: var(--ss-font-size-base); color: var(--text-secondary); line-height: var(--ss-leading-snug)">
            {{ activeItem.summary }}
          </p>

          <div class="world-detail-box metaphor">
            <strong><ControlIconSvg name="sparkle" :size="13" /> 形象比一比：</strong>
            {{ activeItem.kidMetaphor }}
          </div>
          <div class="world-detail-box math">
            <strong><ControlIconSvg name="chart" :size="13" /> 趣味数学冷知识：</strong>
            {{ activeItem.mathFunFact }}
          </div>

          <div class="world-spotlight-nav">
            <button class="btn-soft" @click="flyTo(prevNextItems.prevItem.id)">
              <ControlIconSvg name="chevron-left" :size="14" />
              {{ prevNextItems.prevItem.title.replace(/（.*）/, '') }}
            </button>
            <span style="font-size: var(--ss-font-size-xs); color: var(--text-muted); font-weight: 800">
              已探索 {{ world.exploredIds.length }}/{{ extremes.length }}
            </span>
            <button
              class="btn-cosmic"
              style="padding: var(--ss-space-2) var(--ss-space-4); font-size: var(--ss-font-size-sm)"
              @click="flyTo(prevNextItems.nextItem.id)"
            >
              <ControlIconSvg name="plane" :size="14" /> 飞往
              {{ prevNextItems.nextItem.title.replace(/（.*）/, '') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <WorldMobileExploreSheet
      :open="isMobileViewport && !world.isFullscreen"
      :item="activeItem"
      :prev-item="prevNextItems.prevItem"
      :next-item="prevNextItems.nextItem"
      :explored-count="world.exploredIds.length"
      :total-count="extremes.length"
      :step="mobileGuideStep"
      :chapter="mobileGuideChapter"
      :expanded="isMobileGuideExpanded"
      @select="flyTo"
      @update:step="mobileGuideStep = $event"
      @update:chapter="mobileGuideChapter = $event"
      @update:expanded="isMobileGuideExpanded = $event"
      @go-arena="emit('go-arena')"
      @start-quiz="emit('start-quiz', $event)"
    />
  </section>
</template>
