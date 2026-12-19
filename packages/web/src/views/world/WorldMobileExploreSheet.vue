<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import MobileExploreSheet from '@/components/MobileExploreSheet.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { useStageSheetFullscreen } from '@/composables/useStageSheetFullscreen';
import type { WorldQuizMode } from '@/core/world/worldQuizBank';
import type { WorldCategory, WorldExtremeItem } from '@/data/world/extremes';
import { useWorldStore } from '@/stores/useWorldStore';
import { formatGps } from '@/utils/format';
import { imageSrcSet, preferredImageSrc } from '@/utils/responsiveImage';
import { WORLD_GUIDE_CHAPTERS, type WorldGuideChapter } from '@/views/world/worldMobileGuide';

const props = defineProps<{
  open: boolean;
  item: WorldExtremeItem;
  prevItem: WorldExtremeItem;
  nextItem: WorldExtremeItem;
  exploredCount: number;
  totalCount: number;
  step: number;
  chapter: WorldGuideChapter;
  expanded: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
  'update:step': [step: number];
  'update:chapter': [chapter: WorldGuideChapter];
  'update:expanded': [expanded: boolean];
  'go-arena': [];
  'start-quiz': [mode: WorldQuizMode];
}>();

const world = useWorldStore();
const { fullscreen, setFullscreen } = useStageSheetFullscreen('has-world-fullscreen');

interface ExploreStep {
  title: string;
  icon: ControlIconId;
}

const steps = computed<ExploreStep[]>(() => [
  { title: '看实景', icon: 'camera' },
  { title: '读事实', icon: 'book' },
  { title: '比一比', icon: 'scale' },
  { title: '冷知识', icon: 'chart' },
]);

interface SpotFact {
  title: string;
  icon: ControlIconId;
  text: string;
  metric?: string;
}

const fullscreenFacts = computed<SpotFact[]>(() => [
  {
    title: steps.value[1]!.title,
    icon: steps.value[1]!.icon,
    text: props.item.summary,
    metric: props.item.metric,
  },
  {
    title: steps.value[2]!.title,
    icon: steps.value[2]!.icon,
    text: props.item.kidMetaphor,
  },
  {
    title: steps.value[3]!.title,
    icon: steps.value[3]!.icon,
    text: props.item.mathFunFact,
  },
]);

const categories: readonly { id: WorldCategory; label: string; icon: ControlIconId }[] = [
  { id: 'all', label: '全部', icon: 'sparkle' },
  { id: 'peaks', label: '高山', icon: 'mountain' },
  { id: 'water', label: '江河湖海', icon: 'wave' },
  { id: 'land', label: '沙漠', icon: 'desert' },
  { id: 'china', label: '中国', icon: 'flag' },
];

const currentStep = computed(() => steps.value[props.step] ?? steps.value[0]!);
const isLastStep = computed(() => props.step === steps.value.length - 1);
const nextStationName = computed(() => props.nextItem.title.replace(/（.*）/, ''));
const activeMilestone = computed(() => world.activeMilestone);
const activeComparison = computed(() => world.activeComparison);
const galleryItems = computed(() => world.filteredCards);
const maxComparisonValue = computed(() => Math.max(...activeComparison.value.items.map((item) => item.value), 1));
const currentChapter = computed(
  () => WORLD_GUIDE_CHAPTERS.find((chapter) => chapter.id === props.chapter) ?? WORLD_GUIDE_CHAPTERS[0]!,
);

const verticalMilestones = contentCatalog.world.verticalMilestones;
const comparisonGroups = contentCatalog.world.comparisonGroups;
const minMeters = Math.min(...verticalMilestones.map((milestone) => milestone.meters));
const maxMeters = Math.max(...verticalMilestones.map((milestone) => milestone.meters));

const collapsedText = computed(() => {
  if (props.chapter === 'gallery') {
    return `图鉴 ${galleryItems.value.length} 个 · 已探索 ${props.exploredCount}/${props.totalCount}`;
  }
  if (props.chapter === 'depth') {
    return `${activeMilestone.value.name} · ${activeMilestone.value.meters.toLocaleString()} 米`;
  }
  if (props.chapter === 'compare') {
    return activeComparison.value.title;
  }
  if (props.chapter === 'arena') {
    return '训练与限时赛';
  }
  return `${props.item.title} · ${props.item.metric}`;
});

function milestoneTop(meters: number): number {
  return 7 + ((maxMeters - meters) / (maxMeters - minMeters)) * 86;
}

function selectStep(step: number): void {
  emit('update:step', step);
}

/** Landmarks that also appear on the vertical depth scale. */
const DEPTH_MILESTONE_BY_LANDMARK: Record<string, string> = {
  everest: 'everest_v',
  mariana: 'mariana_v',
  dead_sea: 'deadsea_v',
  baikal: 'whale',
};

function switchChapter(chapter: WorldGuideChapter): void {
  if (chapter === props.chapter) {
    emit('update:expanded', !props.expanded);
    return;
  }
  // 页签上下文跟随选中项：选了海沟再切「纵深」，直接落在海沟里程碑，
  // 不再重置回珠峰；没有对应里程碑的地标保留上次看的里程碑。
  if (chapter === 'depth') {
    const milestoneId = DEPTH_MILESTONE_BY_LANDMARK[props.item.id];
    if (milestoneId && milestoneId !== world.activeMilestone.id) {
      world.setMilestone(milestoneId);
    }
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
    emit('select', props.nextItem.id);
    return;
  }
  emit('update:step', props.step + 1);
}

function setCategory(category: WorldCategory): void {
  world.setCategory(category);
}

function syncBodySpace(): void {
  if (props.open) {
    document.body.style.setProperty('--world-guide-space', props.expanded ? 'min(48dvh, 350px)' : '112px');
    document.body.classList.add('has-world-mobile-guide');
    return;
  }

  document.body.classList.remove('has-world-mobile-guide');
  document.body.style.removeProperty('--world-guide-space');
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
  document.body.classList.remove('has-world-mobile-guide');
  document.body.style.removeProperty('--world-guide-space');
});
</script>

<template>
  <MobileExploreSheet
    :open="open"
    root-class="world-mobile-sheet"
    :expanded="expanded"
    :fullscreen="fullscreen"
    label="世界之最移动端章节引导"
    :style="{ '--world-sheet-accent': item.accent }"
  >
    <template #header>
      <header class="sheet-head">
          <nav class="chapter-tabs" aria-label="世界之最章节">
            <button
              v-for="meta in WORLD_GUIDE_CHAPTERS"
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
              class="sheet-close"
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
          <div v-if="chapter === 'spot'" class="spot-panel">
            <div class="spot-head">
              <span class="sheet-badge">
                <ControlIconSvg :name="item.icon" :size="12" />
                {{ item.badge }}
              </span>
              <h3>{{ item.title }}</h3>
              <p>
                <ControlIconSvg name="map-pin" :size="11" />
                {{ item.location }} · {{ formatGps(item.lat, item.lon) }}
              </p>
            </div>

            <nav v-if="!fullscreen" class="sheet-steps" aria-label="地点学习步骤">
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
              <div v-if="step === 0 || fullscreen" class="sheet-photo-frame">
                <img
                  v-img-fade
                  v-image-viewer="{ title: item.title, caption: item.imageCaption }"
                  class="sheet-photo"
                  :src="preferredImageSrc(item.image)"
                  :srcset="imageSrcSet(item.image)"
                  sizes="(max-width: 640px) 100vw, 400px"
                  :alt="`${item.title} 实景照片`"
                  loading="lazy"
                  decoding="async"
                />
                <span class="sheet-caption">{{ item.imageCaption }}</span>
              </div>

              <section v-if="!fullscreen && step !== 0" class="sheet-fact">
                <h4>
                  <ControlIconSvg :name="currentStep.icon" :size="13" />
                  {{ currentStep.title }}
                </h4>
                <p>
                  {{ step === 1 ? item.summary : step === 2 ? item.kidMetaphor : item.mathFunFact }}
                </p>
                <span v-if="step === 1" class="sheet-metric">{{ item.metric }}</span>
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
                :aria-label="`上一站：${prevItem.title}`"
                title="上一站"
                @click="emit('select', prevItem.id)"
              >
                <ControlIconSvg name="chevron-left" :size="15" />
              </button>
              <button class="primary-btn" type="button" @click="handlePrimary">
                <ControlIconSvg :name="fullscreen || isLastStep ? 'plane' : 'chevron-right'" :size="14" />
                {{ fullscreen || isLastStep ? `下一站 · ${nextStationName}` : `下一步 · ${currentStep.title}` }}
              </button>
              <button
                class="station-btn"
                type="button"
                :aria-label="`下一站：${nextItem.title}`"
                title="下一站"
                @click="emit('select', nextItem.id)"
              >
                <ControlIconSvg name="chevron-right" :size="15" />
              </button>
            </footer>
          </div>

          <div v-else-if="chapter === 'gallery'" class="gallery-panel">
            <div class="category-row" role="group" aria-label="图鉴分类">
              <button
                v-for="meta in categories"
                :key="meta.id"
                type="button"
                :class="{ active: meta.id === world.category }"
                :aria-pressed="meta.id === world.category"
                @click="setCategory(meta.id)"
              >
                <ControlIconSvg :name="meta.icon" :size="12" />
                {{ meta.label }}
              </button>
            </div>

            <div class="gallery-grid">
              <button
                v-for="landmark in galleryItems"
                :key="landmark.id"
                type="button"
                class="gallery-tile"
                :class="{ active: landmark.id === item.id }"
                @click="emit('select', landmark.id)"
              >
                <ControlIconSvg :name="landmark.icon" :size="15" />
                <strong>{{ landmark.title.replace(/（.*）/, '') }}</strong>
                <span>{{ landmark.metric }}</span>
                <ControlIconSvg
                  v-if="world.exploredIds.includes(landmark.id)"
                  class="tile-check"
                  name="check"
                  :size="12"
                />
              </button>
            </div>
          </div>

          <div v-else-if="chapter === 'depth'" class="depth-panel">
            <div class="depth-grid">
              <div class="depth-rail" aria-label="地球垂直刻度">
                <button
                  v-for="milestone in verticalMilestones"
                  :key="milestone.id"
                  type="button"
                  :class="{ active: milestone.id === activeMilestone.id }"
                  :style="{
                    top: `${milestoneTop(milestone.meters)}%`,
                    '--milestone-color': milestone.color,
                  }"
                  :aria-label="milestone.name"
                  :title="milestone.name"
                  @click="world.setMilestone(milestone.id)"
                >
                  <ControlIconSvg :name="milestone.icon" :size="10" />
                </button>
              </div>

              <div class="depth-detail" :style="{ borderColor: activeMilestone.color }">
                <div class="depth-title">
                  <strong>
                    <ControlIconSvg :name="activeMilestone.icon" :size="14" />
                    {{ activeMilestone.name }}
                  </strong>
                  <span>{{ activeMilestone.meters.toLocaleString() }} 米</span>
                </div>
                <p class="depth-location">
                  <ControlIconSvg name="map-pin" :size="11" />
                  {{ activeMilestone.location }}
                </p>
                <p class="depth-desc">{{ activeMilestone.desc }}</p>
                <span class="depth-compare">{{ activeMilestone.mathCompare }}</span>
              </div>
            </div>
          </div>

          <div v-else-if="chapter === 'compare'" class="compare-panel">
            <div class="category-row" role="group" aria-label="对比分组">
              <button
                v-for="group in comparisonGroups"
                :key="group.id"
                type="button"
                :class="{ active: group.id === activeComparison.id }"
                :aria-pressed="group.id === activeComparison.id"
                @click="world.setComparison(group.id)"
              >
                {{ group.title }}
              </button>
            </div>

            <div class="compare-list">
              <div v-for="row in activeComparison.items" :key="row.name" class="compare-item">
                <div class="compare-head">
                  <span>{{ row.name }}</span>
                  <strong :style="{ color: row.color }">{{ row.label }}</strong>
                </div>
                <div class="compare-track">
                  <div
                    class="compare-fill"
                    :style="{
                      width: `${Math.max(8, Math.round((row.value / maxComparisonValue) * 100))}%`,
                      background: row.color,
                    }"
                  />
                </div>
              </div>
            </div>
          </div>

          <div v-else class="arena-panel">
            <div class="arena-summary">
              <ControlIconSvg name="trophy" :size="15" />
              <strong>世界之最赛题</strong>
              <span>{{ totalCount }} 个地标 · 分级训练</span>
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
  grid-template-columns: repeat(5, minmax(42px, 1fr));
  gap: var(--ss-space-1);
  padding: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  background: rgba(15, 23, 62, 0.68);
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
  font-weight: 900;
}

.chapter-tabs button.active {
  color: var(--accent-cyan-bright);
  background: var(--surface-option-active);
}

.chapter-tabs span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sheet-icon-btn,
.sheet-close,
.station-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: var(--ss-radius-pill);
  color: var(--ss-color-sheet-blue-100);
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(30, 41, 80, 0.78);
}

.sheet-icon-btn:hover,
.sheet-close:hover,
.station-btn:hover {
  color: var(--ss-color-white);
  border-color: var(--world-sheet-accent, var(--ss-color-sky-400));
  background: var(--surface-option-active);
}

.sheet-icon-btn {
  width: 36px;
  height: 36px;
}

.sheet-collapsed {
  min-height: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
  padding: var(--ss-space-2) var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  background: rgba(30, 41, 80, 0.42);
}

.sheet-collapsed strong {
  flex-shrink: 0;
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-xs);
}

.sheet-collapsed span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.spot-panel,
.gallery-panel,
.depth-panel,
.compare-panel,
.arena-panel {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.spot-head {
  min-width: 0;
}

.spot-head h3 {
  margin: var(--ss-space-1) 0 var(--ss-space-hairline);
  overflow: hidden;
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-base);
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.spot-head p {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  margin: 0;
  overflow: hidden;
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sheet-badge,
.sheet-metric,
.depth-compare {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  max-width: 100%;
  border-radius: var(--ss-radius-pill);
  padding: var(--ss-space-1) var(--ss-space-2);
  color: var(--sheet-text);
  background: color-mix(in srgb, var(--world-sheet-accent, var(--accent-cyan)) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--world-sheet-accent, var(--accent-cyan)) 38%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
  line-height: var(--ss-leading-tight);
}

.sheet-steps {
  display: grid;
  grid-template-columns: repeat(4, 34px);
  justify-content: center;
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-1);
}

.sheet-steps button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  border-radius: var(--ss-radius-md);
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 62, 0.58);
}

.sheet-steps button.active {
  color: var(--ss-color-white);
  border-color: var(--world-sheet-accent, var(--ss-color-sky-400));
  background: var(--surface-option-active);
}

.sheet-body {
  flex: 1;
  min-height: 78px;
  display: flex;
  margin-top: var(--ss-space-1);
  overflow: hidden;
}

.sheet-body.is-fullscreen {
  flex-direction: column;
  gap: var(--ss-space-2);
  overflow: visible;
}

.sheet-photo-frame {
  position: relative;
  flex: 1;
  min-height: 78px;
  overflow: hidden;
  border-radius: var(--ss-radius-lg);
  background: var(--ss-color-sheet-space-950);
}

.sheet-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sheet-caption {
  position: absolute;
  inset: auto 0 0;
  padding: var(--ss-space-4) var(--ss-space-2) var(--ss-space-2);
  color: var(--ss-color-worksheet-200);
  background: linear-gradient(180deg, transparent, rgba(6, 10, 28, 0.88));
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.sheet-fact {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-lg);
  color: var(--sheet-text);
  background: rgba(30, 41, 80, 0.48);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.fullscreen-fact {
  min-height: 0;
}

.fullscreen-fact p {
  display: block;
  overflow: visible;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.sheet-fact h4 {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  margin: 0;
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-sm);
  font-weight: 900;
}

.sheet-fact p {
  margin: 0;
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.sheet-metric {
  align-self: flex-start;
  color: var(--accent-gold-bright);
  background: rgba(253, 224, 71, 0.14);
  border: 1px solid rgba(253, 224, 71, 0.35);
}

.sheet-footer {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) 36px;
  align-items: center;
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
}

.primary-btn,
.arena-actions button,
.arena-link {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  font-weight: 900;
}

.primary-btn {
  height: 40px;
  padding: 0 var(--ss-space-2);
  overflow: hidden;
  color: var(--ss-color-sheet-ink-950);
  background: var(--ss-color-gold-500);
  box-shadow: var(--shadow-flat);
  font-size: var(--ss-font-size-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.primary-btn:hover {
  background: var(--ss-color-gold-600);
  box-shadow: var(--shadow-flat-hover);
}

.primary-btn:active {
  transform: scale(0.97);
  box-shadow: var(--shadow-flat);
}

.category-row {
  display: flex;
  gap: var(--ss-space-1);
  overflow-x: auto;
  scrollbar-width: none;
}

.category-row::-webkit-scrollbar {
  display: none;
}

.category-row button {
  flex-shrink: 0;
  height: 29px;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: 0 var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 62, 0.55);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.category-row button.active {
  color: var(--accent-cyan-bright);
  border-color: var(--accent-cyan);
  background: var(--surface-option-active);
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
}

.gallery-tile {
  position: relative;
  min-width: 0;
  min-height: 61px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  color: var(--ss-color-sheet-blue-100);
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(30, 41, 80, 0.42);
  text-align: left;
}

.gallery-tile.active {
  border-color: var(--world-sheet-accent, var(--ss-color-sky-400));
  background: var(--surface-option-active);
}

.gallery-tile strong {
  max-width: 100%;
  overflow: hidden;
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gallery-tile span {
  max-width: 100%;
  overflow: hidden;
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-check {
  position: absolute;
  top: 6px;
  right: 6px;
  color: var(--ss-color-emerald-400);
}

.depth-grid {
  flex: 1;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
  min-height: 0;
}

.depth-rail {
  position: relative;
  border-radius: var(--ss-radius-md);
  background: linear-gradient(180deg, var(--ss-color-sky-300), var(--ss-color-sheet-blue-800) 48%, var(--ss-color-indigo-400));
}

.depth-rail::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 8px;
  bottom: 8px;
  width: 3px;
  transform: translateX(-50%);
  border-radius: var(--ss-radius-pill);
  background: rgba(6, 10, 28, 0.58);
}

.depth-rail button {
  position: absolute;
  left: 50%;
  z-index: 1;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transform: translate(-50%, -50%);
  border-radius: var(--ss-radius-pill);
  color: var(--ss-color-worksheet-200);
  border: 1.5px solid rgba(226, 232, 240, 0.76);
  background: var(--milestone-color, var(--ss-color-sky-400));
}

.depth-rail button.active {
  width: 28px;
  height: 28px;
  border-color: var(--ss-color-white);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.24);
}

.depth-detail {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  border-radius: var(--ss-radius-md);
  border: 1.5px solid rgba(125, 211, 252, 0.38);
  background: rgba(15, 23, 62, 0.58);
}

.depth-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
}

.depth-title strong {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  overflow: hidden;
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.depth-title span {
  flex-shrink: 0;
  color: var(--accent-gold-bright);
  font-family: var(--font-number);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
}

.depth-location,
.depth-desc {
  margin: 0;
  color: color-mix(in srgb, var(--sheet-text) 88%, transparent);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.depth-location {
  display: flex;
  align-items: center;
  gap: var(--ss-space-1);
  font-weight: 800;
}

.depth-compare {
  align-self: flex-start;
  color: var(--accent-gold-bright);
  background: rgba(253, 224, 71, 0.14);
  border: 1px solid rgba(253, 224, 71, 0.32);
}

.compare-list {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
}

.compare-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  font-size: var(--ss-font-size-xs);
}

.compare-head span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compare-head strong {
  flex-shrink: 0;
  font-family: var(--font-number);
  font-size: var(--ss-font-size-xs);
}

.compare-track {
  height: 9px;
  margin-top: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  background: rgba(148, 163, 184, 0.18);
  overflow: hidden;
}

.compare-fill {
  height: 100%;
  border-radius: var(--ss-radius-pill);
  transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.arena-summary {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
}

.arena-summary span {
  margin-left: auto;
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.arena-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--ss-space-2);
  margin-top: var(--ss-space-2);
}

.arena-actions button {
  min-height: 78px;
  flex-direction: column;
  gap: var(--ss-space-1);
  padding: var(--ss-space-2);
  color: var(--ss-color-sheet-blue-100);
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(30, 41, 80, 0.42);
}

.arena-actions strong {
  color: var(--ss-color-white);
  font-size: var(--ss-font-size-sm);
}

.arena-actions span {
  color: color-mix(in srgb, var(--sheet-text) 78%, transparent);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

.arena-link {
  height: 36px;
  margin-top: var(--ss-space-2);
  color: var(--ss-color-sheet-ink-950);
  background: rgba(253, 224, 71, 0.92);
  font-size: var(--ss-font-size-xs);
}

body.has-world-mobile-guide .back-to-top {
  bottom: calc(var(--world-guide-space, 112px) + env(safe-area-inset-bottom, 0px) + 10px);
  z-index: 73;
}

body.has-world-fullscreen {
  overflow: hidden;
}

body.has-world-fullscreen .back-to-top {
  display: none;
}

body.eye-care-mode .spot-head h3,
body.eye-care-mode .gallery-tile strong,
body.eye-care-mode .depth-title strong,
body.eye-care-mode .arena-actions strong,
body.eye-care-mode .primary-btn,
body.eye-care-mode .chapter-tabs button.active,
body.eye-care-mode .category-row button.active {
  color: var(--ss-color-ink-900);
}

body.eye-care-mode .primary-btn {
  background: rgba(47, 133, 90, 0.16);
  box-shadow: none;
}

body.eye-care-mode .spot-head p,
body.eye-care-mode .sheet-collapsed,
body.eye-care-mode .gallery-tile span,
body.eye-care-mode .depth-location,
body.eye-care-mode .depth-desc,
body.eye-care-mode .arena-actions span {
  color: var(--ss-color-sheet-pine-600);
}

body.eye-care-mode .chapter-tabs,
body.eye-care-mode .category-row button,
body.eye-care-mode .gallery-tile,
body.eye-care-mode .depth-detail,
body.eye-care-mode .sheet-fact {
  color: var(--ss-color-sheet-pine-700);
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(94, 132, 102, 0.24);
}

body.eye-care-mode .sheet-fact h4,
body.eye-care-mode .sheet-metric,
body.eye-care-mode .depth-title span,
body.eye-care-mode .depth-compare,
body.eye-care-mode .arena-summary {
  color: var(--ss-color-clay-700);
}

body.reduced-motion .compare-fill {
  transition: none;
}

@media (max-width: 360px) {
  .chapter-tabs {
    grid-template-columns: repeat(5, minmax(37px, 1fr));
  }

  .chapter-tabs button {
    gap: var(--ss-space-hairline);
    font-size: var(--ss-font-size-xs);
  }

  .spot-head p {
    display: none;
  }

  .sheet-steps {
    grid-template-columns: repeat(4, 30px);
  }

  .sheet-actions {
    gap: var(--ss-space-1);
  }

  .sheet-icon-btn,
  .sheet-close,
  .station-btn {
    width: 33px;
    height: 33px;
  }

  .gallery-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* 触控字号地基：移动端可点元素 ≥44px，主 CTA 粘底首屏可见 */
.chapter-tabs button,
.category-row button,
.arena-link,
.primary-btn {
  min-height: 44px;
}
.category-row button {
  min-width: 44px;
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
.depth-rail button,
.depth-rail button.active {
  width: 44px;
  height: 44px;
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
.category-row button:not(.active) {
  color: var(--text-secondary);
}
.chapter-tabs button svg {
  display: none;
}
</style>
