<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import MascotBar from '@/components/common/MascotBar.vue';
import QuizArenaPanel, { type QuizArenaCopy } from '@/components/quiz/QuizArenaPanel.vue';
import {
  COSMOS_QUESTION_BANK,
  COSMOS_QUIZ_TIER_MAP,
  COSMOS_QUIZ_TIERS,
  type CosmosQuestion,
} from '@/core/cosmos/cosmosQuizBank';
import { DEEP_SPACE_TOPICS, SOLAR_BODIES } from '@/data/cosmos/solarBodies';
import { useCosmosStore } from '@/stores/useCosmosStore';
import SolarSystemStage from '@/views/cosmos/SolarSystemStage.vue';

const cosmos = useCosmosStore();

const sortedPlanets = computed(() =>
  SOLAR_BODIES.filter((b) => b.order > 0).sort((a, b) => b.diameterKm - a.diameterKm),
);
const maxPlanetKm = computed(() => Math.max(...sortedPlanets.value.map((p) => p.diameterKm), 1));

const KIND_LABELS: Record<string, string> = {
  planets: '🪐 八大行星题',
  extremes: '🏆 宇宙之最题',
  galaxy: '🌌 银河与光年题',
  blackhole: '🕳️ 神秘黑洞题',
};

const ARENA_COPY: QuizArenaCopy = {
  mascotIntro: `欢迎挑战「宇宙之最」赛题集！共收录 ${COSMOS_QUESTION_BANK.length} 道太阳系八大行星、银河系与黑洞精选赛题，来测测你是哪一级的宇宙小博士吧！`,
  totalLabel: '宇宙赛题总数',
  totalColor: '#a78bfa',
  trainingTitle: '宇宙训练营',
  trainingDesc: '轻松无倒计时压力，支持线索提示与趣味科学解析，错题自动收入巩固本！',
  compTitle: '宇宙之最速答赛',
  compDesc: '限时竞速 + 连击加成 + 速度加分，冲击 S 级银河小船长勋章与最高分纪录！',
  tierStepTitle: '🌌 第二步：选择宇宙赛题等级',
  startCompText: (label) => `开启「${label}」宇宙速答赛`,
  startTrainText: (label) => `进入「${label}」宇宙训练营`,
  defaultKindLabel: '🌌 宇宙问答',
  hintBannerTitle: '💡 星宝宇宙线索',
  inspectAnswerLabel: '🪐 去太阳系看它',
  inspectSummaryLabel: '🪐 去太阳系看',
  summaryCompBadge: '🏆 宇宙之最速答赛',
  summaryTrainBadge: '🎯 宇宙训练营',
  summarySubtitle: '宇宙之最评级',
  summaryReviewTitle: '📋 本局宇宙赛题复盘',
  backExploreLabel: '🪐 回太阳系图鉴',
};

function resolveInspectTarget(q: CosmosQuestion): string | undefined {
  return q.focusBodyId;
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  cosmos.focusSolarBody(payload.targetId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

watch(
  [() => cosmos.subTab, () => cosmos.quizStats.activeSession?.status],
  () => {
    cosmos.syncQuizTimer(true);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  cosmos.stopQuizTimer();
});
</script>

<template>
  <section class="glass-panel world-subtab-bar">
    <div>
      <h2 style="font-size: 1.18rem; font-weight: 900">🌌 宇宙科普馆 · 八大行星、银河系与黑洞</h2>
      <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
        观察实时运行的 3D 太阳系八大行星，探索银河系与黑洞奥秘，再去「宇宙之最赛题集」赢取 S 级！
      </p>
    </div>
    <div class="tab-bar" role="tablist">
      <button
        class="nav-pill"
        :class="{ active: cosmos.subTab === 'explore' }"
        @click="cosmos.setSubTab('explore')"
      >
        🪐 交互太阳系 &amp; 宇宙百科
      </button>
      <button
        class="nav-pill"
        :class="{ active: cosmos.subTab === 'arena' }"
        @click="cosmos.setSubTab('arena')"
      >
        🏆 宇宙之最赛题集（训练/比赛）{{
          cosmos.quizStats.activeSession?.status === 'playing' ? ' ●' : ''
        }}
      </button>
    </div>
  </section>

  <template v-if="cosmos.subTab === 'explore'">
    <MascotBar
      mood="happy"
      text="快记口诀「水金地火，木土天海」！点击太阳系动画里的任意行星，看看谁最热、谁最大、谁能浮在水面上吧！"
      :tag="`共 ${COSMOS_QUESTION_BANK.length} 道宇宙之最赛题`"
    />

    <!-- Section 1: 实时 3D 透视太阳系 + 行星聚光灯 -->
    <SolarSystemStage />

    <!-- Section 2: 深空百科 -->
    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 14px">
      <div>
        <h2 style="font-size: 1.18rem; font-weight: 900">
          🔭 从太阳系飞向深空：银河系与神秘黑洞
        </h2>
        <p style="font-size: 0.83rem; color: var(--text-muted); margin-top: 2px">
          跳出太阳系，认识千亿恒星组成的银河系和连光都逃不出去的宇宙黑洞！
        </p>
      </div>

      <div class="deep-space-grid">
        <article
          v-for="topic in DEEP_SPACE_TOPICS"
          :key="topic.id"
          class="deep-space-card"
          :style="{ '--ds-accent': topic.accent }"
        >
          <div style="display: flex; align-items: center; gap: 10px">
            <span class="deep-space-icon">{{ topic.icon }}</span>
            <div>
              <span class="world-badge" :style="{ background: topic.accent }">{{
                topic.badge
              }}</span>
              <h3 style="font-size: 1.08rem; font-weight: 900; margin-top: 4px">
                {{ topic.title }}
              </h3>
              <div style="font-size: 0.76rem; color: #fde047; font-weight: 800">
                📏 {{ topic.scaleText }}
              </div>
            </div>
          </div>
          <p style="font-size: 0.86rem; color: var(--text-secondary); line-height: 1.55">
            {{ topic.summary }}
          </p>
          <ul class="deep-space-list">
            <li v-for="(item, idx) in topic.highlights" :key="idx">{{ item }}</li>
          </ul>
          <div class="science-math-link">✨ <strong>星宝秘籍：</strong>{{ topic.funFact }}</div>
        </article>
      </div>
    </section>

    <!-- Section 3: 八大行星个头大 PK -->
    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 14px">
      <div>
        <h2 style="font-size: 1.15rem; font-weight: 900">📊 八大行星个头大 PK（真实直径比例）</h2>
        <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
          看一看气态巨行星（木星、土星）比岩石行星（地球、火星、水星）大多少倍！
        </p>
      </div>
      <div class="comparison-bars">
        <div v-for="p in sortedPlanets" :key="p.id" class="comp-bar-item">
          <div class="comp-bar-head">
            <span :style="{ fontWeight: p.id === 'jupiter' || p.id === 'earth' ? 900 : 700 }">
              {{ p.icon }} {{ p.name }}（{{ p.diameterVsEarth }}）
            </span>
            <strong style="font-family: var(--font-number)" :style="{ color: p.color }">
              {{ p.diameterKm.toLocaleString() }} km
            </strong>
          </div>
          <div class="comp-bar-track">
            <div
              class="comp-bar-fill"
              :style="{
                width: `${Math.max(5, Math.round((p.diameterKm / maxPlanetKm) * 100))}%`,
                background: p.color,
              }"
            ></div>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 4: 引导进入宇宙之最赛题 -->
    <section class="resume-banner" style="border-color: rgba(167, 139, 250, 0.6)">
      <div>
        <div class="resume-badge" style="background: rgba(167, 139, 250, 0.25); color: #ddd6fe">
          🏆 宇宙之最赛题集 · {{ COSMOS_QUESTION_BANK.length }} 道分级赛题
        </div>
        <div style="font-size: 1.12rem; font-weight: 900">
          准备好当小小天文学家了吗？来挑战「宇宙之最」训练与速答赛！
        </div>
        <div style="font-size: 0.84rem; color: var(--text-secondary); margin-top: 4px">
          八大行星之最、银河系光年尺度、黑洞事件视界全覆盖，分星际启蒙 / 银河探险 / 黑洞大师三档！
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" @click="cosmos.setSubTab('arena')">
          🏆 进入宇宙之最赛题集
        </button>
      </div>
    </section>
  </template>

  <QuizArenaPanel
    v-else
    :total-bank-count="COSMOS_QUESTION_BANK.length"
    :tiers="COSMOS_QUIZ_TIERS"
    :tier-map="COSMOS_QUIZ_TIER_MAP"
    :selected-mode="cosmos.quizMode"
    :selected-tier="cosmos.quizTier"
    :stats="cosmos.quizStats"
    :kind-labels="KIND_LABELS"
    :copy="ARENA_COPY"
    :resolve-inspect-target="resolveInspectTarget"
    @select-mode="cosmos.selectQuizMode"
    @select-tier="cosmos.selectQuizTier"
    @start="cosmos.startQuiz"
    @start-review="cosmos.startReviewQuiz"
    @hint="cosmos.showQuizHint"
    @answer="cosmos.answerQuiz"
    @next="cosmos.nextQuizQuestion"
    @exit="cosmos.exitQuiz"
    @back-lobby="cosmos.exitQuiz"
    @back-explore="cosmos.setSubTab('explore')"
    @inspect="handleInspect"
  />
</template>
