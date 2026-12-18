<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { loadGuest, signOutGuest } from '@/core/account/guest';
import { loadPlan, planProgress, savePlan, templatePlan, type SemesterPlanLocal } from '@/core/account/plan';
import { useMath24Store } from '@/stores/useMath24Store';
const router = useRouter(); const math24 = useMath24Store();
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
const isApi = import.meta.env.VITE_DATA_MODE === 'api';
const email = ref(''); const password = ref(''); const consent = ref(false); const syncMsg = ref('');
async function bindAccount(mode: 'register'|'login') {
  syncMsg.value = '';
  try {
    const res = await fetch(`/api/auth/${mode}`, { method:'POST', headers:{'content-type':'application/json'},
      body: JSON.stringify(mode==='register'
        ? { email: email.value, password: password.value, guardianConsent: consent.value, consentVersion: '2026-12-18-v1', nickname: guest.value?.profile.nickname ?? '小星芽', grade: guest.value?.profile.grade ?? 3 }
        : { email: email.value, password: password.value }) });
    const data = await res.json().catch(()=>null);
    if (!res.ok) { syncMsg.value = data?.error?.message ?? '绑定失败，请重试'; return; }
    const pid = data.activeProfileId;
    // 游客转正：本地档案/计划/聚合一次性上传合并，失败保留游客数据
    const up = await fetch(`/api/sync/${pid}`, { method:'PUT', headers:{'content-type':'application/json'},
      body: JSON.stringify({ profile: data.profiles[0], plan: plan.value ? { ...plan.value, studentId: pid } : null,
        aggregates: [{ date: new Date().toISOString().slice(0,10), module: 'math24', completedCount: done.value, masteredCount: 0, minutes: 0 }] }) });
    syncMsg.value = up.ok ? '已绑定家长账号，档案与计划已同步。' : '账号已绑定，同步稍后重试，本地数据都在。';
  } catch { syncMsg.value = '网络不可用，本地游客数据都在，稍后重试。'; }
}
function logout() { signOutGuest(); void router.replace('/login'); }
function exportData() {
  const blob = new Blob([JSON.stringify(loadGuest(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'starsprout-profile.json'; a.click();
}
</script>
<template>
  <div class="glass-panel plan-panel">
    <div class="account-card">
      <strong>{{ guest?.profile.nickname ?? '小星芽' }}</strong>
      <span>{{ guest?.profile.grade ?? 3 }} 年级 · 游客档案（只存本机）</span>
      <button type="button" @click="exportData">导出</button>
      <button type="button" @click="logout">退出登录</button>
    </div>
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
    <template v-if="isApi">
      <h3>绑定家长账号同步</h3>
      <label>家长邮箱<input v-model="email" type="email" autocomplete="email" /></label>
      <label>密码<input v-model="password" type="password" autocomplete="current-password" /></label>
      <label class="consent"><input v-model="consent" type="checkbox" /> 我是监护人，同意为孩子创建学习档案（只同步档案/计划/聚合）</label>
      <div class="row">
        <button type="button" @click="bindAccount('register')">注册并绑定</button>
        <button type="button" @click="bindAccount('login')">登录并同步</button>
      </div>
      <p v-if="syncMsg" class="hint">{{ syncMsg }}</p>
    </template>
  </div>
</template>
<style scoped>
.plan-panel { display: grid; gap: 14px; color: var(--text-primary); font-size: var(--ss-font-size-base); line-height: 1.6; }
.account-card { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.account-card span { color: var(--text-secondary); }
button { min-height: 44px; padding: 0 18px; border-radius: var(--radius-pill); border: 1px solid var(--border-soft); background: var(--surface-sunken); color: var(--text-primary); font-size: var(--ss-font-size-base); font-weight: var(--ss-weight-bold); cursor: pointer; }
.row { display: flex; flex-wrap: wrap; gap: 10px; }
.bar { height: 12px; border-radius: var(--radius-pill); background: var(--surface-sunken); overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--accent-gold); }
ul { margin: 0; padding-left: 20px; }
.hint { color: var(--text-secondary); }
label { display: grid; gap: 8px; font-weight: var(--ss-weight-bold); }
label.consent { display: flex; gap: 10px; align-items: center; font-weight: var(--ss-weight-bold); }
input[type='email'], input[type='password'] { min-height: 48px; padding: 0 14px; border-radius: var(--radius-md); border: 1px solid var(--border-soft); background: var(--surface-inverse); color: var(--text-primary); font-size: var(--ss-font-size-base); }
input[type='checkbox'] { width: 24px; height: 24px; }
</style>
