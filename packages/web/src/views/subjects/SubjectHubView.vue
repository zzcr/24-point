<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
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
import SceneStage from '@/components/scene/SceneStage.vue';
import SceneMission from '@/components/scene/SceneMission.vue';
import XingyaCompanion from '@/components/scene/XingyaCompanion.vue';
import { roundSummaryLine } from '@/core/scene/xingyaStates';
import { useMath24Store } from '@/stores/useMath24Store';
import { sceneForSubject } from '@/core/scene/sceneCatalog';
import ModuleIconSvg, { type ModuleIconId } from '@/components/common/ModuleIconSvg.vue';
import { activeGrade, setGuestGrade } from '@/core/account/guest';
import { loadSubjectQuizBank, loadTaxonomy } from '@/infrastructure/data/taxonomySource';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { loadLitDynasties } from '@/core/history/historyMap';
import { CHINESE_SCENES } from '@/core/life/chineseScenes';
import { ENGLISH_SCENES } from '@/core/life/englishScenes';
import { LIFE_TASKS } from '@/core/life/lifeTasks';
import { BIOLOGY_SCENES, CHEMISTRY_SCENES, GEOGRAPHY_SCENES } from '@/core/life/scienceScenes';
import { HISTORY_SCENES } from '@/core/life/historyScenes';
import { loadLifeState } from '@/core/life/lifeTheatre';
import { SUBJECT_SESSION_KEY, groupTopics, loadSubjectProgress, progressOf, recordRound, saveSubjectProgress } from '@/core/subjects/subjectProgress';

const route = useRoute();
const router = useRouter();
const math24 = useMath24Store();

const currentGrade = ref(activeGrade());
const taxonomy = ref<SubjectWithModules[]>([]);
const loadingTaxonomy = ref(true);
const gradeDrawerOpen = ref(false);
const progressMap = ref(loadSubjectProgress());
const litDynastyCount = ref(loadLitDynasties().length);
const lifeStateSnapshot = loadLifeState();
const lifeEntry = computed(() => {
  const code = subjectCode.value;
  const scenes =
    code === 'chinese' ? CHINESE_SCENES
    : code === 'english' ? ENGLISH_SCENES
    : code === 'chemistry' ? CHEMISTRY_SCENES
    : code === 'biology' ? BIOLOGY_SCENES
    : code === 'geography' ? GEOGRAPHY_SCENES
    : code === 'history' ? HISTORY_SCENES
    : [];
  const tasks = LIFE_TASKS.filter((t) => t.subject === code);
  if (scenes.length === 0 && tasks.length === 0) return null;
  const doneScenes = scenes.filter((sc) => lifeStateSnapshot.completed.includes(sc.id)).length;
  const doneTasks = tasks.filter((t) => lifeStateSnapshot.tasksDone.includes(t.id)).length;
  const label = code === 'chinese' ? '生活语文' : code === 'english' ? '对话英语' : code === 'history' ? '历史穿越对话' : scenes.length ? '生活科学观察' : '生活任务卡';
  const parts: string[] = [];
  if (scenes.length) parts.push(`已完成 ${doneScenes}/${scenes.length} 个情景`);
  if (tasks.length) parts.push(`任务 ${doneTasks}/${tasks.length}`);
  return { label, sub: `${parts.join(' · ')} · 走进生活对话与任务` };
});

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

const subjectProgress = computed(() => progressOf(progressMap.value, subjectCode.value));
const topicGroups = computed(() => groupTopics(filteredQuestions.value, subjectProgress.value.correctIds));
const masteredPct = computed(() =>
  rawQuestions.value.length === 0
    ? 0
    : Math.round((subjectProgress.value.correctIds.length / rawQuestions.value.length) * 100),
);

// 刷题会话状态
const sessionActive = ref(false);
const sessionQuestions = ref<QuizQuestion[]>([]);
const currentIndex = ref(0);
const selectedIndex = ref<number | null>(null);
const showHint = ref(false);
const correctCount = ref(0);
const finished = ref(false);
const results = ref<{ id: string; correct: boolean }[]>([]);
const exitConfirmOpen = ref(false);
const feedbackRef = ref<HTMLElement | null>(null);
const hasSavedSession = ref(false);
/* 卡住检测：18 秒未答 → 星芽思考态陪想（不催促、不计时惩罚） */
const stuck = ref(false);
let stuckTimer: ReturnType<typeof setTimeout> | null = null;
function armStuckTimer(): void {
  if (stuckTimer) clearTimeout(stuckTimer);
  stuck.value = false;
  if (sessionActive.value && selectedIndex.value === null && !finished.value) {
    stuckTimer = setTimeout(() => { stuck.value = true; }, 18000);
  }
}

interface SavedSession {
  subject: string;
  questions: QuizQuestion[];
  currentIndex: number;
  selectedIndex: number | null;
  correctCount: number;
  results: { id: string; correct: boolean }[];
}

function persistSession(): void {
  try {
    if (!sessionActive.value || finished.value) {
      localStorage.removeItem(SUBJECT_SESSION_KEY);
      hasSavedSession.value = false;
      return;
    }
    const data: SavedSession = {
      subject: subjectCode.value,
      questions: sessionQuestions.value,
      currentIndex: currentIndex.value,
      selectedIndex: selectedIndex.value,
      correctCount: correctCount.value,
      results: results.value,
    };
    localStorage.setItem(SUBJECT_SESSION_KEY, JSON.stringify(data));
    hasSavedSession.value = true;
  } catch { /* 静默降级 */ }
}

function readSavedSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(SUBJECT_SESSION_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as SavedSession;
    if (!d || d.subject !== subjectCode.value || !Array.isArray(d.questions) || d.questions.length === 0) return null;
    if (typeof d.currentIndex !== 'number' || d.currentIndex < 0 || d.currentIndex >= d.questions.length) return null;
    return d;
  } catch { return null; }
}

function restoreSession(): boolean {
  const d = readSavedSession();
  if (!d) { hasSavedSession.value = false; return false; }
  sessionQuestions.value = d.questions;
  currentIndex.value = d.currentIndex;
  selectedIndex.value = d.selectedIndex;
  correctCount.value = d.correctCount;
  results.value = Array.isArray(d.results) ? d.results : [];
  showHint.value = false;
  finished.value = false;
  sessionActive.value = true;
  hasSavedSession.value = true;
  return true;
}

const activeQuestion = computed(() => sessionQuestions.value[currentIndex.value] ?? null);
const wrongQuestions = computed(() => {
  const wrong = new Set(results.value.filter((r) => !r.correct).map((r) => r.id));
  return sessionQuestions.value.filter((q) => wrong.has(q.id));
});
const summaryStars = computed(() => {
  if (sessionQuestions.value.length === 0) return 0;
  const rate = correctCount.value / sessionQuestions.value.length;
  return rate >= 0.875 ? 3 : rate >= 0.625 ? 2 : rate >= 0.375 ? 1 : 0;
});
const summaryMessage = computed(() =>
  summaryStars.value === 3
    ? '太棒了，这一轮掌握得很扎实'
    : summaryStars.value === 2
      ? '很好的进步，再巩固错题就更稳了'
      : summaryStars.value === 1
        ? '已经迈出重要一步，看看错题解析'
        : '没关系，错题正是学会的入口，慢慢来',
);

const summaryCompanion = computed(() =>
  roundSummaryLine({
    total: sessionQuestions.value.length,
    correct: correctCount.value,
    wrongCount: wrongQuestions.value.length,
  }),
);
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
  // 误刷新恢复本轮（只在本学科页主动进入时）
  restoreSession();
}

function startQuiz(customPool?: readonly QuizQuestion[]): void {
  const pool = customPool ?? (filteredQuestions.value.length > 0 ? filteredQuestions.value : rawQuestions.value);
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
  results.value = [];
  finished.value = false;
  sessionActive.value = true;
  persistSession();
}

function pickOption(idx: number): void {
  if (selectedIndex.value !== null || !activeQuestion.value) return;
  selectedIndex.value = idx;
  const correct = idx === activeQuestion.value.correctIndex;
  results.value = [...results.value, { id: activeQuestion.value.id, correct }];
  if (correct) {
    correctCount.value += 1;
    soundEngine.playMerge();
  } else {
    soundEngine.playSelect();
  }
  persistSession();
  void nextTick(() => feedbackRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
}

function nextQuestion(): void {
  if (currentIndex.value + 1 >= sessionQuestions.value.length) {
    finished.value = true;
    persistSession();
    progressMap.value = recordRound(progressMap.value, subjectCode.value, results.value);
    saveSubjectProgress(progressMap.value);
    return;
  }
  currentIndex.value += 1;
  selectedIndex.value = null;
  showHint.value = false;
  persistSession();
}

function exitQuiz(): void {
  // 进度已同步落盘，退出后大厅可继续本轮
  persistSession();
  sessionActive.value = false;
  finished.value = false;
  exitConfirmOpen.value = false;
  hasSavedSession.value = readSavedSession() !== null;
}

function handleGradeChange(g: number): void {
  soundEngine.playSelect();
  currentGrade.value = g;
  setGuestGrade(g);
  gradeDrawerOpen.value = false;
}

function openRoute(path: string): void {
  soundEngine.playSelect();
  void router.push(path);
}

watch([sessionActive, currentIndex, selectedIndex, finished], () => armStuckTimer());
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
    <header v-show="!sessionActive" class="subject-hero" :data-subject="subjectCode">
      <div class="subject-hero-top">
        <button type="button" class="btn-soft subject-back-btn" @click="openRoute('/')">
          <ControlIconSvg name="arrow-left" :size="16" />
          <span>学科首页</span>
        </button>
        <button
          type="button"
          class="subject-grade-pill"
          aria-haspopup="dialog"
          :aria-expanded="gradeDrawerOpen"
          @click="gradeDrawerOpen = true"
        >
          {{ gradeShortLabel(currentGrade) }} · 切换年级
        </button>
      </div>
      <div class="subject-hero-main">
        <div class="subject-hero-icon">
          <ModuleIconSvg :name="iconFor(subject?.icon ?? subjectCode)" :size="30" />
        </div>
        <div class="subject-hero-copy">
          <h1 class="module-large-title">{{ subject?.name ?? '学科探索' }}</h1>
          <p class="module-subtitle">
            {{ subject?.description ?? '按年级与知识专题循序渐进探索学习' }}
            <span v-if="isGenericQuizSubject && rawQuestions.length > 0" class="subject-hero-meta">
              · {{ rawQuestions.length }} 题 · 已掌握 {{ masteredPct }}%
            </span>
          </p>
        </div>
      </div>
    </header>


    <div v-if="gradeDrawerOpen" class="grade-drawer-backdrop" @click.self="gradeDrawerOpen = false">
      <div class="grade-drawer" role="dialog" aria-modal="true" aria-label="切换年级">
        <div class="grade-drawer-head">
          <h2>切换年级 · {{ currentGradeText }}</h2>
          <button type="button" class="btn-soft grade-drawer-close" @click="gradeDrawerOpen = false">关闭</button>
        </div>
        <div class="grade-chips" role="radiogroup" aria-label="快速切换年级">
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
    </div>

    <button
      v-if="subjectCode === 'history' && !sessionActive"
      type="button"
      class="history-map-entry"
      @click="openRoute('/subjects/history/map')"
    >
      <span class="history-map-entry-icon"><ModuleIconSvg name="history" :size="26" /></span>
      <span class="history-map-entry-copy">
        <span class="history-map-entry-title">历史地图 · 朝代疆域</span>
        <span class="history-map-entry-sub">
          已点亮 {{ litDynastyCount }}/10 个朝代 · 拖动缩放看疆域、都城与大事
        </span>
      </span>
      <span class="history-map-entry-arrow" aria-hidden="true">›</span>
    </button>

    <button
      v-if="lifeEntry && !sessionActive"
      type="button"
      class="history-map-entry"
      @click="openRoute(`/subjects/${subjectCode}/life`)"
    >
      <span class="history-map-entry-icon"><ModuleIconSvg :name="iconFor(subject?.icon ?? subjectCode)" :size="26" /></span>
      <span class="history-map-entry-copy">
        <span class="history-map-entry-title">生活小剧场 · {{ lifeEntry.label }}</span>
        <span class="history-map-entry-sub">{{ lifeEntry.sub }}</span>
      </span>
      <span class="history-map-entry-arrow" aria-hidden="true">›</span>
    </button>

    <!-- 复合学科（数学 / 地理）：展示学科下属的多个交互模块卡片 -->
    <section v-if="!isGenericQuizSubject" class="subject-modules-section" aria-label="学科功能模块">
      <div class="section-heading">
        <h2>本学科探索模块</h2>
        <span class="section-meta">共 {{ subject?.modules.length ?? 0 }} 个专题模块</span>
      </div>
      <SceneStage :scene-id="sceneForSubject(subjectCode).id" compact />
      <SceneMission v-if="subjectCode === 'math'" subject-code="math" :result="null" />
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
      <div v-if="!sessionActive" class="quiz-lobby">
        <div class="quiz-main-card">
          <div class="quiz-main-copy">
            <h2>{{ subjectProgress.rounds > 0 ? '继续练习' : '开始练习' }}</h2>
            <p>
              本学段 {{ filteredQuestions.length }} 题可选 · 每轮 8 题 · 约 3 分钟
              <span v-if="subjectProgress.rounds > 0">
                · 已练 {{ subjectProgress.rounds }} 轮，答对 {{ subjectProgress.correct }} 题
              </span>
            </p>
          </div>
          <button
            v-if="hasSavedSession"
            type="button"
            class="btn-cosmic btn-gold quiz-start-btn"
            @click="restoreSession"
          >
            <ControlIconSvg name="play" :size="16" />
            <span>继续本轮练习</span>
          </button>
          <button
            v-else
            type="button"
            class="btn-cosmic btn-gold quiz-start-btn"
            :disabled="loadingQuestions || rawQuestions.length === 0"
            @click="startQuiz()"
          >
            <ControlIconSvg name="play" :size="16" />
            <span>{{ filteredQuestions.length > 0 ? '开始本轮练习' : '使用全部题目练习' }}</span>
          </button>
        </div>

        <SceneStage :scene-id="sceneForSubject(subjectCode).id" compact />

        <div class="segmented" role="tablist" aria-label="学段范围">
          <button type="button" role="tab" class="segmented-item" :aria-selected="scopeMode === 'grade'" :class="{ active: scopeMode === 'grade' }" @click="scopeMode = 'grade'">本学段</button>
          <button type="button" role="tab" class="segmented-item" :aria-selected="scopeMode === 'all'" :class="{ active: scopeMode === 'all' }" @click="scopeMode = 'all'">全部年级</button>
        </div>
        <div class="segmented" role="tablist" aria-label="难度筛选">
          <button
            v-for="item in [
              { key: 'all', label: '全部' },
              { key: 'starter', label: '启蒙' },
              { key: 'medium', label: '进阶' },
              { key: 'master', label: '挑战' },
            ] as const"
            :key="item.key"
            type="button"
            role="tab"
            class="segmented-item"
            :aria-selected="tierFilter === item.key"
            :class="{ active: tierFilter === item.key }"
            @click="tierFilter = item.key"
          >
            {{ item.label }}
          </button>
        </div>

        <div v-if="loadingQuestions" class="quiz-empty-note">正在加载最新题库…</div>
        <div v-else-if="filteredQuestions.length === 0" class="quiz-empty-note">
          当前学段与难度组合暂无题目，切换到「全部年级」或换个难度即可练习。
        </div>
        <section v-else class="topic-section" aria-label="知识专题">
          <div class="section-heading">
            <h2>知识专题</h2>
            <span class="section-meta">掌握环 = 已答对 / 专题题数</span>
          </div>
          <ul class="topic-list">
            <li v-for="topic in topicGroups" :key="topic.kind" class="topic-row">
              <span
                class="topic-ring"
                :style="{ '--ring-pct': `${topic.total === 0 ? 0 : Math.round((topic.mastered / topic.total) * 100)}%` }"
                aria-hidden="true"
              ></span>
              <span class="topic-name">{{ topic.label }}</span>
              <span class="topic-count">{{ topic.mastered }}/{{ topic.total }} 题</span>
            </li>
          </ul>
        </section>
      </div>

      <!-- 答题进行中 -->
      <div
        v-else-if="!finished && activeQuestion"
        class="quiz-arena-card"
        :class="{ 'has-next-dock': selectedIndex !== null }"
      >
        <div class="arena-top-bar">
          <span class="arena-subject">{{ subject?.name }} · {{ TIER_LABELS[activeQuestion.tier] }}</span>
          <span class="arena-progress">
            第 <strong>{{ currentIndex + 1 }}</strong> / {{ sessionQuestions.length }} 题 · 已答对
            <strong>{{ correctCount }}</strong>
          </span>
          <button type="button" class="btn-soft arena-exit-btn" @click="exitConfirmOpen = true">退出</button>
        </div>
        <div class="arena-progress-track" role="progressbar" :aria-valuenow="currentIndex + 1" :aria-valuemax="sessionQuestions.length">
          <span class="arena-progress-fill" :style="{ width: `${((currentIndex + (selectedIndex !== null ? 1 : 0)) / sessionQuestions.length) * 100}%` }"></span>
        </div>

        <h2 :key="currentIndex" class="arena-prompt arena-slide-in">{{ activeQuestion.prompt }}</h2>

        <SceneMission
          :key="`mission-${currentIndex}`"
          :subject-code="subjectCode"
          :result="selectedIndex === null ? null : selectedIndex === activeQuestion.correctIndex"
          :spoken-line="selectedIndex === null ? null : activeQuestion.options[selectedIndex]"
          :stuck="stuck"
          :hint-open="showHint && selectedIndex === null"
          :picked-option="selectedIndex === null ? null : activeQuestion.options[selectedIndex]"
        />

        <div :key="`opt-${currentIndex}`" class="arena-options arena-slide-in">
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
            <span v-if="selectedIndex !== null && idx === activeQuestion.correctIndex" class="option-mark is-ok">
              <ControlIconSvg name="check" :size="16" /> 答对了
            </span>
            <span v-else-if="selectedIndex === idx" class="option-mark">看看解析</span>
          </button>
        </div>

        <div class="arena-actions">
          <button v-if="selectedIndex === null && !showHint" type="button" class="btn-soft" @click="showHint = true">
            需要一点提示
          </button>
          <p v-if="showHint && selectedIndex === null" class="arena-hint">提示：{{ activeQuestion.hint }}</p>
        </div>

        <div v-if="selectedIndex !== null" ref="feedbackRef" class="arena-feedback arena-slide-in motion-select">
          <p class="feedback-title" :class="selectedIndex === activeQuestion.correctIndex ? 'ok' : 'encourage'">
            {{
              selectedIndex === activeQuestion.correctIndex
                ? '这一步对上了，看看解析怎么说：'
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
        <div class="summary-stars motion-complete" :aria-label="`本轮获得 ${summaryStars} 颗星`">
          <span v-for="i in 3" :key="i" class="summary-star" :class="{ lit: i <= summaryStars }">
            <ControlIconSvg name="star" :size="34" />
          </span>
        </div>
        <h2>{{ summaryMessage }}</h2>
        <XingyaCompanion
          v-if="math24.settings.sceneCompanionEnabled"
          class="summary-companion"
          :mood="summaryCompanion.mood"
          :line="summaryCompanion.line"
          :size="60"
        />
        <p class="summary-stat">
          共完成 <strong>{{ sessionQuestions.length }}</strong> 题，答对 <strong>{{ correctCount }}</strong> 题
          · 已掌握本学科 {{ masteredPct }}%
        </p>
        <section v-if="wrongQuestions.length > 0" class="summary-wrong" aria-label="本轮错题">
          <h3>本轮错题 {{ wrongQuestions.length }} 道</h3>
          <details v-for="q in wrongQuestions" :key="q.id" class="summary-wrong-item">
            <summary>{{ q.prompt }}</summary>
            <p class="summary-wrong-answer">正确答案：{{ q.options[q.correctIndex] }}</p>
            <p class="summary-wrong-explain">{{ q.explanation }}</p>
          </details>
        </section>
        <div class="summary-actions">
          <button v-if="wrongQuestions.length > 0" type="button" class="btn-cosmic btn-gold" @click="startQuiz(wrongQuestions)">
            只重练错题
          </button>
          <button type="button" class="btn-cosmic" :class="{ 'btn-gold': wrongQuestions.length === 0 }" @click="startQuiz()">
            再来一轮
          </button>
          <button
            v-if="subjectCode === 'history' && wrongQuestions.length > 0"
            type="button"
            class="btn-soft"
            @click="openRoute('/subjects/history/map')"
          >
            去地图看看这个朝代
          </button>
          <button type="button" class="btn-soft" @click="exitQuiz">返回学科页</button>
        </div>
      </div>
    </section>

    <div v-if="exitConfirmOpen" class="grade-drawer-backdrop" @click.self="exitConfirmOpen = false">
      <div class="grade-drawer" role="dialog" aria-modal="true" aria-label="退出本轮练习">
        <div class="grade-drawer-head"><h2>先休息一下？</h2></div>
        <p class="exit-confirm-text">本轮进度已经保存，回来点「继续本轮练习」就能接着答。</p>
        <div class="exit-confirm-actions">
          <button type="button" class="btn-cosmic btn-gold quiz-start-btn" @click="exitConfirmOpen = false">继续答题</button>
          <button type="button" class="btn-soft arena-exit-btn" @click="exitQuiz">保存并退出</button>
        </div>
      </div>
    </div>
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

/* PR A：无框大标题 + 学科识别（覆盖旧 Hero 卡套娃） */
.subject-hero {
  position: relative;
  background: none;
  border: none;
  border-radius: 0;
  padding: var(--ss-space-2) var(--ss-space-1) 0;
  gap: var(--ss-space-3);
  overflow: hidden;
}
.subject-hero::after {
  content: '';
  position: absolute;
  inset: auto -10% -70% 45%;
  height: 180px;
  background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--sub-accent) 16%, transparent) 0 2px, transparent 2px 14px);
  opacity: 0.55;
  pointer-events: none;
}
.subject-hero[data-subject='biology']::after { background: repeating-radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--sub-accent) 18%, transparent) 0 2px, transparent 2px 16px); }
.subject-hero[data-subject='history']::after { background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--sub-accent) 18%, transparent) 0 2px, transparent 2px 18px); }
.subject-hero[data-subject='chinese']::after { background: repeating-linear-gradient(0deg, color-mix(in srgb, var(--sub-accent) 16%, transparent) 0 2px, transparent 2px 16px); }
.subject-hero[data-subject='english']::after { background: repeating-radial-gradient(circle at 70% 40%, color-mix(in srgb, var(--sub-accent) 16%, transparent) 0 3px, transparent 3px 20px); }
.subject-hero-icon { width: 52px; height: 52px; border-radius: var(--ss-radius-md); }
.subject-grade-pill {
  min-height: 44px;
  cursor: pointer;
  color: var(--text-primary);
  border-color: color-mix(in srgb, var(--sub-accent) 55%, var(--border-soft));
}
.subject-hero-meta { color: var(--sub-accent); font-weight: var(--ss-weight-bold); }
.grade-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--ss-z-confetti);
  background: var(--surface-backdrop);
  display: grid;
  align-items: end;
}
.grade-drawer {
  background: var(--surface-overlay);
  border-radius: var(--ss-radius-xl) var(--ss-radius-xl) 0 0;
  padding: var(--ss-inset-card) var(--ss-inset-card) calc(var(--ss-inset-card) + env(safe-area-inset-bottom, 0px));
  display: grid;
  gap: var(--ss-space-4);
}
.grade-drawer-head { display: flex; align-items: center; justify-content: space-between; }
.grade-drawer-head h2 { margin: 0; font-size: var(--ss-font-size-lg); color: var(--text-primary); }
.grade-drawer-close { min-height: 44px; }
.grade-chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--ss-space-2); }
.grade-chip.active { background: var(--sub-accent); border-color: var(--sub-accent); }
.quiz-lobby { display: grid; gap: var(--ss-space-3); }
.quiz-main-card {
  background: var(--surface-card);
  border: 1px solid var(--border-soft);
  border-left: var(--ss-space-1) solid var(--sub-accent);
  border-radius: var(--ss-radius-lg);
  padding: var(--ss-inset-card);
  display: grid;
  gap: var(--ss-space-3);
}
.quiz-main-copy h2 { margin: 0; font-size: var(--ss-font-size-2xl); color: var(--text-primary); }
.quiz-main-copy p { margin: var(--ss-space-1) 0 0; color: var(--text-secondary); font-size: var(--ss-font-size-sm); line-height: var(--ss-leading-snug); }
.quiz-start-btn { width: 100%; min-height: 52px; justify-content: center; font-size: var(--ss-font-size-lg); font-weight: var(--ss-weight-extrabold); }
.segmented {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: var(--ss-space-hairline);
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-md);
  padding: var(--ss-space-hairline);
}
.segmented-item {
  min-height: 44px;
  border: none;
  border-radius: var(--ss-radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  cursor: pointer;
  white-space: nowrap;
}
.segmented-item.active {
  background: var(--surface-card);
  color: var(--text-primary);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sub-accent) 65%, var(--border-soft));
}
.topic-section { display: grid; gap: var(--ss-space-2); }
.topic-list {
  list-style: none;
  margin: 0;
  padding: 0;
  background: var(--surface-card);
  border: 1px solid var(--border-soft);
  border-radius: var(--ss-radius-lg);
  overflow: hidden;
}
.topic-row {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  min-height: 52px;
  padding: var(--ss-space-2) var(--ss-space-4);
}
.topic-row + .topic-row { border-top: 1px solid var(--border-soft); }
.topic-ring {
  width: 26px;
  height: 26px;
  border-radius: var(--ss-radius-pill);
  background: conic-gradient(var(--sub-accent) var(--ring-pct, 0%), var(--surface-sunken) 0);
  mask: radial-gradient(circle, transparent 58%, black 60%);
  flex-shrink: 0;
}
.topic-name { flex: 1; color: var(--text-primary); font-weight: var(--ss-weight-semibold); }
.topic-count { color: var(--text-secondary); font-size: var(--ss-font-size-sm); }
.history-map-entry {
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: var(--ss-space-3);
  border-color: var(--border-soft);
  border-left: var(--ss-space-1) solid var(--sub-accent);
  border-radius: var(--ss-radius-lg);
}
.history-map-entry-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--ss-radius-md);
  background: var(--sub-icon-bg);
  color: var(--text-on-brand);
  display: grid;
  place-items: center;
}
.history-map-entry-copy { display: grid; gap: var(--ss-space-hairline); }
.history-map-entry-arrow { font-size: var(--ss-font-size-2xl); color: var(--text-secondary); }
@media (min-width: 720px) {
  .quiz-main-card { grid-template-columns: 1fr auto; align-items: center; }
  .quiz-start-btn { width: auto; padding-inline: var(--ss-space-6); }
  .grade-drawer { max-width: 560px; margin: 0 auto; width: 100%; }
}

/* PR B：答题场反馈与动效 */
.quiz-arena-card { border-radius: var(--ss-radius-lg); gap: var(--ss-space-3); }
.arena-subject { font-weight: var(--ss-weight-bold); color: var(--sub-accent); }
.arena-progress-track {
  height: var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-sunken);
  overflow: hidden;
}
.arena-progress-fill {
  display: block;
  height: 100%;
  border-radius: var(--ss-radius-pill);
  background: var(--sub-accent);
  transition: width var(--ss-duration-base) var(--ss-easing-standard);
}
.arena-prompt { font-size: var(--ss-font-size-lg); line-height: var(--ss-leading-relaxed); }
.arena-options { grid-template-columns: 1fr; gap: var(--ss-space-2); }
.arena-option-btn {
  min-height: 52px;
  border-radius: var(--ss-radius-md);
  transition: transform var(--ss-duration-fast) var(--ss-easing-standard), border-color var(--ss-duration-fast) var(--ss-easing-standard), background var(--ss-duration-fast) var(--ss-easing-standard);
}
.arena-option-btn:active:not(:disabled) { transform: scale(0.98); border-color: var(--sub-accent); }
.arena-option-btn:disabled { opacity: 1; color: var(--text-primary); cursor: default; }
.arena-option-btn.is-correct { animation: arena-pop 320ms var(--ss-easing-standard); }
.arena-option-btn.is-wrong { animation: arena-nudge 320ms var(--ss-easing-standard); }
.option-letter { background: color-mix(in srgb, var(--sub-accent) 18%, var(--surface-card)); color: var(--text-primary); }
.option-text { flex: 1; }
.option-mark {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-hairline);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
  color: var(--text-secondary);
  white-space: nowrap;
}
.option-mark.is-ok { color: var(--status-success-text); }
.arena-slide-in { animation: arena-slide 220ms var(--ss-easing-standard); }
@keyframes arena-slide { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: none; } }
@keyframes arena-pop { 0% { transform: scale(1); } 40% { transform: scale(1.02); } 100% { transform: scale(1); } }
@keyframes arena-nudge { 0%, 100% { transform: none; } 30% { transform: translateX(-3px); } 65% { transform: translateX(3px); } }
.exit-confirm-text { margin: 0; color: var(--text-secondary); line-height: var(--ss-leading-snug); }
.exit-confirm-actions { display: grid; gap: var(--ss-space-2); }
@media (prefers-reduced-motion: reduce) {
  .arena-slide-in, .arena-option-btn.is-correct, .arena-option-btn.is-wrong { animation: arena-fade 150ms linear; }
  .arena-progress-fill { transition: none; }
}
@keyframes arena-fade { from { opacity: 0; } to { opacity: 1; } }
@media (min-width: 720px) {
  .arena-options { grid-template-columns: 1fr 1fr; }
  .arena-prompt { font-size: var(--ss-font-size-2xl); }
}

/* PR C：结算激励与错题回流 */
.quiz-summary-card { border-radius: var(--ss-radius-lg); text-align: left; justify-items: stretch; }
.summary-companion { justify-content: center; }
.summary-stars { display: flex; gap: var(--ss-space-2); justify-content: center; }
.summary-star { color: var(--text-muted); opacity: 0.45; }
.summary-star.lit { color: var(--accent-gold); opacity: 1; animation: arena-pop 420ms var(--ss-easing-standard); }
.quiz-summary-card h2 { margin: 0; text-align: center; font-size: var(--ss-font-size-2xl); color: var(--text-primary); }
.summary-stat { text-align: center; }
.summary-wrong { display: grid; gap: var(--ss-space-2); }
.summary-wrong h3 { margin: 0; font-size: var(--ss-font-size-lg); color: var(--text-primary); }
.summary-wrong-item {
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
  border-left: var(--ss-space-1) solid var(--sub-accent);
  border-radius: var(--ss-radius-md);
  padding: var(--ss-space-3) var(--ss-space-4);
}
.summary-wrong-item summary {
  min-height: 44px;
  display: flex;
  align-items: center;
  cursor: pointer;
  color: var(--text-primary);
  font-weight: var(--ss-weight-semibold);
  line-height: var(--ss-leading-snug);
}
.summary-wrong-answer { margin: var(--ss-space-2) 0 0; color: var(--status-success-text); font-weight: var(--ss-weight-bold); }
.summary-wrong-explain { margin: var(--ss-space-1) 0 0; color: var(--text-secondary); line-height: var(--ss-leading-relaxed); }
.summary-actions { display: grid; gap: var(--ss-space-2); }
.summary-actions button { min-height: 52px; width: 100%; }
@media (prefers-reduced-motion: reduce) { .summary-star.lit { animation: arena-fade 150ms linear; } }
</style>
