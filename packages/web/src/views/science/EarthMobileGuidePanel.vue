<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import MobileExploreSheet from '@/components/MobileExploreSheet.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { useStageSheetFullscreen } from '@/composables/useStageSheetFullscreen';
import type { EarthDerivedInfo, EarthLabState } from '@/infrastructure/canvas/earthLabCanvas';

const props = defineProps<{
  mode: EarthLabState['mode'];
  lab: EarthLabState;
  info: EarthDerivedInfo;
  expanded: boolean;
}>();

const emit = defineEmits<{
  'update:expanded': [expanded: boolean];
  'set-mode': [mode: EarthLabState['mode']];
  'set-city': [cityId: string];
  'set-hour': [hour: number];
  'set-orbit': [orbitDeg: number];
  'set-tilt': [tiltDeg: number];
  'toggle-play': [];
  'go-arena': [];
}>();

interface GuideStep {
  title: string;
  text: string;
  primaryLabel: string;
  primaryIcon: ControlIconId;
  action?: () => void;
}

const { fullscreen, setFullscreen } = useStageSheetFullscreen('has-earth-fullscreen');
const stepIndex = ref(0);
const cities = computed(() => contentCatalog.science.cities);

const guideSteps = computed<GuideStep[]>(() => {
  if (props.mode === 'daynight') {
    return [
      {
        title: '选择城市',
        text: '先选一个想观察的中国城市，不同纬度和经度会带来不同现象。',
        primaryLabel: '选好了',
        primaryIcon: 'check',
      },
      {
        title: '清晨 6:00',
        text: '观察城市穿过晨昏线，太阳从东方地平线升起。',
        primaryLabel: '拨到清晨',
        primaryIcon: 'sun',
        action: () => emit('set-hour', 6),
      },
      {
        title: '正午 12:00',
        text: '看太阳升到一天中的最高处，这时影子最短。',
        primaryLabel: '拨到正午',
        primaryIcon: 'sun',
        action: () => emit('set-hour', 12),
      },
      {
        title: '傍晚 18:00',
        text: '看城市逐渐转向背对太阳的一面，天空变成晚霞。',
        primaryLabel: '拨到傍晚',
        primaryIcon: 'sun',
        action: () => emit('set-hour', 18),
      },
      {
        title: '午夜 0:00',
        text: '观察夜半球，理解地球自转一圈约 24 小时。',
        primaryLabel: '拨到午夜',
        primaryIcon: 'moon',
        action: () => emit('set-hour', 0),
      },
      {
        title: '自由验证',
        text: '展开时间滑块，任意拨动并观察昼半球和夜半球的变化。',
        primaryLabel: '去四季',
        primaryIcon: 'flower',
      },
    ];
  }

  return [
    {
      title: '选择城市',
      text: '先选一个想观察的中国城市，再看它的四季变化。',
      primaryLabel: '选好了',
      primaryIcon: 'check',
    },
    {
      title: '春分',
      text: '太阳直射赤道，昼夜几乎平分。',
      primaryLabel: '到春分',
      primaryIcon: 'flower',
      action: () => emit('set-orbit', 0),
    },
    {
      title: '夏至',
      text: '北半球白昼最长，阳光更直射。',
      primaryLabel: '到夏至',
      primaryIcon: 'sun',
      action: () => emit('set-orbit', 90),
    },
    {
      title: '秋分',
      text: '太阳再次直射赤道，昼夜重新接近平分。',
      primaryLabel: '到秋分',
      primaryIcon: 'leaf',
      action: () => emit('set-orbit', 180),
    },
    {
      title: '冬至',
      text: '北半球白昼最短，南半球正值盛夏。',
      primaryLabel: '到冬至',
      primaryIcon: 'snowflake',
      action: () => emit('set-orbit', 270),
    },
    {
      title: '摆正地轴',
      text: '把地轴倾角调成 0°，看看四季为什么会消失。',
      primaryLabel: '摆正 0°',
      primaryIcon: 'flask',
      action: () => emit('set-tilt', 0),
    },
    {
      title: '恢复倾角',
      text: '恢复地球真实的 23.5° 倾角，四季马上回来。',
      primaryLabel: '完成引导',
      primaryIcon: 'check',
      action: () => emit('set-tilt', 23.5),
    },
  ];
});

const currentStep = computed(() => guideSteps.value[stepIndex.value] ?? guideSteps.value[0]!);
const isLastStep = computed(() => stepIndex.value === guideSteps.value.length - 1);
const readout = computed(() =>
  props.mode === 'daynight'
    ? `${props.info.city.name} · ${props.info.timePhase} · 北京时间 ${props.info.beijingTimeText}`
    : `${props.info.city.name} · ${props.info.northSeason} · ${props.info.monthLabel} · 倾角 ${props.lab.tiltDeg.toFixed(1)}°`,
);

function switchMode(next: EarthLabState['mode']): void {
  if (next === props.mode) return;
  emit('set-mode', next);
  stepIndex.value = 0;
}

function nextStep(): void {
  currentStep.value.action?.();
  if (!isLastStep.value) {
    stepIndex.value += 1;
    return;
  }

  if (props.mode === 'daynight') {
    emit('set-mode', 'seasons');
    stepIndex.value = 0;
    return;
  }

  stepIndex.value = 0;
  emit('update:expanded', false);
}

function prevStep(): void {
  if (stepIndex.value > 0) stepIndex.value -= 1;
}

function toggleFullscreen(): void {
  setFullscreen(!fullscreen.value);
  if (fullscreen.value) emit('update:expanded', true);
}

function collapseSheet(): void {
  setFullscreen(false);
  emit('update:expanded', !props.expanded);
}

function runStep(index: number): void {
  const step = guideSteps.value[index];
  if (!step) return;
  step.action?.();
  stepIndex.value = index;
}

function handlePrimary(): void {
  if (!fullscreen.value) {
    nextStep();
    return;
  }

  if (props.mode === 'daynight') {
    emit('set-mode', 'seasons');
    stepIndex.value = 0;
    return;
  }

  setFullscreen(false);
  emit('update:expanded', false);
}

function onHourInput(e: Event): void {
  const value = Number((e.target as HTMLInputElement).value);
  if (Number.isFinite(value)) emit('set-hour', value);
}

function onOrbitInput(e: Event): void {
  const value = Number((e.target as HTMLInputElement).value);
  if (Number.isFinite(value)) emit('set-orbit', value);
}

function onTiltInput(e: Event): void {
  const value = Number((e.target as HTMLInputElement).value);
  if (Number.isFinite(value)) emit('set-tilt', value);
}

function syncBodySpace(): void {
  document.body.style.setProperty('--earth-guide-space', props.expanded ? 'min(48dvh, 350px)' : '112px');
}

watch(
  () => props.mode,
  () => {
    stepIndex.value = 0;
  },
);

watch(
  () => props.expanded,
  () => {
    syncBodySpace();
  },
  { immediate: true },
);

onMounted(() => {
  document.body.classList.add('has-earth-mobile-guide');
  syncBodySpace();
});

onBeforeUnmount(() => {
  document.body.classList.remove('has-earth-mobile-guide');
  document.body.style.removeProperty('--earth-guide-space');
});
</script>

<template>
  <MobileExploreSheet root-class="earth-mobile-guide" :expanded="expanded" :fullscreen="fullscreen" label="地球课堂移动端引导">
    <template #header>
      <header class="guide-head">
        <div class="guide-modes" role="tablist" aria-label="实验模式">
          <button
            type="button"
            :class="{ active: mode === 'daynight' }"
            :aria-pressed="mode === 'daynight'"
            @click="switchMode('daynight')"
          >
            <ControlIconSvg name="sun" :size="13" />
            昼夜
          </button>
          <button
            type="button"
            :class="{ active: mode === 'seasons' }"
            :aria-pressed="mode === 'seasons'"
            @click="switchMode('seasons')"
          >
            <ControlIconSvg name="flower" :size="13" />
            四季
          </button>
        </div>

        <div class="guide-head-actions">
          <button
            class="icon-action"
            type="button"
            aria-label="进入天文赛题"
            title="进入天文赛题"
            @click="emit('go-arena')"
          >
            <ControlIconSvg name="trophy" :size="15" />
            <span class="icon-micro-label">赛题</span>
          </button>
          <button
            class="icon-action"
            type="button"
            :aria-pressed="fullscreen ? 'true' : 'false'"
            :aria-label="fullscreen ? '退出全屏' : '全屏查看'"
            :title="fullscreen ? '退出全屏' : '全屏查看'"
            @click="toggleFullscreen"
          >
            <ControlIconSvg :name="fullscreen ? 'close' : 'expand'" :size="15" />
            <span class="icon-micro-label">{{ fullscreen ? '退出' : '全屏' }}</span>
          </button>
          <button
            class="icon-action"
            type="button"
            :aria-expanded="expanded"
            :aria-label="fullscreen ? '退出全屏并收起' : expanded ? '收起实验工具' : '展开实验工具'"
            :title="fullscreen ? '退出全屏并收起' : expanded ? '收起实验工具' : '展开实验工具'"
            @click="collapseSheet"
          >
            <ControlIconSvg :name="expanded ? 'chevron-down' : 'chevron-up'" :size="15" />
            <span class="icon-micro-label">{{ expanded ? '收起' : '展开' }}</span>
          </button>
        </div>
      </header>
    </template>

      <div class="guide-main">
        <div v-if="fullscreen" class="guide-steps" aria-label="实验学习步骤">
          <article
            v-for="(step, index) in guideSteps"
            :key="step.title"
            class="guide-step-card"
            :class="{ active: index === stepIndex }"
          >
            <span>第 {{ index + 1 }} 步</span>
            <strong>{{ step.title }}</strong>
            <p>{{ step.text }}</p>
            <button v-if="step.action" type="button" @click="runStep(index)">
              <ControlIconSvg :name="step.primaryIcon" :size="12" />
              {{ step.primaryLabel }}
            </button>
          </article>
        </div>

        <template v-else>
          <div class="step-title">
            <span>第 {{ stepIndex + 1 }}/{{ guideSteps.length }} 步</span>
            <strong>{{ currentStep.title }}</strong>
          </div>
          <p>{{ currentStep.text }}</p>
        </template>

        <div v-if="expanded" class="guide-tools">
          <div class="city-row" aria-label="选择观测城市">
            <button
              v-for="item in cities"
              :key="item.id"
              type="button"
              :class="{ active: item.id === info.city.id }"
              :aria-pressed="item.id === info.city.id"
              @click="emit('set-city', item.id)"
            >
              {{ item.name }}
            </button>
          </div>

          <div class="guide-readout">
            <ControlIconSvg name="target" :size="13" />
            {{ readout }}
          </div>

          <div v-if="mode === 'daynight'" class="control-block">
            <label>
              <span>北京时间</span>
              <strong>{{ info.beijingTimeText }}</strong>
            </label>
            <input
              class="cosmic-range"
              type="range"
              min="0"
              max="24"
              step="0.1"
              :value="lab.hour.toFixed(1)"
              aria-label="移动端地球时间滑块"
              @input="onHourInput"
            />
            <div class="quick-grid">
              <button type="button" @click="emit('set-hour', 6)">6:00</button>
              <button type="button" @click="emit('set-hour', 12)">12:00</button>
              <button type="button" @click="emit('set-hour', 18)">18:00</button>
              <button type="button" @click="emit('set-hour', 0)">0:00</button>
            </div>
          </div>

          <div v-else class="control-block">
            <label>
              <span>公转位置</span>
              <strong>{{ info.monthLabel }}</strong>
            </label>
            <input
              class="cosmic-range"
              type="range"
              min="0"
              max="360"
              step="1"
              :value="Math.round(lab.orbitDeg)"
              aria-label="移动端地球公转滑块"
              @input="onOrbitInput"
            />
            <div class="quick-grid">
              <button type="button" @click="emit('set-orbit', 0)">春分</button>
              <button type="button" @click="emit('set-orbit', 90)">夏至</button>
              <button type="button" @click="emit('set-orbit', 180)">秋分</button>
              <button type="button" @click="emit('set-orbit', 270)">冬至</button>
            </div>

            <label class="tilt-row">
              <span>地轴倾角</span>
              <strong>{{ lab.tiltDeg.toFixed(1) }}°</strong>
            </label>
            <input
              class="cosmic-range"
              type="range"
              min="0"
              max="45"
              step="0.5"
              :value="lab.tiltDeg"
              aria-label="移动端地轴倾角滑块"
              @input="onTiltInput"
            />
            <div class="quick-grid">
              <button type="button" @click="emit('set-tilt', 0)">0°</button>
              <button type="button" @click="emit('set-tilt', 23.5)">23.5°</button>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
      <footer class="guide-footer">
        <button
          v-if="!fullscreen"
          class="icon-action"
          type="button"
          aria-label="上一步"
          title="上一步"
          :disabled="stepIndex === 0"
          @click="prevStep"
        >
          <ControlIconSvg name="chevron-left" :size="15" />
          <span class="icon-micro-label">上一步</span>
        </button>

        <button class="primary-btn" type="button" @click="handlePrimary">
          <ControlIconSvg
            :name="fullscreen ? (mode === 'daynight' ? 'flower' : 'check') : currentStep.primaryIcon"
            :size="14"
          />
          {{ fullscreen ? (mode === 'daynight' ? '去四季实验' : '完成引导') : currentStep.primaryLabel }}
        </button>

        <button
          class="icon-action"
          type="button"
          :aria-label="lab.playing ? '暂停动画' : '播放动画'"
          :title="lab.playing ? '暂停动画' : '播放动画'"
          @click="emit('toggle-play')"
        >
          <ControlIconSvg :name="lab.playing ? 'pause' : 'play'" :size="15" />
          <span class="icon-micro-label">{{ lab.playing ? '暂停' : '播放' }}</span>
        </button>
      </footer>
      </template>
  </MobileExploreSheet>
</template>

<style scoped>
.guide-head,
.guide-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
}

.guide-modes {
  display: inline-flex;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  background: rgba(15, 23, 62, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.24);
}

.guide-modes button {
  min-width: 58px;
  height: 31px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.guide-modes button.active {
  color: var(--accent-cyan-bright);
  background: var(--surface-option-active);
}

.guide-head-actions {
  display: flex;
  gap: var(--ss-space-2);
}

.icon-action {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: var(--ss-radius-pill);
  color: var(--ss-color-sheet-blue-100);
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 80, 0.74);
}

.icon-action:hover:not(:disabled) {
  color: var(--ss-color-white);
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.guide-main {
  min-height: 0;
  flex: 1;
  margin-top: var(--ss-space-1);
  padding-bottom: var(--ss-space-3);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.guide-main::-webkit-scrollbar {
  display: none;
}

.guide-steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--ss-space-2);
}

.guide-step-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: var(--sheet-text);
  background: rgba(30, 41, 80, 0.48);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.guide-step-card.active {
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.guide-step-card > span {
  align-self: flex-start;
  padding: var(--ss-space-hairline) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: var(--accent-cyan-bright);
  background: var(--accent-cyan-soft);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.guide-step-card strong {
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-tight);
}

.guide-step-card p {
  margin: 0;
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.guide-step-card button {
  align-self: flex-start;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-1);
  padding: 0 var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: var(--accent-cyan-bright);
  background: var(--surface-option-active);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.step-title {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
}

.step-title span {
  flex-shrink: 0;
  padding: var(--ss-space-hairline) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: var(--accent-cyan-bright);
  background: rgba(56, 189, 248, 0.14);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.step-title strong {
  min-width: 0;
  overflow: hidden;
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-base);
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.guide-main > p {
  margin: var(--ss-space-1) 0 0;
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.guide-tools {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
}

.city-row {
  display: flex;
  gap: var(--ss-space-1);
  overflow-x: auto;
  padding-bottom: var(--ss-space-hairline);
  scrollbar-width: none;
}

.city-row::-webkit-scrollbar {
  display: none;
}

.city-row button {
  flex-shrink: 0;
  height: 31px;
  padding: 0 var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 62, 0.58);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.city-row button.active {
  color: var(--accent-cyan-bright);
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.guide-readout {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  min-width: 0;
  padding: var(--ss-space-2) var(--ss-space-2);
  overflow: hidden;
  border-radius: var(--ss-radius-md);
  color: var(--ss-color-sheet-blue-50);
  background: var(--accent-cyan-soft);
  border: 1px solid color-mix(in srgb, var(--accent-cyan) 32%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.control-block {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  background: rgba(30, 41, 80, 0.44);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.control-block label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.control-block label strong {
  color: var(--accent-gold-bright);
  font-family: var(--font-number);
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--ss-space-1);
}

.quick-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.quick-grid button {
  height: 28px;
  border-radius: var(--ss-radius-md);
  color: var(--ss-color-sheet-blue-100);
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(15, 23, 62, 0.58);
  font-size: var(--ss-font-size-xs);
  font-weight: 850;
}

.quick-grid button:hover {
  color: var(--ss-color-white);
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.tilt-row {
  margin-top: var(--ss-space-hairline);
}

.guide-footer {
  margin-top: var(--ss-space-3);
}

.earth-mobile-guide.fullscreen .guide-footer {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 36px;
}

.primary-btn {
  min-width: 0;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-2);
  padding: 0 var(--ss-space-2);
  overflow: hidden;
  border-radius: var(--ss-radius-md);
  color: var(--action-primary-text);
  background: var(--action-primary-bg);
  box-shadow: var(--shadow-flat);
  font-size: var(--ss-font-size-sm);
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.primary-btn:hover {
  background: var(--action-primary-bg-hover);
  box-shadow: var(--shadow-flat-hover);
}

.primary-btn:active {
  transform: scale(0.97);
  box-shadow: var(--shadow-flat);
}

body.has-earth-fullscreen {
  overflow: hidden;
}

body.has-earth-mobile-guide .back-to-top {
  bottom: calc(var(--earth-guide-space, 112px) + env(safe-area-inset-bottom, 0px) + 10px);
  z-index: 73;
}

body.has-earth-fullscreen .back-to-top {
  display: none;
}

body.eye-care-mode .step-title strong,
body.eye-care-mode .primary-btn {
  color: var(--ss-color-ink-900);
  background: rgba(47, 133, 90, 0.16);
  box-shadow: none;
}

body.eye-care-mode .guide-main > p,
body.eye-care-mode .control-block label {
  color: var(--ss-color-sheet-pine-600);
}

body.eye-care-mode .guide-modes,
body.eye-care-mode .city-row button,
body.eye-care-mode .quick-grid button,
body.eye-care-mode .control-block,
body.eye-care-mode .icon-action {
  color: var(--ss-color-sheet-pine-800);
  border-color: rgba(94, 132, 102, 0.24);
  background: rgba(255, 255, 255, 0.68);
}

body.eye-care-mode .guide-step-card {
  color: var(--ss-color-sheet-pine-700);
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(94, 132, 102, 0.24);
}

body.eye-care-mode .guide-step-card strong {
  color: var(--ss-color-ink-900);
}

body.eye-care-mode .guide-step-card > span,
body.eye-care-mode .guide-step-card p {
  color: var(--ss-color-sheet-pine-600);
}

body.eye-care-mode .guide-modes button.active,
body.eye-care-mode .city-row button.active {
  color: var(--ss-color-sheet-pine-900);
  background: var(--ss-color-sheet-sage-300);
}

body.eye-care-mode .guide-readout {
  color: var(--ss-color-sheet-cocoa-800);
  background: rgba(251, 191, 36, 0.18);
  border-color: rgba(183, 121, 31, 0.32);
}

@media (max-width: 360px) {
  .guide-modes button {
    min-width: 52px;
    font-size: var(--ss-font-size-xs);
  }

  .guide-head-actions {
    gap: var(--ss-space-1);
  }

  .icon-action {
    width: 33px;
    height: 33px;
  }

  .quick-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .primary-btn {
    font-size: var(--ss-font-size-xs);
  }
}

/* 触控字号地基：移动端可点元素 ≥44px */
.guide-modes button,
.city-row button,
.quick-grid button,
.guide-step-card button,
.primary-btn {
  min-height: 44px;
}
.city-row button {
  min-width: 44px;
}
.icon-action {
  width: 44px;
  height: 44px;
  flex-direction: column;
  gap: var(--ss-space-hairline);
}
.cosmic-range {
  min-height: 44px;
}

.icon-micro-label {
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-none);
  font-weight: 800;
}

.guide-modes button:not(.active),
.city-row button:not(.active),
.quick-grid button {
  color: var(--text-secondary);
}
</style>
