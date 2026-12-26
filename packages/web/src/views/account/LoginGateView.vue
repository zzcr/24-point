<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { gradeShortLabel } from '@starsprout/shared/grade';
import { loadGuest, signInGuest, signInParentSession } from '@/core/account/guest';
import { useMath24Store } from '@/stores/useMath24Store';

const route = useRoute();
const router = useRouter();
const existing = loadGuest();
const isApi = import.meta.env.VITE_DATA_MODE === 'api';

const authTab = ref<'login' | 'register'>('login');
const email = ref(existing?.email ?? '');
const password = ref('');
const consent = ref(false);
const nickname = ref(existing?.profile.nickname ?? '小星芽');
const grade = ref(existing?.profile.grade ?? 3);
const submitting = ref(false);
const errorMsg = ref('');

function targetRedirect(): string {
  return typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/';
}

function syncNicknameToStore(name: string): void {
  const math24 = useMath24Store();
  void math24.updateProfile(name, math24.profile.avatarId);
}

function enterGuest(): void {
  const name = nickname.value.trim() || '小星芽';
  signInGuest(name, grade.value);
  // 昵称与顶栏/个人中心共用一份：登录改名后顶栏实时更新，不刷新也生效。
  syncNicknameToStore(name);
  void router.replace(targetRedirect());
}

async function submitParentAuth(): Promise<void> {
  errorMsg.value = '';
  const trimmedEmail = email.value.trim();
  if (!trimmedEmail || !password.value) {
    errorMsg.value = '请输入家长邮箱和密码';
    return;
  }
  if (authTab.value === 'register') {
    if (password.value.length < 8) {
      errorMsg.value = '密码至少需要 8 位';
      return;
    }
    if (!consent.value) {
      errorMsg.value = '请先勾选监护人同意';
      return;
    }
  }
  submitting.value = true;
  try {
    const endpoint = authTab.value === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload =
      authTab.value === 'register'
        ? {
            email: trimmedEmail,
            password: password.value,
            guardianConsent: true,
            consentVersion: '2026-12-26-v2',
            nickname: nickname.value.trim() || '小星芽',
            grade: grade.value,
          }
        : {
            email: trimmedEmail,
            password: password.value,
          };
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const raw = await res.json().catch(() => null);
    if (!res.ok) {
      errorMsg.value =
        raw?.error?.message ?? (authTab.value === 'register' ? '注册失败，请检查信息' : '登录失败，请检查邮箱与密码');
      return;
    }
    const parsed = (await import('@starsprout/shared')).AccountSessionSchema.safeParse(raw);
    if (!parsed.success) {
      errorMsg.value = '服务端响应格式异常，请稍后重试';
      return;
    }
    const state = signInParentSession(parsed.data);
    syncNicknameToStore(state.profile.nickname);
    password.value = '';
    void router.replace(targetRedirect());
  } catch {
    errorMsg.value = '无法连接后台服务，请确认 dev:server 已启动，或先以游客试用';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <main class="login-gate">
    <section class="login-card">
      <h1>星芽探知馆</h1>

      <template v-if="isApi">
        <p class="sub">家长账号登录或注册后，孩子档案与学期计划可跨设备同步。</p>
        <div class="tabs" role="tablist" aria-label="登录或注册">
          <button
            type="button"
            role="tab"
            :aria-selected="authTab === 'login'"
            :class="{ active: authTab === 'login' }"
            @click="
              authTab = 'login';
              errorMsg = '';
            "
          >
            家长登录
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="authTab === 'register'"
            :class="{ active: authTab === 'register' }"
            @click="
              authTab = 'register';
              errorMsg = '';
            "
          >
            家长注册
          </button>
        </div>

        <form class="auth-form" @submit.prevent="submitParentAuth">
          <label>
            家长邮箱
            <input v-model="email" type="email" autocomplete="email" placeholder="parent@example.com" />
          </label>
          <label>
            密码
            <input
              v-model="password"
              type="password"
              :autocomplete="authTab === 'register' ? 'new-password' : 'current-password'"
              :placeholder="authTab === 'register' ? '至少 8 位密码' : '请输入密码'"
            />
          </label>

          <template v-if="authTab === 'register'">
            <label>
              孩子昵称
              <input v-model="nickname" maxlength="12" autocomplete="off" />
            </label>
            <div class="grades" role="radiogroup" aria-label="选择年级">
              <button
                v-for="g in 9"
                :key="g"
                type="button"
                role="radio"
                :aria-checked="grade === g"
                :class="{ active: grade === g }"
                @click="grade = g"
              >
                {{ g <= 6 ? `${g} 年级` : gradeShortLabel(g) }}
              </button>
            </div>
            <label class="consent">
              <input v-model="consent" type="checkbox" />
              <span>我是监护人，同意为孩子创建学习档案（只同步档案、计划、聚合与错题收藏编号）</span>
            </label>
          </template>

          <p v-if="errorMsg" class="error" role="alert">{{ errorMsg }}</p>

          <button type="submit" class="primary" :disabled="submitting">
            {{ submitting ? '处理中…' : authTab === 'register' ? '注册并进入' : '登录' }}
          </button>
        </form>

        <div class="guest-fallback">
          <button type="button" class="secondary" @click="enterGuest">先以游客试用（仅存本机）</button>
          <p class="note">游客模式不联网，之后可在个人中心绑定家长账号。</p>
        </div>
      </template>

      <template v-else>
        <p class="sub">
          {{ existing ? '你之前的进度都在，游客进入即可继续。' : '先选年级，我们只推荐适合你的题目。' }}
        </p>
        <label>昵称<input v-model="nickname" maxlength="12" autocomplete="off" /></label>
        <div class="grades" role="radiogroup" aria-label="选择年级">
          <button
            v-for="g in 9"
            :key="g"
            type="button"
            role="radio"
            :aria-checked="grade === g"
            :class="{ active: grade === g }"
            @click="grade = g"
          >
            {{ g <= 6 ? `${g} 年级` : gradeShortLabel(g) }}
          </button>
        </div>
        <button type="button" class="primary" @click="enterGuest">游客进入</button>
        <p class="note">游客模式数据只存这台设备，不联网。自部署版可注册家长账号同步档案。</p>
      </template>

      <button type="button" class="privacy-link" @click="router.push('/privacy')">隐私与监护人同意</button>
    </section>
  </main>
</template>

<style scoped>
.login-gate {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: var(--ss-space-4);
  box-sizing: border-box;
}
.login-card {
  width: min(440px, 100%);
  display: grid;
  gap: var(--ss-space-4);
  padding: var(--ss-space-6);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-sunken);
  border: 1px solid var(--border-soft);
  color: var(--text-primary);
}
h1 {
  margin: 0;
  font-size: var(--ss-font-size-3xl);
  font-weight: var(--ss-weight-black);
}
.sub,
.note {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
}
.note {
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
  text-align: center;
}
.tabs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--ss-space-2);
  padding: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-inverse);
  border: 1px solid var(--border-soft);
}
.tabs button {
  min-height: 44px;
  border: 0;
  border-radius: var(--ss-radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.tabs button.active {
  background: var(--action-primary-bg);
  color: var(--action-primary-text);
}
.auth-form {
  display: grid;
  gap: var(--ss-space-3);
}
label {
  display: grid;
  gap: var(--ss-space-2);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
}
label.consent {
  display: flex;
  align-items: flex-start;
  gap: var(--ss-space-2);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-medium);
  color: var(--text-secondary);
  line-height: var(--ss-leading-snug);
}
input:not([type='checkbox']) {
  min-height: 48px;
  padding: 0 var(--ss-space-3);
  border-radius: var(--ss-radius-lg);
  border: 1px solid var(--border-soft);
  background: var(--surface-inverse);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
}
input[type='checkbox'] {
  width: 22px;
  height: 22px;
  flex: none;
  margin-top: var(--ss-space-1);
}
.grades {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--ss-space-2);
}
.grades button {
  min-height: 48px;
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.grades button.active {
  background: var(--action-primary-bg);
  color: var(--action-primary-text);
  border-color: var(--action-primary-bg);
}
.error {
  margin: 0;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--status-danger-border);
  background: var(--status-danger-bg);
  color: var(--status-danger-text);
  font-size: var(--ss-font-size-sm);
}
.primary {
  min-height: 56px;
  border: 0;
  border-radius: var(--ss-radius-pill);
  background: var(--action-gold-bg);
  color: var(--action-gold-text);
  font-size: var(--ss-font-size-lg);
  font-weight: var(--ss-weight-black);
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.guest-fallback {
  display: grid;
  gap: var(--ss-space-2);
  padding-top: var(--ss-space-3);
  border-top: 1px solid var(--border-soft);
}
.secondary {
  min-height: 44px;
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.privacy-link {
  min-height: 44px;
  border: 0;
  background: transparent;
  color: var(--accent-cyan);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
</style>
