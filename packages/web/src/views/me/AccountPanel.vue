<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import LogoutButton from '@/components/account/LogoutButton.vue';
import { loadGuest, signInParentSession } from '@/core/account/guest';
import { connectionState } from '@/infrastructure/sync/connectionState';
import { enqueueSync, loadSyncConflicts, loadSyncState, resolveSyncConflict, syncNow } from '@/infrastructure/sync/syncEngine';
import { useMath24Store } from '@/stores/useMath24Store';

const router = useRouter();
const math24 = useMath24Store();
const guest = ref(loadGuest());
const isApi = import.meta.env.VITE_DATA_MODE === 'api';
const isParentSignedIn = computed(() => isApi && guest.value?.authMode === 'parent' && !!guest.value.email);
const email = ref('');
const password = ref('');
const consent = ref(false);
const syncMsg = ref('');
const syncingNow = ref(false);
const syncConflicts = ref(loadSyncConflicts());
const syncHistory = ref(loadSyncState().history.slice(-3).reverse());
watch(
  () => connectionState.conflictCount,
  () => {
    syncConflicts.value = loadSyncConflicts();
    syncHistory.value = loadSyncState().history.slice(-3).reverse();
  },
);
function conflictLabel(c: { kind: string; local: unknown; cloud: unknown }): string {
  const l = c.local as Record<string, unknown>;
  const cl = c.cloud as Record<string, unknown>;
  return c.kind === 'profile'
    ? `档案：本机「${l.nickname} · ${l.grade} 年级」/ 云端「${cl.nickname} · ${cl.grade} 年级」`
    : `计划：本机「${l.termLabel}」/ 云端「${cl.termLabel}」`;
}
async function chooseConflict(id: string, choice: 'local' | 'cloud'): Promise<void> {
  await resolveSyncConflict(id, choice);
  syncConflicts.value = loadSyncConflicts();
  syncHistory.value = loadSyncState().history.slice(-3).reverse();
  guest.value = loadGuest();
}
const syncStatusText = computed(() => {
  if (!isApi) return '游客档案只存本机，不联网同步';
  if (!isParentSignedIn.value) return '绑定家长账号后可同步';
  if (connectionState.status === 'syncing' || connectionState.status === 'probing') return '正在同步…';
  if (connectionState.status === 'auth-expired') return '登录已过期，重新登录后继续同步，本地数据都在';
  if (connectionState.status === 'conflict') return `有 ${Math.max(1, connectionState.conflictCount)} 项冲突待处理，本地数据都在`;
  if (connectionState.pendingCount > 0) return `有 ${connectionState.pendingCount} 项待同步，联网后自动同步`;
  if (connectionState.status === 'failed' || connectionState.status === 'offline') return '同步没成功（网络暂时连不上），数据都在本机';
  const at = connectionState.lastSyncedAt || loadSyncState().lastSyncedAt;
  if (at) {
    const d = new Date(at);
    const today = new Date().toDateString() === d.toDateString();
    return `已同步 · ${today ? '今天' : `${d.getMonth() + 1}月${d.getDate()}日`} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return '已同步';
});
async function manualSync(): Promise<void> {
  syncingNow.value = true;
  try {
    enqueueSync();
    const ok = await syncNow(true);
    syncMsg.value = ok ? '同步完成。' : '同步没成功，数据都在本机，联网后会自动重试。';
    guest.value = loadGuest();
    syncConflicts.value = loadSyncConflicts();
    syncHistory.value = loadSyncState().history.slice(-3).reverse();
  } finally {
    syncingNow.value = false;
  }
}
const confirmDeleteArmed = ref(false);

async function bindAccount(mode: 'register' | 'login'): Promise<void> {
  syncMsg.value = '';
  try {
    const res = await fetch(`/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        mode === 'register'
          ? {
              email: email.value,
              password: password.value,
              guardianConsent: consent.value,
              consentVersion: '2026-12-26-v2',
              nickname: guest.value?.profile.nickname ?? '小星芽',
              grade: guest.value?.profile.grade ?? 3,
            }
          : { email: email.value, password: password.value },
      ),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      syncMsg.value = data?.error?.message ?? '绑定失败，请重试';
      return;
    }
    const parsed = (await import('@starsprout/shared')).AccountSessionSchema.safeParse(data);
    if (parsed.success) {
      guest.value = signInParentSession(parsed.data);
    }
    enqueueSync();
    const ok = await syncNow(true);
    syncMsg.value = ok ? '已绑定家长账号，档案与计划已同步。' : '账号已绑定，待同步已排队，联网后自动同步，本地数据都在。';
  } catch {
    syncMsg.value = '网络不可用，本地游客数据都在，稍后重试。';
  }
}

function exportData(): void {
  const blob = new Blob([JSON.stringify(loadGuest(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'starsprout-profile.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

async function deleteData(): Promise<void> {
  if (!confirmDeleteArmed.value) {
    confirmDeleteArmed.value = true;
    math24.showToast('请再点一次确认清空全部本地存档', 'warning');
    return;
  }
  confirmDeleteArmed.value = false;
  await math24.resetAllProgress();
  void router.push({ name: 'home' });
}
</script>

<template>
  <div class="glass-panel account-panel" data-testid="account-panel">
    <h3>账号</h3>
    <p>
      {{ guest?.profile.nickname ?? '小星芽' }} · {{ guest?.profile.grade ?? 3 }} 年级 ·
      {{
        isParentSignedIn
          ? `已登录家长账号（${guest?.email}）`
          : isApi
            ? '游客试用中，可绑定家长账号同步'
            : '游客档案（只存本机，不联网）'
      }}
    </p>
    <div class="sync-row" data-testid="sync-status-row">
      <span>{{ syncStatusText }}</span>
      <button
        v-if="isParentSignedIn"
        type="button"
        :disabled="syncingNow || connectionState.status === 'syncing'"
        @click="manualSync"
      >
        {{ connectionState.status === 'failed' ? '重试' : '立即同步' }}
      </button>
    </div>
    <div v-if="isParentSignedIn && syncConflicts.length" class="conflict-zone" data-testid="sync-conflicts">
      <h4>冲突待处理（双份都保留）</h4>
      <div v-for="c in syncConflicts" :key="c.id" class="conflict-row">
        <span>{{ conflictLabel(c) }}</span>
        <span class="row">
          <button type="button" @click="chooseConflict(c.id, 'local')">用本机版</button>
          <button type="button" @click="chooseConflict(c.id, 'cloud')">用云端版</button>
        </span>
      </div>
    </div>
    <p v-if="isParentSignedIn && syncHistory.length" class="hint">
      最近同步：{{ syncHistory.map((h) => h.note).join(' · ') }}
    </p>
    <template v-if="isApi && !isParentSignedIn">
      <h4>绑定家长账号同步</h4>
      <label>家长邮箱<input v-model="email" type="email" autocomplete="email" /></label>
      <label>密码<input v-model="password" type="password" autocomplete="current-password" /></label>
      <label class="consent">
        <input v-model="consent" type="checkbox" />
        我是监护人，同意为孩子创建学习档案（只同步档案/计划/聚合/错题收藏编号）
      </label>
      <div class="row">
        <button type="button" @click="bindAccount('register')">注册并绑定</button>
        <button type="button" @click="bindAccount('login')">登录并同步</button>
      </div>
      <p v-if="syncMsg" class="hint">{{ syncMsg }}</p>
    </template>
    <div class="row">
      <button type="button" @click="exportData">导出数据</button>
      <button type="button" @click="router.push({ name: 'privacy' })">隐私与监护人同意</button>
      <LogoutButton />
    </div>
    <div class="danger-zone">
      <h4>删除数据</h4>
      <p>清空这台设备上的全部本地存档，操作前请先导出。</p>
      <button type="button" class="danger" @click="deleteData">
        {{ confirmDeleteArmed ? '再点一次确认清空全部数据' : '清空全部数据' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.account-panel {
  display: grid;
  gap: var(--ss-space-3);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-snug);
}
.account-panel h3,
.account-panel h4,
.account-panel p {
  margin: 0;
}
.account-panel p,
.hint {
  color: var(--text-secondary);
}
.sync-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ss-space-2);
}
button {
  min-height: 44px;
  padding: 0 var(--ss-space-4);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
button.danger {
  border-color: var(--status-danger-border);
  background: var(--status-danger-bg);
  color: var(--status-danger-text);
}
label {
  display: grid;
  gap: var(--ss-space-2);
  font-weight: var(--ss-weight-bold);
}
label.consent {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
}
input[type='email'],
input[type='password'] {
  min-height: 48px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
}
input[type='checkbox'] {
  width: 24px;
  height: 24px;
  flex: none;
}
.conflict-zone {
  display: grid;
  gap: var(--ss-space-2);
  padding: var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--status-warning-border);
  background: var(--status-warning-bg);
}
.conflict-row {
  display: grid;
  gap: var(--ss-space-2);
}
.danger-zone {
  display: grid;
  gap: var(--ss-space-2);
  padding-top: var(--ss-space-3);
  border-top: 1px solid var(--border-soft);
}
</style>
