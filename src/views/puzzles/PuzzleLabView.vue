<script setup lang="ts">
import '@/styles/puzzles.css';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { prefetchRoute, scheduleIdlePrefetchFor } from '@/router/prefetch';
import type { GradeId } from '@/core/puzzles/types';
import { variantId } from '@/core/puzzles/variants';
import { sharedActivityCache } from '@/stores';
import { isMastered, loadMastery, masteredIds } from '@/core/puzzles/masteryCheck';
import { problemMeta, recommendProblems } from '@/core/puzzles/difficulty';
import { activeGrade } from '@/core/account/guest';

const router = useRouter();

// 年级严格隔离：只展示当前账号年级题目，其他年级不出现；换年级走注销重登/账号改年级。
const grade = ref<GradeId>(activeGrade() as GradeId);
const gradeLabel = computed(() => `${grade.value} 年级`);
const activeTopic = ref<string>('全部');
const seen = ref<string[]>([]);
// 掌握与听完分开记（starsprout.puzzle.mastery.v1），大厅可查已掌握徽章与计数。
const mastery = ref(loadMastery());
const totalPuzzleCount = computed(() => gradeProblems.value.length);
const seenExampleCount = computed(
  () => gradeProblems.value.filter((item) => seen.value.includes(item.id)).length,
);
const masteredExampleCount = computed(
  () => gradeProblems.value.filter((item) => isMastered(mastery.value, item.id)).length,
);


const gradeProblems = computed(() => contentCatalog.problemsByGrade(grade.value));
const topics = computed(() => {
  const unique = Array.from(new Set(gradeProblems.value.map((p) => p.topic)));
  return ['全部', ...unique];
});
const filteredProblems = computed(() =>
  activeTopic.value === '全部' ? gradeProblems.value : gradeProblems.value.filter((p) => p.topic === activeTopic.value),
);
// 大厅推荐（第 13 项）：按当前年级的听完/掌握记录挑下一题，
// 听过没掌握先巩固、基础掌握了推同专题进阶、没听过从基础开始。
const recommendations = computed(() =>
  recommendProblems(gradeProblems.value, {
    seenIds: seen.value,
    masteredIds: masteredIds(mastery.value),
    limit: 3,
  }),
);

function heardCountFor(g: GradeId): number {
  return contentCatalog.problemsByGrade(g).filter((item) => seen.value.includes(item.id)).length;
}

async function loadSeen(): Promise<void> {
  seen.value = await sharedActivityCache.loadSeenPuzzleIds();
  mastery.value = loadMastery();
}

function selectTopic(topic: string): void {
  activeTopic.value = topic;
  soundEngine.playSelect();
}

const enteringProblemId = ref('');
// 同游戏大厅：pointerdown 反馈标记与防重复点守卫必须分开，否则 click 被吞。
const isOpeningProblem = ref(false);
function openProblem(id: string): void {
  if (isOpeningProblem.value) return;
  isOpeningProblem.value = true;
  enteringProblemId.value = id;
  soundEngine.playMerge('+');
  void router.push({ name: 'puzzle-play', params: { id } }).catch(() => {
    isOpeningProblem.value = false;
    enteringProblemId.value = '';
  });
}

function randomPractice(): void {
  const pool = filteredProblems.value;
  const base = pool[Math.floor(Math.random() * pool.length)];
  if (!base) return;
  const seed = Math.floor(Math.random() * 999999999) + 1;
  openProblem(variantId(base.id, 0, seed));
}

onMounted(() => {
  // 列表页 idle 预热舞台 chunk，点题不再现下载 70kB 舞台包。
  scheduleIdlePrefetchFor(['puzzle-play']);
  void loadSeen();
});
</script>

<template>
  <section class="puzzle-lab">
    <header class="puzzle-intro">
      <div>
        <p class="puzzle-kicker">参考《举一反三》体系 · {{ gradeLabel }} · {{ totalPuzzleCount }} 道互动动画题</p>
        <h1>思维动画馆</h1>
        <p>
          已直接进入你的年级题目，按专题筛选点题即刻进入全屏互动舞台——先自己思考动手试，再看分步动画与中文语音引导！
        </p>
      </div>
      <div class="puzzle-progress">
        <b>{{ seenExampleCount }}</b>
        <span>题已听完 · {{ masteredExampleCount }} 题已掌握 / 共 {{ totalPuzzleCount }} 题</span>
      </div>
    </header>

    <section class="glass-panel puzzle-grade-switch" data-testid="puzzle-grade-isolation" aria-label="当前年级题目">
      <div class="puzzle-grade-switch-head">
        <strong>正在看 {{ gradeLabel }} · {{ gradeProblems.length }} 题</strong>
        <span>只展示我的年级题目 · 换年级请注销后重新选择</span>
      </div>
    </section>

    <!-- 直达本年级题目：进馆即见列表，不再重复选年级/弹窗挑题 -->
    <section class="glass-panel puzzle-lobby-section" data-testid="puzzle-direct-list">
      <div class="puzzle-lobby-head">
        <div>
          <h2 class="section-title">
            <ControlIconSvg name="book" :size="16" />
            {{ gradeLabel }}题目 · 点题直接开始
          </h2>
          <p class="list-meta">本年级已听完 {{ heardCountFor(grade) }} / {{ gradeProblems.length }} 题</p>
        </div>
      </div>
      <div class="puzzle-topic-pills" role="tablist" aria-label="专题筛选">
        <button
          v-for="topic in topics"
          :key="topic"
          class="nav-pill"
          :class="{ active: activeTopic === topic }"
          @click="selectTopic(topic)"
        >
          {{ topic }}
        </button>
      </div>
      <div class="grade-modal-list">
        <div v-for="(item, idx) in filteredProblems" :key="item.id" class="grade-modal-item">
          <button class="grade-modal-item-main" :class="{ 'is-entering': enteringProblemId === item.id }" :aria-busy="enteringProblemId === item.id" @pointerdown="enteringProblemId = item.id; prefetchRoute('puzzle-play')" @click="openProblem(item.id)">
            <div style="min-width: 0">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
                <span class="item-topic">{{ item.topic }}</span>
                <span class="puzzle-difficulty-pill" :class="problemMeta(item).difficulty" :data-difficulty="problemMeta(item).difficulty">
                  {{ problemMeta(item).difficulty === 'advanced' ? '进阶' : '基础' }}
                </span>
                <span v-if="seen.includes(item.id)" class="puzzle-seen-pill"><ControlIconSvg name="check" :size="11" /> 已听完</span>
                <span v-if="isMastered(mastery, item.id)" class="puzzle-mastered-pill" data-mastered-badge><ControlIconSvg name="medal" :size="11" /> 已掌握</span>
              </div>
              <div class="grade-modal-item-title">#{{ idx + 1 }} {{ item.title }}</div>
              <div class="puzzle-knowledge-points">{{ problemMeta(item).knowledgePoints.join(' · ') }}</div>
            </div>
            <span class="grade-modal-item-go"> 进入 <ControlIconSvg name="arrow-right" :size="12" /> </span>
          </button>
          <div class="grade-modal-item-variants">
            <button class="grade-variant-chip" @click="openProblem(variantId(item.id, 1))">变式 1</button>
            <button class="grade-variant-chip" @click="openProblem(variantId(item.id, 2))">变式 2</button>
          </div>
        </div>
      </div>
      <div v-if="filteredProblems[0]" class="launch-modal-footer">
        <button class="btn-cosmic btn-gold launch-start-btn" @click="openProblem(filteredProblems[0].id)">
          <ControlIconSvg name="play" :size="14" />
          开始「{{ gradeLabel }} · {{ activeTopic }}」第 1 题
        </button>
        <button class="btn-soft launch-random-btn" @click="randomPractice">
          <ControlIconSvg name="dice" :size="14" />
          随机一题
        </button>
      </div>
    </section>

    <!-- 为你推荐：按掌握情况挑下一题（第 13 项），全部掌握后自动隐藏 -->
    <section v-if="recommendations.length > 0" class="glass-panel puzzle-recommend-section" data-recommendations>
      <div class="puzzle-lobby-head">
        <div>
          <h2 class="section-title">
            <ControlIconSvg name="medal" :size="16" />
            为你推荐 · {{ gradeLabel }}
          </h2>
          <p class="list-meta">按听完与掌握情况挑的：先巩固听过的，基础掌握了再挑战同专题进阶</p>
        </div>
      </div>
      <div class="puzzle-recommend-grid">
        <button
          v-for="rec in recommendations"
          :key="rec.problem.id"
          class="puzzle-recommend-card"
          data-recommendation
          :data-problem-id="rec.problem.id"
          :data-reason="rec.reason"
          @click="openProblem(rec.problem.id)"
        >
          <span class="puzzle-recommend-top">
            <span class="item-topic">{{ rec.problem.topic }}</span>
            <span
              class="puzzle-difficulty-pill"
              :class="problemMeta(rec.problem).difficulty"
              :data-difficulty="problemMeta(rec.problem).difficulty"
            >
              {{ problemMeta(rec.problem).difficulty === 'advanced' ? '进阶' : '基础' }}
            </span>
          </span>
          <span class="puzzle-recommend-title">{{ rec.problem.title }}</span>
          <span class="puzzle-recommend-meta">{{ problemMeta(rec.problem).knowledgePoints.join(' · ') }}</span>
          <span class="puzzle-recommend-reason">{{ rec.reasonLabel }}</span>
        </button>
      </div>
    </section>

  </section>
</template>
