<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { loadGuest, signInGuest } from '@/core/account/guest';
import { useMath24Store } from '@/stores/useMath24Store';
const route = useRoute(); const router = useRouter();
const existing = loadGuest();
const nickname = ref(existing?.profile.nickname ?? '小星芽');
const grade = ref(existing?.profile.grade ?? 3);
const isApi = import.meta.env.VITE_DATA_MODE === 'api';
function enterGuest() {
  const name = nickname.value.trim() || '小星芽';
  signInGuest(name, grade.value);
  // 昵称与顶栏/个人中心共用一份：登录改名后顶栏实时更新，不刷新也生效。
  const math24 = useMath24Store();
  void math24.updateProfile(name, math24.profile.avatarId);
  const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/';
  void router.replace(redirect);
}
</script>
<template>
  <main class="login-gate">
    <section class="login-card">
      <h1>星芽探知馆</h1>
      <p class="sub">{{ existing ? '你之前的进度都在，游客进入即可继续。' : '先选年级，我们只推荐适合你的题目。' }}</p>
      <label>昵称<input v-model="nickname" maxlength="12" autocomplete="off" /></label>
      <div class="grades" role="radiogroup" aria-label="选择年级">
        <button v-for="g in 6" :key="g" type="button" role="radio" :aria-checked="grade === g" :class="{ active: grade === g }" @click="grade = g">{{ g }} 年级</button>
      </div>
      <button type="button" class="primary" @click="enterGuest">游客进入</button>
      <p class="note">游客模式数据只存这台设备，不联网。{{ isApi ? '家长注册登录在档案页绑定。' : '自部署版可注册家长账号同步档案。' }}</p>
    <button type="button" class="privacy-link" @click="router.push('/privacy')">隐私与监护人同意</button>
    </section>
  </main>
</template>
<style scoped>
.login-gate { min-height: 100dvh; display: grid; place-items: center; padding: var(--ss-space-4); box-sizing: border-box; }
.login-card { width: min(420px, 100%); display: grid; gap: var(--ss-space-4); padding: var(--ss-space-6) var(--ss-space-6); border-radius: var(--ss-radius-lg); background: var(--surface-sunken); border: 1px solid var(--border-soft); color: var(--text-primary); }
h1 { margin: 0; font-size: var(--ss-font-size-3xl); font-weight: var(--ss-weight-black); }
.sub, .note { margin: 0; color: var(--text-secondary); font-size: var(--ss-font-size-base); line-height: var(--ss-leading-relaxed); }
.note { font-size: var(--ss-font-size-sm); color: var(--text-muted); }
label { display: grid; gap: var(--ss-space-2); font-size: var(--ss-font-size-base); font-weight: var(--ss-weight-bold); }
input { min-height: 48px; padding: 0 var(--ss-space-3); border-radius: var(--ss-radius-lg); border: 1px solid var(--border-soft); background: var(--surface-inverse); color: var(--text-primary); font-size: var(--ss-font-size-base); }
.grades { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--ss-space-2); }
.grades button { min-height: 48px; border-radius: var(--ss-radius-pill); border: 1px solid var(--border-soft); background: transparent; color: var(--text-secondary); font-size: var(--ss-font-size-base); font-weight: var(--ss-weight-bold); cursor: pointer; }
.grades button.active { background: var(--action-primary-bg); color: var(--action-primary-text); border-color: var(--action-primary-bg); }
.privacy-link { min-height: 44px; border: 0; background: transparent; color: var(--accent-cyan); font-size: var(--ss-font-size-sm); font-weight: var(--ss-weight-bold); cursor: pointer; }
.primary { min-height: 56px; border: 0; border-radius: var(--ss-radius-pill); background: var(--action-gold-bg); color: var(--action-gold-text); font-size: var(--ss-font-size-lg); font-weight: var(--ss-weight-black); cursor: pointer; }
</style>
