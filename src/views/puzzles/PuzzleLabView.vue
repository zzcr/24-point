<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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
  activeTopic.value === '全部'
    ? gradeProblems.value
    : gradeProblems.value.filter((p) => p.topic === activeTopic.value),
);
const heardCount = computed(
  () => gradeProblems.value.filter((item) => seen.value.includes(item.id)).length,
);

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

function selectGrade(id: GradeId): void {
  grade.value = id;
  activeTopic.value = '全部';
  soundEngine.playSelect();
}

function selectTopic(topic: string): void {
  activeTopic.value = topic;
  soundEngine.playSelect();
}

function openProblem(id: string): void {
  soundEngine.playMerge('+');
  void router.push({ name: 'puzzle-play', params: { id } });
}
</script>

<template>
  <section class="puzzle-lab">
    <header class="puzzle-intro">
      <div>
        <p class="puzzle-kicker">参考《举一反三》体系 · 小学 1~6 年级 · 48 道互动动画题</p>
        <h1>思维动画馆</h1>
        <p>
          系统涵盖排队问题、移多补少、数图形、植树间隔、和差/和倍/差倍/年龄线段图、鸡兔假设法、相遇追及与工程水池。每道题都支持亲手交互操作 + 动态图解 + 中文语音讲解！
        </p>
      </div>
      <div class="puzzle-progress">
        <b>{{ seen.length }}</b>
        <span>题已听完 / 共 {{ PUZZLE_BANK.length }} 题</span>
      </div>
    </header>

    <div class="puzzle-grades" role="tablist" aria-label="年级">
      <button
        v-for="item in GRADE_META"
        :key="item.id"
        class="grade-tab"
        :class="{ active: grade === item.id }"
        @click="selectGrade(item.id)"
      >
        <strong>{{ item.label }}</strong>
        <small>{{ item.hint }}</small>
      </button>
    </div>

    <section class="glass-panel puzzle-lobby-section">
      <div class="puzzle-lobby-head">
        <div>
          <h2>{{ grade }} 年级《举一反三》专题题库</h2>
          <p class="list-meta">
            本年级已听完 {{ heardCount }} / {{ gradeProblems.length }} 题 · 按专题循序渐进，点击卡片进入独立全屏互动舞台
          </p>
        </div>
        <button
          v-if="filteredProblems[0]"
          class="btn-cosmic btn-gold"
          style="padding: 9px 18px; font-size: 0.9rem"
          @click="openProblem(filteredProblems[0].id)"
        >
          🎬 开始本专题第 1 题
        </button>
      </div>

      <!-- 专题筛选标签 -->
      <div class="puzzle-topic-pills" role="tablist" aria-label="专题筛选">
        <button
          v-for="topic in topics"
          :key="topic"
          class="nav-pill"
          :class="{ active: activeTopic === topic }"
          style="padding: 5px 12px; font-size: 0.8rem"
          @click="selectTopic(topic)"
        >
          {{ topic }}
        </button>
      </div>

      <div class="puzzle-lobby-grid">
        <button
          v-for="(item, idx) in filteredProblems"
          :key="item.id"
          class="puzzle-lobby-card"
          :class="{ seen: seen.includes(item.id) }"
          @click="openProblem(item.id)"
        >
          <div class="puzzle-lobby-card-top">
            <span class="item-topic">{{ item.topic }}</span>
            <span v-if="seen.includes(item.id)" class="puzzle-seen-pill">✓ 已听完</span>
            <span v-else class="puzzle-idx-pill">#{{ idx + 1 }}</span>
          </div>
          <h3>{{ item.title }}</h3>
          <p>{{ item.question }}</p>
          <div class="puzzle-lobby-card-foot">
            <span>进入互动动画与动手演练 →</span>
          </div>
        </button>
      </div>
    </section>
  </section>
</template>
