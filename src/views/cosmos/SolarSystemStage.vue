<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import StageFullscreenButton from '@/components/common/StageFullscreenButton.vue';
import StageLandscapeHint from '@/components/common/StageLandscapeHint.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { useStageNativeFullscreen } from '@/composables/useStageNativeFullscreen';
import type { CosmosQuizMode } from '@/core/cosmos/cosmosQuizBank';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { SolarSystemController } from '@/infrastructure/canvas/solarSystemCanvas';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import CosmosMobileExploreSheet from '@/views/cosmos/CosmosMobileExploreSheet.vue';
import type { CosmosGuideChapter } from '@/views/cosmos/cosmosMobileGuide';

const cosmos = useCosmosStore();
const math24 = useMath24Store();
const uid = useId();
const wrapEl = ref<HTMLElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
let ctrl: SolarSystemController | null = null;
let mobileMediaQuery: MediaQueryList | null = null;

const isMobileViewport = ref(false);
const isMobileGuideExpanded = ref(true);
const mobileGuideChapter = ref<CosmosGuideChapter>('body');
const mobileGuideStep = ref(0);
const { isLandscape } = useStageNativeFullscreen({
  fullscreen: () => cosmos.isFullscreen,
  setFullscreen: cosmos.setFullscreen,
  getTarget: () => wrapEl.value,
  onFullscreenSettled: () => {
    window.requestAnimationFrame(() => ctrl?.forceResize());
  },
});

const activeBody = computed(() => cosmos.activeBody);
const bodies = computed(() => contentCatalog.cosmos.solarBodies);

const prevNextBodies = computed(() => {
  const list = bodies.value;
  const idx = list.findIndex((b) => b.id === activeBody.value.id);
  const prev = list[(idx - 1 + list.length) % list.length]!;
  const next = list[(idx + 1) % list.length]!;
  return { prev, next };
});

const typeLabel = computed(() => {
  const t = activeBody.value.type;
  if (t === 'star') return '恒星';
  if (t === 'terrestrial') return '岩石行星';
  if (t === 'gas') return '气态巨行星';
  return '冰巨星';
});

const gradientId = computed(() => `cos-${activeBody.value.id}-${uid}`);

const emit = defineEmits<{
  'go-arena': [];
  'start-quiz': [mode: CosmosQuizMode];
}>();

function openMobileBodyGuide(): void {
  if (!isMobileViewport.value) return;
  // 保留当前页签上下文，只重置步骤并展开。
  mobileGuideStep.value = 0;
  isMobileGuideExpanded.value = true;
}

function handleMobileMediaQuery(e: MediaQueryListEvent): void {
  isMobileViewport.value = e.matches;
  isMobileGuideExpanded.value = e.matches;
}

function handleEscKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && cosmos.isFullscreen) {
    cosmos.setFullscreen(false);
  }
}

watch(
  () => cosmos.selectedBodyId,
  (id) => {
    ctrl?.setSelectedId(id);
    openMobileBodyGuide();
  },
);

watch(
  () => cosmos.playing,
  (playing) => {
    ctrl?.setPlaying(playing);
  },
);

watch(
  () => cosmos.speed,
  (speed) => {
    ctrl?.setSpeed(speed);
  },
);

watch(
  () => cosmos.topDown,
  (topDown) => {
    ctrl?.setTopDown(topDown);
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
  () => cosmos.isFullscreen,
  (next) => {
    if (next) isMobileGuideExpanded.value = false;
  },
);

onMounted(() => {
  mobileMediaQuery = window.matchMedia('(max-width: 640px)');
  isMobileViewport.value = mobileMediaQuery.matches;
  mobileMediaQuery.addEventListener('change', handleMobileMediaQuery);

  if (canvasEl.value) {
    ctrl = new SolarSystemController(
      canvasEl.value,
      cosmos.selectedBodyId,
      (bodyId) => {
        soundEngine.playSelect();
        cosmos.selectBody(bodyId, false);
        openMobileBodyGuide();
      },
      bodies.value,
    );
    ctrl.setPlaying(cosmos.playing);
    ctrl.setSpeed(cosmos.speed);
    ctrl.setTopDown(cosmos.topDown);
    ctrl.setReducedMotion(math24.settings.reducedMotion);
    ctrl.setEyeCareMode(math24.settings.eyeCareMode);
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
  <section class="glass-panel cosmos-stage-shell" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
    <div class="city-picker-bar" style="border-color: color-mix(in srgb, var(--accent-purple) 38%, transparent)">
      <div class="city-picker-label">
        <span class="section-title"> <ControlIconSvg name="planet" :size="15" /> 选择太阳系天体（由近到远）： </span>
      </div>
      <div class="city-pills-row">
        <button
          v-for="b in bodies"
          :key="b.id"
          class="city-pill"
          :class="{ active: b.id === activeBody.id }"
          @click="cosmos.selectBody(b.id)"
        >
          <ControlIconSvg :name="b.icon" :size="12" /> {{ b.name }}
        </button>
      </div>
    </div>

    <div class="world-3d-hero-grid">
      <div
        v-if="cosmos.isFullscreen"
        class="world-globe-box"
        style="display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-weight: 800"
      >
        <ControlIconSvg name="planet" :size="18" /> 太阳系八大行星正在全屏影院模式播放中...
      </div>

      <!-- 太阳系实时 3D 透视画布（Teleport 无损全屏切换） -->
      <Teleport to="body" :disabled="!cosmos.isFullscreen">
        <div ref="wrapEl" :class="cosmos.isFullscreen ? 'earth-canvas-wrap is-fullscreen' : 'world-globe-box'">
          <canvas
            ref="canvasEl"
            id="cosmos-solar-canvas"
            role="img"
            aria-label="太阳系八大行星轨道图：左右拖动转动，点行星查看，或用天体列表选择"
          ></canvas>

          <template v-if="!cosmos.isFullscreen">
            <div class="world-globe-controls">
              <button class="globe-mini-btn" @click="cosmos.togglePlay()">
                <ControlIconSvg :name="cosmos.playing ? 'pause' : 'play'" :size="14" />
                {{ cosmos.playing ? '暂停' : '播放' }}
              </button>
              <button class="globe-mini-btn" @click="cosmos.toggleView()">
                <ControlIconSvg name="telescope" :size="14" />
                {{ cosmos.topDown ? '3D倾斜' : '俯视' }}
              </button>
            </div>
            <StageFullscreenButton :fullscreen="false" subject="太阳系" @toggle="cosmos.setFullscreen" />
          </template>

          <template v-else>
            <StageLandscapeHint :visible="!isLandscape" />
            <div class="fs-top-hud">
              <div class="fs-top-left">
                <span style="font-weight: 900; font-size: var(--ss-font-size-base); color: var(--accent-gold-bright); padding: 0 var(--ss-space-2)"
                  ><ControlIconSvg name="planet" :size="14" /> 太阳系全屏影院</span
                >
                <div class="fs-city-strip">
                  <button
                    v-for="b in bodies"
                    :key="b.id"
                    class="city-pill"
                    :class="{ active: b.id === activeBody.id }"
                    @click="cosmos.selectBody(b.id)"
                  >
                    <ControlIconSvg :name="b.icon" :size="12" /> {{ b.name }}
                  </button>
                </div>
              </div>
              <StageFullscreenButton :fullscreen="true" @toggle="cosmos.setFullscreen" />
            </div>

            <div class="fs-bottom-hud">
              <div class="fs-telemetry">
                <ControlIconSvg :name="activeBody.icon" :size="14" />
                {{ activeBody.name }}（{{ activeBody.superlative }}）｜ 直径：{{ activeBody.diameterVsEarth }} ｜
                公转：{{ activeBody.orbitPeriod }}
              </div>
              <div class="fs-controls-row">
                <button
                  class="btn-cosmic"
                  :class="{ 'btn-emerald': !cosmos.playing }"
                  style="padding: var(--ss-space-2) var(--ss-space-3); font-size: var(--ss-font-size-sm)"
                  @click="cosmos.togglePlay()"
                >
                  <ControlIconSvg :name="cosmos.playing ? 'pause' : 'play'" :size="14" />
                  {{ cosmos.playing ? '暂停' : '播放' }}
                </button>
                <button class="btn-soft" @click="cosmos.toggleView()">
                  <ControlIconSvg name="telescope" :size="14" />
                  {{ cosmos.topDown ? '切回3D倾斜' : '俯视全景' }}
                </button>
                <button class="btn-soft" :class="{ 'active-chip': cosmos.speed === 0.5 }" @click="cosmos.setSpeed(0.5)">
                  <ControlIconSvg name="slow" :size="14" /> 慢速
                </button>
                <button class="btn-soft" :class="{ 'active-chip': cosmos.speed === 1 }" @click="cosmos.setSpeed(1)">
                  <ControlIconSvg name="rocket" :size="14" /> 正常
                </button>
                <button class="btn-soft" :class="{ 'active-chip': cosmos.speed === 2.5 }" @click="cosmos.setSpeed(2.5)">
                  <ControlIconSvg name="bolt" :size="14" /> 加速
                </button>
              </div>
            </div>
          </template>
        </div>
      </Teleport>

      <!-- 右侧天体百科聚光灯卡片 -->
      <div class="cosmos-spotlight-card">
        <div class="cosmos-spot-header" style="border-bottom: 1px solid var(--border-soft)">
          <div style="flex-shrink: 0">
            <svg viewBox="0 0 120 120" width="92" height="92" aria-hidden="true">
              <defs>
                <radialGradient :id="gradientId" cx="32%" cy="28%" r="72%">
                  <stop offset="0%" :stop-color="activeBody.accentColor" />
                  <stop offset="58%" :stop-color="activeBody.color" />
                  <stop offset="100%" stop-color="#0b102c" />
                </radialGradient>
              </defs>
              <ellipse
                v-if="activeBody.hasRings"
                cx="60"
                cy="60"
                rx="52"
                ry="15"
                fill="none"
                :stroke="activeBody.ringColor ?? '#fde68a'"
                :stroke-width="activeBody.id === 'saturn' ? 7 : 3"
                :transform="`rotate(${activeBody.id === 'uranus' ? 78 : -18} 60 60)`"
              />
              <circle cx="60" cy="60" :r="activeBody.id === 'sun' ? 36 : 31" :fill="`url(#${gradientId})`" />
              <ellipse v-if="activeBody.hasRedSpot" cx="70" cy="69" rx="9" ry="5.5" fill="#dc2626" opacity="0.9" />
            </svg>
          </div>
          <div style="flex: 1; min-width: 0">
            <div style="display: flex; align-items: center; gap: var(--ss-space-2); flex-wrap: wrap">
              <span class="world-badge" :style="{ background: activeBody.color }">
                {{ activeBody.order === 0 ? '中心恒星' : `第 ${activeBody.order} 颗行星` }}
              </span>
              <span class="step-chip" style="padding: var(--ss-space-hairline) var(--ss-space-2); font-size: var(--ss-font-size-xs)">
                <ControlIconSvg :name="activeBody.icon" :size="11" />
                {{ typeLabel }}
              </span>
            </div>
            <h3 style="font-size: var(--ss-font-size-2xl); font-weight: 900; margin-top: var(--ss-space-1)">
              <ControlIconSvg :name="activeBody.icon" :size="16" />
              {{ activeBody.name }}
              <span style="font-size: var(--ss-font-size-sm); color: var(--text-muted); font-weight: 700">
                {{ activeBody.enName }}
              </span>
            </h3>
            <div style="font-size: var(--ss-font-size-sm); color: var(--accent-gold-bright); font-weight: 900; margin-top: var(--ss-space-1)">
              <ControlIconSvg name="trophy" :size="13" /> {{ activeBody.superlative }}
            </div>
          </div>
        </div>

        <div class="cosmos-metrics-grid">
          <div class="cosmos-metric-box">
            <span>直径规模</span>
            <strong>{{ activeBody.diameterVsEarth }}</strong>
          </div>
          <div class="cosmos-metric-box">
            <span>公转周期（1年）</span>
            <strong>{{ activeBody.orbitPeriod }}</strong>
          </div>
          <div class="cosmos-metric-box">
            <span>自转周期（1天）</span>
            <strong>{{ activeBody.dayLength }}</strong>
          </div>
          <div class="cosmos-metric-box">
            <span>表面温度</span>
            <strong>{{ activeBody.avgTemp }}</strong>
          </div>
        </div>

        <p style="font-size: var(--ss-font-size-base); color: var(--text-secondary); line-height: var(--ss-leading-relaxed)">
          {{ activeBody.summary }}
        </p>

        <div class="world-detail-box metaphor">
          <strong><ControlIconSvg name="sparkle" :size="13" /> 形象比一比：</strong>
          {{ activeBody.kidMetaphor }}
        </div>
        <div class="world-detail-box math">
          <strong><ControlIconSvg name="chart" :size="13" /> 趣味宇宙冷知识：</strong>
          {{ activeBody.mathFunFact }}
        </div>

        <div class="world-spotlight-nav">
          <button class="btn-soft" @click="cosmos.selectBody(prevNextBodies.prev.id)">
            <ControlIconSvg name="chevron-left" :size="14" />
            {{ prevNextBodies.prev.name }}
          </button>
          <button
            class="btn-cosmic"
            style="padding: var(--ss-space-2) var(--ss-space-4); font-size: var(--ss-font-size-sm)"
            @click="cosmos.selectBody(prevNextBodies.next.id)"
          >
            <ControlIconSvg name="arrow-right" :size="13" /> 下一颗：{{ prevNextBodies.next.name }}
          </button>
        </div>
      </div>
    </div>

    <div class="science-toolbar">
      <div style="display: flex; gap: var(--ss-space-2); flex-wrap: wrap">
        <button class="btn-soft" :class="{ 'active-chip': cosmos.speed === 0.5 }" @click="cosmos.setSpeed(0.5)">
          <ControlIconSvg name="slow" :size="14" /> 慢速观察
        </button>
        <button class="btn-soft" :class="{ 'active-chip': cosmos.speed === 1 }" @click="cosmos.setSpeed(1)">
          <ControlIconSvg name="rocket" :size="14" /> 正常速度
        </button>
        <button class="btn-soft" :class="{ 'active-chip': cosmos.speed === 2.5 }" @click="cosmos.setSpeed(2.5)">
          <ControlIconSvg name="bolt" :size="14" /> 极速公转
        </button>
      </div>
      <button
        class="btn-soft"
        style="border-color: var(--accent-gold); color: var(--accent-gold-bright)"
        @click="emit('go-arena')"
      >
        <ControlIconSvg name="trophy" :size="14" /> 挑战「宇宙之最」赛题
      </button>
    </div>

    <CosmosMobileExploreSheet
      :open="isMobileViewport && !cosmos.isFullscreen"
      :body="activeBody"
      :prev-body="prevNextBodies.prev"
      :next-body="prevNextBodies.next"
      :step="mobileGuideStep"
      :chapter="mobileGuideChapter"
      :expanded="isMobileGuideExpanded"
      @select="cosmos.selectBody"
      @update:step="mobileGuideStep = $event"
      @update:chapter="mobileGuideChapter = $event"
      @update:expanded="isMobileGuideExpanded = $event"
      @go-arena="emit('go-arena')"
      @start-quiz="emit('start-quiz', $event)"
    />
  </section>
</template>

<style scoped>
@media (max-width: 640px) {
  .cosmos-stage-shell {
    gap: 0;
    padding: var(--ss-space-2);
  }

  .city-picker-bar,
  .cosmos-spotlight-card,
  .science-toolbar {
    display: none !important;
  }

  .world-globe-box {
    height: clamp(240px, 42dvh, 340px);
    min-height: 0;
  }
}
</style>
