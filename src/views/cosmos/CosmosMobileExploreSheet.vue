<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import type { CosmosQuizMode } from '@/core/cosmos/cosmosQuizBank';
import {
  DEEP_SPACE_TOPICS,
  SOLAR_BODIES,
  type DeepSpaceTopic,
  type SolarBody,
} from '@/data/cosmos/solarBodies';
import {
  COSMOS_GUIDE_CHAPTERS,
  type CosmosGuideChapter,
} from '@/views/cosmos/cosmosMobileGuide';

const props = defineProps<{
  open: boolean;
  body: SolarBody;
  prevBody: SolarBody;
  nextBody: SolarBody;
  step: number;
  chapter: CosmosGuideChapter;
  expanded: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
  'update:step': [step: number];
  'update:chapter': [chapter: CosmosGuideChapter];
  'update:expanded': [expanded: boolean];
  'go-arena': [];
  'start-quiz': [mode: CosmosQuizMode];
}>();

const uid = useId();
const fullscreen = ref(false);
const activeTopicId = ref(DEEP_SPACE_TOPICS[0]!.id);
const deepHighlightIndex = ref(0);

interface BodyStep {
  title: string;
  icon: ControlIconId;
}

const steps = computed<BodyStep[]>(() => [
  { title: '看天体', icon: 'planet' },
  { title: '读事实', icon: 'book' },
  { title: '比一比', icon: 'scale' },
  { title: '冷知识', icon: 'chart' },
]);

interface BodyFact {
  title: string;
  icon: ControlIconId;
  text: string;
  metric?: string;
}

const fullscreenFacts = computed<BodyFact[]>(() => [
  {
    title: steps.value[1]!.title,
    icon: steps.value[1]!.icon,
    text: props.body.summary,
    metric: props.body.avgTemp,
  },
  {
    title: steps.value[2]!.title,
    icon: steps.value[2]!.icon,
    text: props.body.kidMetaphor,
  },
  {
    title: steps.value[3]!.title,
    icon: steps.value[3]!.icon,
    text: props.body.mathFunFact,
  },
]);

const currentStep = computed(() => steps.value[props.step] ?? steps.value[0]!);
const isLastStep = computed(() => props.step === steps.value.length - 1);
const activeTopic = computed(
  () => DEEP_SPACE_TOPICS.find((topic) => topic.id === activeTopicId.value) ?? DEEP_SPACE_TOPICS[0]!,
);
const currentChapter = computed(
  () =>
    COSMOS_GUIDE_CHAPTERS.find((chapter) => chapter.id === props.chapter) ??
    COSMOS_GUIDE_CHAPTERS[0]!,
);
const sortedPlanets = computed(() =>
  SOLAR_BODIES.filter((body) => body.order > 0).sort((a, b) => b.diameterKm - a.diameterKm),
);
const maxPlanetKm = computed(() => Math.max(...sortedPlanets.value.map((p) => p.diameterKm), 1));
const gradientId = computed(() => `cosmos-mobile-${uid}`);

const typeLabel = computed(() => {
  if (props.body.type === 'star') return '中心恒星';
  if (props.body.type === 'terrestrial') return '岩石行星';
  if (props.body.type === 'gas') return '气态巨行星';
  return '冰巨星';
});

const collapsedText = computed(() => {
  if (props.chapter === 'bodies') return `9 个天体 · 当前 ${props.body.name}`;
  if (props.chapter === 'deep') return topicTitle(activeTopic.value);
  if (props.chapter === 'compare') return '八大行星直径';
  if (props.chapter === 'arena') return '训练与限时赛';
  return `${props.body.name} · ${props.body.diameterVsEarth}`;
});

function topicTitle(topic: DeepSpaceTopic): string {
  return topic.title.replace(/（[^）]*）/g, '');
}

function selectStep(step: number): void {
  emit('update:step', step);
}

function switchChapter(chapter: CosmosGuideChapter): void {
  if (chapter === props.chapter) {
    emit('update:expanded', !props.expanded);
    return;
  }
  emit('update:chapter', chapter);
  emit('update:expanded', true);
}

function toggleFullscreen(): void {
  fullscreen.value = !fullscreen.value;
  if (fullscreen.value) emit('update:expanded', true);
}

function collapseSheet(): void {
  if (fullscreen.value) fullscreen.value = false;
  emit('update:expanded', !props.expanded);
}

function handlePrimary(): void {
  if (fullscreen.value || isLastStep.value) {
    emit('select', props.nextBody.id);
    return;
  }
  emit('update:step', props.step + 1);
}

function selectTopic(topic: DeepSpaceTopic): void {
  activeTopicId.value = topic.id;
  deepHighlightIndex.value = 0;
}

function nextHighlight(): void {
  deepHighlightIndex.value =
    (deepHighlightIndex.value + 1) % activeTopic.value.highlights.length;
}

function syncBodySpace(): void {
  if (props.open) {
    document.body.style.setProperty(
      '--cosmos-guide-space',
      props.expanded ? 'min(48dvh, 350px)' : '112px',
    );
    document.body.classList.add('has-cosmos-mobile-guide');
    return;
  }

  document.body.classList.remove('has-cosmos-mobile-guide');
  document.body.style.removeProperty('--cosmos-guide-space');
}

watch(
  () => [props.open, props.expanded],
  () => {
    syncBodySpace();
  },
  { immediate: true },
);

watch(
  () => props.open,
  (open) => {
    if (!open) fullscreen.value = false;
  },
  { immediate: true },
);

watch(
  fullscreen,
  (next) => {
    document.body.classList.toggle('has-cosmos-fullscreen', next);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.body.classList.remove('has-cosmos-mobile-guide');
  document.body.style.removeProperty('--cosmos-guide-space');
  document.body.classList.remove('has-cosmos-fullscreen');
});
</script>

<template>
  <Teleport to="body">
    <Transition name="cosmos-mobile-sheet">
      <section
        v-if="open"
        class="cosmos-mobile-sheet"
        :class="{ expanded, fullscreen }"
        :style="{ '--cosmos-sheet-accent': body.color }"
        role="region"
        aria-label="宇宙科普移动端章节引导"
      >
        <header class="sheet-head">
          <nav class="chapter-tabs" aria-label="宇宙科普章节">
            <button
              v-for="meta in COSMOS_GUIDE_CHAPTERS"
              :key="meta.id"
              type="button"
              :class="{ active: meta.id === chapter }"
              :aria-current="meta.id === chapter ? 'true' : undefined"
              @click="switchChapter(meta.id)"
            >
              <ControlIconSvg :name="meta.icon" :size="13" />
              <span>{{ meta.title }}</span>
            </button>
          </nav>

          <div class="sheet-actions">
            <button
              class="sheet-icon-btn"
              type="button"
              :aria-pressed="fullscreen ? 'true' : 'false'"
              :aria-label="fullscreen ? '退出全屏' : '全屏查看'"
              :title="fullscreen ? '退出全屏' : '全屏查看'"
              @click="toggleFullscreen"
            >
              <ControlIconSvg :name="fullscreen ? 'close' : 'expand'" :size="17" />
            </button>
            <button
              class="sheet-icon-btn"
              type="button"
              :aria-expanded="expanded"
              :aria-label="fullscreen ? '退出全屏并收起' : expanded ? '收起章节内容' : '展开章节内容'"
              :title="fullscreen ? '退出全屏并收起' : expanded ? '收起章节内容' : '展开章节内容'"
              @click="collapseSheet"
            >
              <ControlIconSvg :name="expanded ? 'chevron-down' : 'chevron-up'" :size="17" />
            </button>
          </div>
        </header>

        <div v-if="expanded" class="sheet-main" aria-live="polite">
          <div v-if="chapter === 'body'" class="spot-panel">
            <div class="spot-head">
              <span class="sheet-badge">{{ typeLabel }}</span>
              <h3>{{ body.name }}</h3>
              <p>
                <ControlIconSvg name="trophy" :size="11" />
                {{ body.superlative }}
              </p>
            </div>

            <nav v-if="!fullscreen" class="sheet-steps" aria-label="天体学习步骤">
              <button
                v-for="(meta, index) in steps"
                :key="meta.title"
                type="button"
                :class="{ active: index === step }"
                :aria-current="index === step ? 'step' : undefined"
                :aria-label="`第 ${index + 1} 步：${meta.title}`"
                @click="selectStep(index)"
              >
                <ControlIconSvg :name="meta.icon" :size="13" />
              </button>
            </nav>

            <div class="sheet-body" :class="{ 'is-fullscreen': fullscreen }">
              <div v-if="step === 0 || fullscreen" class="body-preview">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <defs>
                    <radialGradient :id="gradientId" cx="32%" cy="28%" r="72%">
                      <stop offset="0%" :stop-color="body.accentColor" />
                      <stop offset="58%" :stop-color="body.color" />
                      <stop offset="100%" stop-color="#0b102c" />
                    </radialGradient>
                  </defs>
                  <ellipse
                    v-if="body.hasRings"
                    cx="60"
                    cy="60"
                    rx="52"
                    ry="15"
                    fill="none"
                    :stroke="body.ringColor ?? '#fde68a'"
                    :stroke-width="body.id === 'saturn' ? 7 : 3"
                    :transform="`rotate(${body.id === 'uranus' ? 78 : -18} 60 60)`"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    :r="body.id === 'sun' ? 36 : 31"
                    :fill="`url(#${gradientId})`"
                  />
                  <ellipse
                    v-if="body.hasRedSpot"
                    cx="70"
                    cy="69"
                    rx="9"
                    ry="5.5"
                    fill="#dc2626"
                    opacity="0.9"
                  />
                </svg>
                <div>
                  <strong>{{ body.diameterVsEarth }}</strong>
                  <span>公转：{{ body.orbitPeriod }}</span>
                  <span>自转：{{ body.dayLength }}</span>
                </div>
              </div>

              <section v-if="!fullscreen && step !== 0" class="sheet-fact">
                <h4>
                  <ControlIconSvg :name="currentStep.icon" :size="13" />
                  {{ currentStep.title }}
                </h4>
                <p>
                  {{ step === 1 ? body.summary : step === 2 ? body.kidMetaphor : body.mathFunFact }}
                </p>
                <span v-if="step === 1" class="sheet-metric">{{ body.avgTemp }}</span>
              </section>

              <template v-if="fullscreen">
                <section v-for="fact in fullscreenFacts" :key="fact.title" class="sheet-fact fullscreen-fact">
                  <h4>
                    <ControlIconSvg :name="fact.icon" :size="13" />
                    {{ fact.title }}
                  </h4>
                  <p>{{ fact.text }}</p>
                  <span v-if="fact.metric" class="sheet-metric">{{ fact.metric }}</span>
                </section>
              </template>
            </div>

            <footer class="sheet-footer">
              <button
                class="station-btn"
                type="button"
                :aria-label="`上一颗：${prevBody.name}`"
                title="上一颗"
                @click="emit('select', prevBody.id)"
              >
                <ControlIconSvg name="chevron-left" :size="15" />
              </button>
              <button class="primary-btn" type="button" @click="handlePrimary">
                <ControlIconSvg
                  :name="fullscreen || isLastStep ? 'rocket' : 'chevron-right'"
                  :size="14"
                />
                {{
                  fullscreen || isLastStep
                    ? `下一颗 · ${nextBody.name}`
                    : `下一步 · ${currentStep.title}`
                }}
              </button>
              <button
                class="station-btn"
                type="button"
                :aria-label="`下一颗：${nextBody.name}`"
                title="下一颗"
                @click="emit('select', nextBody.id)"
              >
                <ControlIconSvg name="chevron-right" :size="15" />
              </button>
            </footer>
          </div>

          <div v-else-if="chapter === 'bodies'" class="bodies-panel">
            <div class="bodies-grid">
              <button
                v-for="solarBody in SOLAR_BODIES"
                :key="solarBody.id"
                type="button"
                :class="{ active: solarBody.id === body.id }"
                @click="emit('select', solarBody.id)"
              >
                <ControlIconSvg :name="solarBody.icon" :size="15" />
                <strong>{{ solarBody.name }}</strong>
                <span>{{ solarBody.superlative }}</span>
              </button>
            </div>
          </div>

          <div v-else-if="chapter === 'deep'" class="deep-panel">
            <div class="topic-row" role="group" aria-label="深空主题">
              <button
                v-for="topic in DEEP_SPACE_TOPICS"
                :key="topic.id"
                type="button"
                :class="{ active: topic.id === activeTopic.id }"
                :aria-pressed="topic.id === activeTopic.id"
                @click="selectTopic(topic)"
              >
                <ControlIconSvg :name="topic.icon" :size="12" />
                <span>{{ topicTitle(topic) }}</span>
              </button>
            </div>

            <div class="deep-detail">
              <div class="deep-title">
                <strong>{{ topicTitle(activeTopic) }}</strong>
                <span>{{ activeTopic.scaleText }}</span>
              </div>
              <p>{{ activeTopic.summary }}</p>
              <div class="deep-highlight">
                <div>
                  <span>亮点 {{ deepHighlightIndex + 1 }}/{{ activeTopic.highlights.length }}</span>
                  <p>{{ activeTopic.highlights[deepHighlightIndex] }}</p>
                </div>
                <button type="button" @click="nextHighlight">
                  <ControlIconSvg name="refresh" :size="13" />
                  换一条
                </button>
              </div>
              <div class="deep-fact">
                <ControlIconSvg name="sparkle" :size="12" />
                {{ activeTopic.funFact }}
              </div>
            </div>
          </div>

          <div v-else-if="chapter === 'compare'" class="compare-panel">
            <div class="compare-list">
              <div v-for="planet in sortedPlanets" :key="planet.id" class="compare-item">
                <div class="compare-head">
                  <span>
                    <ControlIconSvg :name="planet.icon" :size="11" />
                    {{ planet.name }}
                  </span>
                  <strong :style="{ color: planet.color }">
                    {{ planet.diameterKm.toLocaleString() }} km
                  </strong>
                </div>
                <div class="compare-track">
                  <div
                    class="compare-fill"
                    :style="{
                      width: `${Math.max(6, Math.round((planet.diameterKm / maxPlanetKm) * 100))}%`,
                      background: planet.color,
                    }"
                  />
                </div>
              </div>
            </div>
          </div>

          <div v-else class="arena-panel">
            <div class="arena-summary">
              <ControlIconSvg name="trophy" :size="15" />
              <strong>宇宙之最赛题</strong>
              <span>分级训练 · 限时挑战</span>
            </div>
            <div class="arena-actions">
              <button type="button" @click="emit('start-quiz', 'training')">
                <ControlIconSvg name="book" :size="15" />
                <strong>训练</strong>
                <span>按步骤巩固</span>
              </button>
              <button type="button" @click="emit('start-quiz', 'competition')">
                <ControlIconSvg name="timer" :size="15" />
                <strong>限时赛</strong>
                <span>快速挑战</span>
              </button>
            </div>
            <button class="arena-link" type="button" @click="emit('go-arena')">
              <ControlIconSvg name="arrow-right" :size="13" />
              查看完整赛题集
            </button>
          </div>
        </div>

        <div v-else class="sheet-collapsed">
          <ControlIconSvg :name="currentChapter.icon" :size="13" />
          <strong>{{ currentChapter.title }}</strong>
          <span>{{ collapsedText }}</span>
        </div>
      </section>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cosmos-mobile-sheet {
  position: fixed;
  left: max(10px, env(safe-area-inset-left, 0px));
  right: calc(max(10px, env(safe-area-inset-right, 0px)) + 56px);
  bottom: 0;
  z-index: 72;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px));
  border: 1.5px solid color-mix(in srgb, var(--cosmos-sheet-accent, #a78bfa) 72%, transparent);
  border-bottom: none;
  border-radius: 22px 22px 0 0;
  color: #e2e8f0;
  background: linear-gradient(170deg, rgba(15, 17, 51, 0.97), rgba(8, 8, 27, 0.98));
  box-shadow: 0 -12px 38px rgba(4, 7, 22, 0.5);
  backdrop-filter: blur(16px);
  transition: height 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cosmos-mobile-sheet.expanded {
  height: calc(min(48dvh, 350px) + env(safe-area-inset-bottom, 0px));
}

.cosmos-mobile-sheet:not(.expanded) {
  height: calc(112px + env(safe-area-inset-bottom, 0px));
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
}

.sheet-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.chapter-tabs {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(5, minmax(34px, 1fr));
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(20, 18, 55, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.chapter-tabs button {
  min-width: 0;
  height: 31px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border-radius: 999px;
  color: rgba(148, 163, 184, 0.9);
  font-size: 0.66rem;
  font-weight: 800;
  line-height: 1;
  transition: background 160ms ease, color 160ms ease;
}

.chapter-tabs button.active {
  color: #fff;
  background: color-mix(in srgb, var(--cosmos-sheet-accent, #a78bfa) 38%, transparent);
}

.sheet-icon-btn {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  color: #cbd5f5;
  background: rgba(30, 27, 75, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.24);
}

.cosmos-mobile-sheet.fullscreen {
  left: 0;
  right: 0;
  bottom: 0;
  height: 100dvh;
  padding: calc(10px + env(safe-area-inset-top, 0px)) 10px calc(10px + env(safe-area-inset-bottom, 0px));
  border-radius: 0;
  border-left: none;
  border-right: none;
  box-shadow: none;
}

.sheet-main {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding-top: 8px;
  scrollbar-width: none;
}

.sheet-main::-webkit-scrollbar {
  display: none;
}

.spot-panel,
.bodies-panel,
.deep-panel,
.compare-panel,
.arena-panel {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 8px;
}

.spot-head {
  min-width: 0;
}

.sheet-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  color: #fff;
  background: color-mix(in srgb, var(--cosmos-sheet-accent, #a78bfa) 78%, transparent);
  font-size: 0.66rem;
  font-weight: 900;
  line-height: 1.2;
}

.spot-head h3 {
  margin-top: 4px;
  font-size: 1.2rem;
  font-weight: 900;
  line-height: 1.15;
}

.spot-head p {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  color: #fde047;
  font-size: 0.72rem;
  font-weight: 800;
  line-height: 1.3;
}

.sheet-steps {
  display: grid;
  grid-template-columns: repeat(4, 34px);
  gap: 5px;
}

.sheet-steps button {
  width: 34px;
  height: 31px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  color: rgba(148, 163, 184, 0.85);
  background: rgba(30, 27, 75, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.sheet-steps button.active {
  color: #fff;
  border-color: var(--cosmos-sheet-accent, #a78bfa);
  background: color-mix(in srgb, var(--cosmos-sheet-accent, #a78bfa) 30%, transparent);
}

.sheet-body {
  min-height: 0;
  flex: 1;
}

.sheet-body.is-fullscreen {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.body-preview {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.body-preview svg {
  width: 100%;
  max-height: 82px;
}

.body-preview div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.body-preview strong {
  color: #fde047;
  font-size: 0.84rem;
  line-height: 1.25;
}

.body-preview span {
  color: #cbd5f5;
  font-size: 0.72rem;
  line-height: 1.25;
}

.sheet-fact {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 7px;
  padding: 10px;
  border-radius: 15px;
  color: #d9def4;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.sheet-fact h4 {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #fff;
  font-size: 0.78rem;
  font-weight: 900;
}

.sheet-fact p {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
  font-size: 0.79rem;
  line-height: 1.48;
}

.sheet-metric {
  align-self: flex-start;
  padding: 3px 8px;
  border-radius: 999px;
  color: #fde047;
  background: rgba(253, 224, 71, 0.12);
  font-size: 0.68rem;
  font-weight: 900;
}

.fullscreen-fact {
  padding: 11px;
}

.fullscreen-fact p {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
  font-size: 0.82rem;
  line-height: 1.52;
}

.sheet-footer {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) 42px;
  gap: 6px;
}

.station-btn {
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  color: #cbd5f5;
  background: rgba(30, 27, 75, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.primary-btn {
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  padding: 0 10px;
  border-radius: 13px;
  color: #fff;
  background: linear-gradient(135deg, #8b5cf6, #38bdf8);
  font-size: 0.78rem;
  font-weight: 900;
  white-space: nowrap;
}

.bodies-grid {
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.bodies-grid button {
  min-width: 0;
  min-height: 82px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 8px;
  border-radius: 14px;
  color: #cbd5f5;
  text-align: left;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.bodies-grid button.active {
  color: #fff;
  border-color: color-mix(in srgb, var(--cosmos-sheet-accent, #a78bfa) 72%, transparent);
  background: color-mix(in srgb, var(--cosmos-sheet-accent, #a78bfa) 18%, transparent);
}

.bodies-grid strong {
  font-size: 0.77rem;
  line-height: 1.15;
}

.bodies-grid span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: 0.63rem;
  line-height: 1.25;
}

.topic-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}

.topic-row button {
  min-width: 0;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border-radius: 999px;
  color: rgba(148, 163, 184, 0.9);
  font-size: 0.62rem;
  font-weight: 800;
  background: rgba(30, 27, 75, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.topic-row button.active {
  color: #fff;
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.24);
}

.deep-detail {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 7px;
  padding: 10px;
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.deep-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.deep-title strong {
  color: #fff;
  font-size: 0.9rem;
  line-height: 1.2;
}

.deep-title span {
  flex-shrink: 0;
  color: #fde047;
  font-size: 0.63rem;
  font-weight: 800;
}

.deep-detail > p {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  color: #d9def4;
  font-size: 0.76rem;
  line-height: 1.45;
}

.deep-highlight {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 12px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.2);
}

.deep-highlight span {
  display: inline-block;
  margin-bottom: 3px;
  color: #7dd3fc;
  font-size: 0.61rem;
  font-weight: 900;
}

.deep-highlight p {
  color: #e2e8f0;
  font-size: 0.73rem;
  line-height: 1.38;
}

.deep-highlight button {
  height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 9px;
  border-radius: 999px;
  color: #7dd3fc;
  font-size: 0.64rem;
  font-weight: 800;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.28);
  white-space: nowrap;
}

.deep-fact {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  color: #fde047;
  font-size: 0.72rem;
  line-height: 1.4;
}

.deep-fact svg {
  flex-shrink: 0;
  margin-top: 1px;
}

.compare-list {
  min-height: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.compare-item {
  min-width: 0;
}

.compare-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 3px;
  font-size: 0.67rem;
  font-weight: 800;
}

.compare-head span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.compare-head strong {
  flex-shrink: 0;
  font-family: var(--font-number);
  font-size: 0.62rem;
}

.compare-track {
  height: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
}

.compare-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.arena-summary {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #fde047;
  font-size: 0.8rem;
}

.arena-summary span {
  margin-left: auto;
  color: #cbd5f5;
  font-size: 0.67rem;
}

.arena-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.arena-actions button {
  min-height: 72px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 10px;
  border-radius: 15px;
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.arena-actions strong {
  color: #fff;
  font-size: 0.82rem;
}

.arena-actions span {
  color: #cbd5f5;
  font-size: 0.65rem;
}

.arena-link {
  height: 37px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border-radius: 13px;
  color: #ddd6fe;
  font-size: 0.73rem;
  font-weight: 800;
  background: rgba(139, 92, 246, 0.16);
  border: 1px solid rgba(139, 92, 246, 0.3);
}

.sheet-collapsed {
  min-width: 0;
  flex: 1;
  display: grid;
  grid-template-columns: 24px auto minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  color: #cbd5f5;
}

.sheet-collapsed svg {
  color: var(--cosmos-sheet-accent, #a78bfa);
}

.sheet-collapsed strong {
  color: #fff;
  font-size: 0.78rem;
}

.sheet-collapsed span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.7rem;
}

.cosmos-mobile-sheet-enter-active,
.cosmos-mobile-sheet-leave-active {
  transition: opacity 180ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cosmos-mobile-sheet-enter-from,
.cosmos-mobile-sheet-leave-to {
  opacity: 0;
  transform: translateY(28px);
}

:global(body.has-cosmos-mobile-guide .back-to-top) {
  bottom: calc(var(--cosmos-guide-space, 112px) + env(safe-area-inset-bottom, 0px) + 10px);
  z-index: 73;
}

:global(body.has-cosmos-fullscreen) {
  overflow: hidden;
}

:global(body.has-cosmos-fullscreen .back-to-top) {
  display: none;
}

:global(body.eye-care-mode) .cosmos-mobile-sheet {
  color: #28352c;
  background: linear-gradient(170deg, rgba(248, 250, 241, 0.98), rgba(234, 243, 227, 0.99));
  border-color: rgba(47, 133, 90, 0.42);
  box-shadow: 0 -12px 34px rgba(45, 74, 52, 0.18);
}

:global(body.eye-care-mode) .spot-head h3,
:global(body.eye-care-mode) .bodies-grid strong,
:global(body.eye-care-mode) .deep-title strong,
:global(body.eye-care-mode) .arena-actions strong,
:global(body.eye-care-mode) .primary-btn,
:global(body.eye-care-mode) .chapter-tabs button.active,
:global(body.eye-care-mode) .topic-row button.active {
  color: #1f2e24;
}

:global(body.eye-care-mode) .spot-head p,
:global(body.eye-care-mode) .sheet-collapsed,
:global(body.eye-care-mode) .bodies-grid span,
:global(body.eye-care-mode) .deep-detail > p,
:global(body.eye-care-mode) .arena-actions span {
  color: #4c6353;
}

:global(body.eye-care-mode) .chapter-tabs,
:global(body.eye-care-mode) .topic-row button,
:global(body.eye-care-mode) .bodies-grid button,
:global(body.eye-care-mode) .deep-detail,
:global(body.eye-care-mode) .sheet-fact,
:global(body.eye-care-mode) .body-preview {
  color: #344a3b;
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(94, 132, 102, 0.24);
}

:global(body.eye-care-mode) .sheet-fact h4,
:global(body.eye-care-mode) .sheet-metric,
:global(body.eye-care-mode) .deep-title span,
:global(body.eye-care-mode) .deep-highlight span,
:global(body.eye-care-mode) .deep-fact,
:global(body.eye-care-mode) .arena-summary {
  color: #8c5a12;
}

:global(body.eye-care-mode) .deep-highlight,
:global(body.eye-care-mode) .arena-link,
:global(body.eye-care-mode) .arena-actions button {
  color: #344a3b;
  background: rgba(47, 133, 90, 0.1);
  border-color: rgba(47, 133, 90, 0.24);
}

:global(body.reduced-motion) .cosmos-mobile-sheet,
:global(body.reduced-motion) .cosmos-mobile-sheet-enter-active,
:global(body.reduced-motion) .cosmos-mobile-sheet-leave-active,
:global(body.reduced-motion) .compare-fill {
  transition: none;
}

@media (max-width: 360px) {
  .sheet-head {
    gap: 5px;
  }

  .cosmos-mobile-sheet {
    right: calc(max(8px, env(safe-area-inset-right, 0px)) + 52px);
    padding: 7px 9px calc(7px + env(safe-area-inset-bottom, 0px));
  }

  .chapter-tabs {
    gap: 2px;
    padding: 2px;
    grid-template-columns: repeat(5, minmax(26px, 1fr));
  }

  .chapter-tabs button {
    gap: 2px;
    font-size: 0.61rem;
  }

  .sheet-icon-btn {
    width: 30px;
    height: 30px;
  }

  .spot-head p {
    display: none;
  }

  .sheet-steps {
    grid-template-columns: repeat(4, 30px);
  }

  .bodies-grid {
    gap: 5px;
  }

  .bodies-grid button {
    min-height: 78px;
    padding: 7px;
  }
}
</style>
