<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { performLogout } from '@/core/account/logout';

withDefaults(defineProps<{ variant?: 'pill' | 'card' }>(), { variant: 'card' });
const router = useRouter();
const confirming = ref(false);
const busy = ref(false);

async function confirmLogout(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    await performLogout();
    confirming.value = false;
    await router.replace('/login');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <button type="button" class="logout-btn" :class="variant" @click="confirming = true">注销</button>
  <Teleport to="body">
    <div v-if="confirming" class="logout-backdrop" @click="confirming = false">
      <section
        class="logout-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label="确认注销"
        @click.stop
      >
        <h2>确认注销？</h2>
        <p>注销后回到登录页，可以重新选择年级、换个用户进入。你的学习进度和学期计划都保留，不会删除。</p>
        <div class="logout-actions">
          <button type="button" class="logout-cancel" @click="confirming = false">取消</button>
          <button type="button" class="logout-confirm" :disabled="busy" @click="confirmLogout">
            {{ busy ? '注销中…' : '确认注销' }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.logout-btn {
  min-height: 44px;
  padding: 0 var(--ss-space-4);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
  color: var(--text-primary);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
  white-space: nowrap;
}
.logout-btn.pill {
  background: var(--action-secondary-bg);
  border-color: var(--action-secondary-border);
}
.logout-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: grid;
  place-items: center;
  padding: var(--ss-space-4);
  box-sizing: border-box;
  background: color-mix(in srgb, var(--scrim-solid) 72%, transparent);
}
.logout-dialog {
  width: min(400px, 100%);
  display: grid;
  gap: var(--ss-space-3);
  padding: var(--ss-space-6);
  border-radius: var(--ss-radius-lg);
  background: var(--surface-modal-sheet);
  border: 1.5px solid var(--surface-modal-border);
  color: var(--text-modal-primary);
  box-shadow: var(--shadow-modal);
}
.logout-dialog h2 {
  margin: 0;
  font-size: var(--ss-font-size-xl);
  font-weight: var(--ss-weight-black);
}
.logout-dialog p {
  margin: 0;
  color: var(--text-modal-secondary);
  font-size: var(--ss-font-size-base);
  line-height: var(--ss-leading-relaxed);
}
.logout-actions {
  display: flex;
  gap: var(--ss-space-2);
}
.logout-actions button {
  flex: 1;
  min-height: 48px;
  border-radius: var(--ss-radius-pill);
  font-size: var(--ss-font-size-base);
  font-weight: var(--ss-weight-bold);
  cursor: pointer;
}
.logout-cancel {
  border: 1px solid var(--surface-modal-border);
  background: transparent;
  color: var(--text-modal-primary);
}
.logout-confirm {
  border: 0;
  background: var(--action-gold-bg);
  color: var(--action-gold-text);
}
.logout-confirm:disabled {
  opacity: 0.6;
}
</style>
