<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  GRADE_BAND_LABELS,
  SUBJECT_CODES,
  gradeBandOf,
  gradeShortLabel,
  type BankId,
  type QuizQuestion,
  type SubjectCode,
  type SubjectWithModules,
} from '@starsprout/shared';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import ModuleIconSvg, { type ModuleIconId } from '@/components/common/ModuleIconSvg.vue';
import { activeGrade, setGuestGrade } from '@/core/account/guest';
import { loadSubjectQuizBank, loadTaxonomy } from '@/infrastructure/data/taxonomySource';
import { soundEngine } from '@/infrastructure/audio/soundEngine';

const route = useRoute();
const router = useRouter();

const currentGrade = ref(activeGrade());
const taxonomy = ref<SubjectWithModules[]>([]);
const loadingTaxonomy = ref(true);

const subjectCode = computed<SubjectCode>(() => {
  const param = String(route.params.subject ?? '');
  return (SUBJECT_CODES as readonly string[]).includes(param) ? (param as SubjectCode) : 'math';
});

const subject = computed<SubjectWithModules | null>(
  () => taxonomy.value.find((s) => s.code === subjectCode.value) ?? null,
);

const currentBand = computed(() => gradeBandOf(currentGrade.value));
const currentGradeText = computed(
  () => `${gradeShortLabel(currentGrade.value)} · ${GRADE_BAND_LABELS[currentBand.value]}`,
);

/** 通用赛题学科（语文/英语/历史/化学/生物）内置轻量刷题引擎状态 */
const isGenericQuizSubject = computed(() =>
  ['chinese', 'english', 'history', 'chemistry', 'biology'].includes(subjectCode.value),
);

const rawQuestions = ref<readonly QuizQuestion[]>([]);
const loadingQuestions = ref(false);
const scopeMode = ref<'grade' | 'all'>('grade');
const tierFilter = ref<'all' | 'starter' | 'medium' | 'master'>('all');

const filteredQuestions = computed(() => {
  const band = currentBand.value;
  return rawQuestions.value.filter((q) => {
    if (scopeMode.value === 'grade' && q.gradeBands && q.gradeBands.length > 0 && !q.gradeBands.includes(band)) {
      return false;
    }
    if (tierFilter.value !== 'all' && q.tier !== tierFilter.value) return false;
    return true;
  });
});

// 刷题会话状态
const sessionActive = ref(false);
const sessionQuestions = ref<QuizQuestion[]>([]);
const currentIndex = ref(0);
const selectedIndex = ref<number | null>(null);
const showHint = ref(false);
const correctCount = ref(0);
const finished = ref(false);

const activeQuestion = computed(() => sessionQuestions.value[currentIndex.value] ?? null);

const TIER_LABELS: Record<QuizQuestion['tier'], string> = {
  starter: '启蒙入门',
  medium: '能力进阶',
  master: '挑战拓展',
};

function iconFor(icon: string): ModuleIconId {
  const valid: ModuleIconId[] = [
    'math24',
    'puzzles',
    'science',
    'world',
    'cosmos',
    'games',
    'chinese',
    'english',
    'history',
    'chemistry',
    'biology',
  ];
  return valid.includes(icon as ModuleIconId) ? (icon as ModuleIconId) : 'math24';
}

function accentKeyFor(icon: string): string {
  const map: Record<string, string> = {
    math24: 'math24',
    puzzles: 'puzzles',
    science: 'science',
    earth: 'science',
    world: 'world',
    cosmos: 'cosmos',
    games: 'games',
    chinese: 'chinese',
    english: 'english',
    history: 'history',
    chemistry: 'chemistry',
    biology: 'biology',
  };
  return map[icon] ?? 'math24';
}

function moduleVars(icon: string): Record<string, string> {
  const k = accentKeyFor(icon);
  return {
    '--sub-accent': `var(--module-${k}-accent)`,
    '--sub-icon-bg': `var(--module-${k}-bg)`,
  };
}

async function refreshTaxonomy(): Promise<void> {
  loadingTaxonomy.value = true;
  taxonomy.value = await loadTaxonomy();
  loadingTaxonomy.value = false;
}

async function refreshQuestions(): Promise<void> {
  sessionActive.value = false;
  finished.value = false;
  if (!isGenericQuizSubject.value) {
    rawQuestions.value = [];
    return;
  }
  loadingQuestions.value = true;
  rawQuestions.value = await loadSubjectQuizBank(subjectCode.value as BankId);
  loadingQuestions.value = false;
}

function startQuiz(): void {
  const pool = filteredQuestions.value.length > 0 ? filteredQuestions.value : rawQuestions.value;
  if (pool.length === 0) return;
  soundEngine.playSelect();
  // 洗牌并同时打乱每题选项顺序，避免答案位置偏置
  const shuffled = [...pool]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(8, pool.length))
    .map((q) => {
      const pairs = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
      pairs.sort(() => Math.random() - 0.5);
      const nextCorrect = pairs.findIndex((p) => p.isCorrect) as 0 | 1 | 2 | 3;
      return {
        ...q,
        options: pairs.map((p) => p.text) as [string, string, string, string],
        correctIndex: nextCorrect,
      };
    });
  sessionQuestions.value = shuffled;
  currentIndex.value = 0;
  selectedIndex.value = null;
  showHint.value = false;
  correctCount.value = 0;
  finished.value = false;
  sessionActive.value = true;
}

function pickOption(idx: number): void {
  if (selectedIndex.value !== null || !activeQuestion.value) return;
  selectedIndex.value = idx;
  if (idx === activeQuestion.value.correctIndex) {
    correctCount.value += 1;
    soundEngine.playMerge();
  } else {
    soundEngine.playSelect();
  }
}

function nextQuestion(): void {
  if (currentIndex.value + 1 >= sessionQuestions.value.length) {
    finished.value = true;
    return;
  }
  currentIndex.value += 1;
  selectedIndex.value = null;
  showHint.value = false;
}

function exitQuiz(): void {
  sessionActive.value = false;
  finished.value = false;
}

function handleGradeChange(g: number): void {
  soundEngine.playSelect();
  currentGrade.value = g;
  setGuestGrade(g);
}

function openRoute(path: string): void {
  soundEngine.playSelect();
  void router.push(path);
}

watch(subjectCode, () => {
  scopeMode.value = 'grade';
  tierFilter.value = 'all';
  void refreshQuestions();
});

onMounted(() => {
  void refreshTaxonomy();
  void refreshQuestions();
});
</script>

<template>
  <section class="subject-hub" :style="moduleVars(subject?.icon ?? subjectCode)">
    <header class="subject-hero">
      <div class="subject-hero-top">
        <button type="button" class="btn-soft subject-back-btn" @click="openRoute('/')">
          <ControlIconSvg name="arrow-left" :size="16" />
          <span>返回学科首页</span>
        </button>
        <span class="subject-grade-pill">{{ currentGradeText }}</span>
      </div>

      <div class="subject-hero-main">
        <div class="subject-hero-icon">
          <ModuleIconSvg :name="iconFor(subject?.icon ?? subjectCode)" :size="32" />
        </div>
        <div class="subject-hero-copy">
          <h1>{{ subject?.name ?? '学科探索' }}</h1>
          <p>{{ subject?.description ?? '按年级与知识专题循序渐进探索学习' }}</p>
        </div>
      </div>

      <div class="subject-grade-bar" role="radiogroup" aria-label="快速切换年级">
        <span class="grade-bar-label">切换年级：</span>
        <div class="grade-chips">
          <button
            v-for="g in 9"
            :key="g"
            type="button"
            role="radio"
            class="grade-chip"
            :aria-checked="currentGrade === g"
            :class="{ active: currentGrade === g }"
            @click="handleGradeChange(g)"
          >
            {{ gradeShortLabel(g) }}
          </button>
        </div>
      </div>
    </header>

    <button
      v-if="subjectCode === 'history'"
      type="button"
      class="history-map-entry"
      @click="openRoute('/subjects/history/map')"
    >
      <span class="history-map-entry-title">🗺 历史地图 · 朝代疆域</span>
      <span class="history-map-entry-sub">点时间轴看夏商周到清的疆域、都城与大事 →</span>
    </button>

    <!-- 复合学科（数学 / 地理）：展示学科下属的多个交互模块卡片 -->
    <section v-if="!isGenericQuizSubject" class="subject-modules-section" aria-label="学科功能模块">
      <div class="section-heading">
        <h2>本学科探索模块</h2>
        <span class="section-meta">共 {{ subject?.modules.length ?? 0 }} 个专题模块</span>
      </div>
      <div class="subject-module-grid">
        <button
          v-for="mod in subject?.modules ?? []"
          :key="mod.code"
          type="button"
          class="subject-module-card"
          :style="moduleVars(mod.code)"
          @click="openRoute(mod.routePath)"
        >
          <div class="module-card-icon">
            <ModuleIconSvg :name="iconFor(mod.code === 'earth' ? 'science' : mod.code)" :size="28" />
          </div>
          <div class="module-card-body">
            <div class="module-card-head">
              <h3>{{ mod.name }}</h3>
              <span v-if="mod.questionCount && mod.questionCount > 0" class="module-card-stat">
                {{ mod.questionCount }} 道赛题
              </span>
            </div>
            <p>{{ mod.description }}</p>
          </div>
          <span class="module-card-cta">进入学习 →</span>
        </button>
      </div>
    </section>

    <!-- 通用赛题学科（语文 / 英语 / 化学 / 生物）：按学段筛选 + 交互式答题 -->
    <section v-else class="subject-quiz-section" aria-label="学科知识挑战">
      <!-- 未开始答题：题库筛选与启动面板 -->
      <div v-if="!sessionActive" class="quiz-lobby-card">
        <div class="quiz-lobby-head">
          <div>
            <h2>{{ subject?.name }}知识精练</h2>
            <p class="quiz-lobby-sub">
              当前筛选共 <strong>{{ filteredQuestions.length }}</strong> 题（题库总计 {{ rawQuestions.length }} 题）
            </p>
          </div>
          <button
            type="button"
            class="btn-cosmic btn-gold quiz-start-btn"
            :disabled="loadingQuestions || rawQuestions.length === 0"
            @click="startQuiz"
          >
            <ControlIconSvg name="play" :size="16" />
            <span>{{ filteredQuestions.length > 0 ? '开始本轮练习' : '使用全部题目练习' }}</span>
          </button>
        </div>

        <div class="quiz-filter-row">
          <div class="filter-group" role="tablist" aria-label="学段范围">
            <button
              type="button"
              role="tab"
              class="filter-pill"
              :aria-selected="scopeMode === 'grade'"
              :class="{ active: scopeMode === 'grade' }"
              @click="scopeMode = 'grade'"
            >
              仅看本学段（{{ gradeShortLabel(currentGrade) }}）
            </button>
            <button
              type="button"
              role="tab"
              class="filter-pill"
              :aria-selected="scopeMode === 'all'"
              :class="{ active: scopeMode === 'all' }"
              @click="scopeMode = 'all'"
            >
              查看全部年级
            </button>
          </div>

          <div class="filter-group" role="tablist" aria-label="难度筛选">
            <button
              v-for="item in [
                { key: 'all', label: '全部难度' },
                { key: 'starter', label: '启蒙入门' },
                { key: 'medium', label: '能力进阶' },
                { key: 'master', label: '挑战拓展' },
              ] as const"
              :key="item.key"
              type="button"
              role="tab"
              class="filter-pill"
              :aria-selected="tierFilter === item.key"
              :class="{ active: tierFilter === item.key }"
              @click="tierFilter = item.key"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div v-if="loadingQuestions" class="quiz-empty-note">正在加载最新题库…</div>
        <div v-else-if="filteredQuestions.length === 0" class="quiz-empty-note">
          当前学段与难度组合暂无题目，点击「查看全部年级」或切换难度即可练习。
        </div>
        <div v-else class="question-preview-list">
          <article v-for="(q, i) in filteredQuestions.slice(0, 6)" :key="q.id" class="preview-item">
            <span class="preview-tier">{{ TIER_LABELS[q.tier] }}</span>
            <span class="preview-prompt">{{ i + 1 }}. {{ q.prompt }}</span>
          </article>
        </div>
      </div>

      <!-- 答题进行中 -->
      <div
        v-else-if="!finished && activeQuestion"
        class="quiz-arena-card"
        :class="{ 'has-next-dock': selectedIndex !== null }"
      >
        <div class="arena-top-bar">
          <span class="arena-progress">
            第 <strong>{{ currentIndex + 1 }}</strong> / {{ sessionQuestions.length }} 题 ·
            {{ TIER_LABELS[activeQuestion.tier] }}
          </span>
          <span class="arena-score"
            >已答对 <strong>{{ correctCount }}</strong> 题</span
          >
          <button type="button" class="btn-soft arena-exit-btn" @click="exitQuiz">返回目录</button>
        </div>

        <h2 class="arena-prompt">{{ activeQuestion.prompt }}</h2>

        <div class="arena-options">
          <button
            v-for="(opt, idx) in activeQuestion.options"
            :key="idx"
            type="button"
            class="arena-option-btn"
            :class="{
              'is-correct': selectedIndex !== null && idx === activeQuestion.correctIndex,
              'is-wrong': selectedIndex === idx && idx !== activeQuestion.correctIndex,
            }"
            :disabled="selectedIndex !== null"
            @click="pickOption(idx)"
          >
            <span class="option-letter">{{ 'ABCD'[idx] }}</span>
            <span class="option-text">{{ opt }}</span>
          </button>
        </div>

        <div class="arena-actions">
          <button v-if="selectedIndex === null && !showHint" type="button" class="btn-soft" @click="showHint = true">
            需要一点提示
          </button>
          <p v-if="showHint && selectedIndex === null" class="arena-hint">提示：{{ activeQuestion.hint }}</p>
        </div>

        <div v-if="selectedIndex !== null" class="arena-feedback">
          <p class="feedback-title" :class="selectedIndex === activeQuestion.correctIndex ? 'ok' : 'encourage'">
            {{
              selectedIndex === activeQuestion.correctIndex
                ? '答对啦，理解得很透彻！'
                : '没关系，看看解析就掌握这道知识点啦：'
            }}
          </p>
          <p class="feedback-explanation">{{ activeQuestion.explanation }}</p>
        </div>

        <!-- 下一题固定悬浮底部：答完无需滚动找按钮；内容底部留白防遮解析 -->
        <div v-if="selectedIndex !== null" class="arena-next-dock">
          <button type="button" class="btn-cosmic btn-gold arena-next-btn" @click="nextQuestion">
            {{ currentIndex + 1 >= sessionQuestions.length ? '查看本轮小结' : '下一题' }}
          </button>
        </div>
      </div>

      <!-- 本轮小结 -->
      <div v-else class="quiz-summary-card">
        <h2>本轮{{ subject?.name }}练习完成</h2>
        <p class="summary-stat">
          共完成 <strong>{{ sessionQuestions.length }}</strong> 题，答对 <strong>{{ correctCount }}</strong> 题
        </p>
        <div class="summary-actions">
          <button type="button" class="btn-cosmic btn-gold" @click="startQuiz">再来一轮</button>
          <button type="button" class="btn-soft" @click="exitQuiz">返回学科页</button>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.subject-hub {
  display: grid;
  gap: var(--ss-gap-section);
  max-width: 1080px;
  margin: 0 auto;
  padding: var(--ss-space-2) 0 var(--ss-space-8);
}

.subject-hero {
  background: var(--surface-card);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-xl);
  padding: var(--ss-inset-card);
  display: grid;
  gap: var(--ss-space-4);
}

.subject-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}

.subject-back-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-2);
}

.subject-grade-pill {
  padding: var(--ss-space-1) var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
}

.subject-hero-main {
  display: flex;
  align-items: center;
  gap: var(--ss-space-4);
}

.subject-hero-icon {
  width: 60px;
  height: 60px;
  border-radius: var(--ss-radius-lg);
  background: var(--sub-icon-bg);
  color: var(--text-on-brand);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.subject-hero-copy h1 {
  margin: 0;
  font-size: var(--ss-font-size-3xl);
  font-weight: var(--ss-weight-extrabold);
  color: var(--text-primary);
  line-height: var(--ss-leading-tight);
}

.subject-hero-copy p {
  margin: var(--ss-space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-snug);
}

.subject-grade-bar {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
  padding-top: var(--ss-space-2);
  border-top: 1px solid var(--border-soft);
}

.grade-bar-label {
  font-size: var(--ss-font-size-sm);
  color: var(--text-secondary);
  font-weight: var(--ss-weight-semibold);
}

.grade-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}

.grade-chip {
  min-height: 44px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  cursor: pointer;
  white-space: nowrap;
}

.grade-chip.active {
  background: var(--action-primary-bg);
  color: var(--action-primary-text);
  border-color: var(--border-focus);
}

.section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ss-space-3);
  margin-bottom: var(--ss-space-3);
}

.section-heading h2 {
  margin: 0;
  font-size: var(--ss-font-size-2xl);
  font-weight: var(--ss-weight-bold);
  color: var(--text-primary);
}

.section-meta {
  font-size: var(--ss-font-size-sm);
  color: var(--text-secondary);
}

.subject-module-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--ss-space-4);
}

.subject-module-card {
  display: grid;
  gap: var(--ss-space-3);
  text-align: left;
  padding: var(--ss-inset-card);
  border-radius: var(--ss-radius-xl);
  border: 1px solid var(--border-soft);
  background: var(--surface-card);
  color: var(--text-primary);
  cursor: pointer;
  transition: transform var(--ss-duration-fast) var(--ss-easing-standard);
}

.subject-module-card:hover {
  transform: translateY(-2px);
  border-color: var(--border-strong);
}

.module-card-icon {
  width: 52px;
  height: 52px;
  border-radius: var(--ss-radius-md);
  background: var(--sub-icon-bg);
  color: var(--text-on-brand);
  display: grid;
  place-items: center;
}

.module-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
}

.module-card-head h3 {
  margin: 0;
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-bold);
}

.module-card-stat {
  font-size: var(--ss-font-size-xs);
  color: var(--text-secondary);
  background: var(--surface-sunken);
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
}

.module-card-body p {
  margin: var(--ss-space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.module-card-cta {
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  color: var(--text-link);
}

.quiz-lobby-card,
.quiz-arena-card,
.quiz-summary-card {
  background: var(--surface-card);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-xl);
  padding: var(--ss-inset-card);
  display: grid;
  gap: var(--ss-space-4);
}

.quiz-lobby-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}

.quiz-lobby-head h2 {
  margin: 0;
  font-size: var(--ss-font-size-2xl);
  color: var(--text-primary);
}

.quiz-lobby-sub {
  margin: var(--ss-space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
}

.quiz-start-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-2);
}

.quiz-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-3);
  justify-content: space-between;
}

.filter-group {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}

.filter-pill {
  min-height: 44px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  cursor: pointer;
}

.filter-pill.active {
  background: var(--action-primary-bg);
  color: var(--action-primary-text);
  border-color: var(--border-focus);
}

.quiz-empty-note {
  padding: var(--ss-space-4);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
}

.question-preview-list {
  display: grid;
  gap: var(--ss-space-2);
}

.preview-item {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
}

.preview-tier {
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
  color: var(--text-secondary);
  white-space: nowrap;
}

.preview-prompt {
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.arena-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
}

.arena-exit-btn {
  min-height: 44px;
}

.arena-prompt {
  margin: 0;
  font-size: var(--ss-font-size-2xl);
  line-height: var(--ss-leading-relaxed);
  color: var(--text-primary);
}

.arena-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--ss-space-3);
}

.arena-option-btn {
  min-height: 52px;
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  text-align: left;
  cursor: pointer;
}

.arena-option-btn.is-correct {
  background: var(--feedback-correct-bg);
  border-color: var(--feedback-correct-border);
  color: var(--feedback-correct-text);
}

.arena-option-btn.is-wrong {
  background: var(--feedback-wrong-bg);
  border-color: var(--feedback-wrong-border);
  color: var(--feedback-wrong-text);
}

.option-letter {
  width: 28px;
  height: 28px;
  border-radius: var(--ss-radius-pill);
  background: var(--surface-card);
  display: grid;
  place-items: center;
  font-weight: var(--ss-weight-bold);
  flex-shrink: 0;
}

.arena-hint {
  margin: 0;
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  background: var(--status-info-bg);
  color: var(--status-info-text);
  font-size: var(--ss-font-size-sm);
}

.arena-feedback {
  padding: var(--ss-space-4);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  display: grid;
  gap: var(--ss-space-2);
}

.feedback-title {
  margin: 0;
  font-weight: var(--ss-weight-bold);
  font-size: var(--ss-font-size-base);
}

.feedback-title.ok {
  color: var(--status-success-text);
}

.feedback-title.encourage {
  color: var(--status-info-text);
}

.feedback-explanation {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
}

/* 答完后给卡片底部留出悬浮条高度，滚动到底解析完整可见、不被遮 */
.quiz-arena-card.has-next-dock {
  padding-bottom: calc(var(--ss-space-12) + var(--ss-space-10) + env(safe-area-inset-bottom, 0px));
}

.arena-next-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: var(--ss-z-dock);
  display: flex;
  justify-content: center;
  padding: var(--ss-space-3) var(--ss-inset-page)
    calc(var(--ss-space-3) + env(safe-area-inset-bottom, 0px));
  background: var(--surface-glass);
  backdrop-filter: blur(20px);
  border-top: 1px solid var(--border-soft);
}

.arena-next-btn {
  width: min(420px, 100%);
  min-height: 52px;
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-extrabold);
}

@media (max-width: 640px) {
  /* 右侧给回到顶部按钮留位，避免悬浮条与它重叠 */
  .arena-next-dock {
    padding-right: calc(var(--ss-space-12) + var(--ss-space-4));
  }
}

.quiz-summary-card {
  text-align: center;
  justify-items: center;
}

.summary-stat {
  margin: 0;
  font-size: var(--ss-font-size-lg);
  color: var(--text-secondary);
}

.summary-actions {
  display: flex;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}
.history-map-entry {
  min-height: 64px;
  text-align: left;
  background: var(--surface-card);
  border: 1px solid var(--accent-gold);
  border-radius: var(--ss-radius-xl);
  padding: var(--ss-inset-card);
  color: var(--text-primary);
  cursor: pointer;
  display: grid;
  gap: var(--ss-space-1);
}
.history-map-entry-title {
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-bold);
}
.history-map-entry-sub {
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
}
</style>
