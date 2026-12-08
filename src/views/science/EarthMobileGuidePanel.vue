<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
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
  <Teleport to="body">
    <section class="earth-mobile-guide" :class="{ expanded, fullscreen }" role="region" aria-label="地球课堂移动端引导">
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
          </button>
          <button
            class="icon-action"
            type="button"
            :aria-pressed="fullscreen ? 'true' : 'false'"
            :aria-label="fullscreen ? '退出全屏' : '全屏查看'"
            :title="fullscreen ? '退出全屏' : '全屏查看'"
            @click="toggleFullscreen"
          >
            <ControlIconSvg :name="fullscreen ? 'close' : 'expand'" :size="17" />
          </button>
          <button
            class="icon-action"
            type="button"
            :aria-expanded="expanded"
            :aria-label="fullscreen ? '退出全屏并收起' : expanded ? '收起实验工具' : '展开实验工具'"
            :title="fullscreen ? '退出全屏并收起' : expanded ? '收起实验工具' : '展开实验工具'"
            @click="collapseSheet"
          >
            <ControlIconSvg :name="expanded ? 'chevron-down' : 'chevron-up'" :size="17" />
          </button>
        </div>
      </header>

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
        </button>
      </footer>
    </section>
  </Teleport>
</template>

<style scoped>
.earth-mobile-guide {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 72;
  display: flex;
  flex-direction: column;
  padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px));
  padding-left: max(10px, env(safe-area-inset-left, 0px));
  padding-right: max(10px, env(safe-area-inset-right, 0px));
  overflow: hidden;
  border: 1.5px solid rgba(125, 211, 252, 0.44);
  border-bottom: none;
  border-radius: 22px 22px 0 0;
  color: #dbeafe;
  background: linear-gradient(170deg, rgba(12, 19, 52, 0.97), rgba(6, 10, 28, 0.98));
  box-shadow: 0 -12px 38px rgba(4, 7, 22, 0.5);
  backdrop-filter: blur(16px);
  transition: height 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.earth-mobile-guide.expanded {
  height: calc(min(48dvh, 350px) + env(safe-area-inset-bottom, 0px));
}

.earth-mobile-guide:not(.expanded) {
  height: calc(112px + env(safe-area-inset-bottom, 0px));
}

.earth-mobile-guide.fullscreen {
  left: 0;
  right: 0;
  bottom: 0;
  height: 100dvh;
  max-height: none;
  padding: calc(10px + env(safe-area-inset-top, 0px)) 10px calc(10px + env(safe-area-inset-bottom, 0px));
  padding-left: max(10px, env(safe-area-inset-left, 0px));
  padding-right: max(10px, env(safe-area-inset-right, 0px));
  border-left: none;
  border-right: none;
  border-radius: 0;
  box-shadow: none;
}

.guide-head,
.guide-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.guide-modes {
  display: inline-flex;
  gap: 5px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(15, 23, 62, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.24);
}

.guide-modes button {
  min-width: 58px;
  height: 31px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: 999px;
  color: rgba(148, 163, 184, 0.9);
  font-size: 0.74rem;
  font-weight: 900;
}

.guide-modes button.active {
  color: var(--accent-cyan-bright);
  background: var(--surface-option-active);
}

.guide-head-actions {
  display: flex;
  gap: 6px;
}

.icon-action {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 999px;
  color: #dbeafe;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 80, 0.74);
}

.icon-action:hover:not(:disabled) {
  color: #ffffff;
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.guide-main {
  min-height: 0;
  flex: 1;
  margin-top: 5px;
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
  gap: 6px;
}

.guide-step-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 9px;
  border-radius: 15px;
  color: #dce7ff;
  background: rgba(30, 41, 80, 0.48);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.guide-step-card.active {
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.guide-step-card > span {
  align-self: flex-start;
  padding: 2px 7px;
  border-radius: 999px;
  color: var(--accent-cyan-bright);
  background: var(--accent-cyan-soft);
  font-size: 0.66rem;
  font-weight: 900;
}

.guide-step-card strong {
  color: #ffffff;
  font-size: 0.82rem;
  line-height: 1.2;
}

.guide-step-card p {
  margin: 0;
  color: rgba(203, 213, 245, 0.86);
  font-size: 0.73rem;
  line-height: 1.42;
}

.guide-step-card button {
  align-self: flex-start;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 9px;
  border-radius: 999px;
  color: var(--accent-cyan-bright);
  background: var(--surface-option-active);
  font-size: 0.7rem;
  font-weight: 900;
}

.step-title {
  display: flex;
  align-items: center;
  gap: 7px;
}

.step-title span {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 999px;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.14);
  font-size: 0.68rem;
  font-weight: 900;
}

.step-title strong {
  min-width: 0;
  overflow: hidden;
  color: #ffffff;
  font-size: 0.92rem;
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.guide-main > p {
  margin: 4px 0 0;
  color: rgba(203, 213, 245, 0.86);
  font-size: 0.76rem;
  line-height: 1.35;
}

.guide-tools {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 7px;
}

.city-row {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;
}

.city-row::-webkit-scrollbar {
  display: none;
}

.city-row button {
  flex-shrink: 0;
  height: 31px;
  padding: 0 10px;
  border-radius: 999px;
  color: rgba(203, 213, 245, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 62, 0.58);
  font-size: 0.74rem;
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
  gap: 5px;
  min-width: 0;
  padding: 6px 8px;
  overflow: hidden;
  border-radius: 12px;
  color: #e0f2fe;
  background: var(--accent-cyan-soft);
  border: 1px solid color-mix(in srgb, var(--accent-cyan) 32%, transparent);
  font-size: 0.72rem;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.control-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 15px;
  background: rgba(30, 41, 80, 0.44);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.control-block label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: rgba(203, 213, 245, 0.86);
  font-size: 0.74rem;
  font-weight: 800;
}

.control-block label strong {
  color: #fde047;
  font-family: var(--font-number);
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
}

.quick-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.quick-grid button {
  height: 28px;
  border-radius: 11px;
  color: #dbeafe;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(15, 23, 62, 0.58);
  font-size: 0.71rem;
  font-weight: 850;
}

.quick-grid button:hover {
  color: #ffffff;
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.tilt-row {
  margin-top: 2px;
}

.guide-footer {
  margin-top: 6px;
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
  gap: 6px;
  padding: 0 9px;
  overflow: hidden;
  border-radius: 14px;
  color: var(--action-primary-text);
  background: var(--action-primary-bg);
  box-shadow: var(--shadow-flat);
  font-size: 0.81rem;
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

body.eye-care-mode .earth-mobile-guide {
  color: #28352c;
  background: linear-gradient(170deg, rgba(248, 250, 241, 0.98), rgba(234, 243, 227, 0.99));
  border-color: rgba(47, 133, 90, 0.42);
  box-shadow: 0 -12px 34px rgba(45, 74, 52, 0.18);
}

body.eye-care-mode .step-title strong,
body.eye-care-mode .primary-btn {
  color: #1f2e24;
  background: rgba(47, 133, 90, 0.16);
  box-shadow: none;
}

body.eye-care-mode .guide-main > p,
body.eye-care-mode .control-block label {
  color: #4c6353;
}

body.eye-care-mode .guide-modes,
body.eye-care-mode .city-row button,
body.eye-care-mode .quick-grid button,
body.eye-care-mode .control-block,
body.eye-care-mode .icon-action {
  color: #2b4534;
  border-color: rgba(94, 132, 102, 0.24);
  background: rgba(255, 255, 255, 0.68);
}

body.eye-care-mode .guide-step-card {
  color: #344a3b;
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(94, 132, 102, 0.24);
}

body.eye-care-mode .guide-step-card strong {
  color: #1f2e24;
}

body.eye-care-mode .guide-step-card > span,
body.eye-care-mode .guide-step-card p {
  color: #4c6353;
}

body.eye-care-mode .guide-modes button.active,
body.eye-care-mode .city-row button.active {
  color: #143d26;
  background: #9bc4a4;
}

body.eye-care-mode .guide-readout {
  color: #3d3012;
  background: rgba(251, 191, 36, 0.18);
  border-color: rgba(183, 121, 31, 0.32);
}

@media (max-width: 360px) {
  .earth-mobile-guide {
    padding: 9px 10px calc(9px + env(safe-area-inset-bottom, 0px));
    padding-left: max(10px, env(safe-area-inset-left, 0px));
    padding-right: max(10px, env(safe-area-inset-right, 0px));
  }

  .guide-modes button {
    min-width: 52px;
    font-size: 0.71rem;
  }

  .guide-head-actions {
    gap: 4px;
  }

  .icon-action {
    width: 33px;
    height: 33px;
  }

  .quick-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .primary-btn {
    font-size: 0.76rem;
  }
}
</style>
