<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { contentCatalog, ensureContentModule, isContentModuleLoaded } from '@/application/contentCatalog';
import { isMastered, loadMastery } from '@/core/puzzles/masteryCheck';
import { formatPuzzleDuration, loadPuzzleStats } from '@/core/puzzles/puzzleStats';
import { sharedActivityCache } from '@/stores';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { DIFFICULTY_LABELS, buildParentReport, type ModuleShare } from '@/core/report/parentReport';
import { DIFFICULTY_LIST } from '@/data/math24/difficulties';
import { useArcadeStore } from '@/stores/useArcadeStore';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import { loadSubjectProgress } from '@/core/subjects/subjectProgress';
import { loadLifeState } from '@/core/life/lifeTheatre';
import { LIFE_TASKS } from '@/core/life/lifeTasks';

const math24 = useMath24Store();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();
const arcade = useArcadeStore();

/**
 * 家长报告页（第 ② 项）：只负责从各 store 取数并调用第 ① 项的纯函数聚合，
 * 打开即算，不缓存。口径小字与隐私文案见模板底部。
 */
/**
 * 思维动画馆统计（第 15 项）只存本机 localStorage，打开面板时现读：
 * 听讲次数/时长（starsprout.puzzle.stats.v1）、听完（seen）、掌握
 * （mastery）三个键分开；听完/掌握只数题库里还在的例题。
 * 题库分片在档案路由未预加载，挂载时补齐，补齐前总数暂按 0、随后自动重算。
 */
const puzzleStats = ref(loadPuzzleStats());
const subjectProgress = ref(loadSubjectProgress());
const lifeState = ref(loadLifeState());
const lifeFamilyDone = computed(
  () => LIFE_TASKS.filter((t) => t.family && lifeState.value.tasksDone.includes(t.id)).length,
);
const SUBJECT_NAMES: Record<string, string> = { chinese: '语文', english: '英语', history: '历史', chemistry: '化学', biology: '生物' };
const subjectRows = computed(() =>
  Object.entries(subjectProgress.value)
    .filter(([, v]) => v.rounds > 0)
    .map(([code, v]) => ({ code, name: SUBJECT_NAMES[code] ?? code, ...v })),
);
const puzzleMastery = ref(loadMastery());
const seenPuzzleIds = ref<string[]>([]);

onMounted(() => {
  puzzleStats.value = loadPuzzleStats();
  subjectProgress.value = loadSubjectProgress();
  lifeState.value = loadLifeState();
  puzzleMastery.value = loadMastery();
  void sharedActivityCache.loadSeenPuzzleIds().then((ids) => {
    seenPuzzleIds.value = ids;
  });
  void ensureContentModule('puzzles').catch(() => {
    // 题库分片加载失败时总数保持 0，听讲次数/时长仍可正常显示。
  });
});

const puzzleLearningInput = computed(() => {
  const bank = isContentModuleLoaded('puzzles') ? contentCatalog.puzzles.bank : [];
  return {
    totalListens: puzzleStats.value.totalListens,
    totalDurationMs: puzzleStats.value.totalDurationMs,
    byGrade: puzzleStats.value.byGrade,
    byTopic: puzzleStats.value.byTopic,
    seenCount: bank.filter((item) => seenPuzzleIds.value.includes(item.id)).length,
    masteredCount: bank.filter((item) => isMastered(puzzleMastery.value, item.id)).length,
    totalProblems: bank.length,
  };
});

const report = computed(() =>
  buildParentReport({
    profile: math24.profile,
    history: math24.history,
    reviewBank: math24.reviewBank,
    quizStats: {
      science: science.quizStats,
      world: world.quizStats,
      cosmos: cosmos.quizStats,
    },
    arcade: arcade.stats,
    achievements: math24.achievements,
    puzzles: puzzleLearningInput.value,
  }),
);

/** 任一模块有过记录即视为有数据；全新档案显示空态横幅，各块仍按 0 渲染。 */
const hasAnyData = computed(
  () =>
    math24.profile.totalSolved > 0 ||
    math24.history.length > 0 ||
    math24.reviewBank.length > 0 ||
    math24.achievements.length > 0 ||
    report.value.modules.some((entry) => entry.count > 0) ||
    report.value.puzzleLearning.seenCount > 0 ||
    report.value.puzzleLearning.masteredCount > 0,
);

/** 年级/专题分布：有记录的行照常展示，零行折叠为一行（呈现层，不动口径）。 */
const nonzeroGradeRows = computed(() => report.value.puzzleLearning.byGrade.filter((item) => item.listens > 0));
const zeroGradeLabel = computed(() =>
  report.value.puzzleLearning.byGrade
    .filter((item) => item.listens === 0)
    .map((item) => `${item.grade} 年级`)
    .join('、'),
);
const nonzeroTopicRows = computed(() => report.value.puzzleLearning.byTopic.filter((item) => item.listens > 0));
const zeroTopicLabel = computed(() =>
  report.value.puzzleLearning.byTopic
    .filter((item) => item.listens === 0)
    .map((item) => item.topic)
    .join('、'),
);

const masteryRateText = computed(() =>
  report.value.review.masteryRate === null ? '暂无错题' : `${Math.round(report.value.review.masteryRate * 100)}%`,
);

/** 今日目标进度环：r=26，周长约 163.36。 */
const RING_CIRCUMFERENCE = 2 * Math.PI * 26;
const goalProgress = computed(() =>
  report.value.dailyGoal <= 0 ? 0 : Math.min(1, report.value.todaySolved / report.value.dailyGoal),
);
const ringDashOffset = computed(() => RING_CIRCUMFERENCE * (1 - goalProgress.value));

function moduleCountText(entry: ModuleShare): string {
  if (entry.id === 'arcade') return `${entry.count} 局`;
  if (entry.id === 'puzzles') return `${entry.count} 次`;
  return `${entry.count} 题`;
}

function formatUnlockDate(ts: number): string {
  return new Date(ts).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}

</script>

<template>
  <div class="glass-panel parent-report-panel" :class="{ 'is-empty': !hasAnyData }" data-testid="parent-report-panel">
    <div v-if="!hasAnyData" class="report-empty" data-testid="report-empty" role="status">
      还没有可以汇总的学习记录，先去玩一局 24 点吧！
    </div>

    <!-- 1. 打卡与目标 -->
    <section class="report-section" data-testid="report-checkin" aria-label="打卡与目标">
      <h3 class="section-title">
        <ControlIconSvg name="flame" :size="18" />
        打卡与目标
      </h3>
      <div class="report-checkin-grid">
        <div class="report-streak">
          <div class="report-big-num">{{ report.streakDays }}</div>
          <div class="report-caption">连续打卡天数</div>
        </div>
        <div class="report-week-grid" role="list" aria-label="本周打卡">
          <div
            v-for="day in report.checkinDays"
            :key="day.date"
            class="report-day-cell"
            :class="{ checked: day.checkedIn, today: day.isToday }"
            role="listitem"
          >
            <span class="report-day-date">{{ day.date.slice(5) }}</span>
            <ControlIconSvg v-if="day.checkedIn" name="check" :size="14" />
            <span v-else class="report-day-empty">·</span>
            <span v-if="day.isToday" class="report-day-today">今天</span>
          </div>
        </div>
        <div class="report-goal">
          <svg
            class="report-ring"
            viewBox="0 0 64 64"
            role="img"
            :aria-label="`今日目标 ${report.todaySolved}/${report.dailyGoal}`"
          >
            <circle class="report-ring-track" cx="32" cy="32" r="26" />
            <circle
              class="report-ring-value"
              cx="32"
              cy="32"
              r="26"
              :stroke-dasharray="RING_CIRCUMFERENCE"
              :stroke-dashoffset="ringDashOffset"
            />
          </svg>
          <div class="report-goal-text">
            <strong>{{ report.todaySolved }}/{{ report.dailyGoal }}</strong>
            <span class="report-caption">今日目标</span>
          </div>
        </div>
      </div>
      <p v-if="report.makeupAvailable" class="report-note" data-testid="report-makeup">
        上次断签了，本周还有一次补签机会，玩一局就能补上。
      </p>
      <p class="report-note">
        本周打卡 {{ report.checkinCount }} 天（{{ report.weekStart.slice(5) }} ~ {{ report.weekEnd.slice(5) }}）。
      </p>
      <p class="report-footnote">口径：打卡 = 当天至少做对 1 道 24 点题。</p>
    </section>

<!-- 2. 本周 24 点小结（移动端优化：提前到打卡之后，家长先看本周） -->
    <section class="report-section" data-testid="report-week" aria-label="本周 24 点小结">
      <h3 class="section-title">
        <ControlIconSvg name="clipboard" :size="18" />
        本周 24 点小结
      </h3>
      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val">{{ report.week.sessions }}</div>
          <div class="stat-box-label">本周局数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-emerald)">{{ report.week.solved }}</div>
          <div class="stat-box-label">做对题数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-gold-bright)">{{ report.week.bestScore }}</div>
          <div class="stat-box-label">最高分</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-cyan)">{{ report.week.bestCombo }}</div>
          <div class="stat-box-label">最高连击</div>
        </div>
      </div>
      <p class="report-footnote">
        本周 = 过去 7 天（{{ report.weekStart.slice(5) }} ~ {{ report.weekEnd.slice(5) }}），只按对局完成时间统计。
      </p>
    </section>

    <!-- 3. 错题掌握 -->
    <section class="report-section" data-testid="report-review" aria-label="错题掌握">
      <h3 class="section-title">
        <ControlIconSvg name="book" :size="18" />
        错题掌握
      </h3>
      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val">{{ report.review.total }}</div>
          <div class="stat-box-label">错题总数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-emerald)">{{ report.review.mastered }}</div>
          <div class="stat-box-label">已掌握</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-orange)">{{ report.review.pending }}</div>
          <div class="stat-box-label">待复习</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-danger)">{{ report.review.dueToday }}</div>
          <div class="stat-box-label">今日到期</div>
        </div>
      </div>
      <p class="report-line">
        掌握率 <strong>{{ masteryRateText }}</strong>
      </p>
      <ul class="report-diff-list">
        <li v-for="item in DIFFICULTY_LIST" :key="item.id" class="report-diff-row">
          <span>{{ DIFFICULTY_LABELS[item.id] }}</span>
          <strong>{{ report.review.byDifficulty[item.id] }} 道待复习</strong>
        </li>
      </ul>
      <p class="report-footnote">口径：掌握 = 错题复习连续答对 2 次；收藏题不算错题，不进复习排期。</p>
    </section>

    <!-- 4. 各模块游玩分布 -->
    <section class="report-section" data-testid="report-modules" aria-label="各模块游玩分布">
      <h3 class="section-title">
        <ControlIconSvg name="chart" :size="18" />
        各模块游玩分布
      </h3>
      <ul class="report-module-list">
        <li v-for="entry in report.modules" :key="entry.id" class="report-module-row">
          <span class="report-module-title">{{ entry.title }}</span>
          <span class="report-module-bar" aria-hidden="true">
            <span
              v-if="entry.hasStats"
              class="report-module-fill"
              :style="{ width: `${Math.round(entry.share * 100)}%` }"
            />
          </span>
          <span class="report-module-count">{{ moduleCountText(entry) }}</span>
          <span v-if="entry.hasStats" class="report-module-share">{{ Math.round(entry.share * 100) }}%</span>
        </li>
      </ul>
      <p class="report-footnote">
        累计占比：各模块累计答题 / 局数 / 听讲次数占全部模块的比例；思维动画馆按听讲次数计。
      </p>
    </section>

    <!-- 5. 思维动画馆学习 -->
    <section class="report-section" data-testid="report-puzzles" aria-label="思维动画馆学习">
      <h3 class="section-title">
        <ControlIconSvg name="sparkle" :size="18" />
        思维动画馆学习
      </h3>
      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val">{{ report.puzzleLearning.totalListens }}</div>
          <div class="stat-box-label">听讲次数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-cyan)">
            {{ formatPuzzleDuration(report.puzzleLearning.totalDurationMs) }}
          </div>
          <div class="stat-box-label">累计听讲时长</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-emerald)">
            {{ report.puzzleLearning.seenCount }}/{{ report.puzzleLearning.totalProblems }}
          </div>
          <div class="stat-box-label">已听完例题</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-gold-bright)">
            {{ report.puzzleLearning.masteredCount }}/{{ report.puzzleLearning.totalProblems }}
          </div>
          <div class="stat-box-label">已掌握例题</div>
        </div>
      </div>
      <p v-if="report.puzzleLearning.totalListens === 0" class="report-note" data-testid="report-puzzles-empty">
        还没有听讲记录，去思维动画馆完整听完一题讲解，这里就会有统计。
      </p>
      <template v-else>
        <ul class="report-diff-list" data-testid="report-puzzles-by-grade">
          <li v-for="item in nonzeroGradeRows" :key="item.grade" class="report-diff-row">
            <span>{{ item.grade }} 年级</span>
            <strong>{{ item.listens }} 次 · {{ formatPuzzleDuration(item.durationMs) }}</strong>
          </li>
          <li v-if="zeroGradeLabel" class="report-diff-row report-diff-row-zero">
            <span>{{ zeroGradeLabel }}</span>
            <strong>0 次 · {{ formatPuzzleDuration(0) }}</strong>
          </li>
        </ul>
        <ul class="report-diff-list" data-testid="report-puzzles-by-topic">
          <li v-for="item in nonzeroTopicRows" :key="item.topic" class="report-diff-row">
            <span>{{ item.topic }}</span>
            <strong>{{ item.listens }} 次 · {{ formatPuzzleDuration(item.durationMs) }}</strong>
          </li>
          <li v-if="zeroTopicLabel" class="report-diff-row report-diff-row-zero">
            <span>{{ zeroTopicLabel }}</span>
            <strong>0 次 · {{ formatPuzzleDuration(0) }}</strong>
          </li>
        </ul>
      </template>
      <p class="report-footnote">
        口径：听讲次数 = 连续播放完整听完一题讲解的次数（重听重复计数，手动翻到最后一步不算）；时长 =
        累计讲解播放时长（不含暂停和检查点等待）。听完与掌握分开看：听完 = 听完过的例题，掌握 = 讲完后 3
        道变式小题全对的例题。
      </p>
    </section>


    <!-- 学科精练聚合（语文/英语/历史/化学/生物，本地聚合） -->
    <section v-if="subjectRows.length > 0" class="report-section" data-testid="report-subjects" aria-label="学科精练">
      <h3 class="section-title">
        <ControlIconSvg name="book" :size="18" />
        学科精练
      </h3>
      <ul class="report-diff-list">
        <li v-for="row in subjectRows" :key="row.code" class="report-diff-row">
          <span>{{ row.name }}</span>
          <strong>
            {{ row.rounds }} 轮 · 答对 {{ row.correct }}/{{ row.answered }} · 已掌握 {{ row.correctIds.length }} 题
            <template v-if="row.wrongIds.length > 0">· 待巩固 {{ row.wrongIds.length }} 题</template>
          </strong>
        </li>
      </ul>
      <p class="report-footnote">口径：已掌握 = 曾答对的去重题数；待巩固 = 历史错题中尚未答对的题数，可在学科页重练错题。</p>
    </section>

    <!-- 生活小剧场聚合（本地） -->
    <section
      v-if="lifeState.completed.length > 0 || lifeState.tasksDone.length > 0"
      class="report-section"
      data-testid="report-life"
      aria-label="生活小剧场"
    >
      <h3 class="section-title">
        <ControlIconSvg name="book" :size="18" />
        生活小剧场
      </h3>
      <p class="report-line">
        已完成生活情景 <strong>{{ lifeState.completed.length }}</strong> 个 · 生活任务
        <strong>{{ lifeState.tasksDone.length }}</strong> 张 · 亲子小任务完成
        <strong>{{ lifeFamilyDone }}</strong> 张
      </p>
      <p class="report-footnote">口径：生活情景与任务只记录完成与否，存于本机；亲子任务可选，不强制、不打卡。</p>
    </section>

    <!-- 6. 成就 -->
    <section class="report-section" data-testid="report-achievements" aria-label="成就">
      <h3 class="section-title">
        <ControlIconSvg name="medal" :size="18" />
        成就
      </h3>
      <p class="report-line">
        已解锁 <strong>{{ report.unlockedAchievements }}/{{ report.totalAchievements }}</strong> 枚
      </p>
      <p v-if="report.latestAchievement" class="report-line" data-testid="report-latest-achievement">
        最近解锁：<strong>{{ report.latestAchievement.title }}</strong>
        <span class="report-caption">（{{ formatUnlockDate(report.latestAchievement.unlockedAt) }}）</span>
      </p>
      <p v-else class="report-line">还没有解锁勋章，去玩一局吧。</p>
    </section>

    <!-- 隐私说明 -->
    <footer class="report-privacy" data-testid="report-privacy">
      <p>游客模式数据只保存在这台设备；自部署版绑定家长账号后，仅同步档案、学期计划、学习聚合与错题收藏编号。</p>
    </footer>
  </div>
</template>

<style scoped>
.parent-report-panel {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-3);
  animation: parent-report-fade var(--ss-duration-fast) var(--ss-easing-standard);
}

/** 减弱动效下仍只用最短档淡入（120ms ≤ 150ms），不做位移与缩放。 */
body.reduced-motion .parent-report-panel {
  animation-duration: var(--ss-duration-fast);
}

@keyframes parent-report-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.report-empty {
  padding: var(--ss-space-4) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  border: 1px dashed var(--border-soft);
  background: var(--surface-inverse);
  color: var(--text-muted);
  text-align: center;
  font-size: var(--ss-font-size-base);
}

.report-section {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-inverse);
}

.report-checkin-grid {
  display: flex;
  align-items: center;
  gap: var(--ss-space-4);
  flex-wrap: wrap;
}

.report-streak {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 72px;
}

.report-big-num {
  color: var(--accent-orange);
  font-size: var(--ss-font-size-3xl);
  font-weight: var(--ss-weight-black);
  line-height: var(--ss-leading-tight);
}

.report-caption {
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
}

.report-week-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(36px, 1fr));
  gap: var(--ss-space-1);
  flex: 1 1 280px;
}

.report-day-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ss-space-hairline);
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-hairline);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
}

.report-day-cell.checked {
  border-color: var(--accent-emerald);
  background: var(--accent-emerald-soft);
  color: var(--accent-emerald);
}

.report-day-cell.today {
  outline: 2px solid var(--accent-cyan);
  outline-offset: -2px;
}

.report-day-date {
  font-weight: var(--ss-weight-bold);
}

.report-day-empty {
  line-height: var(--ss-leading-none);
}

.report-day-today {
  color: var(--accent-cyan);
  font-size: var(--ss-font-size-xs);
  font-weight: var(--ss-weight-bold);
}

.report-goal {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  flex-shrink: 0;
}

.report-ring {
  width: 64px;
  height: 64px;
  transform: rotate(-90deg);
}

.report-ring-track {
  fill: none;
  stroke: var(--surface-sunken);
  stroke-width: 6;
}

.report-ring-value {
  fill: none;
  stroke: var(--accent-emerald);
  stroke-width: 6;
  stroke-linecap: round;
  transition: stroke-dashoffset var(--transition-fast);
}

.report-goal-text {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: var(--ss-font-size-sm);
}

.report-goal-text strong {
  color: var(--accent-gold);
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-black);
  line-height: var(--ss-leading-tight);
}

.report-note {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.report-footnote {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--ss-font-size-xs);
  line-height: var(--ss-leading-snug);
}

.report-line {
  margin: 0;
  font-size: var(--ss-font-size-base);
}

.report-diff-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.report-diff-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  padding: var(--ss-space-2) 0;
  border-bottom: 1px solid var(--border-soft);
  font-size: var(--ss-font-size-sm);
}

.report-diff-row:last-child {
  border-bottom: 0;
}

.report-module-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.report-module-row {
  display: grid;
  grid-template-columns: 88px 1fr auto auto;
  align-items: center;
  gap: var(--ss-space-2);
  font-size: var(--ss-font-size-sm);
}

.report-module-title {
  font-weight: var(--ss-weight-bold);
  white-space: nowrap;
}

.report-module-bar {
  display: block;
  height: 10px;
  overflow: hidden;
  border-radius: var(--ss-radius-pill);
  background: var(--surface-sunken);
}

.report-module-fill {
  display: block;
  height: 100%;
  border-radius: var(--ss-radius-pill);
  background: var(--accent-cyan);
}

.report-module-count,
.report-module-share {
  color: var(--text-secondary);
  white-space: nowrap;
}

.report-module-share {
  min-width: 36px;
  text-align: right;
  font-weight: var(--ss-weight-bold);
}

.report-privacy {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
  padding: var(--ss-space-3) var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
}

.report-privacy p {
  margin: 0;
  flex: 1 1 280px;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.report-reset-btn {
  min-height: 44px;
}

.report-diff-row-zero {
  color: var(--text-muted);
}

.report-diff-row-zero span {
  min-width: 0;
}

@media (max-width: 640px) {
  /* 去双层嵌套感：面板/section padding 收紧，内容宽 298px → 330px */
  .parent-report-panel {
    gap: var(--ss-space-2);
    padding: var(--ss-space-3) var(--ss-space-2);
  }

  .report-section {
    gap: var(--ss-space-2);
    padding: var(--ss-space-2);
  }

  .report-empty {
    padding: var(--ss-space-3) var(--ss-space-3);
  }

  /* 空状态收敛：只显示空态横幅 + 打卡块 + 隐私区，其余块移动端折叠（DOM 保留） */
  .parent-report-panel.is-empty .report-section:not([data-testid='report-checkin']) {
    display: none;
  }

  /* 打卡块重排：连续天数 + 今日目标圆环同行，7 天格子整宽第二行 */
  .report-checkin-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'streak goal'
      'week week';
    align-items: center;
    gap: var(--ss-space-2) var(--ss-space-4);
  }

  .report-streak {
    grid-area: streak;
    align-items: flex-start;
    min-width: 0;
    padding-left: var(--ss-space-2);
  }

  .report-goal {
    grid-area: goal;
    width: 64px;
    height: 64px;
  }

  .report-week-grid {
    grid-area: week;
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }

  .report-day-cell {
    position: relative;
    min-height: 48px;
    padding: var(--ss-space-1) var(--ss-space-hairline);
    gap: var(--ss-space-hairline);
    line-height: var(--ss-leading-tight);
  }

  .report-day-today {
    position: absolute;
    right: 0;
    bottom: 2px;
    left: 0;
    text-align: center;
  }

  /* 数字卡收紧（与档案总览同档） */
  .stats-cards-grid {
    gap: var(--ss-space-2);
  }

  .stat-box {
    padding: var(--ss-space-2) var(--ss-space-2);
  }

  .stat-box-val {
    font-size: var(--ss-font-size-3xl);
  }

  .report-diff-row {
    padding: var(--ss-space-1) 0;
  }

  /* 模块分布恢复占比：窄标签列腾位置，不再隐藏 share */
  .report-module-row {
    grid-template-columns: 68px minmax(0, 1fr) auto auto;
    gap: var(--ss-space-2);
  }

  .report-module-share {
    min-width: 32px;
  }

  .report-privacy {
    padding: var(--ss-space-2) var(--ss-space-3);
  }
}
</style>
