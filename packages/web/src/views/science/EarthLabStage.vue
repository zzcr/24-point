<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import MascotBar from '@/components/common/MascotBar.vue';
import StageFullscreenButton from '@/components/common/StageFullscreenButton.vue';
import StageLandscapeHint from '@/components/common/StageLandscapeHint.vue';
import { useStageNativeFullscreen } from '@/composables/useStageNativeFullscreen';
import { contentCatalog } from '@/application/contentCatalog';
import { deriveEarthInfo, EarthLabController } from '@/infrastructure/canvas/earthLabCanvas';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import EarthMobileGuidePanel from '@/views/science/EarthMobileGuidePanel.vue';

const science = useScienceStore();
const math24 = useMath24Store();

const wrapEl = ref<HTMLElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
let ctrl: EarthLabController | null = null;
let updatingFromCtrl = false;
let mobileMediaQuery: MediaQueryList | null = null;

const isMobileViewport = ref(false);
const isGuideExpanded = ref(true);
const { isLandscape } = useStageNativeFullscreen({
  fullscreen: () => science.isFullscreen,
  setFullscreen: science.setFullscreen,
  getTarget: () => wrapEl.value,
  onFullscreenSettled: () => {
    window.requestAnimationFrame(() => ctrl?.forceResize());
  },
});

const lab = computed(() => science.labState);
const cities = computed(() => contentCatalog.science.cities);
const questionCount = computed(() => contentCatalog.science.questionBank.length);
const info = computed(() => deriveEarthInfo(lab.value, cities.value));
const city = computed(() => info.value.city);

const skyStyle = computed(
  (): {
    bg: string;
    celestialIcon: ControlIconId;
    leftPct: number;
    bottomPct: number;
  } => {
    const h = ((info.value.localSolarHour % 24) + 24) % 24;
    if (h >= 6 && h <= 18) {
      const p = (h - 6) / 12;
      const arc = Math.sin(p * Math.PI);
      const bg =
        h < 8 || h > 16.5
          ? 'linear-gradient(180deg, #3b2d7a 0%, #f97316 65%, #fde047 100%)'
          : 'linear-gradient(180deg, #0284c7 0%, #38bdf8 65%, #bae6fd 100%)';
      return {
        bg,
        celestialIcon: 'sun' satisfies ControlIconId,
        leftPct: 12 + p * 76,
        bottomPct: 14 + arc * 64,
      };
    }
    const nightP = h > 18 ? (h - 18) / 12 : (h + 6) / 12;
    const arc = Math.sin(nightP * Math.PI);
    return {
      bg: 'linear-gradient(180deg, #070b24 0%, #172554 70%, #1e1b4b 100%)',
      celestialIcon: 'moon' satisfies ControlIconId,
      leftPct: 12 + nightP * 76,
      bottomPct: 14 + arc * 62,
    };
  },
);

function seasonIcon(season: string): ControlIconId {
  if (season.includes('春')) return 'flower';
  if (season.includes('夏')) return 'sun';
  if (season.includes('秋')) return 'leaf';
  if (season.includes('冬')) return 'snowflake';
  return 'compass';
}

const fsTelemetryText = computed(() =>
  lab.value.mode === 'daynight'
    ? `中国·${city.value.name} ｜ ${info.value.timePhase} ｜ 北京时间 ${info.value.beijingTimeText} ｜ 当地太阳时 ${info.value.localSolarText}`
    : `中国·${city.value.name} ｜ ${info.value.northSeason}（约${info.value.cityTempC}°C · 白昼${info.value.cityDaylightHours}h）｜ ${info.value.monthLabel} · ${info.value.sunDirectLabel} ｜ 倾角 ${lab.value.tiltDeg.toFixed(1)}°`,
);

function onHourInput(e: Event): void {
  const val = Number((e.target as HTMLInputElement).value);
  if (Number.isFinite(val)) science.setHour(val, false);
}

function onOrbitInput(e: Event): void {
  const val = Number((e.target as HTMLInputElement).value);
  if (Number.isFinite(val)) science.setOrbit(val, false);
}

function onTiltInput(e: Event): void {
  const val = Number((e.target as HTMLInputElement).value);
  if (Number.isFinite(val)) science.setTilt(val, false);
}

function handleMobileMediaQuery(e: MediaQueryListEvent): void {
  isMobileViewport.value = e.matches;
  isGuideExpanded.value = e.matches;
}

function handleEscKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && science.isFullscreen) {
    science.setFullscreen(false);
  }
}

watch(
  () => science.labState,
  (next) => {
    if (updatingFromCtrl) return;
    ctrl?.setState(next);
  },
  { deep: true },
);

watch(
  () => math24.settings.reducedMotion,
  (reduced) => {
    ctrl?.setReducedMotion(reduced);
  },
);

onMounted(() => {
  mobileMediaQuery = window.matchMedia('(max-width: 640px)');
  isMobileViewport.value = mobileMediaQuery.matches;
  mobileMediaQuery.addEventListener('change', handleMobileMediaQuery);

  if (canvasEl.value) {
    ctrl = new EarthLabController(
      canvasEl.value,
      science.labState,
      (next) => {
        updatingFromCtrl = true;
        science.syncFromController(next);
        updatingFromCtrl = false;
      },
      cities.value,
    );
    ctrl.setReducedMotion(math24.settings.reducedMotion);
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
  <section class="glass-panel science-stage-panel">
    <div
      class="science-stage-header"
      style="display: flex; align-items: center; justify-content: space-between; gap: var(--ss-space-2); flex-wrap: wrap"
    >
      <div class="science-mode-switch" role="tablist">
        <button class="nav-pill" :class="{ active: lab.mode === 'daynight' }" @click="science.setLabMode('daynight')">
          <ControlIconSvg name="sun" :size="14" /> 白天与黑夜（自转）
        </button>
        <button class="nav-pill" :class="{ active: lab.mode === 'seasons' }" @click="science.setLabMode('seasons')">
          <ControlIconSvg name="flower" :size="14" /> 春夏秋冬（公转）
        </button>
      </div>
      <button
        class="btn-soft"
        style="
          border-color: var(--accent-gold);
          color: var(--accent-gold-bright);
          padding: var(--ss-space-2) var(--ss-space-3);
          font-size: var(--ss-font-size-sm);
        "
        @click="science.setSubTab('arena')"
      >
        <ControlIconSvg name="trophy" :size="14" /> 去做天文赛题 ({{ questionCount }}题)
      </button>
    </div>

    <!-- 城市定位选择栏 -->
    <div class="city-picker-bar" aria-label="选择中国城市定位">
      <div class="city-picker-label">
        <span><ControlIconSvg name="map-pin" :size="13" /> 小朋友定位（中国）：</span>
        <strong style="color: var(--accent-gold-bright)">{{ city.name }}</strong>
        <span class="city-coord-tag"
          >北纬 {{ city.lat.toFixed(1) }}° · 东经 {{ city.lon.toFixed(1) }}° · {{ city.tag }}</span
        >
      </div>
      <div class="city-pills-row">
        <button
          v-for="c in cities"
          :key="c.id"
          class="city-pill"
          :class="{ active: c.id === city.id }"
          :aria-pressed="c.id === city.id"
          @click="science.setCity(c.id)"
        >
          {{ c.name }}
        </button>
      </div>
    </div>

    <!-- 全屏占位提示 -->
    <div
      v-if="science.isFullscreen"
      class="earth-canvas-wrap"
      style="display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-weight: 800"
    >
      <ControlIconSvg name="globe" :size="18" /> 3D 地球实验室正在全屏影院模式播放中...
    </div>

    <!-- 3D 地球实验室画布容器（通过 Teleport 无损切换全屏） -->
    <Teleport to="body" :disabled="!science.isFullscreen">
      <div ref="wrapEl" class="earth-canvas-wrap" :class="{ 'is-fullscreen': science.isFullscreen }">
        <canvas
          ref="canvasEl"
          id="earth-lab-canvas"
          role="img"
          aria-label="3D 地球实验室：左右拖动旋转地球，或拖动地球沿轨道公转，观察昼夜与四季"
        ></canvas>

        <StageFullscreenButton
          v-if="!science.isFullscreen"
          :fullscreen="false"
          subject="地球实验室"
          @toggle="science.setFullscreen"
        />

        <template v-else>
          <StageLandscapeHint :visible="!isLandscape" />
          <div class="fs-top-hud">
            <div class="fs-top-left">
              <button
                class="nav-pill"
                :class="{ active: lab.mode === 'daynight' }"
                @click="science.setLabMode('daynight')"
              >
                <ControlIconSvg name="sun" :size="13" /> 昼夜自转
              </button>
              <button
                class="nav-pill"
                :class="{ active: lab.mode === 'seasons' }"
                @click="science.setLabMode('seasons')"
              >
                <ControlIconSvg name="flower" :size="13" /> 四季公转
              </button>
              <div class="fs-city-strip">
                <button
                  v-for="c in cities"
                  :key="c.id"
                  class="city-pill"
                  :class="{ active: c.id === city.id }"
                  @click="science.setCity(c.id)"
                >
                  {{ c.name }}
                </button>
              </div>
            </div>
            <StageFullscreenButton :fullscreen="true" @toggle="science.setFullscreen" />
          </div>

          <div class="fs-bottom-hud">
            <div class="fs-telemetry">{{ fsTelemetryText }}</div>
            <div class="fs-controls-row">
              <button
                class="btn-cosmic"
                :class="{ 'btn-emerald': !lab.playing }"
                style="padding: var(--ss-space-2) var(--ss-space-3); font-size: var(--ss-font-size-sm)"
                @click="science.togglePlay()"
              >
                <ControlIconSvg :name="lab.playing ? 'pause' : 'play'" :size="14" />
                {{ lab.playing ? '暂停' : '播放' }}
              </button>

              <template v-if="lab.mode === 'daynight'">
                <input
                  class="cosmic-range fs-range"
                  type="range"
                  min="0"
                  max="24"
                  step="0.1"
                  :value="lab.hour.toFixed(1)"
                  aria-label="全屏时间滑块"
                  @input="onHourInput"
                />
                <div class="fs-quick-group">
                  <button class="btn-soft" @click="science.setHour(6)">
                    <ControlIconSvg name="sun" :size="13" /> 清晨
                  </button>
                  <button class="btn-soft" @click="science.setHour(12)">
                    <ControlIconSvg name="sun" :size="13" /> 正午
                  </button>
                  <button class="btn-soft" @click="science.setHour(18)">
                    <ControlIconSvg name="sun" :size="13" /> 傍晚
                  </button>
                  <button class="btn-soft" @click="science.setHour(0)">
                    <ControlIconSvg name="moon" :size="13" /> 午夜
                  </button>
                </div>
              </template>

              <template v-else>
                <input
                  class="cosmic-range fs-range"
                  type="range"
                  min="0"
                  max="360"
                  step="1"
                  :value="Math.round(lab.orbitDeg)"
                  aria-label="全屏公转滑块"
                  @input="onOrbitInput"
                />
                <div class="fs-quick-group">
                  <button class="btn-soft" @click="science.setOrbit(0)">
                    <ControlIconSvg name="flower" :size="13" /> 春分
                  </button>
                  <button class="btn-soft" @click="science.setOrbit(90)">
                    <ControlIconSvg name="sun" :size="13" /> 夏至
                  </button>
                  <button class="btn-soft" @click="science.setOrbit(180)">
                    <ControlIconSvg name="leaf" :size="13" /> 秋分
                  </button>
                  <button class="btn-soft" @click="science.setOrbit(270)">
                    <ControlIconSvg name="snowflake" :size="13" /> 冬至
                  </button>
                  <button
                    class="btn-soft"
                    style="border-color: var(--accent-purple)"
                    @click="science.setTilt(lab.tiltDeg < 2 ? 23.5 : 0)"
                  >
                    <ControlIconSvg :name="lab.tiltDeg < 2 ? 'globe' : 'flask'" :size="13" />
                    {{ lab.tiltDeg < 2 ? '恢复23.5°' : '摆正0°' }}
                  </button>
                </div>
              </template>
            </div>
          </div>
        </template>
      </div>
    </Teleport>

    <!-- 动画控制工具栏 -->
    <div class="science-toolbar">
      <div style="display: flex; gap: var(--ss-space-2); flex-wrap: wrap">
        <button
          class="btn-cosmic"
          :class="{ 'btn-emerald': !lab.playing }"
          style="padding: var(--ss-space-2) var(--ss-space-4); font-size: var(--ss-font-size-base)"
          @click="science.togglePlay()"
        >
          <ControlIconSvg :name="lab.playing ? 'pause' : 'play'" :size="14" />
          {{ lab.playing ? '暂停动画' : '播放动画' }}
        </button>
        <button class="btn-soft" :class="{ 'active-chip': lab.speed === 0.5 }" @click="science.setSpeed(0.5)">
          <ControlIconSvg name="slow" :size="13" /> 慢速
        </button>
        <button class="btn-soft" :class="{ 'active-chip': lab.speed === 1 }" @click="science.setSpeed(1)">
          <ControlIconSvg name="rocket" :size="13" /> 正常
        </button>
        <button class="btn-soft" :class="{ 'active-chip': lab.speed === 2 }" @click="science.setSpeed(2)">
          <ControlIconSvg name="bolt" :size="13" /> 加速
        </button>
      </div>
      <div style="display: flex; gap: var(--ss-space-2); flex-wrap: wrap">
        <button class="btn-soft" :class="{ 'active-chip': lab.showRays }" @click="science.toggleRays()">
          <ControlIconSvg name="sun" :size="13" /> 太阳光线
        </button>
        <button class="btn-soft" :class="{ 'active-chip': lab.showGuides }" @click="science.toggleGuides()">
          <ControlIconSvg name="ruler" :size="13" /> 地轴标注
        </button>
      </div>
    </div>

    <!-- 昼夜自转控制面板 -->
    <div v-if="lab.mode === 'daynight'" class="science-dashboard">
      <div class="sky-window" :style="{ background: skyStyle.bg }">
        <div class="sky-badge">
          <ControlIconSvg name="clock" :size="13" /> {{ city.name }}·{{ info.timePhase }} · 当地太阳时
          {{ info.localSolarText }}
        </div>
        <div class="sky-celestial" :style="{ left: `${skyStyle.leftPct}%`, bottom: `${skyStyle.bottomPct}%` }">
          <ControlIconSvg :name="skyStyle.celestialIcon" :size="24" />
        </div>
        <div class="sky-ground">
          <ControlIconSvg name="house" :size="13" /> 中国·{{ city.name }}（北京时间
          <span>{{ info.beijingTimeText }}</span>）
        </div>
      </div>

      <div class="science-controls-card">
        <div class="science-slider-row">
          <div
            style="
              display: flex;
              justify-content: space-between;
              align-items: center;
              font-size: var(--ss-font-size-sm);
              font-weight: 800;
              gap: var(--ss-space-2);
            "
          >
            <span><ControlIconSvg name="clock" :size="13" /> 拨动北京时间（自转 1 圈 = 24 小时）</span>
            <span style="color: var(--accent-gold-bright); font-family: var(--font-number)">{{
              info.beijingTimeText
            }}</span>
          </div>
          <input
            class="cosmic-range"
            type="range"
            min="0"
            max="24"
            step="0.1"
            :value="lab.hour.toFixed(1)"
            aria-label="地球时间滑块"
            @input="onHourInput"
          />
        </div>

        <div class="science-quick-pills">
          <button class="btn-soft" @click="science.setHour(6)">
            <ControlIconSvg name="sun" :size="13" /> 清晨 6:00
          </button>
          <button class="btn-soft" @click="science.setHour(12)">
            <ControlIconSvg name="sun" :size="13" /> 正午 12:00
          </button>
          <button class="btn-soft" @click="science.setHour(18)">
            <ControlIconSvg name="sun" :size="13" /> 傍晚 18:00
          </button>
          <button class="btn-soft" @click="science.setHour(0)">
            <ControlIconSvg name="moon" :size="13" /> 午夜 0:00
          </button>
        </div>

        <div class="science-math-link">
          <ControlIconSvg name="target" :size="13" />
          <strong>{{ city.name }}天文小贴士：</strong>{{ city.funFact }}
        </div>
      </div>
    </div>

    <!-- 四季公转控制面板 -->
    <div v-else class="science-dashboard">
      <div class="season-stats-panel">
        <div class="season-stat-row">
          <div class="season-hemi-card north">
            <div class="season-hemi-title"><ControlIconSvg name="flag" :size="13" /> 中国·{{ city.name }}</div>
            <div class="season-hemi-main">
              <ControlIconSvg :name="seasonIcon(info.northSeason)" :size="15" />
              {{ info.northSeason }}
            </div>
            <div class="season-hemi-sub">约 {{ info.cityTempC }}°C · 白昼 {{ info.cityDaylightHours }}h</div>
            <div class="season-hemi-sub" style="margin-top: var(--ss-space-hairline); color: var(--accent-gold-bright)">
              日出 {{ info.sunriseText }} · 日落 {{ info.sunsetText }}
            </div>
          </div>
          <div class="season-hemi-card south">
            <div class="season-hemi-title">南半球（澳洲）</div>
            <div class="season-hemi-main">
              <ControlIconSvg :name="seasonIcon(info.southSeason)" :size="15" />
              {{ info.southSeason }}
            </div>
            <div class="season-hemi-sub">与北半球季节完全相反</div>
            <div class="season-hemi-sub" style="margin-top: var(--ss-space-hairline); color: var(--accent-cyan-bright)">
              {{ city.name }}正午太阳高度 {{ info.noonElevationDeg }}°
            </div>
          </div>
        </div>
        <div class="season-direct-pill">
          <ControlIconSvg name="clock" :size="13" />
          <strong>{{ info.monthLabel }}</strong>（<span>{{ info.solarTerm }}</span
          >） · <ControlIconSvg name="sun" :size="13" /> <span>{{ info.sunDirectLabel }}</span>
        </div>
      </div>

      <div class="science-controls-card">
        <div class="science-slider-row">
          <div
            style="
              display: flex;
              justify-content: space-between;
              align-items: center;
              font-size: var(--ss-font-size-sm);
              font-weight: 800;
            "
          >
            <span><ControlIconSvg name="globe" :size="13" /> 拖动 3D 公转轨道（公转 1 圈 = 1 年）</span>
            <span style="color: var(--accent-cyan)">{{ info.monthLabel }}</span>
          </div>
          <input
            class="cosmic-range"
            type="range"
            min="0"
            max="360"
            step="1"
            :value="Math.round(lab.orbitDeg)"
            aria-label="地球公转位置滑块"
            @input="onOrbitInput"
          />
        </div>

        <div class="science-quick-pills">
          <button class="btn-soft" @click="science.setOrbit(0)">
            <ControlIconSvg name="flower" :size="13" /> 春分
          </button>
          <button class="btn-soft" @click="science.setOrbit(90)"><ControlIconSvg name="sun" :size="13" /> 夏至</button>
          <button class="btn-soft" @click="science.setOrbit(180)">
            <ControlIconSvg name="leaf" :size="13" /> 秋分
          </button>
          <button class="btn-soft" @click="science.setOrbit(270)">
            <ControlIconSvg name="snowflake" :size="13" /> 冬至
          </button>
        </div>

        <div class="science-tilt-box">
          <div
            style="
              display: flex;
              justify-content: space-between;
              align-items: center;
              gap: var(--ss-space-2);
              flex-wrap: wrap;
              font-size: var(--ss-font-size-sm);
              font-weight: 800;
            "
          >
            <span>
              <ControlIconSvg name="flask" :size="13" /> 趣味实验：地轴倾角
              <strong style="color: var(--accent-gold-bright)">{{ lab.tiltDeg.toFixed(1) }}°</strong>
            </span>
            <div style="display: flex; gap: var(--ss-space-2)">
              <button class="btn-soft" style="padding: var(--ss-space-1) var(--ss-space-2); font-size: var(--ss-font-size-xs)" @click="science.setTilt(0)">
                摆正成 0°
              </button>
              <button
                class="btn-soft"
                style="padding: var(--ss-space-1) var(--ss-space-2); font-size: var(--ss-font-size-xs); border-color: var(--accent-cyan)"
                @click="science.setTilt(23.5)"
              >
                真实 23.5°
              </button>
            </div>
          </div>
          <input
            class="cosmic-range"
            type="range"
            min="0"
            max="45"
            step="0.5"
            :value="lab.tiltDeg"
            aria-label="地轴倾角实验滑块"
            @input="onTiltInput"
          />
        </div>
      </div>
    </div>
  </section>

  <EarthMobileGuidePanel
    v-if="isMobileViewport && !science.isFullscreen"
    :mode="lab.mode"
    :lab="lab"
    :info="info"
    :expanded="isGuideExpanded"
    @update:expanded="isGuideExpanded = $event"
    @set-mode="science.setLabMode"
    @set-city="science.setCity"
    @set-hour="(hour: number) => science.setHour(hour, false)"
    @set-orbit="(orbitDeg: number) => science.setOrbit(orbitDeg, false)"
    @set-tilt="(tiltDeg: number) => science.setTilt(tiltDeg, false)"
    @toggle-play="science.togglePlay"
    @go-arena="science.setSubTab('arena')"
  />

  <MascotBar
    class="science-desktop-section"
    :mood="lab.tiltDeg < 2 && lab.mode === 'seasons' ? 'celebrate' : 'happy'"
    :text="lab.mode === 'daynight' ? info.dayNightTip : info.seasonTip"
    :tag="`中国·${city.name}`"
  />

  <section
    class="resume-banner science-desktop-section"
    style="border-color: color-mix(in srgb, var(--accent-emerald) 55%, transparent)"
  >
    <div>
      <div class="resume-badge" style="background: var(--accent-emerald-soft); color: var(--accent-emerald-bright)">
        <ControlIconSvg name="trophy" :size="14" /> 天文赛题集 · {{ questionCount }} 道分级赛题
      </div>
      <div style="font-size: var(--ss-font-size-lg); font-weight: 900">看懂昼夜和四季了吗？来场「地球课堂」训练或天文速答赛！</div>
      <div style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin-top: var(--ss-space-1)">
        答完任意题目都能一键回到 3D 实验室亲眼验证，成绩与错题本会自动保存！
      </div>
    </div>
    <div class="resume-actions">
      <button class="btn-cosmic btn-emerald" @click="science.setSubTab('arena')">
        <ControlIconSvg name="trophy" :size="14" /> 进入天文赛题集
      </button>
    </div>
  </section>
</template>

<style scoped>
@media (max-width: 640px) {
  .science-stage-header,
  .city-picker-bar,
  .science-toolbar,
  .science-dashboard {
    display: none !important;
  }

  .earth-canvas-wrap {
    height: clamp(240px, 42dvh, 340px);
    min-height: 0;
  }

  .science-desktop-section {
    display: none !important;
  }

  .earth-canvas-wrap.is-fullscreen {
    height: 100dvh;
  }
}
</style>
