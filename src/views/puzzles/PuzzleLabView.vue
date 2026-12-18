<script setup lang="ts">
import '@/styles/puzzles.css';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { contentCatalog } from '@/application/contentCatalog';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { useFocusTrap } from '@/composables/useFocusTrap';
import { useOverlayLayer } from '@/composables/useOverlayLayer';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { prefetchRoute, scheduleIdlePrefetchFor } from '@/router/prefetch';
import type { GradeId } from '@/core/puzzles/types';
import { variantId } from '@/core/puzzles/variants';
import { sharedActivityCache } from '@/stores';
import { isMastered, loadMastery, masteredIds } from '@/core/puzzles/masteryCheck';
import { problemMeta, recommendProblems } from '@/core/puzzles/difficulty';
import { activeGrade, setGuestGrade } from '@/core/account/guest';

const route = useRoute();
const router = useRouter();

type GradeFilter = GradeId | 'all';
function parseGradeQuery(): GradeFilter {
  if (route.query.grade === 'all') return 'all';
  const raw = Number(route.query.grade);
  if (raw >= 1 && raw <= 6) return raw as GradeId;
  // 默认推荐账号当前年级；馆内可自由切换其他年级，不必注销重登。
  return activeGrade() as GradeId;
}

const grade = ref<GradeFilter>(parseGradeQuery());
const accountGrade = ref(activeGrade());
const gradeLabel = computed(() => (grade.value === 'all' ? '全部年级' : `${grade.value} 年级`));
const activeTopic = ref<string>('全部');
const modalOpen = ref(false);
const modalZIndex = useOverlayLayer(modalOpen).zIndex;
const modalDialogRef = ref<HTMLElement | null>(null);
const seen = ref<string[]>([]);
// 掌握与听完分开记（starsprout.puzzle.mastery.v1），大厅可查已掌握徽章与计数。
const mastery = ref(loadMastery());
const totalPuzzleCount = computed(() => contentCatalog.puzzles.bank.length);
const seenExampleCount = computed(
  () => contentCatalog.puzzles.bank.filter((item) => seen.value.includes(item.id)).length,
);
const masteredExampleCount = computed(
  () => contentCatalog.puzzles.bank.filter((item) => isMastered(mastery.value, item.id)).length,
);
const gradeMeta = computed(() => contentCatalog.puzzles.gradeMeta);

watch(
  () => route.query.grade,
  () => {
    grade.value = parseGradeQuery();
    activeTopic.value = '全部';
    void loadSeen();
  },
);

const gradeProblems = computed(() => grade.value === 'all' ? contentCatalog.puzzles.bank : contentCatalog.problemsByGrade(grade.value));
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

function openGradeModal(id: GradeId): void {
  grade.value = id;
  activeTopic.value = '全部';
  modalOpen.value = true;
  soundEngine.playSelect();
}

function closeGradeModal(): void {
  if (!modalOpen.value) return;
  modalOpen.value = false;
  soundEngine.playUndo();
}

// 弹窗焦点 trap + Esc 关闭 + 关闭后返回焦点（容器层截住 Esc，窗口级处理不再重复关）。
useFocusTrap(modalDialogRef, modalOpen, closeGradeModal);

function switchGrade(id: GradeFilter): void {
  grade.value = id;
  activeTopic.value = '全部';
  soundEngine.playSelect();
}

// 馆内切换只影响选题，不误改账号年级；需要时显式同步。
function adoptGrade(): void {
  if (grade.value === 'all') return;
  setGuestGrade(grade.value);
  accountGrade.value = grade.value;
  soundEngine.playSelect();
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
  modalOpen.value = false;
  soundEngine.playMerge('+');
  void router.push({ name: 'puzzle-play', params: { id } }).catch(() => {
    isOpeningProblem.value = false;
    enteringProblemId.value = '';
  });
}

function randomPractice(): void {
  const pool = filteredProblems.value.length > 0 ? filteredProblems.value : contentCatalog.puzzles.bank;
  const base = pool[Math.floor(Math.random() * pool.length)];
  if (!base) return;
  const seed = Math.floor(Math.random() * 999999999) + 1;
  openProblem(variantId(base.id, 0, seed));
}

function handleKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && modalOpen.value) {
    e.preventDefault();
    closeGradeModal();
  }
}

onMounted(() => {
  // 列表页 idle 预热舞台 chunk，点题不再现下载 70kB 舞台包。
  scheduleIdlePrefetchFor(['puzzle-play']);
  window.addEventListener('keydown', handleKeyDown);
  void loadSeen();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <section class="puzzle-lab">
    <header class="puzzle-intro">
      <div>
        <p class="puzzle-kicker">参考《举一反三》体系 · 小学 1~6 年级 · {{ totalPuzzleCount }} 道互动动画题</p>
        <h1>思维动画馆</h1>
        <p>
          点击下方对应年级，在弹窗中按专题选好题目即刻进入全屏互动舞台——先自己思考动手试，再看分步动画与中文语音引导！
        </p>
      </div>
      <div class="puzzle-progress">
        <b>{{ seenExampleCount }}</b>
        <span>题已听完 · {{ masteredExampleCount }} 题已掌握 / 共 {{ totalPuzzleCount }} 题</span>
      </div>
    </header>

    <!-- 馆内年级切换：默认当前年级，可看全部/其他年级，不必注销重登 -->
    <section class="glass-panel puzzle-grade-switch" data-testid="puzzle-grade-switch" aria-label="动画馆年级切换">
      <div class="puzzle-grade-switch-head">
        <strong>看哪个年级的题？</strong>
        <span>我的年级 {{ accountGrade }} 年级 · 切换只影响本馆选题</span>
      </div>
      <div class="puzzle-grade-switch-row" role="group" aria-label="选择年级">
        <button class="puzzle-grade-chip" :class="{ active: grade === 'all' }" :aria-pressed="grade === 'all'" @click="switchGrade('all')">全部年级</button>
        <button v-for="item in gradeMeta" :key="item.id" class="puzzle-grade-chip" :class="{ active: grade === item.id }" :aria-pressed="grade === item.id" @click="switchGrade(item.id)">
          {{ item.id }} 年级<span v-if="item.id === accountGrade" class="puzzle-grade-mine">我的</span>
        </button>
      </div>
      <div class="puzzle-grade-switch-foot">
        <span>正在看 {{ gradeLabel }} · {{ gradeProblems.length }} 题</span>
        <button v-if="grade !== 'all' && grade !== accountGrade" class="btn-soft puzzle-grade-adopt" @click="adoptGrade">设为我的年级</button>
      </div>
    </section>

    <!-- 6 年级卡片网格（一屏全览，点击弹专题与题目选择抽屉） -->
    <section class="glass-panel puzzle-lobby-section">
      <div class="puzzle-lobby-head">
        <div>
          <h2 class="section-title">
            <ControlIconSvg name="book" :size="16" />
            第一步：选择年级 · 弹窗挑专题开练
          </h2>
          <p class="list-meta">与 24 点统一交互：先点年级卡片，再在弹窗里按专题选题，告别长列表上下滚动</p>
        </div>
      </div>

      <div class="grade-cards-grid">
        <button
          v-for="item in gradeMeta"
          :key="item.id"
          class="grade-planet-card"
          :class="{ active: grade === item.id }"
          @click="openGradeModal(item.id)"
        >
          <div class="grade-planet-top">
            <span class="grade-planet-badge">{{ item.label }}</span>
            <span class="grade-planet-count">
              已听 {{ heardCountFor(item.id) }}/{{ contentCatalog.problemsByGrade(item.id).length }}
            </span>
          </div>
          <div class="grade-planet-hint">{{ item.hint }}</div>
          <span class="planet-tap-cue" style="margin-top: auto">选择专题与题目 →</span>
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

    <!-- 年级 → 专题 → 题目 分步弹窗（桌面居中 / 手机底部抽屉） -->
    <Teleport to="body">
      <Transition name="launch-modal-fade">
        <div
          v-if="modalOpen"
          ref="modalDialogRef"
          class="launch-modal-backdrop"
          :style="{ '--overlay-z-index': modalZIndex }"
          role="dialog"
          aria-modal="true"
          @click.self="closeGradeModal"
        >
          <div class="launch-modal-sheet">
            <div class="launch-sheet-handle" aria-hidden="true"></div>

            <div class="launch-modal-head">
              <div>
                <div class="launch-title-row">
                  <span class="grade-planet-badge">{{ gradeLabel }}</span>
                  <h3 class="launch-planet-name">《举一反三》互动专题</h3>
                </div>
                <div class="launch-planet-sub">
                  本年级已听完 {{ grade === 'all' ? seenExampleCount : heardCountFor(grade) }} / {{ gradeProblems.length }} 题 · 点题目直接开始
                </div>
              </div>
              <button class="icon-btn launch-close-btn" aria-label="关闭弹窗" @click="closeGradeModal">
                <ControlIconSvg name="close" :size="15" />
              </button>
            </div>

            <!-- 1~6 年级快捷切换 -->
            <div class="launch-diff-switcher" style="grid-template-columns: repeat(6, minmax(0, 1fr))">
              <button
                v-for="item in gradeMeta"
                :key="item.id"
                class="launch-diff-chip"
                :class="{ active: grade === item.id }"
                @click="switchGrade(item.id)"
              >
                {{ item.id }}年
              </button>
            </div>

            <!-- 专题筛选 -->
            <div class="puzzle-topic-pills" role="tablist" aria-label="专题筛选">
              <button
                v-for="topic in topics"
                :key="topic"
                class="nav-pill"
                :class="{ active: activeTopic === topic }"
                style="padding: 4px 10px; font-size: 0.76rem"
                @click="selectTopic(topic)"
              >
                {{ topic }}
              </button>
            </div>

            <!-- 精简题目列表 -->
            <div class="grade-modal-list">
              <div v-for="(item, idx) in filteredProblems" :key="item.id" class="grade-modal-item">
                <button class="grade-modal-item-main" :class="{ 'is-entering': enteringProblemId === item.id }" :aria-busy="enteringProblemId === item.id" @pointerdown="enteringProblemId = item.id; prefetchRoute('puzzle-play')" @click="openProblem(item.id)">
                  <div style="min-width: 0">
                    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
                      <span class="item-topic">{{ item.topic }}</span>
                      <span
                        class="puzzle-difficulty-pill"
                        :class="problemMeta(item).difficulty"
                        :data-difficulty="problemMeta(item).difficulty"
                      >
                        {{ problemMeta(item).difficulty === 'advanced' ? '进阶' : '基础' }}
                      </span>
                      <span v-if="seen.includes(item.id)" class="puzzle-seen-pill">
                        <ControlIconSvg name="check" :size="11" /> 已听完
                      </span>
                      <span v-if="isMastered(mastery, item.id)" class="puzzle-mastered-pill" data-mastered-badge>
                        <ControlIconSvg name="medal" :size="11" /> 已掌握
                      </span>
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
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>
