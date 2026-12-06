<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import { useOverlayLayer } from '@/composables/useOverlayLayer';
import { GRADE_META, PUZZLE_BANK, problemsByGrade } from '@/data/puzzles/bank';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import type { GradeId } from '@/core/puzzles/types';

const SEEN_KEY = 'starsprout.puzzle.seen.v1';

const route = useRoute();
const router = useRouter();

function parseGradeQuery(): GradeId {
  const raw = Number(route.query.grade);
  if (raw >= 1 && raw <= 6) return raw as GradeId;
  return 1;
}

const grade = ref<GradeId>(parseGradeQuery());
const activeTopic = ref<string>('全部');
const modalOpen = ref(false);
const modalZIndex = useOverlayLayer(modalOpen).zIndex;
const seen = ref<string[]>(loadSeen());

watch(
  () => route.query.grade,
  () => {
    grade.value = parseGradeQuery();
    activeTopic.value = '全部';
    seen.value = loadSeen();
  },
);

const gradeProblems = computed(() => problemsByGrade(grade.value));
const topics = computed(() => {
  const unique = Array.from(new Set(gradeProblems.value.map((p) => p.topic)));
  return ['全部', ...unique];
});
const filteredProblems = computed(() =>
  activeTopic.value === '全部' ? gradeProblems.value : gradeProblems.value.filter((p) => p.topic === activeTopic.value),
);

function heardCountFor(g: GradeId): number {
  return problemsByGrade(g).filter((item) => seen.value.includes(item.id)).length;
}

function loadSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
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

function switchGrade(id: GradeId): void {
  grade.value = id;
  activeTopic.value = '全部';
  soundEngine.playSelect();
}

function selectTopic(topic: string): void {
  activeTopic.value = topic;
  soundEngine.playSelect();
}

function openProblem(id: string): void {
  modalOpen.value = false;
  soundEngine.playMerge('+');
  void router.push({ name: 'puzzle-play', params: { id } });
}

function handleKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && modalOpen.value) {
    e.preventDefault();
    closeGradeModal();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <section class="puzzle-lab">
    <header class="puzzle-intro">
      <div>
        <p class="puzzle-kicker">参考《举一反三》体系 · 小学 1~6 年级 · 48 道互动动画题</p>
        <h1>思维动画馆</h1>
        <p>
          点击下方对应年级，在弹窗中按专题选好题目即刻进入全屏互动舞台——先自己思考动手试，再看分步动画与中文语音引导！
        </p>
      </div>
      <div class="puzzle-progress">
        <b>{{ seen.length }}</b>
        <span>题已听完 / 共 {{ PUZZLE_BANK.length }} 题</span>
      </div>
    </header>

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
          v-for="item in GRADE_META"
          :key="item.id"
          class="grade-planet-card"
          :class="{ active: grade === item.id }"
          @click="openGradeModal(item.id)"
        >
          <div class="grade-planet-top">
            <span class="grade-planet-badge">{{ item.label }}</span>
            <span class="grade-planet-count">
              已听 {{ heardCountFor(item.id) }}/{{ problemsByGrade(item.id).length }}
            </span>
          </div>
          <div class="grade-planet-hint">{{ item.hint }}</div>
          <span class="planet-tap-cue" style="margin-top: auto">选择专题与题目 →</span>
        </button>
      </div>
    </section>

    <!-- 年级 → 专题 → 题目 分步弹窗（桌面居中 / 手机底部抽屉） -->
    <Teleport to="body">
      <Transition name="launch-modal-fade">
        <div
          v-if="modalOpen"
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
                  <span class="grade-planet-badge">{{ grade }} 年级</span>
                  <h3 class="launch-planet-name">《举一反三》互动专题</h3>
                </div>
                <div class="launch-planet-sub">
                  本年级已听完 {{ heardCountFor(grade) }} / {{ gradeProblems.length }} 题 · 点题目直接开始
                </div>
              </div>
              <button class="icon-btn launch-close-btn" aria-label="关闭弹窗" @click="closeGradeModal">
                <ControlIconSvg name="close" :size="15" />
              </button>
            </div>

            <!-- 1~6 年级快捷切换 -->
            <div class="launch-diff-switcher" style="grid-template-columns: repeat(6, minmax(0, 1fr))">
              <button
                v-for="item in GRADE_META"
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
              <button
                v-for="(item, idx) in filteredProblems"
                :key="item.id"
                class="grade-modal-item"
                @click="openProblem(item.id)"
              >
                <div style="min-width: 0">
                  <div style="display: flex; align-items: center; gap: 6px">
                    <span class="item-topic">{{ item.topic }}</span>
                    <span v-if="seen.includes(item.id)" class="puzzle-seen-pill">
                      <ControlIconSvg name="check" :size="11" /> 已听完
                    </span>
                  </div>
                  <div class="grade-modal-item-title">#{{ idx + 1 }} {{ item.title }}</div>
                </div>
                <span class="grade-modal-item-go"> 进入 <ControlIconSvg name="arrow-right" :size="12" /> </span>
              </button>
            </div>

            <div v-if="filteredProblems[0]" class="launch-modal-footer">
              <button class="btn-cosmic btn-gold launch-start-btn" @click="openProblem(filteredProblems[0].id)">
                <ControlIconSvg name="play" :size="14" />
                开始「{{ grade }}年级 · {{ activeTopic }}」第 1 题
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>
