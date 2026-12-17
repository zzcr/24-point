<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  BANK_IDS,
  BANK_LABELS,
  type AuditEntry,
  type BankId,
  type QuizQuestion,
} from '@starsprout/shared';

type Tier = QuizQuestion['tier'];

const loggedIn = ref(false);
const password = ref('');
const loginError = ref('');
const bank = ref<BankId>('earth');
const questions = ref<QuizQuestion[]>([]);
const version = ref(0);
const audit = ref<AuditEntry[]>([]);
const notice = ref('');
const editing = ref<QuizQuestion | null>(null);
const showAudit = ref(false);
const search = ref('');

const form = ref({
  tier: 'starter' as Tier,
  kind: '',
  prompt: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  hint: '',
  explanation: '',
});

const filtered = computed(() =>
  questions.value.filter(
    (q) => !search.value || q.prompt.includes(search.value) || q.id.includes(search.value),
  ),
);

async function api(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, {
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

async function checkLogin() {
  const res = await api('/api/admin/me');
  loggedIn.value = res.ok;
  if (loggedIn.value) await loadBank();
}

async function login() {
  loginError.value = '';
  const res = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password: password.value }),
  });
  if (!res.ok) {
    loginError.value = res.status === 429 ? '尝试过多，请稍后再试' : '口令不正确';
    return;
  }
  password.value = '';
  loggedIn.value = true;
  await loadBank();
}

async function logout() {
  await api('/api/admin/logout', { method: 'POST' });
  loggedIn.value = false;
}

async function loadBank() {
  const res = await api(`/api/banks/${bank.value}`);
  if (!res.ok) return;
  const payload = (await res.json()) as { version: number; questions: QuizQuestion[] };
  version.value = payload.version;
  questions.value = payload.questions;
  editing.value = null;
}

async function switchBank(next: BankId) {
  bank.value = next;
  await loadBank();
}

function startCreate() {
  editing.value = null;
  form.value = {
    tier: 'starter', kind: '', prompt: '', options: ['', '', '', ''],
    correctIndex: 0, hint: '', explanation: '',
  };
}

function startEdit(q: QuizQuestion) {
  editing.value = q;
  form.value = {
    tier: q.tier, kind: q.kind, prompt: q.prompt, options: [...q.options],
    correctIndex: q.correctIndex, hint: q.hint, explanation: q.explanation,
  };
}

async function save() {
  const body = JSON.stringify({
    tier: form.value.tier,
    kind: form.value.kind || 'fact',
    prompt: form.value.prompt,
    options: form.value.options,
    correctIndex: form.value.correctIndex,
    hint: form.value.hint,
    explanation: form.value.explanation,
    extra: editing.value?.extra ?? {},
  });
  const res = editing.value
    ? await api(`/api/admin/banks/${bank.value}/questions/${editing.value.id}`, { method: 'PUT', body })
    : await api(`/api/admin/banks/${bank.value}/questions`, { method: 'POST', body });
  if (!res.ok) {
    notice.value = '保存失败，请检查字段是否完整';
    return;
  }
  notice.value = editing.value ? '题目已更新，自部署前端刷新即可见' : '题目已新建';
  await loadBank();
  startCreate();
}

async function remove(q: QuizQuestion) {
  if (!window.confirm(`确定删除这道题吗？\n${q.prompt}`)) return;
  const res = await api(`/api/admin/banks/${bank.value}/questions/${q.id}`, { method: 'DELETE' });
  notice.value = res.ok ? '题目已删除' : '删除失败';
  await loadBank();
}

async function loadAudit() {
  showAudit.value = !showAudit.value;
  if (!showAudit.value) return;
  const res = await api('/api/admin/audit');
  if (res.ok) audit.value = (await res.json()) as AuditEntry[];
}

onMounted(checkLogin);
</script>

<template>
  <main class="page">
    <header class="topbar">
      <h1>星芽探知馆 · 管理后台</h1>
      <div v-if="loggedIn" class="top-actions">
        <span class="version">内容版本 v{{ version }}</span>
        <button type="button" @click="loadAudit">审计日志</button>
        <button type="button" @click="logout">退出登录</button>
      </div>
    </header>

    <section v-if="!loggedIn" class="login card">
      <h2>管理员登录</h2>
      <p class="muted">仅运营者本人使用。儿童端无账号、进度只存本机。</p>
      <label for="password">管理口令</label>
      <input id="password" v-model="password" type="password" autocomplete="current-password"
        @keyup.enter="login" />
      <p v-if="loginError" class="error">{{ loginError }}</p>
      <button type="button" class="primary wide" @click="login">登录</button>
    </section>

    <template v-else>
      <nav class="tabs" aria-label="题库">
        <button v-for="id in BANK_IDS" :key="id" type="button"
          :class="{ active: bank === id }" @click="switchBank(id)">
          {{ BANK_LABELS[id] }}
        </button>
        <span class="count">共 {{ questions.length }} 题</span>
        <input v-model="search" class="search" type="search" placeholder="搜索题干或 ID" />
      </nav>

      <p v-if="notice" class="notice" role="status">{{ notice }}</p>

      <section v-if="showAudit" class="card">
        <h2>审计日志</h2>
        <ul class="audit">
          <li v-for="entry in audit" :key="entry.id">
            <span class="muted">{{ entry.createdAt.slice(0, 19).replace('T', ' ') }}</span>
            {{ entry.detail }}
          </li>
        </ul>
      </section>

      <div class="layout">
        <section class="card list">
          <div class="list-head">
            <h2>{{ BANK_LABELS[bank] }}题目</h2>
            <button type="button" class="primary" @click="startCreate">新建题目</button>
          </div>
          <ul>
            <li v-for="q in filtered" :key="q.id" :class="{ selected: editing?.id === q.id }">
              <button type="button" class="row" @click="startEdit(q)">
                <span class="tier">{{ q.tier }}</span>
                <span class="prompt">{{ q.prompt }}</span>
              </button>
              <button type="button" class="danger" @click="remove(q)">删除</button>
            </li>
          </ul>
        </section>

        <section class="card editor">
          <h2>{{ editing ? '编辑题目' : '新建题目' }}</h2>
          <div class="grid2">
            <div>
              <label for="tier">难度</label>
              <select id="tier" v-model="form.tier">
                <option value="starter">入门</option>
                <option value="medium">进阶</option>
                <option value="master">大师</option>
              </select>
            </div>
            <div>
              <label for="kind">题型 kind</label>
              <input id="kind" v-model="form.kind" placeholder="如 daynight / fact" />
            </div>
          </div>
          <label for="prompt">题干</label>
          <textarea id="prompt" v-model="form.prompt" />
          <template v-for="(_, i) in form.options" :key="i">
            <label :for="`option-${i}`">选项 {{ 'ABCD'[i] }}{{ form.correctIndex === i ? '（正确答案）' : '' }}</label>
            <div class="option-row">
              <input :id="`option-${i}`" v-model="form.options[i]" />
              <button type="button" :class="{ primary: form.correctIndex === i }"
                @click="form.correctIndex = i">设为答案</button>
            </div>
          </template>
          <label for="hint">提示</label>
          <textarea id="hint" v-model="form.hint" />
          <label for="explanation">解析</label>
          <textarea id="explanation" v-model="form.explanation" />
          <button type="button" class="primary wide" @click="save">
            {{ editing ? '保存修改' : '创建题目' }}
          </button>
        </section>
      </div>
    </template>
  </main>
</template>

<style scoped>
.page { max-width: 1280px; margin: 0 auto; padding: 24px; }
.topbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.topbar h1 { font-size: var(--admin-font-lg); margin: 0; }
.top-actions { display: flex; gap: 8px; align-items: center; }
.version { color: var(--admin-accent); font-weight: 800; }
.card { background: var(--admin-surface); border: 1px solid var(--admin-border); border-radius: var(--admin-radius); padding: 20px; }
.login { max-width: 420px; margin: 64px auto; display: grid; gap: 12px; }
.login h2, .card h2 { margin-top: 0; }
.muted { color: var(--admin-muted); }
.error { color: var(--admin-danger); margin: 0; }
.wide { width: 100%; }
.tabs { display: flex; gap: 8px; align-items: center; margin: 20px 0; flex-wrap: wrap; }
.tabs button.active { background: var(--admin-cyan); color: var(--admin-bg); font-weight: 800; border-color: transparent; }
.count { color: var(--admin-muted); }
.search { width: 240px; margin-left: auto; }
.notice { color: var(--admin-accent); }
.layout { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; align-items: start; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }
.list-head { display: flex; justify-content: space-between; align-items: center; }
.list ul, .audit { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; max-height: 70vh; overflow: auto; }
.list li { display: flex; gap: 6px; }
.list li.selected .row { border-color: var(--admin-accent); }
.row { flex: 1; display: flex; gap: 10px; align-items: center; text-align: left; height: auto; padding: 10px 12px; }
.tier { color: var(--admin-cyan); font-size: var(--admin-font-sm); flex: none; }
.prompt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.editor { display: grid; gap: 10px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.option-row { display: flex; gap: 8px; }
.option-row button { flex: none; }
.audit li { display: flex; gap: 12px; }
</style>
