<script setup lang="ts">
import '@/styles/puzzles.css';
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { activeGrade } from '@/core/account/guest';
import {
  difficultyLabel,
  problemMeta,
  recommendProblems,
  sortWithinTopicByDifficulty,
} from '@/core/puzzles/difficulty';
import { familyOfTopic, PUZZLE_FAMILIES, type PuzzleFamilyId } from '@/core/puzzles/families';
import type { GradeId, PuzzleProblem } from '@/core/puzzles/types';
import { loadMastery, masteredIds as masteryIdList } from '@/core/puzzles/masteryCheck';
import { narrator } from '@/infrastructure/audio/narrator';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { sharedActivityCache } from '@/stores';
import { prefetchRoute, scheduleIdlePrefetchFor } from '@/router/prefetch';

const router = useRouter();

/**
 * 思维动画馆列表（IA 重排）：年级严格隔离，只显示账号年级。
 * 继续学习置顶 + 搜索 + 状态筛选 + 三家族折叠，专题作小标题，
 * 紧凑行只进原题（变式入口在题目页「换个数字」）。
 */
const accountGrade = computed(() => activeGrade() as GradeId);
const gradeProblems = computed(() => sortWithinTopicByDifficulty(contentCatalog.problemsByGrade(accountGrade.value)));

const seenIds = ref<Set<string>>(new Set());
const masteredIds = ref<Set<string>>(new Set());
onMounted(async () => {
  scheduleIdlePrefetchFor(['puzzle-play']);
  seenIds.value = new Set(await sharedActivityCache.loadSeenPuzzleIds());
  masteredIds.value = new Set(masteryIdList(loadMastery()));
});

function statusOf(problem: PuzzleProblem): 'mastered' | 'seen' | 'new' {
  if (masteredIds.value.has(problem.id)) return 'mastered';
  if (seenIds.value.has(problem.id)) return 'seen';
  return 'new';
}
const STATUS_LABELS = { mastered: '已掌握', seen: '已听', new: '未听' } as const;

const heardCount = computed(() => gradeProblems.value.filter((p) => statusOf(p) !== 'new').length);

/** 继续学习：听过未掌握优先，其次推荐下一题；无记录为第一题。 */
const continueProblem = computed<PuzzleProblem | null>(() => {
  const recommendations = recommendProblems(gradeProblems.value, {
    seenIds: seenIds.value,
    masteredIds: masteredIds.value,
    limit: 1,
  });
  return recommendations[0]?.problem ?? gradeProblems.value[0] ?? null;
});
const continueReason = computed(() => {
  const problem = continueProblem.value;
  if (!problem) return '';
  if (statusOf(problem) === 'seen') return '听过啦，再练一次就能掌握';
  if (heardCount.value === 0) return '从这一题开始听';
  return '为你挑的下一题';
});

type StatusFilter = 'all' | 'new' | 'seen' | 'mastered';
const statusFilter = ref<StatusFilter>('all');
const statusOptions = computed<{ id: StatusFilter; label: string; count: number }[]>(() => [
  { id: 'all', label: '全部', count: gradeProblems.value.length },
  { id: 'new', label: '未听', count: gradeProblems.value.filter((p) => statusOf(p) === 'new').length },
  { id: 'seen', label: '已听', count: gradeProblems.value.filter((p) => statusOf(p) === 'seen').length },
  { id: 'mastered', label: '已掌握', count: gradeProblems.value.filter((p) => statusOf(p) === 'mastered').length },
]);

const query = ref('');
const normalizedQuery = computed(() => query.value.trim().toLowerCase());
function matchesQuery(problem: PuzzleProblem): boolean {
  const q = normalizedQuery.value;
  if (!q) return true;
  const haystack = [problem.title, problem.topic, ...(problem.knowledgePoints ?? [])].join(' ').toLowerCase();
  return haystack.includes(q);
}

const visibleProblems = computed(() =>
  gradeProblems.value.filter(
    (problem) => (statusFilter.value === 'all' || statusOf(problem) === statusFilter.value) && matchesQuery(problem),
  ),
);

interface TopicGroup {
  topic: string;
  problems: PuzzleProblem[];
  total: number;
  heard: number;
}
interface FamilyGroup {
  id: PuzzleFamilyId;
  label: string;
  hint: string;
  total: number;
  heard: number;
  topics: TopicGroup[];
}
const familyGroups = computed<FamilyGroup[]>(() =>
  PUZZLE_FAMILIES.map((family) => {
    const inFamily = visibleProblems.value.filter((p) => familyOfTopic(p.topic) === family.id);
    const topics: TopicGroup[] = [];
    for (const problem of inFamily) {
      const group = topics.find((item) => item.topic === problem.topic);
      if (group) group.problems.push(problem);
      else {
        const allInTopic = gradeProblems.value.filter((item) => item.topic === problem.topic);
        topics.push({
          topic: problem.topic,
          problems: [problem],
          total: allInTopic.length,
          heard: allInTopic.filter((item) => statusOf(item) !== 'new').length,
        });
      }
    }
    const allInFamily = gradeProblems.value.filter((p) => familyOfTopic(p.topic) === family.id);
    return {
      id: family.id,
      label: family.label,
      hint: family.hint,
      total: allInFamily.length,
      heard: allInFamily.filter((p) => statusOf(p) !== 'new').length,
      topics,
    };
  }).filter((family) => family.topics.length > 0),
);

/** 折叠状态：默认展开继续学习所在家族；搜索/筛选时自动展开命中家族。 */
const expanded = ref<Set<PuzzleFamilyId>>(new Set());
watch(
  continueProblem,
  (problem) => {
    if (problem && expanded.value.size === 0) {
      expanded.value = new Set([familyOfTopic(problem.topic)]);
    }
  },
  { immediate: true },
);
const isFiltering = computed(() => normalizedQuery.value !== '' || statusFilter.value !== 'all');
function isExpanded(id: PuzzleFamilyId): boolean {
  return isFiltering.value || expanded.value.has(id);
}
function toggleFamily(id: PuzzleFamilyId): void {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}

/** 专题折叠（树形二级节点）：默认展开，搜索/筛选时强制展开命中专题。 */
const collapsedTopics = ref<Set<string>>(new Set());
function isTopicExpanded(topic: string): boolean {
  return isFiltering.value || !collapsedTopics.value.has(topic);
}
function toggleTopic(topic: string): void {
  const next = new Set(collapsedTopics.value);
  if (next.has(topic)) next.delete(topic);
  else next.add(topic);
  collapsedTopics.value = next;
}
/** 继续学习所在分支高亮，帮助孩子一眼看出自己在哪一级。 */
function isContinueFamily(id: PuzzleFamilyId): boolean {
  return !!continueProblem.value && familyOfTopic(continueProblem.value.topic) === id;
}
function isContinueTopic(topic: string): boolean {
  return continueProblem.value?.topic === topic;
}

const enteringId = ref('');
const isOpening = ref(false);
function openProblem(problem: PuzzleProblem): void {
  if (isOpening.value) return;
  isOpening.value = true;
  enteringId.value = problem.id;
  narrator.prime(true);
  soundEngine.playMerge('+');
  void router.push({ name: 'puzzle-play', params: { id: problem.id } }).catch(() => {
    isOpening.value = false;
    enteringId.value = '';
  });
}
function openRandom(): void {
  const pool = gradeProblems.value;
  if (!pool.length) return;
  openProblem(pool[Math.floor(Math.random() * pool.length)] as PuzzleProblem);
}
function clearSearch(): void {
  query.value = '';
  statusFilter.value = 'all';
}
</script>

<template>
  <section class="puzzle-lab" data-testid="puzzle-direct-list">
    <header class="puzzle-list-head">
      <div class="puzzle-list-title">
        <h1 class="module-large-title">思维动画馆</h1>
        <p data-testid="puzzle-grade-isolation">
          {{ accountGrade }} 年级 · {{ gradeProblems.length }} 题 · 已听 {{ heardCount }} 题
        </p>
      </div>
      <button type="button" class="btn-soft puzzle-random-btn" @click="openRandom">随机一题</button>
    </header>

    <button
      v-if="continueProblem"
      type="button"
      class="glass-panel puzzle-continue"
      data-testid="puzzle-continue"
      @pointerenter="prefetchRoute('puzzle-play')"
      @pointerdown="
        enteringId = continueProblem.id;
        prefetchRoute('puzzle-play');
      "
      @click="openProblem(continueProblem)"
    >
      <span class="puzzle-continue-label">{{ heardCount > 0 ? '继续学习' : '开始学习' }}</span>
      <span class="puzzle-continue-main">
        <strong>{{ continueProblem.title }}</strong>
        <small>{{ continueProblem.topic }} · {{ difficultyLabel(continueProblem) }} · {{ continueReason }}</small>
      </span>
      <span class="puzzle-continue-go">去听<ControlIconSvg name="arrow-right" :size="16" /></span>
    </button>

    <div class="puzzle-toolbar">
      <label class="puzzle-search">
        <ControlIconSvg name="search" :size="18" />
        <input
          v-model="query"
          type="search"
          data-puzzle-search
          placeholder="搜题目、专题或知识点，如：鸡兔"
          aria-label="搜索思维动画题目"
        />
        <button v-if="query" type="button" aria-label="清除搜索" @click="query = ''">
          <ControlIconSvg name="close" :size="16" />
        </button>
      </label>
      <div class="puzzle-status-filter" role="group" aria-label="按学习状态筛选">
        <button
          v-for="option in statusOptions"
          :key="option.id"
          type="button"
          :class="{ active: statusFilter === option.id }"
          :aria-pressed="statusFilter === option.id"
          @click="statusFilter = option.id"
        >
          {{ option.label }} {{ option.count }}
        </button>
      </div>
    </div>

    <p v-if="isFiltering" class="puzzle-hit-count" role="status">找到 {{ visibleProblems.length }} 题</p>
    <div v-if="visibleProblems.length === 0" class="glass-panel puzzle-empty">
      <p>没有找到这样的题目，换个词试试。</p>
      <button type="button" class="btn-cosmic" @click="clearSearch">清除搜索与筛选</button>
    </div>

    <div
      v-for="family in familyGroups"
      :key="family.id"
      class="puzzle-family"
      :class="{ 'is-continue-path': isContinueFamily(family.id), 'is-hit': isFiltering }"
    >
      <button
        type="button"
        class="puzzle-family-head"
        data-tree-level="1"
        :aria-expanded="isExpanded(family.id)"
        @click="toggleFamily(family.id)"
      >
        <span class="puzzle-tree-node puzzle-tree-node--family" aria-hidden="true"></span>
        <span class="puzzle-family-main">
          <strong><span class="puzzle-level-tag">大类</span>{{ family.label }}</strong>
          <small>{{ family.hint }}</small>
        </span>
        <span class="puzzle-family-count">已听 {{ family.heard }}/{{ family.total }}</span>
        <span class="puzzle-family-chevron" :class="{ open: isExpanded(family.id) }">
          <ControlIconSvg name="chevron-down" :size="18" />
        </span>
      </button>
      <div v-if="isExpanded(family.id)" class="puzzle-family-body">
        <div
          v-for="group in family.topics"
          :key="group.topic"
          class="puzzle-topic"
          :class="{ 'is-continue-path': isContinueTopic(group.topic), 'is-hit': isFiltering }"
        >
          <button
            type="button"
            class="puzzle-topic-head"
            data-tree-level="2"
            :data-topic="group.topic"
            :aria-expanded="isTopicExpanded(group.topic)"
            @click="toggleTopic(group.topic)"
          >
            <span class="puzzle-tree-node puzzle-tree-node--topic" aria-hidden="true"></span>
            <span class="puzzle-topic-main">
              <strong><span class="puzzle-level-tag">专题</span>{{ group.topic }}</strong>
            </span>
            <span class="puzzle-topic-count"
              >{{ group.problems.length }} 题 · 已听 {{ group.heard }}/{{ group.total }}</span
            >
            <span class="puzzle-family-chevron" :class="{ open: isTopicExpanded(group.topic) }">
              <ControlIconSvg name="chevron-down" :size="16" />
            </span>
          </button>
          <div v-if="isTopicExpanded(group.topic)" class="puzzle-topic-body">
            <button
              v-for="problem in group.problems"
              :key="problem.id"
              type="button"
              class="puzzle-row"
              :class="{ 'is-continue': continueProblem?.id === problem.id }"
              data-puzzle-row
              data-tree-level="3"
              :data-problem-id="problem.id"
              :data-difficulty="problemMeta(problem).difficulty"
              @pointerenter="prefetchRoute('puzzle-play')"
              @pointerdown="
                enteringId = problem.id;
                prefetchRoute('puzzle-play');
              "
              @click="openProblem(problem)"
            >
              <span class="puzzle-tree-node puzzle-tree-node--row" aria-hidden="true"></span>
              <span class="puzzle-row-main">
                <strong>{{ problem.title }}</strong>
                <small
                  >{{ difficultyLabel(problem) }} · {{ (problem.knowledgePoints ?? [problem.topic]).join('、') }}</small
                >
              </span>
              <span v-if="continueProblem?.id === problem.id" class="puzzle-row-continue-tag">继续</span>
              <span
                class="puzzle-row-status"
                :class="statusOf(problem)"
                :data-mastered-badge="statusOf(problem) === 'mastered' || undefined"
                >{{ STATUS_LABELS[statusOf(problem)] }}</span
              >
              <ControlIconSvg name="arrow-right" :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.puzzle-lab {
  display: grid;
  gap: var(--ss-space-4);
}
.puzzle-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  padding: var(--ss-space-1) 0;
}
.puzzle-list-title h1 {
  margin: 0;
  color: var(--text-primary);
}
.puzzle-list-title p {
  margin: var(--ss-space-1) 0 0;
  color: var(--accent-cyan);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  font-variant-numeric: tabular-nums;
}
.puzzle-random-btn {
  min-height: 44px;
  flex: none;
}
.puzzle-continue {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  width: 100%;
  min-height: 68px;
  padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  text-align: left;
  cursor: pointer;
  color: var(--text-primary);
}
.puzzle-continue-label {
  flex: none;
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-sm);
  background: var(--surface-selected);
  color: var(--text-link);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-black);
}
.puzzle-continue-main {
  display: grid;
  gap: var(--ss-space-hairline);
  flex: 1;
  min-width: 0;
}
.puzzle-continue-main strong {
  font-size: var(--ss-font-size-lg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.puzzle-continue-main small {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.puzzle-continue-go {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  flex: none;
  color: var(--accent-gold);
  font-weight: var(--ss-weight-black);
}
.puzzle-toolbar {
  display: grid;
  gap: var(--ss-space-2);
}
.puzzle-search {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  min-height: 44px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--border-soft);
  background: var(--surface-card-inset);
  color: var(--text-secondary);
}
.puzzle-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  outline: none;
}
.puzzle-search button {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}
.puzzle-status-filter {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--ss-space-1);
  padding: var(--ss-space-1);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--border-soft);
  background: var(--surface-card-inset);
}
.puzzle-status-filter button {
  min-height: 44px;
  padding: 0 var(--ss-space-2);
  border-radius: var(--ss-radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background var(--ss-duration-fast) var(--ss-easing-standard),
    color var(--ss-duration-fast) var(--ss-easing-standard),
    box-shadow var(--ss-duration-fast) var(--ss-easing-standard);
}
.puzzle-status-filter button.active {
  background: var(--surface-card);
  border-color: var(--border-soft);
  color: var(--text-link);
  box-shadow: var(--shadow-surface);
}
.puzzle-hit-count {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-variant-numeric: tabular-nums;
}
.puzzle-empty {
  display: grid;
  gap: var(--ss-space-3);
  justify-items: start;
  color: var(--text-secondary);
}
.puzzle-empty p {
  margin: 0;
}
.puzzle-family {
  display: grid;
  gap: var(--ss-space-2);
}
.puzzle-family-head {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  width: 100%;
  min-height: 64px;
  padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
}
.puzzle-family-main {
  display: grid;
  gap: var(--ss-space-hairline);
  flex: 1;
  min-width: 0;
}
.puzzle-family-main strong {
  font-size: var(--ss-font-size-lg);
}
.puzzle-family-main small {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.puzzle-family-count {
  flex: none;
  color: var(--accent-cyan);
  font-weight: var(--ss-weight-bold);
  font-variant-numeric: tabular-nums;
}
.puzzle-family-chevron {
  display: grid;
  place-items: center;
  flex: none;
  transition: transform var(--ss-duration-fast) var(--ss-easing-standard);
}
.puzzle-family-chevron.open {
  transform: rotate(180deg);
}
/* 树形结构：大类（一级）> 专题（二级）> 题目（三级），缩进 + 连接线 + 节点。 */
.puzzle-family-body {
  position: relative;
  display: grid;
  gap: var(--ss-space-1);
  margin-left: var(--ss-space-4);
  padding-left: var(--ss-space-4);
}
.puzzle-family-body::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: var(--ss-space-5);
  border-left: 2px solid var(--border-strong);
}
.puzzle-family.is-continue-path > .puzzle-family-head,
.puzzle-family.is-hit > .puzzle-family-head {
  border-color: var(--border-focus);
}
.puzzle-level-tag {
  margin-right: var(--ss-space-2);
  padding: var(--ss-space-hairline) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--accent-cyan-soft);
  color: var(--text-link);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-black);
  vertical-align: 2px;
}
.puzzle-tree-node {
  position: relative;
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--border-strong);
  background: var(--surface-sunken);
}
.puzzle-tree-node--family {
  width: 16px;
  height: 16px;
  border-color: var(--accent-cyan);
  background: var(--accent-cyan-soft);
}
.puzzle-tree-node--topic {
  border-color: var(--accent-gold);
  background: var(--accent-gold-soft);
}
.puzzle-tree-node--row {
  width: 8px;
  height: 8px;
}
.puzzle-topic {
  position: relative;
  display: grid;
  gap: var(--ss-space-1);
}
.puzzle-topic::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--ss-space-4));
  top: 22px;
  width: var(--ss-space-4);
  border-top: 2px solid var(--border-strong);
}
.puzzle-topic-head {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  width: 100%;
  min-height: 44px;
  margin: 0;
  padding: var(--ss-space-1) var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
}
.puzzle-topic.is-continue-path > .puzzle-topic-head,
.puzzle-topic.is-hit > .puzzle-topic-head {
  border-color: var(--border-focus);
  background: var(--surface-selected);
}
.puzzle-topic-main {
  flex: 1;
  min-width: 0;
}
.puzzle-topic-main strong {
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-black);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.puzzle-topic-count {
  flex: none;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  font-variant-numeric: tabular-nums;
}
.puzzle-topic-body {
  position: relative;
  display: grid;
  gap: var(--ss-space-1);
  margin-left: var(--ss-space-4);
  padding-left: var(--ss-space-4);
}
.puzzle-topic-body::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 34px;
  border-left: 2px dashed var(--border-strong);
}
.puzzle-topic-body .puzzle-row {
  position: relative;
}
.puzzle-topic-body .puzzle-row::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--ss-space-4) - 1px);
  top: 50%;
  width: var(--ss-space-4);
  border-top: 2px dashed var(--border-strong);
}
.puzzle-row.is-continue {
  border-color: var(--accent-gold);
}
.puzzle-row-continue-tag {
  flex: none;
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--accent-gold-soft);
  color: var(--accent-gold);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-black);
}
.puzzle-row {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  width: 100%;
  min-height: 68px;
  padding: var(--ss-space-2) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
}
.puzzle-row-main {
  display: grid;
  gap: var(--ss-space-hairline);
  flex: 1;
  min-width: 0;
}
.puzzle-row-main strong {
  font-size: var(--ss-font-size-md);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.puzzle-row-main small {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.puzzle-row-status {
  flex: none;
  padding: var(--ss-space-1) var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-selected);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-black);
}
.puzzle-row-status.seen {
  color: var(--text-link);
}
.puzzle-row-status.mastered {
  color: var(--accent-gold);
}
@media (max-width: 640px) {
  .puzzle-lab {
    gap: var(--ss-space-3);
  }
  .puzzle-list-head {
    padding: 0;
  }
  .puzzle-list-title {
    display: grid;
    gap: var(--ss-space-hairline);
    min-width: 0;
  }
  .puzzle-list-title h1 {
    white-space: nowrap;
  }
  .puzzle-list-title p {
    margin: 0;
    font-size: var(--ss-font-size-sm);
    white-space: nowrap;
  }
  .puzzle-continue {
    min-height: 60px;
    padding: var(--ss-space-3) var(--ss-space-4);
    border-radius: var(--ss-radius-lg);
  }
  .puzzle-toolbar {
    display: grid;
    gap: var(--ss-space-2);
  }
  .puzzle-search {
    min-height: 44px;
    padding: 0 var(--ss-space-3);
  }
  .puzzle-status-filter button {
    padding: 0 var(--ss-space-1);
    font-size: var(--ss-font-size-xs);
  }
  .puzzle-family-head {
    min-height: 48px;
    padding: var(--ss-space-2) var(--ss-space-3);
  }
  .puzzle-family-main small {
    display: none;
  }
  .puzzle-family-body {
    margin-left: var(--ss-space-3);
    padding-left: var(--ss-space-3);
    gap: var(--ss-space-2);
  }
  .puzzle-topic-body {
    margin-left: var(--ss-space-3);
    padding-left: var(--ss-space-3);
    gap: var(--ss-space-2);
  }
  .puzzle-topic::before {
    left: calc(-1 * var(--ss-space-3));
    width: var(--ss-space-3);
  }
  .puzzle-topic-body .puzzle-row::before {
    left: calc(-1 * var(--ss-space-3) - 1px);
    width: var(--ss-space-3);
  }
  .puzzle-topic-count {
    font-size: var(--ss-font-size-xs);
  }
}
@media (prefers-reduced-motion: reduce) {
  .puzzle-family-chevron {
    transition-duration: var(--ss-duration-fast);
  }
}
</style>
