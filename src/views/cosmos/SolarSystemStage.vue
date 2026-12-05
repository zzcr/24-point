<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import type { CosmosQuizMode } from '@/core/cosmos/cosmosQuizBank';
import { SOLAR_BODIES } from '@/data/cosmos/solarBodies';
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
const isMobileGuideExpanded = ref(false);
const mobileGuideChapter = ref<CosmosGuideChapter>('body');
const mobileGuideStep = ref(0);

const activeBody = computed(() => cosmos.activeBody);

const prevNextBodies = computed(() => {
  const idx = SOLAR_BODIES.findIndex((b) => b.id === activeBody.value.id);
  const prev = SOLAR_BODIES[(idx - 1 + SOLAR_BODIES.length) % SOLAR_BODIES.length]!;
  const next = SOLAR_BODIES[(idx + 1) % SOLAR_BODIES.length]!;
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
  mobileGuideChapter.value = 'body';
  mobileGuideStep.value = 0;
  isMobileGuideExpanded.value = true;
}

function handleMobileMediaQuery(e: MediaQueryListEvent): void {
  isMobileViewport.value = e.matches;
  if (!e.matches) isMobileGuideExpanded.value = false;
}

function handleFullscreenChange(): void {
  if (!document.fullscreenElement && cosmos.isFullscreen) {
    cosmos.setFullscreen(false);
  }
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
  async (next) => {
    if (next) isMobileGuideExpanded.value = false;
    await nextTick();
    if (next) {
      void wrapEl.value?.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }
    window.requestAnimationFrame(() => ctrl?.forceResize());
  },
);

onMounted(() => {
  mobileMediaQuery = window.matchMedia('(max-width: 640px)');
  isMobileViewport.value = mobileMediaQuery.matches;
  mobileMediaQuery.addEventListener('change', handleMobileMediaQuery);

  if (canvasEl.value) {
    ctrl = new SolarSystemController(canvasEl.value, cosmos.selectedBodyId, (bodyId) => {
      soundEngine.playSelect();
      cosmos.selectBody(bodyId, false);
      openMobileBodyGuide();
    });
    ctrl.setPlaying(cosmos.playing);
    ctrl.setSpeed(cosmos.speed);
    ctrl.setTopDown(cosmos.topDown);
    ctrl.setReducedMotion(math24.settings.reducedMotion);
    ctrl.setEyeCareMode(math24.settings.eyeCareMode);
  }
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  window.addEventListener('keydown', handleEscKey);
});

onBeforeUnmount(() => {
  mobileMediaQuery?.removeEventListener('change', handleMobileMediaQuery);
  mobileMediaQuery = null;
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
  window.removeEventListener('keydown', handleEscKey);
  if (cosmos.isFullscreen) {
    cosmos.setFullscreen(false);
  }
  ctrl?.destroy();
  ctrl = null;
});
</script>

<template>
  <section
    class="glass-panel cosmos-stage-shell"
    style="display: flex; flex-direction: column; gap: 14px"
  >
    <div class="city-picker-bar" style="border-color: rgba(167, 139, 250, 0.38)">
      <div class="city-picker-label">
        <span class="section-title">
          <ControlIconSvg name="planet" :size="15" /> 选择太阳系天体（由近到远）：
        </span>
      </div>
      <div class="city-pills-row">
        <button
          v-for="b in SOLAR_BODIES"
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
        style="
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
          font-weight: 800;
        "
      >
        <ControlIconSvg name="planet" :size="18" /> 太阳系八大行星正在全屏影院模式播放中...
      </div>

      <!-- 太阳系实时 3D 透视画布（Teleport 无损全屏切换） -->
      <Teleport to="body" :disabled="!cosmos.isFullscreen">
        <div
          ref="wrapEl"
          :class="cosmos.isFullscreen ? 'earth-canvas-wrap is-fullscreen' : 'world-globe-box'"
        >
          <canvas ref="canvasEl" id="cosmos-solar-canvas"></canvas>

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
            <button
              class="canvas-fs-btn"
              title="全屏观看太阳系"
              aria-label="全屏观看太阳系"
              @click="cosmos.setFullscreen(true)"
            >
              <ControlIconSvg name="expand" :size="14" /> 全屏观看
            </button>
          </template>

          <template v-else>
            <div class="fs-top-hud">
              <div class="fs-top-left">
                <span style="font-weight: 900; font-size: 0.88rem; color: #fde047; padding: 0 6px"
                  ><ControlIconSvg name="planet" :size="14" /> 太阳系全屏影院</span
                >
                <div class="fs-city-strip">
                  <button
                    v-for="b in SOLAR_BODIES"
                    :key="b.id"
                    class="city-pill"
                    :class="{ active: b.id === activeBody.id }"
                    @click="cosmos.selectBody(b.id)"
                  >
                    <ControlIconSvg :name="b.icon" :size="12" /> {{ b.name }}
                  </button>
                </div>
              </div>
              <button
                class="canvas-fs-btn exit"
                title="退出全屏 (Esc)"
                aria-label="退出全屏"
                @click="cosmos.setFullscreen(false)"
              >
                <ControlIconSvg name="close" :size="14" /> 退出全屏
              </button>
            </div>

            <div class="fs-bottom-hud">
              <div class="fs-telemetry">
                <ControlIconSvg :name="activeBody.icon" :size="14" />
                {{ activeBody.name }}（{{ activeBody.superlative }}）｜ 直径：{{
                  activeBody.diameterVsEarth
                }}
                ｜ 公转：{{ activeBody.orbitPeriod }}
              </div>
              <div class="fs-controls-row">
                <button
                  class="btn-cosmic"
                  :class="{ 'btn-emerald': !cosmos.playing }"
                  style="padding: 6px 14px; font-size: 0.84rem"
                  @click="cosmos.togglePlay()"
                >
                  <ControlIconSvg :name="cosmos.playing ? 'pause' : 'play'" :size="14" />
                  {{ cosmos.playing ? '暂停' : '播放' }}
                </button>
                <button class="btn-soft" @click="cosmos.toggleView()">
                  <ControlIconSvg name="telescope" :size="14" />
                  {{ cosmos.topDown ? '切回3D倾斜' : '俯视全景' }}
                </button>
                <button
                  class="btn-soft"
                  :class="{ 'active-chip': cosmos.speed === 0.5 }"
                  @click="cosmos.setSpeed(0.5)"
                >
                  <ControlIconSvg name="slow" :size="14" /> 慢速
                </button>
                <button
                  class="btn-soft"
                  :class="{ 'active-chip': cosmos.speed === 1 }"
                  @click="cosmos.setSpeed(1)"
                >
                  <ControlIconSvg name="rocket" :size="14" /> 正常
                </button>
                <button
                  class="btn-soft"
                  :class="{ 'active-chip': cosmos.speed === 2.5 }"
                  @click="cosmos.setSpeed(2.5)"
                >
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
              <circle
                cx="60"
                cy="60"
                :r="activeBody.id === 'sun' ? 36 : 31"
                :fill="`url(#${gradientId})`"
              />
              <ellipse
                v-if="activeBody.hasRedSpot"
                cx="70"
                cy="69"
                rx="9"
                ry="5.5"
                fill="#dc2626"
                opacity="0.9"
              />
            </svg>
          </div>
          <div style="flex: 1; min-width: 0">
            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
              <span class="world-badge" :style="{ background: activeBody.color }">
                {{ activeBody.order === 0 ? '中心恒星' : `第 ${activeBody.order} 颗行星` }}
              </span>
              <span class="step-chip" style="padding: 2px 8px; font-size: 0.72rem">
                <ControlIconSvg :name="activeBody.icon" :size="11" />
                {{ typeLabel }}
              </span>
            </div>
            <h3 style="font-size: 1.35rem; font-weight: 900; margin-top: 4px">
              <ControlIconSvg :name="activeBody.icon" :size="16" />
              {{ activeBody.name }}
              <span style="font-size: 0.84rem; color: var(--text-muted); font-weight: 700">
                {{ activeBody.enName }}
              </span>
            </h3>
            <div style="font-size: 0.84rem; color: #fde047; font-weight: 900; margin-top: 3px">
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

        <p style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.55">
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
            style="padding: 8px 16px; font-size: 0.86rem"
            @click="cosmos.selectBody(prevNextBodies.next.id)"
          >
            <ControlIconSvg name="arrow-right" :size="13" /> 下一颗：{{ prevNextBodies.next.name }}
          </button>
        </div>
      </div>
    </div>

    <div class="science-toolbar">
      <div style="display: flex; gap: 8px; flex-wrap: wrap">
        <button
          class="btn-soft"
          :class="{ 'active-chip': cosmos.speed === 0.5 }"
          @click="cosmos.setSpeed(0.5)"
        >
          <ControlIconSvg name="slow" :size="14" /> 慢速观察
        </button>
        <button
          class="btn-soft"
          :class="{ 'active-chip': cosmos.speed === 1 }"
          @click="cosmos.setSpeed(1)"
        >
          <ControlIconSvg name="rocket" :size="14" /> 正常速度
        </button>
        <button
          class="btn-soft"
          :class="{ 'active-chip': cosmos.speed === 2.5 }"
          @click="cosmos.setSpeed(2.5)"
        >
          <ControlIconSvg name="bolt" :size="14" /> 极速公转
        </button>
      </div>
      <button
        class="btn-soft"
        style="border-color: var(--accent-gold); color: #fde047"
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
    padding: 10px;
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
