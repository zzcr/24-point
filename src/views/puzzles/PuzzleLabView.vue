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
const seen = ref<string[]>(loadSeen());

watch(
  () => route.query.grade,
  () => {
    grade.value = parseGradeQuery();
    seen.value = loadSeen();
  },
);

const gradeProblems = computed(() => problemsByGrade(grade.value));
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
        <p class="puzzle-kicker">小学六年 · 原创思维题 · 独立沉浸动画舞台</p>
        <h1>思维动画馆</h1>
        <p>
          按一到六年级精选数图形、鸡兔同笼、植树、行程与工程题。点击任意题目即刻进入全屏聚焦讲解与动手练习页，无需上下滚动！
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
          <h2>{{ grade }} 年级思维题库</h2>
          <p class="list-meta">本年级已听完 {{ heardCount }} / {{ gradeProblems.length }} 题 · 点击卡片进入独立答题与动画讲解页</p>
        </div>
        <button
          v-if="gradeProblems[0]"
          class="btn-cosmic btn-gold"
          style="padding: 9px 18px; font-size: 0.9rem"
          @click="openProblem(gradeProblems[0].id)"
        >
          🎬 开始本年级第 1 题
        </button>
      </div>

      <div class="puzzle-lobby-grid">
        <button
          v-for="(item, idx) in gradeProblems"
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
            <span>进入沉浸学习与动手练习 →</span>
          </div>
        </button>
      </div>
    </section>
  </section>
</template>
