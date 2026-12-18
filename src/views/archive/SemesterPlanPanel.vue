<script setup lang="ts">
import { computed, ref } from 'vue';
import { loadGuest } from '@/core/account/guest';
import { loadPlan, planProgress, savePlan, templatePlan, type SemesterPlanLocal } from '@/core/account/plan';
import { useMath24Store } from '@/stores/useMath24Store';
const math24 = useMath24Store();
const guest = ref(loadGuest());
const plan = ref<SemesterPlanLocal | null>(loadPlan());
const done = computed(() => math24.profile.totalSolved);
const pct = computed(() => plan.value ? planProgress(plan.value, done.value) : 0);
function create(level: 'easy'|'standard'|'challenge') {
  plan.value = templatePlan(level, guest.value?.profile.grade ?? 3); savePlan(plan.value);
}
function adjustSessions(d: number) {
  if (!plan.value) return;
  plan.value.weekly.sessionsPerWeek = Math.min(7, Math.max(1, plan.value.weekly.sessionsPerWeek + d));
  savePlan(plan.value);
}
</script>
<template>
  <div class="glass-panel plan-panel">
    <template v-if="!plan">
      <h3>学期计划</h3>
      <p>选一个模板开始，之后随时能改。没完成也不会惩罚，慢慢来。</p>
      <div class="row">
        <button type="button" @click="create('easy')">轻松</button>
        <button type="button" @click="create('standard')">标准</button>
        <button type="button" @click="create('challenge')">挑战</button>
      </div>
    </template>
    <template v-else>
      <h3>{{ plan.termLabel }}计划</h3>
      <p>已完成 {{ done }} 题 · 学期进度 {{ pct }}%</p>
      <div class="bar"><i :style="{ width: pct + '%' }"></i></div>
      <ul>
        <li v-for="g in plan.goals" :key="g.module">{{ g.module }}：目标 {{ g.targetCount }} 题，掌握 {{ g.targetMastered }}</li>
      </ul>
      <p>每周 {{ plan.weekly.sessionsPerWeek }} 次 · 每次 {{ plan.weekly.minutesPerSession }} 分钟 · 重点 {{ plan.weekly.focusModules.join('、') }}</p>
      <div class="row">
        <button type="button" @click="adjustSessions(-1)">每周少一次</button>
        <button type="button" @click="adjustSessions(1)">每周多一次</button>
      </div>
      <p class="hint">{{ pct >= 100 ? '学期目标达成，太棒了！' : '这周还差一点，继续加油。' }}</p>
    </template>
  </div>
</template>
<style scoped>
.plan-panel { display: grid; gap: var(--ss-space-3); color: var(--text-primary); font-size: var(--ss-font-size-base); line-height: var(--ss-leading-relaxed); }
button { min-height: 44px; padding: 0 var(--ss-space-4); border-radius: var(--ss-radius-pill); border: 1px solid var(--border-soft); background: var(--surface-sunken); color: var(--text-primary); font-size: var(--ss-font-size-base); font-weight: var(--ss-weight-bold); cursor: pointer; }
.row { display: flex; flex-wrap: wrap; gap: var(--ss-space-2); }
.bar { height: 12px; border-radius: var(--ss-radius-pill); background: var(--surface-sunken); overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--accent-gold); }
ul { margin: 0; padding-left: var(--ss-space-4); }
.hint { color: var(--text-secondary); }
</style>
