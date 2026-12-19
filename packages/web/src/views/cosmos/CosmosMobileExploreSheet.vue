<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import MobileExploreSheet from '@/components/MobileExploreSheet.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { useStageSheetFullscreen } from '@/composables/useStageSheetFullscreen';
import type { CosmosQuizMode } from '@/core/cosmos/cosmosQuizBank';
import type { DeepSpaceTopic, SolarBody } from '@/data/cosmos/solarBodies';
import { COSMOS_GUIDE_CHAPTERS, type CosmosGuideChapter } from '@/views/cosmos/cosmosMobileGuide';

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
const { fullscreen, setFullscreen } = useStageSheetFullscreen('has-cosmos-fullscreen');
const deepSpaceTopics = computed(() => contentCatalog.cosmos.deepSpaceTopics);
const solarBodies = computed(() => contentCatalog.cosmos.solarBodies);
const activeTopicId = ref(deepSpaceTopics.value[0]!.id);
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
  () => deepSpaceTopics.value.find((topic) => topic.id === activeTopicId.value) ?? deepSpaceTopics.value[0]!,
);
const currentChapter = computed(
  () => COSMOS_GUIDE_CHAPTERS.find((chapter) => chapter.id === props.chapter) ?? COSMOS_GUIDE_CHAPTERS[0]!,
);
const sortedPlanets = computed(() =>
  solarBodies.value.filter((body) => body.order > 0).sort((a, b) => b.diameterKm - a.diameterKm),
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
  setFullscreen(!fullscreen.value);
  if (fullscreen.value) emit('update:expanded', true);
}

function collapseSheet(): void {
  setFullscreen(false);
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
  deepHighlightIndex.value = (deepHighlightIndex.value + 1) % activeTopic.value.highlights.length;
}

function syncBodySpace(): void {
  if (props.open) {
    document.body.style.setProperty('--cosmos-guide-space', props.expanded ? 'min(48dvh, 350px)' : '112px');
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
    if (!open) setFullscreen(false);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.body.classList.remove('has-cosmos-mobile-guide');
  document.body.style.removeProperty('--cosmos-guide-space');
});
</script>

<template>
  <MobileExploreSheet
    :open="open"
    root-class="cosmos-mobile-sheet"
    :expanded="expanded"
    :fullscreen="fullscreen"
    label="宇宙科普移动端章节引导"
    :style="{ '--cosmos-sheet-accent': body.color }"
  >
    <template #header>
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
              <ControlIconSvg :name="fullscreen ? 'close' : 'expand'" :size="15" />
              <span class="icon-micro-label">{{ fullscreen ? '退出' : '全屏' }}</span>
            </button>
            <button
              class="sheet-icon-btn"
              type="button"
              :aria-expanded="expanded"
              :aria-label="fullscreen ? '退出全屏并收起' : expanded ? '收起章节内容' : '展开章节内容'"
              :title="fullscreen ? '退出全屏并收起' : expanded ? '收起章节内容' : '展开章节内容'"
              @click="collapseSheet"
            >
              <ControlIconSvg :name="expanded ? 'chevron-down' : 'chevron-up'" :size="15" />
              <span class="icon-micro-label">{{ expanded ? '收起' : '展开' }}</span>
            </button>
          </div>
        </header>
      </template>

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
                  <circle cx="60" cy="60" :r="body.id === 'sun' ? 36 : 31" :fill="`url(#${gradientId})`" />
                  <ellipse v-if="body.hasRedSpot" cx="70" cy="69" rx="9" ry="5.5" fill="#dc2626" opacity="0.9" />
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
                <ControlIconSvg :name="fullscreen || isLastStep ? 'rocket' : 'chevron-right'" :size="14" />
                {{ fullscreen || isLastStep ? `下一颗 · ${nextBody.name}` : `下一步 · ${currentStep.title}` }}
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
                v-for="solarBody in solarBodies"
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
                v-for="topic in deepSpaceTopics"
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
                  <strong :style="{ color: planet.color }"> {{ planet.diameterKm.toLocaleString() }} km </strong>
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
  </MobileExploreSheet>
</template>

<style scoped>
.chapter-tabs {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(5, minmax(34px, 1fr));
  gap: var(--ss-space-1);
  padding: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  background: rgba(20, 18, 55, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.chapter-tabs button {
  min-width: 0;
  height: 31px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  line-height: var(--ss-leading-none);
  transition:
    background 160ms ease,
    color 160ms ease;
}

.chapter-tabs button.active {
  color: var(--ss-color-white);
  background: color-mix(in srgb, var(--cosmos-sheet-accent, var(--ss-color-purple-400)) 38%, transparent);
}

.sheet-icon-btn {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  background: rgba(30, 27, 75, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.24);
}

.spot-panel,
.bodies-panel,
.deep-panel,
.compare-panel,
.arena-panel {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.spot-head {
  min-width: 0;
}

.sheet-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: var(--text-on-bright);
  background: var(--cosmos-sheet-accent, var(--ss-color-purple-400));
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
  line-height: var(--ss-leading-tight);
}

.spot-head h3 {
  margin-top: var(--ss-space-1);
  font-size: var(--ss-font-size-2xl);
  font-weight: 900;
  line-height: var(--ss-leading-tight);
}

.spot-head p {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  margin-top: var(--ss-space-1);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  line-height: var(--ss-leading-tight);
}

.sheet-steps {
  display: grid;
  grid-template-columns: repeat(4, 34px);
  gap: var(--ss-space-1);
}

.sheet-steps button {
  width: 34px;
  height: 31px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  background: rgba(30, 27, 75, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.sheet-steps button.active {
  color: var(--ss-color-white);
  border-color: var(--cosmos-sheet-accent, var(--ss-color-purple-400));
  background: color-mix(in srgb, var(--cosmos-sheet-accent, var(--ss-color-purple-400)) 30%, transparent);
}

.sheet-body {
  min-height: 0;
  flex: 1;
}

.sheet-body.is-fullscreen {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.body-preview {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  align-items: center;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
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
  gap: var(--ss-space-1);
}

.body-preview strong {
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-tight);
}

.body-preview span {
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-tight);
}

.sheet-fact {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: var(--sheet-text);
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.sheet-fact h4 {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.sheet-fact p {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.sheet-metric {
  align-self: flex-start;
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: var(--accent-gold-bright);
  background: rgba(253, 224, 71, 0.12);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.fullscreen-fact {
  padding: var(--ss-space-3);
}

.fullscreen-fact p {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.sheet-footer {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) 42px;
  gap: var(--ss-space-2);
}

.station-btn {
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--ss-radius-md);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  background: rgba(30, 27, 75, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.primary-btn {
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-2);
  min-width: 0;
  padding: 0 var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: var(--ss-color-white);
  background: var(--ss-color-purple-600);
  box-shadow: var(--shadow-flat);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
  white-space: nowrap;
}

.primary-btn:hover {
  background: var(--ss-color-purple-700);
  box-shadow: var(--shadow-flat-hover);
}

.primary-btn:active {
  transform: scale(0.97);
  box-shadow: var(--shadow-flat);
}

.bodies-grid {
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--ss-space-2);
}

.bodies-grid button {
  min-width: 0;
  min-height: 82px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  text-align: left;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.bodies-grid button.active {
  color: var(--ss-color-white);
  border-color: color-mix(in srgb, var(--cosmos-sheet-accent, var(--ss-color-purple-400)) 72%, transparent);
  background: color-mix(in srgb, var(--cosmos-sheet-accent, var(--ss-color-purple-400)) 18%, transparent);
}

.bodies-grid strong {
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-tight);
}

.bodies-grid span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-tight);
}

.topic-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--ss-space-1);
}

.topic-row button {
  min-width: 0;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  background: rgba(30, 27, 75, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.topic-row button.active {
  color: var(--ss-color-white);
  border-color: var(--ss-color-sky-400);
  background: rgba(56, 189, 248, 0.24);
}

.deep-detail {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.deep-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
}

.deep-title strong {
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-tight);
}

.deep-title span {
  flex-shrink: 0;
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.deep-detail > p {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  color: var(--sheet-text);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.deep-highlight {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.2);
}

.deep-highlight span {
  display: inline-block;
  margin-bottom: var(--ss-space-1);
  color: var(--accent-cyan-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.deep-highlight p {
  color: var(--ss-color-worksheet-200);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.deep-highlight button {
  height: 32px;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: 0 var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: var(--accent-cyan-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.28);
  white-space: nowrap;
}

.deep-fact {
  display: flex;
  align-items: flex-start;
  gap: var(--ss-space-2);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.deep-fact svg {
  flex-shrink: 0;
  margin-top: var(--ss-space-hairline);
}

.compare-list {
  min-height: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.compare-item {
  min-width: 0;
}

.compare-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  margin-bottom: var(--ss-space-1);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.compare-head span {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  min-width: 0;
}

.compare-head strong {
  flex-shrink: 0;
  font-family: var(--font-number);
  font-size: var(--ss-font-size-xs);
}

.compare-track {
  height: 7px;
  overflow: hidden;
  border-radius: var(--ss-radius-pill);
  background: rgba(148, 163, 184, 0.16);
}

.compare-fill {
  height: 100%;
  border-radius: var(--ss-radius-pill);
  transition: width 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.arena-summary {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-sm);
}

.arena-summary span {
  margin-left: auto;
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
}

.arena-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--ss-space-2);
}

.arena-actions button {
  min-height: 72px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: var(--ss-color-worksheet-200);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.arena-actions strong {
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-sm);
}

.arena-actions span {
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
}

.arena-link {
  height: 37px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-1);
  border-radius: var(--ss-radius-md);
  color: var(--ss-color-sheet-purple-100);
  font-size: var(--ss-font-size-xs);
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
  gap: var(--ss-space-2);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
}

.sheet-collapsed svg {
  color: var(--cosmos-sheet-accent, var(--ss-color-purple-400));
}

.sheet-collapsed strong {
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-xs);
}

.sheet-collapsed span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--ss-font-size-xs);
}

body.has-cosmos-mobile-guide .back-to-top {
  bottom: calc(var(--cosmos-guide-space, 112px) + env(safe-area-inset-bottom, 0px) + 10px);
  z-index: 73;
}

body.has-cosmos-fullscreen {
  overflow: hidden;
}

body.has-cosmos-fullscreen .back-to-top {
  display: none;
}

body.eye-care-mode .spot-head h3,
body.eye-care-mode .bodies-grid strong,
body.eye-care-mode .deep-title strong,
body.eye-care-mode .arena-actions strong,
body.eye-care-mode .primary-btn,
body.eye-care-mode .chapter-tabs button.active,
body.eye-care-mode .topic-row button.active {
  color: var(--ss-color-ink-900);
}

body.eye-care-mode .primary-btn {
  background: rgba(47, 133, 90, 0.16);
  box-shadow: none;
}

body.eye-care-mode .spot-head p,
body.eye-care-mode .sheet-collapsed,
body.eye-care-mode .bodies-grid span,
body.eye-care-mode .deep-detail > p,
body.eye-care-mode .arena-actions span {
  color: var(--ss-color-sheet-pine-600);
}

body.eye-care-mode .chapter-tabs,
body.eye-care-mode .topic-row button,
body.eye-care-mode .bodies-grid button,
body.eye-care-mode .deep-detail,
body.eye-care-mode .sheet-fact,
body.eye-care-mode .body-preview {
  color: var(--ss-color-sheet-pine-700);
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(94, 132, 102, 0.24);
}

body.eye-care-mode .sheet-fact h4,
body.eye-care-mode .sheet-metric,
body.eye-care-mode .deep-title span,
body.eye-care-mode .deep-highlight span,
body.eye-care-mode .deep-fact,
body.eye-care-mode .arena-summary {
  color: var(--ss-color-clay-700);
}

body.eye-care-mode .deep-highlight,
body.eye-care-mode .arena-link,
body.eye-care-mode .arena-actions button {
  color: var(--ss-color-sheet-pine-700);
  background: rgba(47, 133, 90, 0.1);
  border-color: rgba(47, 133, 90, 0.24);
}

body.reduced-motion .compare-fill {
  transition: none;
}

@media (max-width: 360px) {
  .sheet-head {
    gap: var(--ss-space-1);
  }

  .chapter-tabs {
    gap: var(--ss-space-hairline);
    padding: var(--ss-space-hairline);
    grid-template-columns: repeat(5, minmax(26px, 1fr));
  }

  .chapter-tabs button {
    gap: var(--ss-space-hairline);
    font-size: var(--ss-font-size-xs);
  }

  .sheet-icon-btn {
    width: 33px;
    height: 33px;
  }

  .spot-head p {
    display: none;
  }

  .sheet-steps {
    grid-template-columns: repeat(4, 30px);
  }

  .bodies-grid {
    gap: var(--ss-space-1);
  }

  .bodies-grid button {
    min-height: 78px;
    padding: var(--ss-space-2);
  }
}

/* 触控字号地基：移动端可点元素 ≥44px */
.chapter-tabs button,
.topic-row button,
.deep-highlight button,
.arena-link,
.primary-btn {
  min-height: 44px;
}
.sheet-icon-btn,
.sheet-close,
.station-btn {
  width: 44px;
  height: 44px;
  flex-direction: column;
  gap: var(--ss-space-hairline);
}
.sheet-steps {
  grid-template-columns: repeat(4, 44px);
}
.sheet-steps button {
  width: 44px;
  min-height: 44px;
}
.sheet-footer {
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  position: sticky;
  bottom: 0;
  padding: var(--ss-space-2) 0 var(--ss-space-hairline);
  background: var(--sheet-bg);
}

.icon-micro-label {
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-none);
  font-weight: 800;
}

.chapter-tabs button:not(.active),
.topic-row button:not(.active) {
  color: var(--text-secondary);
}
.chapter-tabs button svg {
  display: none;
}
</style>
