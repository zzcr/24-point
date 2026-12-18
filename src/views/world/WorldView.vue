<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import MascotBar from '@/components/common/MascotBar.vue';
import QuizArenaPanel from '@/components/quiz/QuizArenaPanel.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { WORLD_QUIZ_KIND_LABELS, getWorldQuizCopy, resolveWorldInspectTarget } from '@/application/quizCopy';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useWorldStore } from '@/stores/useWorldStore';
import { imageSrcSet, preferredImageSrc } from '@/utils/responsiveImage';
import VerticalScaleSvg from '@/views/world/VerticalScaleSvg.vue';
import WorldGlobeStage from '@/views/world/WorldGlobeStage.vue';
import ScienceExplorePanel from '@/components/science/ScienceExplorePanel.vue';

const router = useRouter();
const world = useWorldStore();
const globeStageRef = ref<InstanceType<typeof WorldGlobeStage> | null>(null);

const exploredSet = computed(() => new Set(world.exploredIds));
const maxCompVal = computed(() => Math.max(...world.activeComparison.items.map((i) => i.value), 1));
const extremes = computed(() => contentCatalog.world.extremes);
const milestones = computed(() => contentCatalog.world.verticalMilestones);
const comparisonGroups = computed(() => contentCatalog.world.comparisonGroups);
const questionCount = computed(() => contentCatalog.world.questionBank.length);
const quizCopy = computed(() => getWorldQuizCopy());

function selectGalleryCard(id: string): void {
  soundEngine.playOperator('+');
  world.selectLandmark(id);
  if (!world.isFullscreen) {
    globeStageRef.value?.scrollIntoView();
  }
}

function handleStart(): void {
  world.startQuiz();
  void router.push({ name: 'world-quiz' });
}

function handleMobileQuizStart(mode: 'training' | 'competition'): void {
  world.selectQuizMode(mode);
  handleStart();
}

function handleStartReview(questionIds?: string[]): void {
  world.startReviewQuiz(questionIds);
  void router.push({ name: 'world-quiz' });
}

function handleResume(): void {
  void router.push({ name: 'world-quiz' });
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  world.viewLandmarkOnGlobe(payload.targetId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
</script>

<template>
  <div class="glass-panel world-subtab-bar" :class="{ 'explore-mobile-hidden': world.subTab === 'explore' }">
    <div>
      <h2 class="section-title" style="font-size: var(--ss-font-size-xl)">
        <ControlIconSvg name="globe" :size="18" /> 世界之最 · 3D 地理探险与赛题集
      </h2>
      <p class="world-header-copy" style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
        先在 3D 地球仪看实景学知识，再到地理赛题集训练比赛冲 S 级！
      </p>
    </div>
    <div class="tab-bar world-subtab-tabs" role="tablist">
      <button class="nav-pill" :class="{ active: world.subTab === 'explore' }" @click="world.setSubTab('explore')">
        <ControlIconSvg name="globe" :size="14" /> 3D 地球与实景图鉴
      </button>
      <button class="nav-pill" :class="{ active: world.subTab === 'arena' }" @click="world.setSubTab('arena')">
        <ControlIconSvg name="trophy" :size="14" /> 地理赛题集（训练/比赛）{{
          world.quizStats.activeSession?.status === 'playing' ? ' ●' : ''
        }}
      </button>
    </div>
  </div>

  <template v-if="world.subTab === 'explore'">
    <MascotBar
      class="world-desktop-section"
      mood="happy"
      text="快用手任意转动这颗 3D 地球仪！点一点地球上的发光图标，飞往全球 12 大「世界之最」欣赏真实风光照片，学完还能去「地理赛题集」训练和比赛！"
      :tag="`已探索 ${exploredSet.size}/${extremes.length}`"
    />

    <!-- Section 1: 3D 交互地球仪 + 实景聚光灯 -->
    <WorldGlobeStage ref="globeStageRef" @go-arena="world.setSubTab('arena')" @start-quiz="handleMobileQuizStart" />

    <ScienceExplorePanel module="world" @select="selectGalleryCard" />

    <!-- Section 2: 12 大世界之最实景图鉴 -->
    <section class="glass-panel world-desktop-section" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--ss-space-2); flex-wrap: wrap">
        <div>
          <h2 style="font-size: var(--ss-font-size-xl); font-weight: 900">
            <span class="section-title">
              <ControlIconSvg name="camera" :size="16" />
              12 大「世界之最」实景图鉴（点击即刻起飞定位！）
            </span>
          </h2>
          <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
            点击下方任意实景卡片，上方 3D 地球仪会自动飞向它的真实经纬度！
          </p>
        </div>
        <div class="tab-bar" role="tablist">
          <button class="nav-pill" :class="{ active: world.category === 'all' }" @click="world.setCategory('all')">
            <ControlIconSvg name="sparkle" :size="14" /> 全部 ({{ extremes.length }})
          </button>
          <button class="nav-pill" :class="{ active: world.category === 'peaks' }" @click="world.setCategory('peaks')">
            <ControlIconSvg name="mountain" :size="14" /> 高山极点
          </button>
          <button class="nav-pill" :class="{ active: world.category === 'water' }" @click="world.setCategory('water')">
            <ControlIconSvg name="wave" :size="14" /> 江河湖海
          </button>
          <button class="nav-pill" :class="{ active: world.category === 'land' }" @click="world.setCategory('land')">
            <ControlIconSvg name="desert" :size="14" /> 沙漠奇观
          </button>
          <button class="nav-pill" :class="{ active: world.category === 'china' }" @click="world.setCategory('china')">
            <ControlIconSvg name="flag" :size="14" /> 中国骄傲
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
              <img
                v-img-fade
                v-image-viewer="{ title: item.title, caption: item.imageCaption }"
                class="world-card-thumb"
                :src="preferredImageSrc(item.image)"
                :srcset="imageSrcSet(item.image)"
                sizes="(max-width: 640px) 50vw, 400px"
                :alt="item.title"
                loading="lazy"
                decoding="async"
              />
              <span class="world-badge thumb-badge" :style="{ background: item.accent }">
                <ControlIconSvg :name="item.icon" :size="12" /> {{ item.badge }}
              </span>
              <span v-if="exploredSet.has(item.id)" class="world-explored-pill">
                <ControlIconSvg name="check" :size="12" /> 已探索
              </span>
            </div>
            <div class="world-card-content">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--ss-space-2)">
                <h4 class="world-card-title">{{ item.title }}</h4>
                <span class="world-card-metric">{{ item.metric }}</span>
              </div>
              <div class="world-card-loc"><ControlIconSvg name="map-pin" :size="12" /> {{ item.location }}</div>
              <p class="world-card-summary" :title="item.summary">{{ item.summary }}</p>
            </div>
          </button>
        </article>
      </div>
    </section>

    <!-- Section 3: 地球垂直探险尺 -->
    <section class="glass-panel world-desktop-section" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
      <div>
        <h2 class="section-title" style="font-size: var(--ss-font-size-xl)">
          <ControlIconSvg name="ruler" :size="16" /> 地球垂直探险尺：从最高点到最深点
        </h2>
        <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
          点击剖面图圆点或地标，直观对比 +8,849 米珠峰与 −10,984 米马里亚纳海沟！
        </p>
      </div>

      <div class="vertical-explorer-grid">
        <div class="vertical-svg-card">
          <VerticalScaleSvg :active-milestone-id="world.activeMilestone.id" @select="world.setMilestone" />
        </div>

        <div class="vertical-info-col">
          <div class="vertical-pills">
            <button
              v-for="m in milestones"
              :key="m.id"
              class="city-pill"
              :class="{ active: m.id === world.activeMilestone.id }"
              @click="world.setMilestone(m.id)"
            >
              <ControlIconSvg :name="m.icon" :size="12" />
              {{ m.name.replace(/（.*）/, '') }}
            </button>
          </div>

          <div class="vertical-detail-card" :style="{ borderColor: world.activeMilestone.color }">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--ss-space-2); flex-wrap: wrap">
              <div style="font-size: var(--ss-font-size-lg); font-weight: 900">
                <span class="section-title">
                  <ControlIconSvg :name="world.activeMilestone.icon" :size="15" />
                  {{ world.activeMilestone.name }}
                </span>
              </div>
              <span class="vertical-meter-pill" :style="{ background: world.activeMilestone.color }">
                {{
                  world.activeMilestone.meters > 0
                    ? `+${world.activeMilestone.meters.toLocaleString()} 米`
                    : `${world.activeMilestone.meters.toLocaleString()} 米`
                }}
              </span>
            </div>
            <div style="font-size: var(--ss-font-size-sm); color: var(--text-muted); font-weight: 700">
              <ControlIconSvg name="map-pin" :size="12" /> {{ world.activeMilestone.location }}
            </div>
            <p style="font-size: var(--ss-font-size-base); color: var(--text-secondary); line-height: var(--ss-leading-relaxed)">
              {{ world.activeMilestone.desc }}
            </p>
            <div class="science-math-link">
              <ControlIconSvg name="chart" :size="14" />
              <strong>尺度对比：</strong>{{ world.activeMilestone.mathCompare }}
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 4: 趣味尺度大 PK -->
    <section class="glass-panel world-desktop-section" style="display: flex; flex-direction: column; gap: var(--ss-space-3)">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--ss-space-2); flex-wrap: wrap">
        <div>
          <h2 class="section-title" style="font-size: var(--ss-font-size-xl)">
            <ControlIconSvg name="chart" :size="16" /> 趣味尺度大 PK（真实比例直观看！）
          </h2>
        </div>
        <div class="tab-bar">
          <button
            v-for="g in comparisonGroups"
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
    <section class="resume-banner world-desktop-section">
      <div>
        <div class="resume-badge">
          <ControlIconSvg name="trophy" :size="14" /> 地理知识赛题集 · {{ questionCount }} 道分级精选赛题
        </div>
        <div style="font-size: var(--ss-font-size-xl); font-weight: 900">学完 3D 图鉴了吗？来场「世界之最」训练或限时速答赛！</div>
        <div style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin-top: var(--ss-space-1)">
          包含实景看图猜地标、尺度对比与趣味原理，分为入门 / 进阶 / 大师三档，成绩自动保存！
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" @click="world.setSubTab('arena')">
          <ControlIconSvg name="trophy" :size="14" /> 进入地理赛题集
        </button>
      </div>
    </section>
  </template>

  <QuizArenaPanel
    v-else
    view-mode="lobby"
    :total-bank-count="questionCount"
    :tiers="contentCatalog.world.quizTiers"
    :tier-map="contentCatalog.world.quizTierMap"
    :selected-mode="world.quizMode"
    :selected-tier="world.quizTier"
    :stats="world.quizStats"
    :kind-labels="WORLD_QUIZ_KIND_LABELS"
    :copy="quizCopy"
    :resolve-inspect-target="resolveWorldInspectTarget"
    @select-mode="world.selectQuizMode"
    @select-tier="world.selectQuizTier"
    @start="handleStart"
    @start-review="handleStartReview"
    @resume="handleResume"
    @exit="world.exitQuiz"
    @back-explore="world.setSubTab('explore')"
    @inspect="handleInspect"
  />
</template>

<style scoped>
@media (max-width: 640px) {
  .world-subtab-bar.explore-mobile-hidden,
  .world-desktop-section,
  .world-header-copy {
    display: none !important;
  }

  .world-subtab-bar {
    align-items: flex-start;
    gap: var(--ss-space-2);
    padding: var(--ss-space-2);
  }

  .world-subtab-tabs {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .world-subtab-tabs :deep(.nav-pill) {
    min-width: 0;
    justify-content: center;
    padding: var(--ss-space-2) var(--ss-space-2);
    font-size: var(--ss-font-size-xs);
  }
}
</style>
