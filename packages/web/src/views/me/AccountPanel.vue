<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { AccountSessionSchema } from '@starsprout/shared';
import LogoutButton from '@/components/account/LogoutButton.vue';
import { loadGuest, signInParentSession } from '@/core/account/guest';
import { loadPlan } from '@/core/account/plan';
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
              consentVersion: '2026-12-18-v1',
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
    const parsed = AccountSessionSchema.safeParse(data);
    if (parsed.success) {
      guest.value = signInParentSession(parsed.data);
    }
    const pid = data.activeProfileId;
    const plan = loadPlan();
    const up = await fetch(`/api/sync/${pid}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        profile: data.profiles[0],
        plan: plan ? { ...plan, studentId: pid } : null,
        aggregates: [
          {
            date: new Date().toISOString().slice(0, 10),
            module: 'math24',
            completedCount: math24.profile.totalSolved,
            masteredCount: 0,
            minutes: 0,
          },
        ],
      }),
    });
    syncMsg.value = up.ok ? '已绑定家长账号，档案与计划已同步。' : '账号已绑定，同步稍后重试，本地数据都在。';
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
    <template v-if="isApi && !isParentSignedIn">
      <h4>绑定家长账号同步</h4>
      <label>家长邮箱<input v-model="email" type="email" autocomplete="email" /></label>
      <label>密码<input v-model="password" type="password" autocomplete="current-password" /></label>
      <label class="consent">
        <input v-model="consent" type="checkbox" />
        我是监护人，同意为孩子创建学习档案（只同步档案/计划/聚合）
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
.danger-zone {
  display: grid;
  gap: var(--ss-space-2);
  padding-top: var(--ss-space-3);
  border-top: 1px solid var(--border-soft);
}
</style>
