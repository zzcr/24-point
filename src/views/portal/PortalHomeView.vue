<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { COSMOS_QUESTION_BANK, COSMOS_QUIZ_TIER_MAP } from '@/core/cosmos/cosmosQuizBank';
import { ACHIEVEMENT_DEFS } from '@/core/game/achievements';
import { DIFFICULTY_MAP } from '@/core/math/difficulty';
import { EARTH_QUESTION_BANK, EARTH_QUIZ_TIER_MAP } from '@/core/science/earthQuizBank';
import { WORLD_QUESTION_BANK, WORLD_QUIZ_TIER_MAP } from '@/core/world/worldQuizBank';
import { PUZZLE_BANK } from '@/data/puzzles/bank';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';

const router = useRouter();
const math24 = useMath24Store();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();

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

const resumeItems = computed(() => {
  const list: {
    id: string;
    badge: string;
    title: string;
    meta: string;
    btnClass: string;
    onResume: () => void;
    onDiscard?: () => void;
  }[] = [];

  if (activeMath.value) {
    const s = activeMath.value;
    const cfg = DIFFICULTY_MAP[s.difficulty];
    list.push({
      id: 'math24',
      badge: '🧮 24点待续玩',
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
      badge: '🌍 天文赛题待续答',
      title: `${s.mode === 'competition' ? '天文速答赛' : '天文训练营'} · ${EARTH_QUIZ_TIER_MAP[s.tier].label}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: 'btn-emerald',
      onResume: () => void router.push({ name: 'science-quiz' }),
    });
  }

  if (activeWorldQuiz.value) {
    const s = activeWorldQuiz.value;
    list.push({
      id: 'world',
      badge: '🏔️ 地理赛题待续答',
      title: `${s.mode === 'competition' ? '地理速答赛' : '地理训练营'} · ${WORLD_QUIZ_TIER_MAP[s.tier].label}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: '',
      onResume: () => void router.push({ name: 'world-quiz' }),
    });
  }

  if (activeCosmosQuiz.value) {
    const s = activeCosmosQuiz.value;
    list.push({
      id: 'cosmos',
      badge: '🌌 宇宙赛题待续答',
      title: `${s.mode === 'competition' ? '宇宙速答赛' : '宇宙训练营'} · ${COSMOS_QUIZ_TIER_MAP[s.tier].label}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: '',
      onResume: () => void router.push({ name: 'cosmos-quiz' }),
    });
  }

  return list;
});

interface ModuleTile {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  statText: string;
  gradient: string;
  accent: string;
  onOpen: () => void;
}

const modules = computed<ModuleTile[]>(() => [
  {
    id: 'math24',
    icon: '🧮',
    title: '速算 24 点',
    subtitle: '5 档难度星球 · 能量合成 24',
    statText: `已破 ${math24.profile.totalSolved} 题`,
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)',
    accent: '#38bdf8',
    onOpen: () => {
      soundEngine.playSelect();
      void router.push({ name: 'math24' });
    },
  },
  {
    id: 'puzzles',
    icon: '🎬',
    title: '思维动画馆',
    subtitle: '1~6 年级《举一反三》互动讲解',
    statText: `共 ${PUZZLE_BANK.length} 题`,
    gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
    accent: '#34d399',
    onOpen: () => {
      soundEngine.playSelect();
      void router.push({ name: 'puzzles' });
    },
  },
  {
    id: 'science',
    icon: '🌍',
    title: '地球课堂',
    subtitle: '3D 昼夜四季实验 · 天文赛题',
    statText: `${EARTH_QUESTION_BANK.length} 道赛题`,
    gradient: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
    accent: '#60a5fa',
    onOpen: () => {
      soundEngine.playSelect();
      science.setSubTab('lab');
      void router.push({ name: 'science' });
    },
  },
  {
    id: 'world',
    icon: '🏔️',
    title: '世界之最',
    subtitle: '3D 地球仪 · 12 大奇观与赛题',
    statText: `${WORLD_QUESTION_BANK.length} 道赛题`,
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
    accent: '#fbbf24',
    onOpen: () => {
      soundEngine.playSelect();
      world.setSubTab('explore');
      void router.push({ name: 'world' });
    },
  },
  {
    id: 'cosmos',
    icon: '🌌',
    title: '宇宙科普',
    subtitle: '3D 太阳系 · 银河黑洞与赛题',
    statText: `${COSMOS_QUESTION_BANK.length} 道赛题`,
    gradient: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
    accent: '#c084fc',
    onOpen: () => {
      soundEngine.playSelect();
      cosmos.setSubTab('explore');
      void router.push({ name: 'cosmos' });
    },
  },
]);

function openArchive(): void {
  soundEngine.playSelect();
  void router.push({ name: 'archive' });
}
</script>

<template>
  <!-- 1. 简洁欢迎与核心进度条 -->
  <section class="glass-panel portal-welcome-strip">
    <div class="portal-welcome-copy">
      <h1>嗨，{{ math24.profile.nickname }}！</h1>
      <p>选一个星球模块开始探索，详细玩法与分级赛题都在二级页面里哦</p>
    </div>

    <div class="portal-welcome-stats">
      <button class="portal-mini-stat" title="查看成长档案" @click="openArchive">
        <span>⭐</span>
        <strong>{{ math24.profile.totalStars }}</strong>
        <small>星星</small>
      </button>
      <button class="portal-mini-stat" title="查看成长档案" @click="openArchive">
        <span>🧮</span>
        <strong>{{ math24.profile.totalSolved }}</strong>
        <small>24点</small>
      </button>
      <button class="portal-mini-stat" title="查看勋章墙" @click="openArchive">
        <span>🏅</span>
        <strong>{{ math24.achievements.length }}/{{ ACHIEVEMENT_DEFS.length }}</strong>
        <small>勋章</small>
      </button>
    </div>
  </section>

  <!-- 2. 未完成进度快捷续玩（仅有存档时出现，紧凑单条） -->
  <section v-if="resumeItems.length > 0" class="portal-resume-list" aria-label="继续未完成进度">
    <div v-for="item in resumeItems" :key="item.id" class="portal-resume-row">
      <div class="portal-resume-info">
        <span class="portal-resume-badge">{{ item.badge }}</span>
        <strong>{{ item.title }}</strong>
        <span class="portal-resume-meta">{{ item.meta }}</span>
      </div>
      <div class="portal-resume-btns">
        <button
          class="btn-cosmic portal-resume-cta"
          :class="item.btnClass"
          @click="item.onResume()"
        >
          ▶️ 继续
        </button>
        <button
          v-if="item.onDiscard"
          class="btn-soft danger portal-resume-discard"
          @click="item.onDiscard()"
        >
          放弃
        </button>
      </div>
    </div>
  </section>

  <!-- 3. 极简五大模块启动器（手机一屏全览，PC 优雅宽屏卡片） -->
  <section class="portal-launcher-section" aria-label="选择探索模块">
    <div class="portal-launcher-grid">
      <button
        v-for="mod in modules"
        :key="mod.id"
        class="portal-tile"
        :style="{ '--tile-accent': mod.accent }"
        @click="mod.onOpen()"
      >
        <div class="portal-tile-icon" :style="{ background: mod.gradient }">
          <span>{{ mod.icon }}</span>
        </div>
        <div class="portal-tile-body">
          <div class="portal-tile-head">
            <h2>{{ mod.title }}</h2>
            <span class="portal-tile-stat">{{ mod.statText }}</span>
          </div>
          <p class="portal-tile-sub">{{ mod.subtitle }}</p>
        </div>
        <span class="portal-tile-arrow" aria-hidden="true">→</span>
      </button>
    </div>
  </section>
</template>
