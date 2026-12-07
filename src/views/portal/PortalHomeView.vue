<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import ModuleIconSvg, { type ModuleIconId } from '@/components/common/ModuleIconSvg.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { prefetchRoute, type PrefetchRouteKey } from '@/router/prefetch';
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
      title: `${s.mode === 'competition' ? '天文速答赛' : '天文训练营'} · ${contentCatalog.science.quizTierMap[s.tier].label}`,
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
      title: `${s.mode === 'competition' ? '地理速答赛' : '地理训练营'} · ${contentCatalog.world.quizTierMap[s.tier].label}`,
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
      title: `${s.mode === 'competition' ? '宇宙速答赛' : '宇宙训练营'} · ${contentCatalog.cosmos.quizTierMap[s.tier].label}`,
      meta: `第 ${s.currentIndex + 1}/${s.questions.length} 题 · ${s.score} 分`,
      btnClass: '',
      onResume: () => void router.push({ name: 'cosmos-quiz' }),
    });
  }

  return list;
});

interface ModuleTile {
  id: ModuleIconId;
  prefetchKey: PrefetchRouteKey;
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
    prefetchKey: 'math24',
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
    prefetchKey: 'puzzles',
    title: '思维动画馆',
    subtitle: '1~6 年级《举一反三》互动讲解',
    statText: `共 ${contentCatalog.puzzles.bank.length} 题`,
    gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
    accent: '#34d399',
    onOpen: () => {
      soundEngine.playSelect();
      void router.push({ name: 'puzzles' });
    },
  },
  {
    id: 'science',
    prefetchKey: 'science',
    title: '地球课堂',
    subtitle: '3D 昼夜四季实验 · 天文赛题',
    statText: `${contentCatalog.science.questionBank.length} 道赛题`,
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
    prefetchKey: 'world',
    title: '世界之最',
    subtitle: '3D 地球仪 · 12 大奇观与赛题',
    statText: `${contentCatalog.world.questionBank.length} 道赛题`,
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
    prefetchKey: 'cosmos',
    title: '宇宙科普',
    subtitle: '3D 太阳系 · 银河黑洞与赛题',
    statText: `${contentCatalog.cosmos.questionBank.length} 道赛题`,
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
  <div class="portal-home">
    <!-- 1. 简洁欢迎与核心进度条 -->
    <section class="glass-panel portal-welcome-strip">
      <div class="portal-welcome-copy">
        <h1>嗨，{{ math24.profile.nickname }}</h1>
        <p>选择一个探索模块开始，详细玩法与分级挑战都在二级页面中</p>
      </div>

      <div class="portal-welcome-stats">
        <button class="portal-mini-stat" title="查看成长档案" @click="openArchive">
          <ControlIconSvg name="star" :size="16" class="mini-stat-svg gold" />
          <span class="mini-stat-text">
            <strong>{{ math24.profile.totalStars }}</strong>
            <small>星星</small>
          </span>
        </button>
        <button class="portal-mini-stat" title="查看成长档案" @click="openArchive">
          <ModuleIconSvg name="math24" :size="16" class="mini-stat-svg cyan" />
          <span class="mini-stat-text">
            <strong>{{ math24.profile.totalSolved }}</strong>
            <small>24点</small>
          </span>
        </button>
        <button class="portal-mini-stat" title="查看勋章墙" @click="openArchive">
          <ControlIconSvg name="medal" :size="16" class="mini-stat-svg emerald" />
          <span class="mini-stat-text">
            <strong>{{ math24.achievements.length }}/{{ contentCatalog.math24.achievements.length }}</strong>
            <small>勋章</small>
          </span>
        </button>
      </div>
    </section>

    <!-- 2. 未完成进度快捷续玩（仅有存档时出现，紧凑单条） -->
    <section v-if="resumeItems.length > 0" class="portal-resume-list" aria-label="继续未完成进度">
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

    <!-- 3. 极简五大模块启动器（手机一屏全览，PC 精致卡片） -->
    <section class="portal-launcher-section" aria-label="选择探索模块">
      <div class="portal-launcher-grid">
        <button
          v-for="mod in modules"
          :key="mod.id"
          class="portal-tile"
          :style="{ '--tile-accent': mod.accent }"
          @pointerenter="prefetchRoute(mod.prefetchKey)"
          @click="mod.onOpen()"
        >
          <div class="portal-tile-icon" :style="{ background: mod.gradient }">
            <ModuleIconSvg :name="mod.id" :size="28" />
          </div>
          <div class="portal-tile-body">
            <div class="portal-tile-head">
              <h2>{{ mod.title }}</h2>
              <span class="portal-tile-stat">{{ mod.statText }}</span>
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
  </div>
</template>

<style scoped>
.portal-home {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.portal-welcome-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 16px 20px;
}

.portal-welcome-copy h1 {
  margin: 0;
  font-size: 1.32rem;
  font-weight: 900;
}

.portal-welcome-copy p {
  margin: 4px 0 0;
  font-size: 0.84rem;
  color: var(--text-muted);
}

.portal-welcome-stats {
  display: flex;
  align-items: center;
  gap: 8px;
}

.portal-mini-stat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  line-height: 1;
  padding: 7px 12px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(165, 195, 255, 0.2);
  color: var(--text-primary);
  font-size: 0.86rem;
  transition:
    transform 140ms ease,
    border-color 150ms ease,
    background 150ms ease;
}

.portal-mini-stat:hover {
  transform: translateY(-2px);
  border-color: var(--accent-gold);
  background: rgba(255, 255, 255, 0.14);
}

.mini-stat-svg {
  display: block;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
.mini-stat-svg.gold {
  color: #fde047;
}
.mini-stat-svg.cyan {
  color: #38bdf8;
}
.mini-stat-svg.emerald {
  color: #34d399;
}

.portal-mini-stat strong {
  display: block;
  font-family: var(--font-number);
  font-weight: 900;
  line-height: 1;
}

.portal-mini-stat small {
  display: block;
  font-size: 0.74rem;
  color: var(--text-muted);
  font-weight: 700;
  line-height: 1;
}

.mini-stat-text {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
}

.portal-resume-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.portal-resume-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 16px;
  border-radius: 18px;
  background: linear-gradient(125deg, rgba(251, 191, 36, 0.16), rgba(56, 189, 248, 0.14));
  border: 1.5px solid rgba(251, 191, 36, 0.45);
}

.portal-resume-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
  font-size: 0.88rem;
}

.portal-resume-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.22);
  color: #fde047;
  font-size: 0.74rem;
  font-weight: 900;
  white-space: nowrap;
}

.portal-resume-meta {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.portal-resume-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.portal-resume-cta {
  padding: 7px 16px;
  font-size: 0.84rem;
}

.portal-resume-discard {
  padding: 7px 10px;
  font-size: 0.78rem;
}

.portal-launcher-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.portal-tile {
  display: flex;
  align-items: center;
  gap: 14px;
  text-align: left;
  padding: 18px 18px;
  border-radius: 22px;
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
  box-shadow: 0 12px 28px rgba(4, 10, 32, 0.35);
}

.portal-tile:active {
  transform: translateY(1px);
}

.portal-tile-icon {
  width: 52px;
  height: 52px;
  border-radius: 15px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.24);
}

.portal-tile-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.portal-tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.portal-tile-head h2 {
  margin: 0;
  font-size: 1.04rem;
  font-weight: 900;
  white-space: nowrap;
}

.portal-tile-stat {
  font-size: 0.72rem;
  font-weight: 800;
  color: var(--tile-accent, var(--accent-cyan));
  white-space: nowrap;
}

.portal-tile-sub {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-secondary);
  line-height: 1.38;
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

:global(body.eye-care-mode) .portal-mini-stat {
  background: rgba(235, 244, 230, 0.92);
  border-color: rgba(94, 132, 102, 0.26);
}

:global(body.eye-care-mode) .portal-resume-row {
  background: rgba(246, 236, 198, 0.72);
  border-color: rgba(180, 128, 30, 0.45);
}

:global(body.eye-care-mode) .portal-resume-badge {
  background: rgba(180, 128, 30, 0.16);
  color: #7c4d04;
}

@media (max-width: 960px) {
  .portal-launcher-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .portal-home {
    gap: 12px;
  }

  .portal-welcome-strip {
    padding: 12px 14px;
    gap: 10px;
  }

  .portal-welcome-copy h1 {
    font-size: 1.12rem;
  }

  .portal-welcome-copy p {
    display: none;
  }

  .portal-welcome-stats {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }

  .portal-mini-stat {
    justify-content: center;
    padding: 6px 6px;
    font-size: 0.78rem;
  }

  .portal-resume-row {
    padding: 10px 12px;
    flex-wrap: nowrap;
    gap: 8px;
  }

  .portal-resume-info {
    flex: 1 1 auto;
    min-width: 0;
    gap: 6px;
  }

  .portal-resume-badge {
    padding: 2px 7px;
    font-size: 0.7rem;
  }

  .portal-resume-btns {
    flex-direction: row-reverse;
    gap: 6px;
  }

  .portal-resume-cta,
  .portal-resume-discard {
    min-height: 38px;
  }

  .portal-launcher-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .portal-tile {
    flex-direction: column;
    align-items: flex-start;
    padding: 13px 12px;
    gap: 10px;
    border-radius: 18px;
  }

  .portal-tile:nth-child(5) {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    padding: 13px 14px;
  }

  .portal-tile-icon {
    width: 44px;
    height: 44px;
    border-radius: 13px;
  }

  .portal-tile-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }

  .portal-tile:nth-child(5) .portal-tile-head {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .portal-tile-head h2 {
    font-size: 0.96rem;
  }

  .portal-tile-sub {
    font-size: 0.74rem;
  }

  .portal-tile-arrow {
    display: none;
  }

  .portal-tile:nth-child(5) .portal-tile-arrow {
    display: block;
  }
}
</style>
