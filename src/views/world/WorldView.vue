<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import MascotBar from '@/components/common/MascotBar.vue';
import QuizArenaPanel, { type QuizArenaCopy } from '@/components/quiz/QuizArenaPanel.vue';
import {
  WORLD_QUESTION_BANK,
  WORLD_QUIZ_TIER_MAP,
  WORLD_QUIZ_TIERS,
  type WorldQuestion,
} from '@/core/world/worldQuizBank';
import { COMPARISON_GROUPS, VERTICAL_MILESTONES, WORLD_EXTREMES } from '@/data/world/extremes';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useWorldStore } from '@/stores/useWorldStore';
import VerticalScaleSvg from '@/views/world/VerticalScaleSvg.vue';
import WorldGlobeStage from '@/views/world/WorldGlobeStage.vue';

const world = useWorldStore();
const globeStageRef = ref<InstanceType<typeof WorldGlobeStage> | null>(null);

const exploredSet = computed(() => new Set(world.exploredIds));
const maxCompVal = computed(() =>
  Math.max(...world.activeComparison.items.map((i) => i.value), 1),
);

const KIND_LABELS: Record<string, string> = {
  photo: '📸 实景识图题',
  fact: '🎯 核心知识题',
  compare: '⚖️ 尺度对比题',
  reason: '🧠 科学原理题',
};

const ARENA_COPY: QuizArenaCopy = {
  mascotIntro: `欢迎来到「世界之最」地理赛题集！共收录 ${WORLD_QUESTION_BANK.length} 道精选实景识图、尺度对比与趣味原理题，训练拿稳、比赛冲 S 级！所有成绩自动存入 IndexedDB~`,
  totalLabel: '地理赛题总数',
  totalColor: '#38bdf8',
  trainingTitle: '地理训练营',
  trainingDesc: '无倒计时压力，支持提示与详细科普解析，错题自动进入巩固本，轻松记住每个世界之最！',
  compTitle: '地理速答赛',
  compDesc: '限时竞速闯关 + 连击加成 + 速度加分，冲击 S 级地理小博士奖章与各档最高纪录！',
  tierStepTitle: '🏔️ 第二步：选择赛题难度等级',
  startCompText: (label) => `开启「${label}」地理速答赛`,
  startTrainText: (label) => `进入「${label}」地理训练营`,
  defaultKindLabel: '🌍 地理问答',
  hintBannerTitle: '💡 星宝地理线索',
  inspectAnswerLabel: '🌐 去 3D 地球看这里',
  inspectSummaryLabel: '🌐 3D 定位',
  summaryCompBadge: '🏆 地理速答赛',
  summaryTrainBadge: '🎯 地理训练营',
  summarySubtitle: '世界之最地理评级',
  summaryReviewTitle: '📋 本局地理题目复盘',
  backExploreLabel: '🌐 回 3D 地球图鉴',
};

function selectGalleryCard(id: string): void {
  soundEngine.playOperator('+');
  world.selectLandmark(id);
  if (!world.isFullscreen) {
    globeStageRef.value?.scrollIntoView();
  }
}

function resolveInspectTarget(q: WorldQuestion): string {
  return q.landmarkId;
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  world.viewLandmarkOnGlobe(payload.targetId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

watch(
  [() => world.subTab, () => world.quizStats.activeSession?.status],
  () => {
    world.syncQuizTimer(true);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  world.stopQuizTimer();
});
</script>

<template>
  <div class="glass-panel world-subtab-bar">
    <div>
      <h2 style="font-size: 1.18rem; font-weight: 900">🏔️ 世界之最 · 3D 地理探险与赛题集</h2>
      <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
        先在 3D 地球仪看实景学知识，再到地理赛题集训练比赛冲 S 级！
      </p>
    </div>
    <div class="tab-bar" role="tablist">
      <button
        class="nav-pill"
        :class="{ active: world.subTab === 'explore' }"
        @click="world.setSubTab('explore')"
      >
        🌐 3D 地球与实景图鉴
      </button>
      <button
        class="nav-pill"
        :class="{ active: world.subTab === 'arena' }"
        @click="world.setSubTab('arena')"
      >
        🏆 地理赛题集（训练/比赛）{{
          world.quizStats.activeSession?.status === 'playing' ? ' ●' : ''
        }}
      </button>
    </div>
  </div>

  <template v-if="world.subTab === 'explore'">
    <MascotBar
      mood="happy"
      text="快用手任意转动这颗 3D 地球仪！点一点地球上的发光图标，飞往全球 12 大「世界之最」欣赏真实风光照片，学完还能去「🏆 地理赛题集」训练和比赛！"
      :tag="`已探索 ${exploredSet.size}/${WORLD_EXTREMES.length}`"
    />

    <!-- Section 1: 3D 交互地球仪 + 实景聚光灯 -->
    <WorldGlobeStage ref="globeStageRef" />

    <!-- Section 2: 12 大世界之最实景图鉴 -->
    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 14px">
      <div
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        "
      >
        <div>
          <h2 style="font-size: 1.15rem; font-weight: 900">
            📸 12 大「世界之最」实景图鉴（点击即刻起飞定位！）
          </h2>
          <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
            点击下方任意实景卡片，上方 3D 地球仪会自动飞向它的真实经纬度！
          </p>
        </div>
        <div class="tab-bar" role="tablist">
          <button
            class="nav-pill"
            :class="{ active: world.category === 'all' }"
            @click="world.setCategory('all')"
          >
            ✨ 全部 ({{ WORLD_EXTREMES.length }})
          </button>
          <button
            class="nav-pill"
            :class="{ active: world.category === 'peaks' }"
            @click="world.setCategory('peaks')"
          >
            🏔️ 高山极点
          </button>
          <button
            class="nav-pill"
            :class="{ active: world.category === 'water' }"
            @click="world.setCategory('water')"
          >
            🌊 江河湖海
          </button>
          <button
            class="nav-pill"
            :class="{ active: world.category === 'land' }"
            @click="world.setCategory('land')"
          >
            🏜️ 沙漠奇观
          </button>
          <button
            class="nav-pill"
            :class="{ active: world.category === 'china' }"
            @click="world.setCategory('china')"
          >
            🇨🇳 中国骄傲
          </button>
        </div>
      </div>

      <div class="world-cards-grid">
        <article
          v-for="item in world.filteredCards"
          :key="item.id"
          class="world-card"
          :class="{ expanded: world.selectedCardId === item.id }"
          :style="{ '--world-accent': item.accent }"
        >
          <button class="world-card-trigger" @click="selectGalleryCard(item.id)">
            <div class="world-card-thumb-wrap">
              <img class="world-card-thumb" :src="item.image" :alt="item.title" loading="lazy" />
              <span class="world-badge thumb-badge" :style="{ background: item.accent }">
                {{ item.icon }} {{ item.badge }}
              </span>
              <span v-if="exploredSet.has(item.id)" class="world-explored-pill">✓ 已探索</span>
            </div>
            <div class="world-card-content">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px">
                <h4 class="world-card-title">{{ item.title }}</h4>
                <span class="world-card-metric">{{ item.metric }}</span>
              </div>
              <div class="world-card-loc">📍 {{ item.location }}</div>
              <p class="world-card-summary">{{ item.summary }}</p>
            </div>
          </button>
        </article>
      </div>
    </section>

    <!-- Section 3: 地球垂直探险尺 -->
    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 14px">
      <div>
        <h2 style="font-size: 1.15rem; font-weight: 900">📏 地球垂直探险尺：从最高点到最深点</h2>
        <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
          点击剖面图圆点或地标，直观对比 +8,849 米珠峰与 −10,984 米马里亚纳海沟！
        </p>
      </div>

      <div class="vertical-explorer-grid">
        <div class="vertical-svg-card">
          <VerticalScaleSvg
            :active-milestone-id="world.activeMilestone.id"
            @select="world.setMilestone"
          />
        </div>

        <div class="vertical-info-col">
          <div class="vertical-pills">
            <button
              v-for="m in VERTICAL_MILESTONES"
              :key="m.id"
              class="city-pill"
              :class="{ active: m.id === world.activeMilestone.id }"
              @click="world.setMilestone(m.id)"
            >
              {{ m.icon }} {{ m.name.replace(/（.*）/, '') }}
            </button>
          </div>

          <div
            class="vertical-detail-card"
            :style="{ borderColor: world.activeMilestone.color }"
          >
            <div
              style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
              "
            >
              <div style="font-size: 1.1rem; font-weight: 900">
                {{ world.activeMilestone.icon }} {{ world.activeMilestone.name }}
              </div>
              <span
                class="vertical-meter-pill"
                :style="{ background: world.activeMilestone.color }"
              >
                {{
                  world.activeMilestone.meters > 0
                    ? `+${world.activeMilestone.meters.toLocaleString()} 米`
                    : `${world.activeMilestone.meters.toLocaleString()} 米`
                }}
              </span>
            </div>
            <div style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700">
              📍 {{ world.activeMilestone.location }}
            </div>
            <p style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.55">
              {{ world.activeMilestone.desc }}
            </p>
            <div class="science-math-link">
              🔢 <strong>尺度对比：</strong>{{ world.activeMilestone.mathCompare }}
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 4: 趣味尺度大 PK -->
    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 14px">
      <div
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        "
      >
        <div>
          <h2 style="font-size: 1.15rem; font-weight: 900">📊 趣味尺度大 PK（真实比例直观看！）</h2>
        </div>
        <div class="tab-bar">
          <button
            v-for="g in COMPARISON_GROUPS"
            :key="g.id"
            class="nav-pill"
            :class="{ active: g.id === world.activeComparison.id }"
            @click="world.setComparison(g.id)"
          >
            {{ g.title }}
          </button>
        </div>
      </div>

      <div class="comparison-bars">
        <div v-for="row in world.activeComparison.items" :key="row.name" class="comp-bar-item">
          <div class="comp-bar-head">
            <span :style="{ fontWeight: row.highlight ? 900 : 700 }">{{ row.name }}</span>
            <strong style="font-family: var(--font-number)" :style="{ color: row.color }">
              {{ row.label }}
            </strong>
          </div>
          <div class="comp-bar-track">
            <div
              class="comp-bar-fill"
              :style="{
                width: `${Math.max(8, Math.round((row.value / maxCompVal) * 100))}%`,
                background: row.color,
              }"
            ></div>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 5: 地理赛题引导横幅 -->
    <section class="resume-banner">
      <div>
        <div class="resume-badge">
          🏆 地理知识赛题集 · {{ WORLD_QUESTION_BANK.length }} 道分级精选赛题
        </div>
        <div style="font-size: 1.12rem; font-weight: 900">
          学完 3D 图鉴了吗？来场「世界之最」训练或限时速答赛！
        </div>
        <div style="font-size: 0.84rem; color: var(--text-secondary); margin-top: 4px">
          包含实景看图猜地标、尺度对比与趣味原理，分为入门 / 进阶 / 大师三档，成绩自动保存！
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" @click="world.setSubTab('arena')">
          🏆 进入地理赛题集
        </button>
      </div>
    </section>
  </template>

  <QuizArenaPanel
    v-else
    :total-bank-count="WORLD_QUESTION_BANK.length"
    :tiers="WORLD_QUIZ_TIERS"
    :tier-map="WORLD_QUIZ_TIER_MAP"
    :selected-mode="world.quizMode"
    :selected-tier="world.quizTier"
    :stats="world.quizStats"
    :kind-labels="KIND_LABELS"
    :copy="ARENA_COPY"
    :resolve-inspect-target="resolveInspectTarget"
    @select-mode="world.selectQuizMode"
    @select-tier="world.selectQuizTier"
    @start="world.startQuiz"
    @start-review="world.startReviewQuiz"
    @hint="world.showQuizHint"
    @answer="world.answerQuiz"
    @next="world.nextQuizQuestion"
    @exit="world.exitQuiz"
    @back-lobby="world.exitQuiz"
    @back-explore="world.setSubTab('explore')"
    @inspect="handleInspect"
  />
</template>
