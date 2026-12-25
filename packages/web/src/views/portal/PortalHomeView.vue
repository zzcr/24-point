<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { GRADE_BAND_LABELS, gradeBandOf, gradeShortLabel } from '@starsprout/shared/grade';
import type { SubjectWithModules } from '@starsprout/shared';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import ModuleIconSvg, { type ModuleIconId } from '@/components/common/ModuleIconSvg.vue';
import { contentCatalog, ensureContentModule } from '@/application/contentCatalog';
import { activeGrade, setGuestGrade } from '@/core/account/guest';
import { loadTaxonomy } from '@/infrastructure/data/taxonomySource';
import type { ContentModuleKey } from '@/core/ports/contentRepository';
import { useCountUp } from '@/composables/useCountUp';
import { todayProgress } from '@/core/game/dailyGoal';
import { markHomeEntrancePlayed, shouldPlayHomeEntrance } from '@/core/home/homeEntrance';
import { pickTodayPick } from '@/core/home/todayPick';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { prefetchRoute, type PrefetchRouteKey } from '@/router/prefetch';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import { useArcadeStore } from '@/stores/useArcadeStore';
import { loadSubjectProgress, progressOf } from '@/core/subjects/subjectProgress';

const router = useRouter();
/** 入口按下即进入 loading 态并防重复点：等待期卡片持续反馈，不再按下即弹起像没反应。 */
const enteringId = ref('');
function markEntering(id: string): void {
  enteringId.value = id;
  const mod = modules.value.find((m) => m.id === id);
  if (mod) prefetchRoute(mod.prefetchKey);
}
function openModule(mod: (typeof modules.value)[number]): void {
  if (enteringId.value === mod.id && isNavigating.value) return;
  enteringId.value = mod.id;
  isNavigating.value = true;
  mod.onOpen();
}
const isNavigating = ref(false);
const math24 = useMath24Store();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();
const arcade = useArcadeStore();

/**
 * 入场动画会话内只播一次：首次打开首页播放，之后再次挂载
 * （含从 focusMode 页切回首页）直接呈现终态，不重复播。
 */
const currentGrade = ref(activeGrade());
const currentBandLabel = computed(() => GRADE_BAND_LABELS[gradeBandOf(currentGrade.value)]);
const taxonomy = ref<SubjectWithModules[]>([]);
const subjectProgressMap = loadSubjectProgress();
const gradePickerOpen = ref(false);

async function refreshTaxonomy(): Promise<void> {
  taxonomy.value = await loadTaxonomy(currentGrade.value);
}

function selectGrade(g: number): void {
  soundEngine.playSelect();
  currentGrade.value = g;
  setGuestGrade(g);
  gradePickerOpen.value = false;
  void refreshTaxonomy();
}

const playEntrance = shouldPlayHomeEntrance();
onMounted(() => {
  markHomeEntrancePlayed();
  void refreshTaxonomy();
});

/** 欢迎条统计数字 count-up：只在首次入场时滚动一次，减弱动效下直接显示终值。 */
const countUpDisabled = !playEntrance || math24.settings.reducedMotion;
const starsCount = useCountUp(() => math24.profile.totalStars, { disabled: countUpDisabled });
const solvedCount = useCountUp(() => math24.profile.totalSolved, { disabled: countUpDisabled });
const achievedCount = useCountUp(() => math24.achievements.length, { disabled: countUpDisabled });

const activeMath = computed(() =>
  math24.activeSession && math24.activeSession.status !== 'completed' ? math24.activeSession : null,
);
const activeWorldQuiz = computed(() =>
  world.quizStats.activeSession?.status === 'playing' ? world.quizStats.activeSession : null,
);
const activeEarthQuiz = computed(() =>
  science.quizStats.activeSession?.status === 'playing' ? science.quizStats.activeSession : null,
);
const activeCosmosQuiz = computed(() =>
  cosmos.quizStats.activeSession?.status === 'playing' ? cosmos.quizStats.activeSession : null,
);

/**
 * 首屏减负：赛题题库只在进模块时加载。首页续玩行要显示档位名时，
 * 若对应模块尚未加载，在后台补加载一次；档位文案随内容到达自动补全
 * （contentCatalog 是 reactive 的，补齐后 resumeItems 会重算）。
 */
watch(
  [activeEarthQuiz, activeWorldQuiz, activeCosmosQuiz],
  ([earth, worldQuiz, cosmosQuiz]) => {
    const keys: ContentModuleKey[] = [];
    if (earth) keys.push('science');
    if (worldQuiz) keys.push('world');
    if (cosmosQuiz) keys.push('cosmos');
    if (keys.length > 0) {
      void Promise.all(keys.map((key) => ensureContentModule(key)));
    }
  },
  { immediate: true },
);

/** 今日主推：有未完成对局 → 继续；新用户 → 首战；有到期错题 → 今日复习；否则推荐下一档。 */
const todayPick = computed(() =>
  pickTodayPick({
    hasActiveSession: Boolean(activeMath.value),
    totalSolved: math24.profile.totalSolved,
    dueReviewCount: math24.dueReviewCount,
    difficultyStats: math24.difficultyStats,
  }),
);

const dailyLabel = computed(() => {
  const now = new Date();
  return `每日一题 · ${now.getMonth() + 1}月${now.getDate()}日`;
});

/** 每日目标与连续打卡：跨天后未做题时今日计数按 0 显示。 */
const daily = computed(() => todayProgress(math24.profile));
/** 进度环周长：r=20 → 2πr ≈ 125.7。 */
const RING_CIRCUMFERENCE = 2 * Math.PI * 20;
const ringOffset = computed(() => RING_CIRCUMFERENCE * (1 - Math.min(1, daily.value.solved / daily.value.goal)));

async function handleMakeup(): Promise<void> {
  const ok = await math24.useStreakMakeup();
  if (!ok) {
    math24.showToast('今天没有可用的补签机会', 'info');
  }
}

const todayHero = computed(() => {
  const pick = todayPick.value;
  if (pick.kind === 'resume' && activeMath.value) {
    const s = activeMath.value;
    const cfg = contentCatalog.math24.difficultyMap[s.difficulty];
    return {
      badge: '继续上次',
      title: `${s.mode === 'competition' ? '速算赛' : '训练营'} · ${cfg.label}`,
      desc: `第 ${s.currentIndex + 1} 题 · ${s.score} 分，接着上次的进度玩`,
      cta: '继续上次进度',
    };
  }
  if (pick.kind === 'first') {
    return {
      badge: '今日首战',
      title: '上手 · 萌芽水星',
      desc: '先跟着 3 步引导玩一道演示题，再开始 25 题训练营',
      cta: '开始今日首战',
    };
  }
  if (pick.kind === 'review') {
    return {
      badge: '今日复习',
      title: `复习 ${pick.reviewCount} 道到期错题`,
      desc: '到了复习时间，做对了 3 天后再来一次，答对两次就毕业',
      cta: '开始复习',
    };
  }
  const cfg = contentCatalog.math24.difficultyMap[pick.difficulty ?? 'starter'];
  const stat = math24.difficultyStats.find((d) => d.difficulty === cfg.id);
  return {
    badge: '今日推荐',
    title: `${cfg.label} · ${cfg.planetName}`,
    desc: `${cfg.gradeHint} · 已破 ${stat?.uniqueSolved ?? 0} 题`,
    cta: '开始挑战',
  };
});

async function handleTodayHero(): Promise<void> {
  const pick = todayPick.value;
  if (pick.kind === 'resume') {
    await math24.resumeActiveSession();
    void router.push({ name: 'game' });
    return;
  }
  if (pick.kind === 'first') {
    await math24.startTutorialSession();
    void router.push({ name: 'game' });
    return;
  }
  if (pick.kind === 'review') {
    const started = await math24.startReviewSession(3);
    if (!started) {
      math24.showToast('错题已经都掌握啦，去挑战新难度吧', 'success');
      return;
    }
    void router.push({ name: 'game' });
    return;
  }
  const difficulty = pick.difficulty ?? 'starter';
  math24.setDifficulty(difficulty);
  await math24.startNewSession({ mode: 'training', difficulty, variant: 'mission' });
  void router.push({ name: 'game' });
}

async function handleDailyPuzzle(): Promise<void> {
  await math24.startDailySession();
  void router.push({ name: 'game' });
}

const resumeItems = computed(() => {
  const list: {
    id: string;
    icon: ModuleIconId;
    badge: string;
    title: string;
    meta: string;
    btnClass: string;
    onResume: () => void;
    onDiscard?: () => void;
  }[] = [];

  if (activeMath.value) {
    const s = activeMath.value;
    const cfg = contentCatalog.math24.difficultyMap[s.difficulty];
    list.push({
      id: 'math24',
      icon: 'math24',
      badge: '24点待续玩',
      title: `${s.mode === 'competition' ? '速算赛' : '训练营'} · ${cfg.label}`,
      meta: `第 ${s.currentIndex + 1} 题 · ${s.score} 分`,
      btnClass: 'btn-gold',
      onResume: async () => {
        await math24.resumeActiveSession();
        void router.push({ name: 'game' });
      },
      onDiscard: () => math24.abandonActiveSession(),
    });
  }

  if (activeEarthQuiz.value) {
    const s = activeEarthQuiz.value;
    list.push({
      id: 'science',
      icon: 'science',
      badge: '天文赛题待续答',
      title: `${s.mode === 'competition' ? '天文速答赛' : '天文训练营'} · ${contentCatalog.science.quizTierMap[s.tier]?.label ?? '赛题'}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: 'btn-emerald',
      onResume: () => void router.push({ name: 'science-quiz' }),
    });
  }

  if (activeWorldQuiz.value) {
    const s = activeWorldQuiz.value;
    list.push({
      id: 'world',
      icon: 'world',
      badge: '地理赛题待续答',
      title: `${s.mode === 'competition' ? '地理速答赛' : '地理训练营'} · ${contentCatalog.world.quizTierMap[s.tier]?.label ?? '赛题'}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: '',
      onResume: () => void router.push({ name: 'world-quiz' }),
    });
  }

  if (activeCosmosQuiz.value) {
    const s = activeCosmosQuiz.value;
    list.push({
      id: 'cosmos',
      icon: 'cosmos',
      badge: '宇宙赛题待续答',
      title: `${s.mode === 'competition' ? '宇宙速答赛' : '宇宙训练营'} · ${contentCatalog.cosmos.quizTierMap[s.tier]?.label ?? '赛题'}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: '',
      onResume: () => void router.push({ name: 'cosmos-quiz' }),
    });
  }

  // 主推卡已是“继续上次”时，不再重复出现 24 点续玩行；其他模块续玩行保留。
  return todayPick.value.kind === 'resume' ? list.filter((item) => item.id !== 'math24') : list;
});

interface ModuleTile {
  id: ModuleIconId;
  prefetchKey: PrefetchRouteKey;
  title: string;
  subtitle: string;
  statText: string | null;
  onOpen: () => void;
}

function moduleTileVars(id: ModuleIconId): Record<string, string> {
  return {
    '--tile-accent': `var(--module-${id}-accent)`,
    '--tile-icon-bg': `var(--module-${id}-bg)`,
  };
}

const modules = computed<ModuleTile[]>(() => {
  const iconMap: Record<string, ModuleIconId> = {
    math: 'math24',
    chinese: 'chinese',
    english: 'english',
    geography: 'science',
    history: 'history',
    chemistry: 'chemistry',
    biology: 'biology',
  };
  if (taxonomy.value.length > 0) {
    return taxonomy.value.map((sub) => {
      const icon = iconMap[sub.code] ?? 'math24';
      const moduleNames = sub.modules.map((m) => m.name).join(' · ');
      const prog = progressOf(subjectProgressMap, sub.code);
      const statText =
        prog.rounds > 0
          ? `继续练习 · 已练 ${prog.rounds} 轮`
          : sub.code === 'math'
            ? `${sub.modules.length} 个思维模块`
            : sub.questionCount > 0
              ? `${sub.questionCount} 道赛题`
              : `${sub.modules.length} 个模块`;
      return {
        id: icon,
        prefetchKey: 'subject',
        title: sub.name,
        subtitle: moduleNames || sub.description,
        statText,
        onOpen: () => {
          soundEngine.playSelect();
          void router.push({ name: 'subject', params: { subject: sub.code } });
        },
      };
    });
  }
  return [
    {
      id: 'math24',
      prefetchKey: 'subject',
      title: '数学',
      subtitle: '速算 24 点 · 思维动画馆',
      statText: `已破 ${math24.profile.totalSolved} 题`,
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'math' } });
      },
    },
    {
      id: 'chinese',
      prefetchKey: 'subject',
      title: '语文',
      subtitle: '语文精练 · 字词古诗与阅读',
      statText: '分学段题库',
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'chinese' } });
      },
    },
    {
      id: 'english',
      prefetchKey: 'subject',
      title: '英语',
      subtitle: '英语词句 · 高频词汇与情景对话',
      statText: '分学段题库',
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'english' } });
      },
    },
    {
      id: 'science',
      prefetchKey: 'subject',
      title: '地理',
      subtitle: '地球课堂 · 世界之最 · 宇宙科普',
      statText: '3D 探索 + 172 题',
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'geography' } });
      },
    },
    {
      id: 'history',
      prefetchKey: 'subject',
      title: '历史',
      subtitle: '历史长河 · 人物故事与朝代脉络',
      statText: '72 道赛题',
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'history' } });
      },
    },
    {
      id: 'chemistry',
      prefetchKey: 'subject',
      title: '化学',
      subtitle: '化学探秘 · 生活化学与元素反应',
      statText: '分学段题库',
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'chemistry' } });
      },
    },
    {
      id: 'biology',
      prefetchKey: 'subject',
      title: '生物',
      subtitle: '生物探索 · 动植物与细胞生态',
      statText: '分学段题库',
      onOpen: () => {
        soundEngine.playSelect();
        void router.push({ name: 'subject', params: { subject: 'biology' } });
      },
    },
  ];
});

const arcadePlayCount = computed(() =>
  Object.values(arcade.stats.games).reduce((total, game) => total + game.plays, 0),
);

function openArcadeLobby(): void {
  soundEngine.playSelect();
  void router.push({ name: 'games' });
}

type ArchiveTab = 'overview' | 'review' | 'history' | 'badges' | 'report';

/** 第三批第 17 项：三个统计不再进同一个页面，各跳档案页对应 tab。 */
function openArchiveTab(tab: ArchiveTab): void {
  soundEngine.playSelect();
  const section = tab === 'report' ? 'parent' : tab === 'history' || tab === 'badges' ? 'records' : tab;
  void router.push({ name: 'me', query: { section, tab } });
}
</script>

<template>
  <div class="portal-home" :class="{ 'portal-entrance-done': !playEntrance }">
    <!-- 1. 简洁欢迎与核心进度条 -->
    <section class="portal-welcome-strip portal-entrance-item" style="--enter-delay: 0ms">
      <div class="portal-welcome-copy">
        <div class="portal-welcome-title-row">
          <h1>嗨，{{ math24.profile.nickname }}</h1>
          <button
            type="button"
            class="portal-grade-badge"
            :aria-expanded="gradePickerOpen"
            title="点击切换当前年级"
            @click="gradePickerOpen = !gradePickerOpen"
          >
            {{ gradeShortLabel(currentGrade) }} · {{ currentBandLabel }} ▾
          </button>
        </div>
        <p>已按「年级 → 学科 → 专题模块」为你整理好学习路径</p>
        <div v-if="gradePickerOpen" class="portal-grade-drawer" role="radiogroup" aria-label="切换年级">
          <button
            v-for="g in 9"
            :key="g"
            type="button"
            role="radio"
            class="portal-grade-opt"
            :aria-checked="currentGrade === g"
            :class="{ active: currentGrade === g }"
            @click="selectGrade(g)"
          >
            {{ gradeShortLabel(g) }}
          </button>
        </div>
      </div>

      <div class="portal-welcome-stats">
        <button class="portal-mini-stat" title="查看星星明细" @click="openArchiveTab('overview')">
          <ControlIconSvg name="star" :size="16" class="mini-stat-svg gold" />
          <span class="mini-stat-text">
            <strong>{{ starsCount }}</strong>
            <small>星星</small>
          </span>
        </button>
        <button class="portal-mini-stat" title="查看最近战绩" @click="openArchiveTab('history')">
          <ModuleIconSvg name="math24" :size="16" class="mini-stat-svg cyan" />
          <span class="mini-stat-text">
            <strong>{{ solvedCount }}</strong>
            <small>24点</small>
          </span>
        </button>
        <button class="portal-mini-stat" title="查看勋章墙" @click="openArchiveTab('badges')">
          <ControlIconSvg name="medal" :size="16" class="mini-stat-svg emerald" />
          <span class="mini-stat-text">
            <strong>{{ achievedCount }}/{{ contentCatalog.math24.achievements.length }}</strong>
            <small>勋章</small>
          </span>
        </button>
        <!-- 首页成长档案区直达个人中心家长区。 -->
        <button class="portal-mini-stat portal-report-stat" title="查看家长报告" @click="openArchiveTab('report')">
          <ControlIconSvg name="chart" :size="16" class="mini-stat-svg violet" />
          <span class="mini-stat-text">
            <strong>家长报告</strong>
            <small>本周小结</small>
          </span>
        </button>
      </div>
    </section>

    <!-- 2. 今日主推：只放一件事，一个主按钮 -->
    <section class="portal-today-hero portal-entrance-item" style="--enter-delay: 50ms" aria-label="今日主推">
      <div class="portal-today-info">
        <span class="portal-today-badge">
          <ControlIconSvg name="sparkle" :size="14" />
          {{ todayHero.badge }}
        </span>
        <h2>{{ todayHero.title }}</h2>
        <p>{{ todayHero.desc }}</p>
      </div>
      <!-- 每日目标 + 连续打卡：火焰 + 天数 + 今日 N/5 进度环，断签时给一次补签 -->
      <div class="portal-today-streak" aria-label="每日目标与连续打卡">
        <span class="portal-streak-flame">
          <ControlIconSvg
            name="flame"
            :size="20"
            class="portal-flame-svg"
            :class="{ 'is-lit': daily.streakDays > 0 }"
          />
          <span class="portal-streak-text">
            <strong>{{ daily.streakDays }}</strong>
            天连续打卡
          </span>
        </span>
        <span class="portal-daily-ring-wrap">
          <svg
            class="portal-daily-ring"
            viewBox="0 0 48 48"
            role="img"
            :aria-label="`今日已做 ${daily.solved} 题，目标 ${daily.goal} 题`"
          >
            <circle class="portal-ring-track" cx="24" cy="24" r="20" />
            <circle
              class="portal-ring-fill"
              cx="24"
              cy="24"
              r="20"
              :stroke-dasharray="RING_CIRCUMFERENCE.toFixed(1)"
              :stroke-dashoffset="ringOffset.toFixed(1)"
            />
          </svg>
          <span class="portal-ring-text" aria-hidden="true">{{ daily.solved }}/{{ daily.goal }}</span>
        </span>
        <button v-if="daily.makeupAvailable" class="btn-soft portal-makeup-btn" @click="handleMakeup">
          补签恢复连续
        </button>
        <span v-else-if="daily.goalReached" class="portal-goal-done">
          <ControlIconSvg name="check" :size="14" />
          今日目标完成
        </span>
        <span v-else class="portal-goal-hint">今日目标 {{ daily.goal }} 题</span>
      </div>
      <div class="portal-today-hero-actions">
        <button class="btn-cosmic btn-gold portal-today-cta" @click="handleTodayHero">
          <ControlIconSvg name="play" :size="16" />
          {{ todayHero.cta }}
        </button>
        <button class="btn-soft portal-daily-btn" @click="handleDailyPuzzle">
          <ControlIconSvg name="target" :size="14" />
          {{ dailyLabel }}
        </button>
      </div>
    </section>

    <!-- 3. 未完成进度快捷续玩（仅有存档时出现，紧凑单条） -->
    <section
      v-if="resumeItems.length > 0"
      class="portal-resume-list portal-entrance-item"
      style="--enter-delay: 100ms"
      aria-label="继续未完成进度"
    >
      <div v-for="item in resumeItems" :key="item.id" class="portal-resume-row">
        <div class="portal-resume-info">
          <span class="portal-resume-badge">
            <ModuleIconSvg :name="item.icon" :size="14" />
            {{ item.badge }}
          </span>
          <strong>{{ item.title }}</strong>
          <span class="portal-resume-meta">{{ item.meta }}</span>
        </div>
        <div class="portal-resume-btns">
          <button class="btn-cosmic portal-resume-cta" :class="item.btnClass" @click="item.onResume()">继续</button>
          <button v-if="item.onDiscard" class="btn-soft danger portal-resume-discard" @click="item.onDiscard()">
            放弃
          </button>
        </div>
      </div>
    </section>

    <!-- 4. 学科探索大厅（按当前年级呈现 7 大学科） -->
    <section class="portal-launcher-section" aria-label="学科探索">
      <div class="portal-section-head">
        <h2>学科探索</h2>
        <span>{{ gradeShortLabel(currentGrade) }} 推荐路径 · 点击学科进入下属专题</span>
      </div>
      <div class="portal-launcher-grid">
        <button
          v-for="(mod, index) in modules"
          :key="mod.title"
          class="portal-tile portal-entrance-item"
          :class="{ 'is-entering': enteringId === mod.id }"
          :aria-busy="enteringId === mod.id"
          :style="{ ...moduleTileVars(mod.id), '--enter-delay': `${110 + index * 40}ms` }"
          @pointerenter="prefetchRoute(mod.prefetchKey)"
          @pointerdown="markEntering(mod.id)"
          @click="openModule(mod)"
        >
          <div class="portal-tile-icon">
            <ModuleIconSvg :name="mod.id" :size="28" />
          </div>
          <div class="portal-tile-body">
            <div class="portal-tile-head">
              <h2>{{ mod.title }}</h2>
              <span v-if="mod.statText" class="portal-tile-stat">{{ mod.statText }}</span>
            </div>
            <p class="portal-tile-sub">{{ mod.subtitle }}</p>
          </div>
          <svg
            class="portal-tile-arrow"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </section>

    <!-- 5. 独立课间益智专区（与学科区并列） -->
    <section class="portal-arcade-section" aria-label="课间益智专区">
      <div class="portal-section-head">
        <h2>课间益智</h2>
        <span>学习间隙放松大脑 · 12 款轻量逻辑与空间益智游戏</span>
      </div>
      <button
        type="button"
        class="portal-tile portal-arcade-banner"
        :style="moduleTileVars('games')"
        @pointerenter="prefetchRoute('games')"
        @click="openArcadeLobby"
      >
        <div class="portal-tile-icon">
          <ModuleIconSvg name="games" :size="28" />
        </div>
        <div class="portal-tile-body">
          <div class="portal-tile-head">
            <h2>益智游戏馆</h2>
            <span class="portal-tile-stat">已玩 {{ arcadePlayCount }} 局</span>
          </div>
          <p class="portal-tile-sub">
            {{ contentCatalog.arcade.games.length }} 款经典（2048、华容道、数独、彩虹连线等）· 自动存档随时续玩
          </p>
        </div>
        <svg
          class="portal-tile-arrow"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </section>
  </div>
</template>

<style scoped>
.portal-home {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-5);
}

/* 首页入场：欢迎条 → 主推卡 → 续玩行 → 6 张卡片 stagger 上滑，
   间隔 40ms，最晚一张 310ms 起、490ms 播完（<500ms），只动 opacity/transform。
   用 backwards 而不用 both：动画结束后回到自然样式，卡片 hover 上浮不受影响。 */
.portal-entrance-item {
  animation: home-enter 180ms var(--ss-easing-out) backwards;
  animation-delay: var(--enter-delay, 0ms);
}

@keyframes home-enter {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 入场播过后（从 focusMode 页切回等再次挂载）直接呈现终态，不重复播。 */
.portal-entrance-done .portal-entrance-item {
  animation: none;
}

/* 减弱动效：入场改为 150ms 纯淡入（不位移、不 stagger），而非直接取消反馈。 */
:global(.reduced-motion) .portal-entrance-item {
  animation-name: home-enter-fade;
  animation-duration: 150ms !important;
  animation-delay: 0ms !important;
}

@keyframes home-enter-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.portal-welcome-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
  padding: var(--ss-space-2) var(--ss-space-2);
}

.portal-welcome-copy h1 {
  margin: 0;
  font-size: var(--ss-font-size-display);
  font-weight: 900;
}

.portal-welcome-title-row {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}

.portal-grade-badge {
  min-height: 44px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-strong);
  background: var(--surface-card);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}

.portal-grade-drawer {
  margin-top: var(--ss-space-2);
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}

.portal-grade-opt {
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

.portal-grade-opt.active {
  background: var(--action-primary-bg);
  color: var(--action-primary-text);
  border-color: var(--border-focus);
}

.portal-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
  margin-bottom: var(--ss-space-3);
}

.portal-section-head h2 {
  margin: 0;
  font-size: var(--ss-font-size-xl);
  font-weight: var(--ss-weight-bold);
  color: var(--text-primary);
}

.portal-section-head span {
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
}

.portal-arcade-banner {
  width: 100%;
}

.portal-welcome-copy p {
  margin: var(--ss-space-1) 0 0;
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
}

.portal-welcome-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  /* 统计区与页面底色拉开（2026-12-19 真机反馈太接近）：强底+强边框+柔影，
     双主题都一眼区别；内项再用 inset 底分组。 */
  background: var(--surface-selected);
  border: 1px solid var(--border-strong);
  box-shadow: var(--ss-shadow-soft);
}

.portal-mini-stat {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-2);
  line-height: var(--ss-leading-none);
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-inset);
  border: 1px solid var(--border-soft);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  transition:
    transform 140ms ease,
    border-color 150ms ease,
    background 150ms ease;
}

.portal-mini-stat:hover {
  transform: translateY(-2px);
  background: var(--surface-hover);
  border-color: var(--border-strong);
}

.mini-stat-svg {
  display: block;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
.mini-stat-svg.gold {
  color: var(--accent-gold-bright);
}
.mini-stat-svg.cyan {
  color: var(--accent-cyan-bright);
}
.mini-stat-svg.emerald {
  color: var(--accent-emerald-bright);
}
.mini-stat-svg.violet {
  color: var(--accent-purple-bright);
}

.portal-mini-stat strong {
  display: block;
  font-family: var(--font-number);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-black);
  line-height: var(--ss-leading-none);
}

.portal-mini-stat small {
  display: block;
  font-size: var(--ss-font-size-xs);
  color: var(--text-muted);
  font-weight: 700;
  line-height: var(--ss-leading-none);
}

.mini-stat-text {
  display: inline-flex;
  align-items: baseline;
  gap: var(--ss-space-1);
}

.portal-today-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
  padding: var(--ss-space-5) var(--ss-space-5);
  border-radius: var(--ss-radius-2xl);
  background: var(--surface-banner);
  border: 1.5px solid var(--accent-gold);
  box-shadow: var(--shadow-glass);
}

.portal-today-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--ss-space-2);
  min-width: 0;
}

.portal-today-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--accent-gold-soft);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
  white-space: nowrap;
}

.portal-today-info h2 {
  margin: 0;
  font-size: var(--ss-font-size-xl);
  font-weight: 900;
}

.portal-today-info p {
  margin: 0;
  font-size: var(--ss-font-size-sm);
  color: var(--text-secondary);
}

/* 每日目标 + 连续打卡：火焰 + 天数 + 今日 N/5 进度环 */
.portal-today-streak {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ss-space-1);
  min-width: 104px;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  background: transparent;
  flex-shrink: 0;
}

.portal-streak-flame {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  font-size: var(--ss-font-size-sm);
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
}

.portal-flame-svg {
  color: var(--text-secondary);
  opacity: 0.55;
}

.portal-flame-svg.is-lit {
  color: var(--accent-gold-bright);
  opacity: 1;
}

.portal-daily-ring-wrap {
  position: relative;
  width: 48px;
  height: 48px;
}

.portal-daily-ring {
  display: block;
  width: 48px;
  height: 48px;
}

.portal-ring-track,
.portal-ring-fill {
  fill: none;
  stroke-width: 5;
  stroke-linecap: round;
}

.portal-ring-track {
  stroke: var(--surface-banner-border);
}

.portal-ring-fill {
  stroke: var(--accent-gold);
  transform: rotate(-90deg);
  transform-origin: center;
  transition: stroke-dashoffset var(--transition-fast);
}

.portal-ring-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-black);
  color: var(--text-primary);
}

.portal-makeup-btn {
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-3);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
}

.portal-goal-done {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
  color: var(--accent-gold-bright);
  white-space: nowrap;
}

.portal-goal-hint {
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--accent-gold-soft);
  border: 1px solid var(--accent-gold);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  color: var(--accent-gold);
  white-space: nowrap;
}

.portal-today-hero-actions {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
  flex-shrink: 0;
}

.portal-today-cta {
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-4);
  font-size: var(--ss-font-size-base);
}

.portal-daily-btn {
  min-height: 44px;
  padding: var(--ss-space-2) var(--ss-space-3);
  font-size: var(--ss-font-size-sm);
}

.portal-resume-list {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.portal-resume-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  padding: var(--ss-space-3) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-banner);
  border: 1.5px solid var(--surface-banner-border);
}

.portal-resume-info {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
  min-width: 0;
  font-size: var(--ss-font-size-base);
}

.portal-resume-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--accent-gold-soft);
  color: var(--accent-gold-bright);
  font-size: var(--ss-font-size-xs);
  font-weight: 900;
  white-space: nowrap;
}

.portal-resume-meta {
  font-size: var(--ss-font-size-xs);
  color: var(--text-secondary);
}

.portal-resume-btns {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-shrink: 0;
}

.portal-resume-cta {
  padding: var(--ss-space-2) var(--ss-space-4);
  font-size: var(--ss-font-size-sm);
}

.portal-resume-discard {
  padding: var(--ss-space-2) var(--ss-space-2);
  font-size: var(--ss-font-size-xs);
}

.portal-launcher-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--ss-space-3);
}

.portal-tile {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  text-align: left;
  padding: var(--ss-space-4) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-glass);
  backdrop-filter: blur(16px);
  border: 1.5px solid var(--border-soft);
  box-shadow: var(--shadow-glass);
  color: var(--text-primary);
  transition:
    transform 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.portal-tile:hover {
  transform: translateY(-3px);
  border-color: var(--tile-accent, var(--accent-cyan));
  box-shadow: var(--shadow-soft);
}

.portal-tile:active {
  transform: translateY(1px);
}

.portal-tile-icon {
  width: 52px;
  height: 52px;
  border-radius: var(--ss-radius-md);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--tile-icon-bg, var(--accent-cyan));
  color: var(--text-on-brand);
  box-shadow: var(--shadow-flat);
}

.portal-tile-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-1);
}

.portal-tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
}

.portal-tile-head h2 {
  margin: 0;
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
  white-space: nowrap;
}

.portal-tile-stat {
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-extrabold);
  color: var(--tile-accent, var(--accent-cyan));
  white-space: nowrap;
}

.portal-tile-sub {
  margin: 0;
  font-size: var(--ss-font-size-xs);
  color: var(--text-secondary);
  line-height: var(--ss-leading-snug);
}

.portal-tile-arrow {
  width: 18px;
  height: 18px;
  color: var(--text-muted);
  flex-shrink: 0;
  transition:
    transform 160ms ease,
    color 160ms ease;
}

.portal-tile:hover .portal-tile-arrow {
  transform: translateX(3px);
  color: var(--tile-accent, var(--accent-cyan));
}

@media (max-width: 960px) {
  .portal-launcher-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .portal-home {
    gap: var(--ss-space-4);
  }

  .portal-welcome-strip {
    padding: var(--ss-space-2) var(--ss-space-1);
    gap: var(--ss-space-2);
  }

  .portal-welcome-copy h1 {
    font-size: var(--ss-font-size-display);
  }

  .portal-welcome-copy p {
    display: none;
  }

  .portal-welcome-stats {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--ss-space-2);
  }

  .portal-mini-stat {
    justify-content: center;
    min-height: 44px;
    padding: var(--ss-space-2) var(--ss-space-2);
    font-size: var(--ss-font-size-xs);
  }

  .mini-stat-text {
    white-space: nowrap;
  }

  /* 家长报告入口独占一行整宽，避免落在 3 列 grid 的 1/3 格里逐字折行 */
  .portal-report-stat {
    grid-column: 1 / -1;
  }

  .portal-today-hero {
    padding: var(--ss-space-4);
    gap: var(--ss-space-3);
  }

  .portal-today-hero-actions {
    width: 100%;
  }

  .portal-today-cta {
    flex: 1 1 auto;
    justify-content: center;
  }

  .portal-resume-row {
    padding: var(--ss-space-2) var(--ss-space-3);
    flex-wrap: nowrap;
    gap: var(--ss-space-2);
  }

  .portal-resume-info {
    flex: 1 1 auto;
    min-width: 0;
    gap: var(--ss-space-2);
  }

  .portal-resume-badge {
    padding: var(--ss-space-hairline) var(--ss-space-2);
    font-size: var(--ss-font-size-xs);
  }

  .portal-resume-btns {
    flex-direction: row-reverse;
    gap: var(--ss-space-2);
  }

  .portal-resume-cta,
  .portal-resume-discard {
    min-height: 38px;
  }

  .portal-launcher-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ss-space-2);
  }

  .portal-tile {
    flex-direction: column;
    align-items: flex-start;
    padding: var(--ss-space-3) var(--ss-space-3);
    gap: var(--ss-space-2);
    border-radius: var(--ss-radius-lg);
  }

  .portal-tile-icon {
    width: 44px;
    height: 44px;
    border-radius: var(--ss-radius-md);
  }

  .portal-tile-head {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--ss-space-hairline);
  }

  .portal-tile-head h2 {
    font-size: var(--ss-font-size-base);
  }

  .portal-tile-sub {
    font-size: var(--ss-font-size-xs);
  }

  .portal-tile-arrow {
    display: none;
  }
}
</style>
