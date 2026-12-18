<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import MascotBar from '@/components/common/MascotBar.vue';
import QuizArenaPanel from '@/components/quiz/QuizArenaPanel.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { COSMOS_QUIZ_KIND_LABELS, getCosmosQuizCopy, resolveCosmosInspectTarget } from '@/application/quizCopy';
import type { CosmosQuizMode } from '@/core/cosmos/cosmosQuizBank';
import type { DeepSpaceTopic } from '@/data/cosmos/solarBodies';
import { useCosmosStore } from '@/stores/useCosmosStore';
import SolarSystemStage from '@/views/cosmos/SolarSystemStage.vue';
import ScienceExplorePanel from '@/components/science/ScienceExplorePanel.vue';

const router = useRouter();
const cosmos = useCosmosStore();
const expandedTopics = ref(new Set<string>());
const deepSpaceTopics = computed(() => contentCatalog.cosmos.deepSpaceTopics);
const solarBodies = computed(() => contentCatalog.cosmos.solarBodies);
const questionCount = computed(() => contentCatalog.cosmos.questionBank.length);
const quizCopy = computed(() => getCosmosQuizCopy());
const sortedPlanets = computed(() =>
  solarBodies.value.filter((b) => b.order > 0).sort((a, b) => b.diameterKm - a.diameterKm),
);
const maxPlanetKm = computed(() => Math.max(...sortedPlanets.value.map((p) => p.diameterKm), 1));

function handleStart(): void {
  cosmos.startQuiz();
  void router.push({ name: 'cosmos-quiz' });
}

function handleMobileQuizStart(mode: CosmosQuizMode): void {
  cosmos.selectQuizMode(mode);
  handleStart();
}

function handleStartReview(questionIds?: string[]): void {
  cosmos.startReviewQuiz(questionIds);
  void router.push({ name: 'cosmos-quiz' });
}

function handleResume(): void {
  void router.push({ name: 'cosmos-quiz' });
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  cosmos.focusSolarBody(payload.targetId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function handleExploreSelect(bodyId: string): void {
  cosmos.selectBody(bodyId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleTopic(id: string): void {
  const next = new Set(expandedTopics.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedTopics.value = next;
}

function hiddenHighlightCount(topic: DeepSpaceTopic): number {
  return Math.max(0, topic.highlights.length - 1);
}

function disclosureLabel(topic: DeepSpaceTopic): string {
  if (expandedTopics.value.has(topic.id)) return '收起冷知识';
  const hiddenCount = hiddenHighlightCount(topic);
  return hiddenCount > 0 ? `展开 ${hiddenCount} 条冷知识` : '展开星宝秘籍';
}
</script>

<template>
  <section
    class="glass-panel world-subtab-bar cosmos-subtab-bar"
    :class="{ 'explore-mobile-hidden': cosmos.subTab === 'explore' }"
  >
    <div>
      <h2 class="section-title" style="font-size: var(--ss-font-size-xl)">
        <ControlIconSvg name="galaxy" :size="18" /> 宇宙科普馆 · 八大行星、银河系与黑洞
      </h2>
      <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
        观察实时运行的 3D 太阳系八大行星，探索银河系与黑洞奥秘，再去「宇宙之最赛题集」赢取 S 级！
      </p>
    </div>
    <div class="tab-bar cosmos-subtab-tabs" role="tablist">
      <button class="nav-pill" :class="{ active: cosmos.subTab === 'explore' }" @click="cosmos.setSubTab('explore')">
        <ControlIconSvg name="planet" :size="14" /> 交互太阳系 &amp; 宇宙百科
      </button>
      <button class="nav-pill" :class="{ active: cosmos.subTab === 'arena' }" @click="cosmos.setSubTab('arena')">
        <ControlIconSvg name="trophy" :size="14" /> 宇宙之最赛题集（训练/比赛）{{
          cosmos.quizStats.activeSession?.status === 'playing' ? ' ●' : ''
        }}
      </button>
    </div>
  </section>

  <template v-if="cosmos.subTab === 'explore'">
    <MascotBar
      class="cosmos-desktop-section"
      mood="happy"
      text="快记口诀「水金地火，木土天海」！点击太阳系动画里的任意行星，看看谁最热、谁最大、谁能浮在水面上吧！"
      :tag="`共 ${questionCount} 道宇宙之最赛题`"
    />

    <!-- Section 1: 实时 3D 透视太阳系 + 行星聚光灯 -->
    <SolarSystemStage @go-arena="cosmos.setSubTab('arena')" @start-quiz="handleMobileQuizStart" />

    <ScienceExplorePanel module="cosmos" @select="handleExploreSelect" />

    <!-- Section 2: 深空百科 -->
    <section class="glass-panel cosmos-desktop-section" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
      <div>
        <h2 style="font-size: var(--ss-font-size-xl); font-weight: 900">
          <span class="section-title">
            <ControlIconSvg name="telescope" :size="16" />
            从太阳系飞向深空：银河系与神秘黑洞
          </span>
        </h2>
        <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
          跳出太阳系，认识千亿恒星组成的银河系和连光都逃不出去的宇宙黑洞！
        </p>
      </div>

      <div class="deep-space-grid">
        <article
          v-for="topic in deepSpaceTopics"
          :key="topic.id"
          class="deep-space-card"
          :style="{ '--ds-accent': topic.accent }"
        >
          <div style="display: flex; align-items: center; gap: var(--ss-space-2)">
            <span class="deep-space-icon" :style="{ color: topic.accent }">
              <ControlIconSvg :name="topic.icon" :size="26" />
            </span>
            <div>
              <span class="world-badge" :style="{ background: topic.accent }">{{ topic.badge }}</span>
              <h3 style="font-size: var(--ss-font-size-lg); font-weight: 900; margin-top: var(--ss-space-1)">
                {{ topic.title }}
              </h3>
              <div style="font-size: var(--ss-font-size-xs); color: var(--accent-gold-bright); font-weight: 800">
                <ControlIconSvg name="ruler" :size="13" /> {{ topic.scaleText }}
              </div>
            </div>
          </div>
          <p style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); line-height: var(--ss-leading-relaxed)">
            {{ topic.summary }}
          </p>
          <ul class="deep-space-list">
            <li v-for="(item, idx) in topic.highlights.slice(0, 1)" :key="idx">{{ item }}</li>
          </ul>
          <div class="deep-space-disclosure">
            <button
              class="deep-space-toggle"
              type="button"
              :aria-expanded="expandedTopics.has(topic.id)"
              :aria-controls="`deep-space-more-${topic.id}`"
              @click="toggleTopic(topic.id)"
            >
              {{ disclosureLabel(topic) }}
              <ControlIconSvg name="chevron-down" :size="14" />
            </button>
            <Transition name="deep-space">
              <div v-if="expandedTopics.has(topic.id)" :id="`deep-space-more-${topic.id}`" class="deep-space-more">
                <ul class="deep-space-list">
                  <li v-for="(item, idx) in topic.highlights.slice(1)" :key="idx">
                    {{ item }}
                  </li>
                </ul>
                <div class="science-math-link">
                  <ControlIconSvg name="sparkle" :size="13" />
                  <strong>星宝秘籍：</strong>{{ topic.funFact }}
                </div>
              </div>
            </Transition>
          </div>
        </article>
      </div>
    </section>

    <!-- Section 3: 八大行星个头大 PK -->
    <section class="glass-panel cosmos-desktop-section" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
      <div>
        <h2 class="section-title" style="font-size: var(--ss-font-size-xl)">
          <ControlIconSvg name="chart" :size="16" /> 八大行星个头大 PK（真实直径比例）
        </h2>
        <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
          看一看气态巨行星（木星、土星）比岩石行星（地球、火星、水星）大多少倍！
        </p>
      </div>
      <div class="comparison-bars">
        <div v-for="p in sortedPlanets" :key="p.id" class="comp-bar-item">
          <div class="comp-bar-head">
            <span :style="{ fontWeight: p.id === 'jupiter' || p.id === 'earth' ? 900 : 700 }">
              <ControlIconSvg :name="p.icon" :size="13" />
              {{ p.name }}（{{ p.diameterVsEarth }}）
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
    <section
      class="resume-banner cosmos-desktop-section"
      style="border-color: color-mix(in srgb, var(--accent-purple) 60%, transparent)"
    >
      <div>
        <div class="resume-badge" style="background: var(--accent-purple-soft); color: var(--accent-purple-bright)">
          <ControlIconSvg name="trophy" :size="14" /> 宇宙之最赛题集 · {{ questionCount }} 道分级赛题
        </div>
        <div style="font-size: var(--ss-font-size-xl); font-weight: 900">
          准备好当小小天文学家了吗？来挑战「宇宙之最」训练与速答赛！
        </div>
        <div style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin-top: var(--ss-space-1)">
          八大行星之最、银河系光年尺度、黑洞事件视界全覆盖，分星际启蒙 / 银河探险 / 黑洞大师三档！
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" @click="cosmos.setSubTab('arena')">
          <ControlIconSvg name="trophy" :size="14" /> 进入宇宙之最赛题集
        </button>
      </div>
    </section>
  </template>

  <QuizArenaPanel
    v-else
    view-mode="lobby"
    :total-bank-count="questionCount"
    :tiers="contentCatalog.cosmos.quizTiers"
    :tier-map="contentCatalog.cosmos.quizTierMap"
    :selected-mode="cosmos.quizMode"
    :selected-tier="cosmos.quizTier"
    :stats="cosmos.quizStats"
    :kind-labels="COSMOS_QUIZ_KIND_LABELS"
    :copy="quizCopy"
    :resolve-inspect-target="resolveCosmosInspectTarget"
    @select-mode="cosmos.selectQuizMode"
    @select-tier="cosmos.selectQuizTier"
    @start="handleStart"
    @start-review="handleStartReview"
    @resume="handleResume"
    @exit="cosmos.exitQuiz"
    @back-explore="cosmos.setSubTab('explore')"
    @inspect="handleInspect"
  />
</template>

<style scoped>
@media (max-width: 640px) {
  .cosmos-subtab-bar.explore-mobile-hidden,
  .cosmos-desktop-section {
    display: none !important;
  }

  .cosmos-subtab-bar {
    align-items: flex-start;
    gap: var(--ss-space-2);
    padding: var(--ss-space-2);
  }

  .cosmos-subtab-tabs {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cosmos-subtab-tabs :deep(.nav-pill) {
    min-width: 0;
    justify-content: center;
    padding: var(--ss-space-2) var(--ss-space-2);
    font-size: var(--ss-font-size-xs);
  }
}
</style>
